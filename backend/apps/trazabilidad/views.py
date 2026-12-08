from django.db.models import Q
from rest_framework import status
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.viewsets import ReadOnlyModelViewSet

from apps.galpones.serializers import obtener_numero_galpon
from apps.produccion.models import ProduccionHuevos
from apps.produccion.serializers import (
    es_produccion_anulada,
    es_clasificacion_anulada,
    ProduccionHuevosSerializer,
    ClasificacionHuevosSerializer,
)
from apps.finanzas.serializers import FinanzasUdAvicolaSerializer
from .models import EventoTrazabilidad, RelacionFinanzaProduccion
from .serializers import EventoTrazabilidadSerializer


class TrazabilidadPagination(PageNumberPagination):
    page_size = 15
    page_size_query_param = 'page_size'
    max_page_size = 100


class EventoTrazabilidadViewSet(ReadOnlyModelViewSet):
    """
    Bitácora inmutable de eventos históricos (`GET /api/historial/` y `GET /api/historial/{id}/`).
    No permite crear, modificar ni eliminar registros vía API.
    """
    queryset = EventoTrazabilidad.objects.select_related(
        'produccion', 'clasificacion', 'finanza', 'usuario', 'galpon'
    ).all()
    serializer_class = EventoTrazabilidadSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = TrazabilidadPagination

    def get_queryset(self):
        qs = super().get_queryset()
        params = self.request.query_params
        produccion_id = params.get('produccion_id')
        galpon = params.get('galpon')
        modulo = params.get('modulo')
        estado = params.get('estado')
        tipo_evento = params.get('tipo_evento')
        fecha_inicio = params.get('fecha_inicio') or params.get('fechaInicio')
        fecha_fin = params.get('fecha_fin') or params.get('fechaFin')
        orden = (params.get('orden') or 'desc').lower()

        if produccion_id:
            qs = qs.filter(produccion_id=produccion_id)
        if modulo and modulo.lower() != 'todos':
            qs = qs.filter(modulo__iexact=modulo)
        if estado and estado.lower() != 'todos':
            qs = qs.filter(estado__iexact=estado)
        if tipo_evento:
            qs = qs.filter(tipo_evento__icontains=tipo_evento)
        if galpon:
            try:
                gid = int(str(galpon).replace('Galpón', '').replace('Galpon', '').strip())
                qs = qs.filter(Q(galpon__galp_numero_galpon=gid) | Q(galpon_id=gid))
            except (ValueError, TypeError):
                pass
        if fecha_inicio:
            qs = qs.filter(fecha_evento__date__gte=fecha_inicio)
        if fecha_fin:
            qs = qs.filter(fecha_evento__date__lte=fecha_fin)

        if orden == 'asc':
            return qs.order_by('fecha_evento', 'evento_id')
        return qs.order_by('-fecha_evento', '-evento_id')


