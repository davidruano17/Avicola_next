from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.db import transaction
from django.db.models import Q
from apps.usuarios.permissions import IsInstructorOrReadOnly
from rest_framework.exceptions import ValidationError

from apps.galpones.models import Galpon
from apps.galpones.serializers import obtener_numero_galpon
from apps.notificaciones.services import notificar_evento
from .models import MortalidadAves, MorbilidadAves, TratamientoAves
from .serializers import (
    MortalidadAvesSerializer,
    MorbilidadAvesSerializer,
    TratamientoAvesSerializer
)

class MortalidadAvesViewSet(viewsets.ModelViewSet):
    """
    CRUD del módulo Mortalidad de Aves:
    - Inyecta automáticamente usuario=request.user en creación.
    - REGLA CRÍTICA DE NEGOCIO: Descuento atómico de aves vivas en el Galpón/Lote
      (galp_numero_aves = galp_numero_aves - mort_cantidad_aves).
    - Ajuste automático al editar cantidad o eliminar registro.
    """
    queryset = MortalidadAves.objects.select_related('galpon', 'usuario').all().order_by('-mort_fecha', '-mortalidad_id')
    serializer_class = MortalidadAvesSerializer
    permission_classes = [IsInstructorOrReadOnly]

    def get_queryset(self):
        qs = super().get_queryset()
        galpon = self.request.query_params.get('galpon') or self.request.query_params.get('galpon_id')
        fecha = self.request.query_params.get('fecha')
        causa = self.request.query_params.get('causa')

        if galpon:
            try:
                gid = int(galpon.replace('Galpón', '').replace('Galpon', '').strip())
                qs = qs.filter(Q(galpon__galp_numero_galpon=gid) | Q(galpon_id=gid))
            except (ValueError, TypeError):
                pass

        if fecha:
            qs = qs.filter(mort_fecha=fecha)
        if causa:
            qs = qs.filter(mort_causa_muerte__icontains=causa)

        return qs

    def perform_create(self, serializer):
        with transaction.atomic():
            galpon = serializer.validated_data.get('galpon')
            bajas = int(serializer.validated_data.get('mort_cantidad_aves') or 0)
            galpon_bloqueado = Galpon.objects.select_for_update().get(galpon_id=galpon.galpon_id)
            aves_actuales = galpon_bloqueado.galp_numero_aves or 0
            if bajas > aves_actuales:
                raise ValidationError({'cantidad': 'La cantidad de bajas supera las aves disponibles en el galpón.'})

            instance = serializer.save(usuario=self.request.user)
            galpon_bloqueado.galp_numero_aves = aves_actuales - bajas
            galpon_bloqueado.save(update_fields=['galp_numero_aves'])

            num_galpon = obtener_numero_galpon(galpon_bloqueado)
            pct = (bajas / aves_actuales * 100) if aves_actuales > 0 else 0
            es_critica = pct >= 2.0 or bajas >= 10
            notificar_evento(
                actor=self.request.user,
                titulo=f"{'Alta mortalidad' if es_critica else 'Mortalidad registrada'}: Galpón {num_galpon}",
                mensaje=f"{bajas} bajas registradas ({pct:.1f}% del lote). Causa: {instance.mort_causa_muerte}.",
                noti_tipo='Mortalidad',
                galpon=galpon_bloqueado,
                tipo_front='critical' if es_critica else 'warning',
                prioridad='alta' if es_critica else 'media',
                modulo='Sanidad',
                subtipo='mortalidad_registrada',
                relacionado_id=instance.mortalidad_id,
            )

    def perform_update(self, serializer):
        with transaction.atomic():
            old_instance = self.get_object()
            old_qty = old_instance.mort_cantidad_aves or 0
            old_gid = old_instance.galpon_id
            new_galpon = serializer.validated_data.get('galpon', old_instance.galpon)
            new_gid = new_galpon.galpon_id
            new_qty = int(serializer.validated_data.get('mort_cantidad_aves', old_qty) or 0)
            galpones_bloqueados = {
                item.galpon_id: item
                for item in Galpon.objects.select_for_update().filter(
                    galpon_id__in=sorted({old_gid, new_gid})
                ).order_by('galpon_id')
            }
            galpon_nuevo = galpones_bloqueados.get(new_gid)
            if not galpon_nuevo:
                raise ValidationError({'galpon': 'El galpón indicado no existe.'})

            if old_gid == new_gid:
                aves_restituidas = (galpon_nuevo.galp_numero_aves or 0) + old_qty
                if new_qty > aves_restituidas:
                    raise ValidationError({'cantidad': 'La cantidad de bajas supera las aves disponibles en el galpón.'})
                galpon_nuevo.galp_numero_aves = aves_restituidas - new_qty
            else:
                galpon_anterior = galpones_bloqueados.get(old_gid)
                aves_disponibles_nuevas = galpon_nuevo.galp_numero_aves or 0
                if new_qty > aves_disponibles_nuevas:
                    raise ValidationError({'cantidad': 'La cantidad de bajas supera las aves disponibles en el galpón.'})
                if galpon_anterior:
                    galpon_anterior.galp_numero_aves = (galpon_anterior.galp_numero_aves or 0) + old_qty
                    galpon_anterior.save(update_fields=['galp_numero_aves'])
                galpon_nuevo.galp_numero_aves = aves_disponibles_nuevas - new_qty

            serializer.save()
            galpon_nuevo.save(update_fields=['galp_numero_aves'])

    def perform_destroy(self, instance):
        with transaction.atomic():
            gid = instance.galpon_id
            bajas = instance.mort_cantidad_aves or 0
            if gid:
                try:
                    galpon = Galpon.objects.select_for_update().get(galpon_id=gid)
                    galpon.galp_numero_aves = (galpon.galp_numero_aves or 0) + bajas
                    galpon.save(update_fields=['galp_numero_aves'])
                except Galpon.DoesNotExist:
                    pass
            instance.delete()


