from django.db.models import Q
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.usuarios.permissions import IsAdminUserRole
from .models import Notificacion
from .serializers import NotificacionSerializer


class NotificacionPagination(PageNumberPagination):
    page_size = 10
    page_size_query_param = 'page_size'
    max_page_size = 100


class NotificacionViewSet(viewsets.ModelViewSet):
    """
    Gestión de Notificaciones de AVISENA COL:
    - Cada usuario autenticado consulta, marca como leídas o elimina únicamente sus propias notificaciones.
    - Soporta:
      GET /api/notificaciones/
      GET /api/notificaciones/no-leidas/
      GET /api/notificaciones/contador/ (y /contadores/)
      PATCH /api/notificaciones/{id}/leida/ (y /marcar_leida/)
      PATCH /api/notificaciones/marcar-todas-leidas/ (y /marcar_todas_leidas/)
      DELETE /api/notificaciones/{id}/
    """
    queryset = (
        Notificacion.objects
        .select_related('galpon', 'usuario')
        .all()
        .order_by('-noti_fecha_creacion', '-notificacion_id')
    )
    serializer_class = NotificacionSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = NotificacionPagination

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update']:
            return [IsAdminUserRole()]
        return [IsAuthenticated()]

    def _base_user_queryset(self):
        return super().get_queryset().filter(
            usuario_id=getattr(self.request.user, 'usuario_id', None)
        )

    def get_queryset(self):
        qs = self._base_user_queryset()
        params = self.request.query_params
        tab = params.get('tab')
        tipo = params.get('tipo')
        modulo = params.get('modulo')
        unread = params.get('unread')
        leido = params.get('leido')
        estado = params.get('estado')
        prioridad = params.get('prioridad')
        search = (params.get('search') or '').strip()

        if tab == 'No leídas' or (unread and unread.lower() in ['true', '1']):
            qs = qs.filter(noti_estado_leido=0)
        elif tab == 'Críticas':
            qs = qs.filter(Q(noti_tipo__in=['Mortalidad', 'Salud']) | Q(noti_mensaje__icontains='T=critical'))

        if estado:
            est_low = estado.strip().lower()
            if est_low in ['no_leida', 'no_leidas', 'unread', '0']:
                qs = qs.filter(noti_estado_leido=0)
            elif est_low in ['leida', 'leidas', 'read', '1']:
                qs = qs.filter(noti_estado_leido=1)

        if leido is not None and leido != '':
            try:
                qs = qs.filter(noti_estado_leido=int(leido))
            except (TypeError, ValueError):
                pass

        if tipo:
            t_low = tipo.strip().lower()
            if t_low == 'critical':
                qs = qs.filter(Q(noti_tipo__in=['Mortalidad', 'Salud']) | Q(noti_mensaje__icontains='T=critical'))
            elif t_low == 'warning':
                qs = qs.filter(Q(noti_tipo='Inventario') | Q(noti_mensaje__icontains='T=warning'))
            elif t_low == 'success':
                qs = qs.filter(Q(noti_tipo='Finanzas') | Q(noti_mensaje__icontains='T=success'))
            elif t_low == 'info':
                qs = qs.filter(Q(noti_tipo='Sistema') | Q(noti_mensaje__icontains='T=info'))
            elif t_low in ['produccion', 'producción']:
                qs = qs.filter(noti_mensaje__icontains='M=Produccion')
            elif t_low in ['clasificacion', 'clasificación']:
                qs = qs.filter(Q(noti_mensaje__icontains='M=Clasificacion') | Q(noti_tipo='Inventario'))
            elif t_low == 'finanzas':
                qs = qs.filter(Q(noti_mensaje__icontains='M=Finanzas') | Q(noti_tipo='Finanzas'))
            elif t_low == 'sanidad':
                qs = qs.filter(Q(noti_mensaje__icontains='M=Sanidad') | Q(noti_tipo__in=['Mortalidad', 'Salud']))
            elif t_low == 'sistema':
                qs = qs.filter(Q(noti_mensaje__icontains='M=Sistema') | Q(noti_tipo='Sistema'))
            else:
                qs = qs.filter(noti_tipo__iexact=tipo)

        if modulo and modulo.lower() != 'todos':
            m_clean = modulo.strip()
            if m_clean.lower() in ['produccion', 'producción']:
                qs = qs.filter(noti_mensaje__icontains='M=Produccion')
            elif m_clean.lower() in ['clasificacion', 'clasificación']:
                qs = qs.filter(Q(noti_mensaje__icontains='M=Clasificacion') | Q(noti_tipo='Inventario'))
            elif m_clean.lower() == 'finanzas':
                qs = qs.filter(Q(noti_mensaje__icontains='M=Finanzas') | Q(noti_tipo='Finanzas'))
            elif m_clean.lower() == 'sanidad':
                qs = qs.filter(Q(noti_mensaje__icontains='M=Sanidad') | Q(noti_tipo__in=['Mortalidad', 'Salud']))
            elif m_clean.lower() == 'sistema':
                qs = qs.filter(noti_mensaje__icontains='M=Sistema')

        if prioridad:
            qs = qs.filter(noti_mensaje__icontains=f'P={prioridad.strip().lower()}')

        if search:
            qs = qs.filter(Q(noti_titulo__icontains=search) | Q(noti_mensaje__icontains=search))

        return qs

    def perform_create(self, serializer):
        serializer.save(usuario=self.request.user)

    def _marcar_una_leida(self, request):
        notificacion = self.get_object()
        if notificacion.noti_estado_leido != 1:
            notificacion.noti_estado_leido = 1
            notificacion.save(update_fields=['noti_estado_leido'])
        serializer = self.get_serializer(notificacion)
        return Response(serializer.data, status=status.HTTP_200_OK)

    @action(detail=True, methods=['patch', 'post'], url_path='leida')
    def leida(self, request, pk=None):
        return self._marcar_una_leida(request)

    @action(detail=True, methods=['patch', 'post'], url_path='marcar_leida')
    def marcar_leida(self, request, pk=None):
        return self._marcar_una_leida(request)

    def _marcar_todas(self, request):
        qs = self._base_user_queryset().filter(noti_estado_leido=0)
        actualizadas = qs.update(noti_estado_leido=1)
        return Response({
            'actualizadas': actualizadas,
            'status': 'Todas las notificaciones marcadas como leídas',
        }, status=status.HTTP_200_OK)

    @action(detail=False, methods=['patch', 'post'], url_path='marcar-todas-leidas')
    def marcar_todas_leidas_rest(self, request):
        return self._marcar_todas(request)

    @action(detail=False, methods=['patch', 'post'], url_path='marcar_todas_leidas')
    def marcar_todas_leidas(self, request):
        return self._marcar_todas(request)

    @action(detail=False, methods=['get'], url_path='no-leidas')
    def no_leidas(self, request):
        qs = self.get_queryset().filter(noti_estado_leido=0)
        page = self.paginate_queryset(qs)
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        serializer = self.get_serializer(qs, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def _contadores_payload(self):
        base_qs = self._base_user_queryset()
        total = base_qs.count()
        unread = base_qs.filter(noti_estado_leido=0).count()
        critical = base_qs.filter(
            Q(noti_tipo__in=['Mortalidad', 'Salud']) | Q(noti_mensaje__icontains='T=critical')
        ).count()
        return {
            'total': total,
            'unread': unread,
            'no_leidas': unread,
            'critical': critical,
            'criticas': critical,
        }

    @action(detail=False, methods=['get'], url_path='contador')
    def contador(self, request):
        return Response(self._contadores_payload(), status=status.HTTP_200_OK)

    @action(detail=False, methods=['get'], url_path='contadores')
    def contadores(self, request):
        return Response(self._contadores_payload(), status=status.HTTP_200_OK)