class HistorialProduccionResumenView(APIView):
    """
    Endpoint consolidado para la tabla de Historial de Trazabilidad (`GET /api/historial/resumen/`).
    Devuelve las producciones registradas con su estado real de clasificación,
    estado financiero, responsable y filtros por ID, fecha, galpón, módulo y estado.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        params = request.query_params
        produccion_id = (params.get('produccion_id') or '').strip()
        galpon = (params.get('galpon') or '').strip()
        modulo = (params.get('modulo') or '').strip()
        estado = (params.get('estado') or '').strip()
        fecha_inicio = (params.get('fecha_inicio') or params.get('fechaInicio') or '').strip()
        fecha_fin = (params.get('fecha_fin') or params.get('fechaFin') or '').strip()

        qs = (
            ProduccionHuevos.objects
            .select_related('galpon', 'usuario', 'clasificacion', 'clasificacion__usuario')
            .prefetch_related('eventos_trazabilidad', 'finanzas_relacionadas__finanza')
            .all()
            .order_by('-prod_fecha_recoleccion', '-produccion_id')
        )

        if produccion_id:
            pid_clean = produccion_id.lstrip('#').strip()
            try:
                qs = qs.filter(produccion_id=int(pid_clean))
            except ValueError:
                return Response({
                    'count': 0,
                    'page': 1,
                    'page_size': 10,
                    'total_pages': 1,
                    'results': [],
                }, status=status.HTTP_200_OK)

        if galpon:
            try:
                gid = int(galpon.replace('Galpón', '').replace('Galpon', '').strip())
                qs = qs.filter(Q(galpon__galp_numero_galpon=gid) | Q(galpon_id=gid))
            except (ValueError, TypeError):
                pass

        if fecha_inicio and fecha_fin:
            qs = qs.filter(prod_fecha_recoleccion__range=[fecha_inicio, fecha_fin])
        elif fecha_inicio:
            qs = qs.filter(prod_fecha_recoleccion__gte=fecha_inicio)
        elif fecha_fin:
            qs = qs.filter(prod_fecha_recoleccion__lte=fecha_fin)

        filas = []
        for prod in qs:
            prod_anulada = es_produccion_anulada(prod)
            estado_prod = 'Anulado' if prod_anulada else 'Activo'

            clas = getattr(prod, 'clasificacion', None)
            if clas is None:
                estado_clas = 'Anulado' if prod_anulada else 'Pendiente'
                clas_id = None
            elif es_clasificacion_anulada(clas):
                estado_clas = 'Anulado'
                clas_id = clas.clasificacion_id
            else:
                estado_clas = 'Completado'
                clas_id = clas.clasificacion_id

            relaciones_fin = list(prod.finanzas_relacionadas.all())
            finanzas_objs = [rel.finanza for rel in relaciones_fin if rel.finanza]
            if not finanzas_objs:
                estado_fin = 'Sin movimientos'
                total_ingresos = 0.0
            else:
                activas = [f for f in finanzas_objs if f.fnzs_estado_operacion != 'Cancelado']
                if not activas:
                    estado_fin = 'Anulado'
                    total_ingresos = 0.0
                else:
                    total_ingresos = sum(
                        float(f.fnzs_monto_total or 0)
                        for f in activas
                        if f.fnzs_tipo_operacion == 'Ingreso'
                    )
                    if any(f.fnzs_estado_operacion == 'Pendiente' for f in activas):
                        estado_fin = 'Pendiente'
                    else:
                        estado_fin = 'Completado'

            eventos = list(prod.eventos_trazabilidad.all())
            modulos_inv = sorted({e.modulo for e in eventos})
            if not modulos_inv:
                modulos_inv = ['Produccion']
                if clas is not None:
                    modulos_inv.append('Clasificacion')
                if finanzas_objs:
                    modulos_inv.append('Finanzas')

            estados_eventos = {e.estado.lower() for e in eventos}

            # Filtro por módulo
            if modulo and modulo.lower() != 'todos':
                mod_norm = modulo.lower()
                if mod_norm not in [m.lower() for m in modulos_inv]:
                    continue

            # Filtro por estado
            if estado and estado.lower() != 'todos':
                est_norm = estado.lower()
                coincide = (
                    est_norm == estado_prod.lower()
                    or est_norm == estado_clas.lower()
                    or est_norm == estado_fin.lower()
                    or est_norm in estados_eventos
                )
                if not coincide:
                    continue

            ultimo_ev = max((e.fecha_evento for e in eventos), default=None)
            total_huevos = (
                (prod.prod_huevos_buenos or 0)
                + (prod.prod_huevos_rotos or 0)
                + (prod.prod_huevos_descarte or 0)
            )
            num_galpon = obtener_numero_galpon(prod.galpon) if prod.galpon else 1

            filas.append({
                'produccion_id': prod.produccion_id,
                'fecha': str(prod.prod_fecha_recoleccion),
                'hora': str(prod.prod_hora_recoleccion)[:5] if prod.prod_hora_recoleccion else '',
                'jornada': prod.prod_jornada_recoleccion,
                'galpon': f'Galpón {num_galpon}',
                'galpon_id': prod.galpon_id,
                'cantidad_producida': total_huevos,
                'huevos_buenos': prod.prod_huevos_buenos or 0,
                'huevos_rotos': prod.prod_huevos_rotos or 0,
                'huevos_descarte': prod.prod_huevos_descarte or 0,
                'estado_produccion': estado_prod,
                'estado_clasificacion': estado_clas,
                'clasificacion_id': clas_id,
                'estado_financiero': estado_fin,
                'total_ingresos_relacionados': total_ingresos,
                'finanzas_count': len(finanzas_objs),
                'responsable': prod.usuario.usu_nombre_completo if prod.usuario else 'Sistema',
                'total_eventos': len(eventos),
                'modulos_involucrados': modulos_inv,
                'ultimo_evento_fecha': ultimo_ev.isoformat() if ultimo_ev else None,
            })

        try:
            page = max(1, int(params.get('page') or 1))
        except (TypeError, ValueError):
            page = 1
        try:
            page_size = min(100, max(1, int(params.get('page_size') or 10)))
        except (TypeError, ValueError):
            page_size = 10

        total = len(filas)
        total_pages = max(1, (total + page_size - 1) // page_size)
        if page > total_pages:
            page = total_pages
        inicio = (page - 1) * page_size
        fin = inicio + page_size

        return Response({
            'count': total,
            'page': page,
            'page_size': page_size,
            'total_pages': total_pages,
            'results': filas[inicio:fin],
        }, status=status.HTTP_200_OK)


class HistorialProduccionView(APIView):
    """
    Detalle completo de trazabilidad de una producción (`GET /api/historial/produccion/{id}/`).
    Retorna la producción, su clasificación, operaciones financieras relacionadas
    y todos sus eventos históricos en orden cronológico.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request, produccion_id):
        try:
            produccion = ProduccionHuevos.objects.select_related(
                'galpon', 'usuario', 'clasificacion', 'clasificacion__usuario'
            ).get(produccion_id=produccion_id)
        except ProduccionHuevos.DoesNotExist:
            return Response({'detail': 'Producción no encontrada.'}, status=status.HTTP_404_NOT_FOUND)

        eventos = (
            EventoTrazabilidad.objects
            .select_related('produccion', 'clasificacion', 'finanza', 'usuario', 'galpon')
            .filter(produccion=produccion)
            .order_by('fecha_evento', 'evento_id')
        )

        clasificacion_data = None
        clas = getattr(produccion, 'clasificacion', None)
        if clas is not None:
            clasificacion_data = ClasificacionHuevosSerializer(clas).data

        relaciones_fin = (
            RelacionFinanzaProduccion.objects
            .select_related('finanza', 'finanza__galpon', 'finanza__usuario')
            .filter(produccion=produccion)
            .order_by('finanza__fnzs_fecha_operacion', 'relacion_id')
        )
        finanzas_data = [
            FinanzasUdAvicolaSerializer(rel.finanza).data
            for rel in relaciones_fin
            if rel.finanza
        ]

        prod_serializada = ProduccionHuevosSerializer(produccion).data
        num_galpon = obtener_numero_galpon(produccion.galpon) if produccion.galpon else 1

        return Response({
            'produccion_id': produccion.produccion_id,
            'fecha': str(produccion.prod_fecha_recoleccion),
            'hora': str(produccion.prod_hora_recoleccion)[:5] if produccion.prod_hora_recoleccion else '',
            'jornada': produccion.prod_jornada_recoleccion,
            'galpon': f'Galpón {num_galpon}',
            'galpon_numero': num_galpon,
            'cantidad': (
                (produccion.prod_huevos_buenos or 0)
                + (produccion.prod_huevos_rotos or 0)
                + (produccion.prod_huevos_descarte or 0)
            ),
            'huevos_buenos': produccion.prod_huevos_buenos or 0,
            'huevos_rotos': produccion.prod_huevos_rotos or 0,
            'huevos_descarte': produccion.prod_huevos_descarte or 0,
            'estado_produccion': 'Anulado' if es_produccion_anulada(produccion) else 'Activo',
            'estado_clasificacion': (
                ('Anulado' if es_clasificacion_anulada(clas) else 'Completado')
                if clas else ('Anulado' if es_produccion_anulada(produccion) else 'Pendiente')
            ),
            'responsable': produccion.usuario.usu_nombre_completo if produccion.usuario else None,
            'produccion': prod_serializada,
            'clasificacion': clasificacion_data,
            'finanzas': finanzas_data,
            'eventos': EventoTrazabilidadSerializer(eventos, many=True).data,
        }, status=status.HTTP_200_OK)