class MorbilidadAvesViewSet(viewsets.ModelViewSet):
    """
    CRUD del módulo Morbilidad de Aves:
    - Filtros por galpón, grado de afectación ('Leve', 'Moderado', 'Crítico') y fecha.
    - Inyecta automáticamente usuario=request.user en creación.
    """
    queryset = MorbilidadAves.objects.select_related('galpon', 'usuario').all().order_by('-morb_fecha_reporte', '-morbilidad_id')
    serializer_class = MorbilidadAvesSerializer
    permission_classes = [IsInstructorOrReadOnly]

    def get_queryset(self):
        qs = super().get_queryset()
        galpon = self.request.query_params.get('galpon') or self.request.query_params.get('galpon_id')
        afectacion = self.request.query_params.get('afectacion') or self.request.query_params.get('grado')
        fecha = self.request.query_params.get('fecha')

        if galpon:
            try:
                gid = int(galpon.replace('Galpón', '').replace('Galpon', '').strip())
                qs = qs.filter(Q(galpon__galp_numero_galpon=gid) | Q(galpon_id=gid))
            except (ValueError, TypeError):
                pass

        if afectacion:
            raw = afectacion.strip().lower()
            if 'leve' in raw or 'bajo' in raw:
                qs = qs.filter(morb_grado_afectacion__in=['Leve', 'Bajo'])
            elif 'crit' in raw or 'crít' in raw or 'alto' in raw:
                qs = qs.filter(morb_grado_afectacion__in=['Critico', 'Alto'])
            else:
                qs = qs.filter(morb_grado_afectacion__in=['Moderado', 'Medio'])

        if fecha:
            qs = qs.filter(morb_fecha_reporte=fecha)

        return qs

    def perform_create(self, serializer):
        instance = serializer.save(usuario=self.request.user)
        num_galpon = obtener_numero_galpon(instance.galpon) if instance.galpon else 1
        grado = (instance.morb_grado_afectacion or '').lower()
        es_critica = 'crit' in grado or 'alto' in grado
        notificar_evento(
            actor=self.request.user,
            titulo=f"{'Alerta sanitaria crítica' if es_critica else 'Morbilidad reportada'}: Galpón {num_galpon}",
            mensaje=f"{instance.morb_cant_aves_afectadas} aves afectadas ({instance.morb_grado_afectacion}). Síntomas: {instance.morb_sintomas}.",
            noti_tipo='Salud',
            galpon=instance.galpon,
            tipo_front='critical' if es_critica else 'warning',
            prioridad='alta' if es_critica else 'media',
            modulo='Sanidad',
            subtipo='morbilidad_reportada',
            relacionado_id=instance.morbilidad_id,
        )


