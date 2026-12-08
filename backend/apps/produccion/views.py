from datetime import datetime
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from django.db import transaction
from django.db.models import Sum, Q
from apps.usuarios.permissions import IsInstructorOrReadOnly
from apps.trazabilidad.services import (
    _snapshot_produccion,
    _snapshot_clasificacion,
    registrar_creacion_produccion,
    registrar_modificacion_produccion,
    registrar_anulacion_produccion,
    registrar_creacion_clasificacion,
    registrar_modificacion_clasificacion,
    registrar_anulacion_clasificacion,
)

from .models import ProduccionHuevos, ClasificacionHuevos, AlimentacionAves
from .serializers import (
    ProduccionHuevosSerializer,
    ClasificacionHuevosSerializer,
    AlimentacionAvesSerializer,
    es_produccion_anulada,
    es_clasificacion_anulada,
    marcar_observacion_anulada,
)


class ProduccionHuevosViewSet(viewsets.ModelViewSet):
    """
    CRUD del módulo Producción de Huevos:
    - Inyecta automáticamente usuario=request.user en creación.
    - Soporta las 3 jornadas de recolección: Mañana, Medio día (Mediodía) y Tarde.
    - Soporta endpoint /api/produccion/pendientes/ para recolectas no clasificadas.
    - Registra eventos en `historico_trazabilidad` y genera notificaciones automáticas.
    - Anulación lógica (conserva registro original en MySQL y su historial completo).
    """
    queryset = ProduccionHuevos.objects.select_related('galpon', 'usuario').all().order_by('-prod_fecha_recoleccion', '-produccion_id')
    serializer_class = ProduccionHuevosSerializer
    permission_classes = [IsInstructorOrReadOnly]

    def get_queryset(self):
        qs = super().get_queryset()
        galpon = self.request.query_params.get('galpon') or self.request.query_params.get('galpon_id')
        fecha = self.request.query_params.get('fecha')
        fecha_inicio = self.request.query_params.get('fechaInicio') or self.request.query_params.get('fecha_inicio')
        fecha_fin = self.request.query_params.get('fechaFin') or self.request.query_params.get('fecha_fin')
        clasificado = self.request.query_params.get('clasificado')
        incluir_anulados = (self.request.query_params.get('incluir_anulados') or '').lower() in ['true', '1', 'si']

        if self.action in ['list', 'pendientes'] and not incluir_anulados:
            qs = qs.exclude(prod_observaciones__icontains='Est=Anulado')

        if galpon:
            try:
                gid = int(galpon.replace('Galpón', '').replace('Galpon', '').strip())
                qs = qs.filter(Q(galpon__galp_numero_galpon=gid) | Q(galpon_id=gid))
            except (ValueError, TypeError):
                pass

        if fecha:
            qs = qs.filter(prod_fecha_recoleccion=fecha)
        elif fecha_inicio and fecha_fin:
            qs = qs.filter(prod_fecha_recoleccion__range=[fecha_inicio, fecha_fin])

        if clasificado is not None:
            es_clas = clasificado.lower() in ['true', '1', 'si']
            qs = qs.filter(clasificacion__isnull=not es_clas)

        jornada = self.request.query_params.get('jornada')
        if jornada:
            j_lower = jornada.lower()
            if 'medio' in j_lower:
                qs = qs.filter(prod_observaciones__icontains='Jornada=Medio día')
            elif 'tarde' in j_lower:
                qs = qs.filter(prod_jornada_recoleccion='Tarde')
            elif 'mañana' in j_lower or 'manana' in j_lower:
                qs = qs.filter(prod_jornada_recoleccion='Mañana').exclude(prod_observaciones__icontains='Jornada=Medio día')

        return qs

    def perform_create(self, serializer):
        with transaction.atomic():
            instance = serializer.save(usuario=self.request.user)
            registrar_creacion_produccion(instance, self.request.user)

    def perform_update(self, serializer):
        with transaction.atomic():
            antes = _snapshot_produccion(serializer.instance)
            instance = serializer.save()
            registrar_modificacion_produccion(instance, self.request.user, antes)

    @action(detail=True, methods=['patch'], url_path='actualizar-con-clasificacion')
    def actualizar_con_clasificacion(self, request, pk=None):
        produccion = self.get_object()
        clasificacion = ClasificacionHuevos.objects.filter(produccion=produccion).first()
        if not clasificacion:
            raise ValidationError({'clasificacion': 'La producción no tiene una clasificación vinculada para actualizar.'})

        datos_produccion = request.data.get('produccion')
        datos_clasificacion = request.data.get('clasificacion')
        if not isinstance(datos_produccion, dict) or not isinstance(datos_clasificacion, dict):
            raise ValidationError({'detail': 'Se requieren los datos de producción y clasificación.'})

        with transaction.atomic():
            antes_produccion = _snapshot_produccion(produccion)
            serializer_produccion = self.get_serializer(produccion, data=datos_produccion, partial=True)
            serializer_produccion.is_valid(raise_exception=True)
            produccion_actualizada = serializer_produccion.save()

            clasificacion = ClasificacionHuevos.objects.select_related('galpon', 'usuario', 'produccion').get(
                clasificacion_id=clasificacion.clasificacion_id
            )
            antes_clasificacion = _snapshot_clasificacion(clasificacion)
            serializer_clasificacion = ClasificacionHuevosSerializer(
                clasificacion,
                data=datos_clasificacion,
                partial=True,
            )
            serializer_clasificacion.is_valid(raise_exception=True)
            clasificacion_actualizada = serializer_clasificacion.save()

            registrar_modificacion_produccion(
                produccion_actualizada,
                request.user,
                antes_produccion,
            )
            registrar_modificacion_clasificacion(
                clasificacion_actualizada,
                request.user,
                antes_clasificacion,
            )

        return Response({
            'produccion': self.get_serializer(produccion_actualizada).data,
            'clasificacion': ClasificacionHuevosSerializer(clasificacion_actualizada).data,
        }, status=status.HTTP_200_OK)

    def _anular_instancia(self, instance):
        with transaction.atomic():
            if es_produccion_anulada(instance):
                return instance
            instance.prod_observaciones = marcar_observacion_anulada(instance.prod_observaciones, max_len=300)
            instance.save(update_fields=['prod_observaciones'])
            registrar_anulacion_produccion(instance, self.request.user)
            return instance

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        self._anular_instancia(instance)
        return Response({'status': 'Anulado', 'id': instance.produccion_id}, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post', 'patch'])
    def anular(self, request, pk=None):
        instance = self.get_object()
        self._anular_instancia(instance)
        return Response(self.get_serializer(instance).data, status=status.HTTP_200_OK)

    @action(detail=False, methods=['get'])
    def pendientes(self, request):
        """
        Retorna las recolecciones de huevos activas pendientes de clasificación.
        """
        pendientes_qs = (
            self.get_queryset()
            .filter(clasificacion__isnull=True)
            .exclude(prod_observaciones__icontains='Est=Anulado')
        )
        serializer = self.get_serializer(pendientes_qs, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


class ClasificacionHuevosViewSet(viewsets.ModelViewSet):
    """
    CRUD del módulo Clasificación de Huevos:
    - Vinculación 1:1 con ProduccionHuevos.
    - Registra eventos en `historico_trazabilidad` y genera notificaciones automáticas.
    - Anulación lógica (conserva el registro original y su trazabilidad).
    """
    queryset = ClasificacionHuevos.objects.select_related('galpon', 'usuario', 'produccion').all().order_by('-clas_fecha_clasificacion', '-clasificacion_id')
    serializer_class = ClasificacionHuevosSerializer
    permission_classes = [IsInstructorOrReadOnly]

    def get_queryset(self):
        qs = super().get_queryset()
        galpon = self.request.query_params.get('galpon') or self.request.query_params.get('galpon_id')
        produccion_id = self.request.query_params.get('produccion_id')
        fecha = self.request.query_params.get('fecha')
        fecha_inicio = self.request.query_params.get('fechaInicio') or self.request.query_params.get('fecha_inicio')
        fecha_fin = self.request.query_params.get('fechaFin') or self.request.query_params.get('fecha_fin')
        incluir_anulados = (self.request.query_params.get('incluir_anulados') or '').lower() in ['true', '1', 'si']

        if self.action == 'list' and not incluir_anulados:
            qs = qs.exclude(clas_observaciones__icontains='Est=Anulado')

        if galpon:
            try:
                gid = int(galpon.replace('Galpón', '').replace('Galpon', '').strip())
                qs = qs.filter(Q(galpon__galp_numero_galpon=gid) | Q(galpon_id=gid))
            except (ValueError, TypeError):
                pass

        if produccion_id:
            qs = qs.filter(produccion_id=produccion_id)

        if fecha:
            qs = qs.filter(clas_fecha_clasificacion=fecha)
        elif fecha_inicio and fecha_fin:
            qs = qs.filter(clas_fecha_clasificacion__range=[fecha_inicio, fecha_fin])

        return qs

    def perform_create(self, serializer):
        with transaction.atomic():
            instance = serializer.save(usuario=self.request.user)
            registrar_creacion_clasificacion(instance, self.request.user)

    def perform_update(self, serializer):
        with transaction.atomic():
            antes = _snapshot_clasificacion(serializer.instance)
            instance = serializer.save()
            registrar_modificacion_clasificacion(instance, self.request.user, antes)

    def _anular_instancia(self, instance):
        with transaction.atomic():
            if es_clasificacion_anulada(instance):
                return instance
            instance.clas_observaciones = marcar_observacion_anulada(instance.clas_observaciones, max_len=300)
            instance.save(update_fields=['clas_observaciones'])
            registrar_anulacion_clasificacion(instance, self.request.user)
            return instance

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        self._anular_instancia(instance)
        return Response({'status': 'Anulado', 'id': instance.clasificacion_id}, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post', 'patch'])
    def anular(self, request, pk=None):
        instance = self.get_object()
        self._anular_instancia(instance)
        return Response(self.get_serializer(instance).data, status=status.HTTP_200_OK)


class AlimentacionAvesViewSet(viewsets.ModelViewSet):
    """
    CRUD del módulo Alimentación de Aves:
    - Inyecta automáticamente usuario=request.user en creación.
    - Soporta cálculo de acumulados mensuales para el parámetro de conversión alimenticia (FCR).
    """
    queryset = AlimentacionAves.objects.select_related('galpon', 'usuario').all().order_by('-alim_fecha', '-alimentacion_id')
    serializer_class = AlimentacionAvesSerializer
    permission_classes = [IsInstructorOrReadOnly]

    def get_queryset(self):
        qs = super().get_queryset()
        galpon = self.request.query_params.get('galpon') or self.request.query_params.get('galpon_id')
        fecha = self.request.query_params.get('fecha')
        mes = self.request.query_params.get('mes') # e.g. "2026-10"

        if galpon:
            try:
                gid = int(galpon.replace('Galpón', '').replace('Galpon', '').strip())
                qs = qs.filter(Q(galpon__galp_numero_galpon=gid) | Q(galpon_id=gid))
            except (ValueError, TypeError):
                pass

        if fecha:
            qs = qs.filter(alim_fecha=fecha)
        elif mes:
            try:
                partes = mes.split('-')
                qs = qs.filter(alim_fecha__year=int(partes[0]), alim_fecha__month=int(partes[1]))
            except (ValueError, IndexError):
                pass

        return qs

    def perform_create(self, serializer):
        serializer.save(usuario=self.request.user)

    @action(detail=False, methods=['get'])
    def acumulado_mes(self, request):
        """
        Retorna el acumulado mensual de alimento para el cálculo de FCR.
        """
        mes = request.query_params.get('mes') or datetime.now().strftime('%Y-%m')
        qs = self.get_queryset()
        try:
            partes = mes.split('-')
            qs_mes = qs.filter(alim_fecha__year=int(partes[0]), alim_fecha__month=int(partes[1]))
        except Exception:
            qs_mes = qs

        total_kg = qs_mes.aggregate(total=Sum('alim_cant_alimento'))['total'] or 0
        serializer = self.get_serializer(qs_mes, many=True)
        return Response({
            'mes': mes,
            'total_kg': float(total_kg),
            'registros': serializer.data
        }, status=status.HTTP_200_OK)
