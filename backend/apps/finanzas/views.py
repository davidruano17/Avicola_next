from rest_framework import viewsets, status
from rest_framework.response import Response
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from django.db import transaction
from django.db.models import Sum, Q
from apps.usuarios.permissions import IsInstructorOrReadOnly
from apps.produccion.models import ProduccionHuevos, ClasificacionHuevos
from apps.produccion.serializers import es_produccion_anulada, es_clasificacion_anulada
from apps.trazabilidad.services import (
    _snapshot_finanza,
    registrar_creacion_finanza,
    registrar_modificacion_finanza,
    registrar_anulacion_finanza,
)

from .models import FinanzasUdAvicola
from .serializers import FinanzasUdAvicolaSerializer


class FinanzasUdAvicolaViewSet(viewsets.ModelViewSet):
    """
    CRUD del módulo Finanzas:
    - Inyecta automáticamente usuario=request.user en creación.
    - Soporta vinculación con Producción y/o Clasificación de origen.
    - Registra eventos en `historico_trazabilidad` y genera notificaciones automáticas.
    - Anulación lógica cambiando estado a 'Cancelado' (conservando el registro y su historial).
    """
    queryset = (
        FinanzasUdAvicola.objects
        .select_related('galpon', 'usuario', 'relacion_produccion')
        .all()
        .order_by('-fnzs_fecha_operacion', '-finanzas_ud_avicola_id')
    )
    serializer_class = FinanzasUdAvicolaSerializer
    permission_classes = [IsInstructorOrReadOnly]

    def get_queryset(self):
        qs = super().get_queryset()
        galpon = self.request.query_params.get('galpon') or self.request.query_params.get('galpon_id')
        tipo = self.request.query_params.get('tipo')
        estado = self.request.query_params.get('estado')
        fecha_inicio = self.request.query_params.get('fechaInicio') or self.request.query_params.get('fecha_inicio')
        fecha_fin = self.request.query_params.get('fechaFin') or self.request.query_params.get('fecha_fin')
        incluir_cancelados = (self.request.query_params.get('incluir_cancelados') or '').lower() in ['true', '1', 'si']

        if self.action in ['list', 'resumen'] and not estado and not incluir_cancelados:
            qs = qs.exclude(fnzs_estado_operacion=FinanzasUdAvicola.EstadoOperacion.CANCELADO)

        if galpon:
            try:
                gid = int(galpon.replace('Galpón', '').replace('Galpon', '').strip())
                qs = qs.filter(Q(galpon__galp_numero_galpon=gid) | Q(galpon_id=gid))
            except (ValueError, TypeError):
                pass

        if tipo:
            qs = qs.filter(fnzs_tipo_operacion=tipo)
        if estado:
            qs = qs.filter(fnzs_estado_operacion=estado)

        if fecha_inicio and fecha_fin:
            qs = qs.filter(fnzs_fecha_operacion__range=[fecha_inicio, fecha_fin])
        elif fecha_inicio:
            qs = qs.filter(fnzs_fecha_operacion__gte=fecha_inicio)
        elif fecha_fin:
            qs = qs.filter(fnzs_fecha_operacion__lte=fecha_fin)

        return qs

    def _extraer_y_validar_vinculos(self, request):
        raw_prod = request.data.get('produccion_id') or request.data.get('produccion')
        raw_clas = request.data.get('clasificacion_id') or request.data.get('clasificacion')
        prod_id = None
        clas_id = None

        if raw_clas not in (None, ''):
            try:
                cid = int(raw_clas)
                clas = ClasificacionHuevos.objects.filter(clasificacion_id=cid).first()
                if not clas:
                    raise ValidationError({'clasificacion_id': 'La clasificación de origen no existe.'})
                if es_clasificacion_anulada(clas):
                    raise ValidationError({'clasificacion_id': 'No se puede vincular una clasificación anulada.'})
                clas_id = clas.clasificacion_id
                if not raw_prod and clas.produccion_id:
                    prod_id = clas.produccion_id
            except (ValueError, TypeError):
                raise ValidationError({'clasificacion_id': 'El ID de clasificación no es válido.'})

        if raw_prod not in (None, ''):
            try:
                pid = int(raw_prod)
                prod = ProduccionHuevos.objects.filter(produccion_id=pid).first()
                if not prod:
                    raise ValidationError({'produccion_id': 'La producción de origen no existe.'})
                if es_produccion_anulada(prod):
                    raise ValidationError({'produccion_id': 'No se puede vincular una producción anulada.'})
                prod_id = prod.produccion_id
            except (ValueError, TypeError):
                raise ValidationError({'produccion_id': 'El ID de producción no es válido.'})

        return prod_id, clas_id

    def perform_create(self, serializer):
        prod_id, clas_id = self._extraer_y_validar_vinculos(self.request)
        with transaction.atomic():
            instance = serializer.save(usuario=self.request.user)
            registrar_creacion_finanza(
                instance,
                self.request.user,
                produccion_id=prod_id,
                clasificacion_id=clas_id,
            )

    def perform_update(self, serializer):
        prod_id, clas_id = self._extraer_y_validar_vinculos(self.request)
        with transaction.atomic():
            antes = _snapshot_finanza(serializer.instance)
            instance = serializer.save()
            registrar_modificacion_finanza(
                instance,
                self.request.user,
                antes,
                produccion_id=prod_id,
                clasificacion_id=clas_id,
            )

    def _anular_instancia(self, instance):
        with transaction.atomic():
            if instance.fnzs_estado_operacion == FinanzasUdAvicola.EstadoOperacion.CANCELADO:
                return instance
            instance.fnzs_estado_operacion = FinanzasUdAvicola.EstadoOperacion.CANCELADO
            instance.save(update_fields=['fnzs_estado_operacion'])
            registrar_anulacion_finanza(instance, self.request.user)
            return instance

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        self._anular_instancia(instance)
        return Response({'status': 'Cancelado', 'id': instance.finanzas_ud_avicola_id}, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post', 'patch'])
    def anular(self, request, pk=None):
        instance = self.get_object()
        self._anular_instancia(instance)
        return Response(self.get_serializer(instance).data, status=status.HTTP_200_OK)

    @action(detail=False, methods=['get'])
    def resumen(self, request):
        qs = self.get_queryset().exclude(fnzs_estado_operacion=FinanzasUdAvicola.EstadoOperacion.CANCELADO)

        total_ingresos = qs.filter(fnzs_tipo_operacion='Ingreso').aggregate(total=Sum('fnzs_monto_total'))['total'] or 0
        total_gastos = qs.filter(fnzs_tipo_operacion='Gasto').aggregate(total=Sum('fnzs_monto_total'))['total'] or 0
        utilidad_neta = total_ingresos - total_gastos

        gasto_alimentos = qs.filter(fnzs_tipo_operacion='Gasto', fnzs_categoria_gasto='Alimento').aggregate(total=Sum('fnzs_monto_total'))['total'] or 0
        gasto_salud = qs.filter(fnzs_tipo_operacion='Gasto', fnzs_categoria_gasto='Medicina').aggregate(total=Sum('fnzs_monto_total'))['total'] or 0
        gasto_infraestructura = qs.filter(fnzs_tipo_operacion='Gasto', fnzs_categoria_gasto='Mantenimiento').aggregate(total=Sum('fnzs_monto_total'))['total'] or 0
        ingreso_huevos = qs.filter(fnzs_tipo_operacion='Ingreso', fnzs_categoria_gasto='Ventas').aggregate(total=Sum('fnzs_monto_total'))['total'] or 0

        calibres = ['C', 'B', 'A', 'AA', 'AAA', 'Jumbo']
        metricas_calibre = {}
        for c in calibres:
            c_qs = qs.filter(fnzs_tipo_operacion='Ingreso', fnzs_clasificacion_panal=c)
            vendidos = c_qs.aggregate(total=Sum('fnzs_panales_vendidos'))['total'] or 0
            ingresos = c_qs.aggregate(total=Sum('fnzs_monto_total'))['total'] or 0
            promedio = (ingresos / vendidos) if vendidos > 0 else 0
            metricas_calibre[c] = {
                'vendidos': int(vendidos),
                'ingresos': float(ingresos),
                'precioPromedio': float(round(promedio, 2))
            }

        meses_nombres = ["ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SEP", "OCT", "NOV", "DIC"]
        grafica_mensual = [
            {'clave': f"{i+1:02d}", 'nombre': meses_nombres[i], 'ingresos': 0.0, 'gastos': 0.0}
            for i in range(12)
        ]

        for reg in qs:
            if reg.fnzs_fecha_operacion:
                m_idx = reg.fnzs_fecha_operacion.month - 1
                monto = float(reg.fnzs_monto_total or 0)
                if reg.fnzs_tipo_operacion == 'Ingreso':
                    grafica_mensual[m_idx]['ingresos'] += monto
                else:
                    grafica_mensual[m_idx]['gastos'] += monto

        return Response({
            'ingresosTotales': float(total_ingresos),
            'gastosTotales': float(total_gastos),
            'utilidadNeta': float(utilidad_neta),
            'gastoAlimentos': float(gasto_alimentos),
            'gastoSalud': float(gasto_salud),
            'gastoInfraestructura': float(gasto_infraestructura),
            'ingresoHuevos': float(ingreso_huevos),
            'metricasPorClasificacion': metricas_calibre,
            'graficaMensual': grafica_mensual,
        }, status=status.HTTP_200_OK)
