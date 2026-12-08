from django.utils import timezone
from rest_framework import serializers
from apps.galpones.serializers import obtener_numero_galpon
from .models import EventoTrazabilidad


class EventoTrazabilidadSerializer(serializers.ModelSerializer):
    id = serializers.IntegerField(source='evento_id', read_only=True)
    produccion_id = serializers.IntegerField(read_only=True, allow_null=True)
    clasificacion_id = serializers.IntegerField(read_only=True, allow_null=True)
    finanza_id = serializers.IntegerField(read_only=True, allow_null=True)
    usuario_nombre = serializers.CharField(source='usuario.usu_nombre_completo', read_only=True)
    galpon = serializers.SerializerMethodField()
    fecha_formateada = serializers.SerializerMethodField()

    class Meta:
        model = EventoTrazabilidad
        fields = [
            'id',
            'evento_id',
            'produccion_id',
            'clasificacion',
            'clasificacion_id',
            'finanza',
            'finanza_id',
            'tipo_evento',
            'modulo',
            'registro_relacionado_id',
            'descripcion',
            'estado',
            'datos_adicionales',
            'fecha_evento',
            'fecha_formateada',
            'usuario',
            'usuario_nombre',
            'galpon',
            'galpon_id',
        ]
        read_only_fields = fields

    def get_galpon(self, obj):
        if not obj.galpon:
            return None
        return f'Galpón {obtener_numero_galpon(obj.galpon)}'

    def get_fecha_formateada(self, obj):
        if not obj.fecha_evento:
            return ''
        dt = timezone.localtime(obj.fecha_evento) if timezone.is_aware(obj.fecha_evento) else obj.fecha_evento
        return dt.strftime('%Y-%m-%d %H:%M:%S')