class TratamientoAvesViewSet(viewsets.ModelViewSet):
    """
    CRUD del módulo Tratamientos de Aves:
    - Tratamientos autónomos (morbilidad opcional).
    - Acción /completar/ para cambiar estado a 'Completado'.
    - Inyecta automáticamente usuario=request.user en creación.
    """
    queryset = TratamientoAves.objects.select_related('galpon', 'usuario', 'morbilidad').all().order_by('-trat_fecha_tratamiento', '-tratamiento_id')
    serializer_class = TratamientoAvesSerializer
    permission_classes = [IsInstructorOrReadOnly]

    def get_queryset(self):
        qs = super().get_queryset()
        galpon = self.request.query_params.get('galpon') or self.request.query_params.get('galpon_id')
        fecha = self.request.query_params.get('fecha')
        estado = self.request.query_params.get('estado')

        if galpon:
            try:
                gid = int(galpon.replace('Galpón', '').replace('Galpon', '').strip())
                qs = qs.filter(Q(galpon__galp_numero_galpon=gid) | Q(galpon_id=gid))
            except (ValueError, TypeError):
                pass

        if fecha:
            qs = qs.filter(trat_fecha_tratamiento=fecha)

        if estado:
            qs = qs.filter(trat_observaciones__icontains=f"Estado={estado}")

        return qs

    def perform_create(self, serializer):
        instance = serializer.save(usuario=self.request.user)
        num_galpon = obtener_numero_galpon(instance.galpon) if instance.galpon else 1
        grado = (instance.morb_grado_afectacion or '').lower()
        es_critica = 'crit' in grado or 'alto' in grado
        notificar_evento(
            actor=self.request.user,
            titulo=f"{'Alerta sanitaria crítica' if es_critica else 'Morbilidad reportada'}: Galpón {num_galpon}",
            mensaje=f"{instance.morb_cant_aves_afectadas} aves afectadas ({instance.morb_grado_afectacion}). Síntomas: {instance.morb_sintomas}.",
            noti_tipo='Salud',
            galpon=instance.galpon,
            tipo_front='critical' if es_critica else 'warning',
            prioridad='alta' if es_critica else 'media',
            modulo='Sanidad',
            subtipo='morbilidad_reportada',
            relacionado_id=instance.morbilidad_id,
        )

    @action(detail=True, methods=['post'])
    def completar(self, request, pk=None):
        """
        Marca un tratamiento como 'Completado'.
        """
        tratamiento = self.get_object()
        obs = tratamiento.trat_observaciones or ""
        if '[META:' in obs and ']' in obs:
            fin = obs.find(']')
            clean_obs = obs[fin + 1:].strip()
            tratamiento.trat_observaciones = f"[META:Estado=Completado] {clean_obs}".strip()[:100]
        else:
            tratamiento.trat_observaciones = f"[META:Estado=Completado] {obs}".strip()[:100]

        tratamiento.save(update_fields=['trat_observaciones'])
        serializer = self.get_serializer(tratamiento)
        return Response(serializer.data, status=status.HTTP_200_OK)
