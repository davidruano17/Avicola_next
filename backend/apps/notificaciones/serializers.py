from django.utils import timezone
from rest_framework import serializers
from apps.galpones.serializers import resolver_galpon, obtener_numero_galpon
from .models import Notificacion
from .services import parsear_metadata_notificacion, construir_mensaje_con_meta


class NotificacionSerializer(serializers.ModelSerializer):
    """
    Serializador completo de Notificaciones para AVISENA COL.
    Expone todos los campos de trazabilidad y UI sin filtrar metadatos crudos al usuario.
    """
    id = serializers.IntegerField(source='notificacion_id', read_only=True)
    titulo = serializers.CharField(source='noti_titulo', required=False)
    title = serializers.CharField(source='noti_titulo', required=False)
    mensaje = serializers.SerializerMethodField(read_only=True)
    description = serializers.SerializerMethodField(read_only=True)
    type = serializers.SerializerMethodField(read_only=True)
    tipo_notificacion = serializers.SerializerMethodField(read_only=True)
    modulo = serializers.SerializerMethodField(read_only=True)
    modulo_origen = serializers.SerializerMethodField(read_only=True)
    prioridad = serializers.SerializerMethodField(read_only=True)
    registro_relacionado_id = serializers.SerializerMethodField(read_only=True)
    relacionado_id = serializers.SerializerMethodField(read_only=True)
    produccion_id = serializers.SerializerMethodField(read_only=True)
    url_destino = serializers.SerializerMethodField(read_only=True)
    leida = serializers.SerializerMethodField(read_only=True)
    unread = serializers.SerializerMethodField(read_only=True)
    time = serializers.SerializerMethodField(read_only=True)
    fecha_hora = serializers.DateTimeField(source='noti_fecha_creacion', read_only=True)
    galpon = serializers.SerializerMethodField(read_only=True)
    galpon_id = serializers.IntegerField(source='galpon.galpon_id', read_only=True, allow_null=True)
    usuario_nombre = serializers.ReadOnlyField(source='usuario.usu_nombre_completo')

    class Meta:
        model = Notificacion
        fields = [
            'id',
            'notificacion_id',
            'usuario',
            'usuario_nombre',
            'titulo',
            'title',
            'noti_titulo',
            'mensaje',
            'description',
            'noti_mensaje',
            'type',
            'noti_tipo',
            'tipo_notificacion',
            'modulo',
            'modulo_origen',
            'prioridad',
            'registro_relacionado_id',
            'relacionado_id',
            'produccion_id',
            'url_destino',
            'leida',
            'unread',
            'noti_estado_leido',
            'time',
            'fecha_hora',
            'noti_fecha_creacion',
            'galpon',
            'galpon_id',
        ]
        read_only_fields = ['notificacion_id', 'usuario', 'noti_fecha_creacion']

    def _meta(self, obj):
        return parsear_metadata_notificacion(obj.noti_mensaje)

    def get_mensaje(self, obj):
        _, clean = self._meta(obj)
        return clean

    def get_description(self, obj):
        _, clean = self._meta(obj)
        return clean

    def get_type(self, obj):
        meta, _ = self._meta(obj)
        if 'T' in meta:
            return meta['T']
        if 'Type' in meta:
            return meta['Type']
        mapping = {
            'Mortalidad': 'critical',
            'Salud': 'critical',
            'Inventario': 'warning',
            'Finanzas': 'success',
            'Sistema': 'info',
        }
        return mapping.get(obj.noti_tipo, 'info')

    def get_prioridad(self, obj):
        meta, _ = self._meta(obj)
        if 'P' in meta and meta['P']:
            return meta['P']
        if 'Prioridad' in meta and meta['Prioridad']:
            return meta['Prioridad']
        t = self.get_type(obj)
        if t == 'critical':
            return 'alta'
        if t == 'warning':
            return 'media'
        return 'baja'

    def get_modulo(self, obj):
        meta, _ = self._meta(obj)
        if 'M' in meta and meta['M']:
            return meta['M']
        if 'Modulo' in meta and meta['Modulo']:
            return meta['Modulo']
        mapping = {
            'Mortalidad': 'Sanidad',
            'Salud': 'Sanidad',
            'Inventario': 'Clasificacion',
            'Finanzas': 'Finanzas',
            'Sistema': 'Sistema',
        }
        return mapping.get(obj.noti_tipo, 'Sistema')

    def get_modulo_origen(self, obj):
        return self.get_modulo(obj)

    def get_tipo_notificacion(self, obj):
        meta, _ = self._meta(obj)
        return meta.get('S') or obj.noti_tipo

    def _parse_int(self, val):
        try:
            if val is not None and str(val).strip() != '':
                return int(str(val).strip())
        except (ValueError, TypeError):
            pass
        return None

    def get_registro_relacionado_id(self, obj):
        meta, _ = self._meta(obj)
        return self._parse_int(meta.get('R') or meta.get('Relacionado'))

    def get_relacionado_id(self, obj):
        return self.get_registro_relacionado_id(obj)

    def get_produccion_id(self, obj):
        meta, _ = self._meta(obj)
        prod = self._parse_int(meta.get('PR') or meta.get('Produccion'))
        if prod is not None:
            return prod
        if self.get_modulo(obj) == 'Produccion':
            return self.get_registro_relacionado_id(obj)
        return None

    def get_url_destino(self, obj):
        modulo = self.get_modulo(obj)
        rel_id = self.get_registro_relacionado_id(obj)
        prod_id = self.get_produccion_id(obj)
        subtipo = self.get_tipo_notificacion(obj)

        if modulo == 'Produccion':
            return f"/prodfunfinal?produccion_id={rel_id}" if rel_id else "/prodfunfinal"
        if modulo == 'Clasificacion':
            if subtipo == 'clasificacion_pendiente' and prod_id:
                return f"/prodfunfinal?produccion_id={prod_id}"
            return f"/registro_clasificacion?clasificacion_id={rel_id}" if rel_id else "/registro_clasificacion"
        if modulo == 'Finanzas':
            return f"/finanzas?finanza_id={rel_id}" if rel_id else "/finanzas"
        if modulo == 'Sanidad':
            if obj.noti_tipo == 'Mortalidad':
                return "/mortalidad"
            return "/morbilidad"
        if prod_id:
            return f"/notificaciones?tab=historial&produccion_id={prod_id}"
        return "/notificaciones"

    def get_leida(self, obj):
        return obj.noti_estado_leido == 1

    def get_unread(self, obj):
        return obj.noti_estado_leido == 0

    def get_time(self, obj):
        if not obj.noti_fecha_creacion:
            return "Reciente"
        local_dt = timezone.localtime(obj.noti_fecha_creacion) if timezone.is_aware(obj.noti_fecha_creacion) else obj.noti_fecha_creacion
        return local_dt.strftime('%Y-%m-%d %H:%M')

    def get_galpon(self, obj):
        if not obj.galpon:
            return None
        return f"Galpón {obtener_numero_galpon(obj.galpon)}"

    def to_internal_value(self, data):
        data = data.copy() if hasattr(data, 'copy') else dict(data)

        if 'title' in data and 'noti_titulo' not in data:
            data['noti_titulo'] = str(data['title'])[:100]
        elif 'titulo' in data and 'noti_titulo' not in data:
            data['noti_titulo'] = str(data['titulo'])[:100]

        desc = str(data.get('description') or data.get('mensaje') or data.get('noti_mensaje') or '').strip()

        raw_type = str(data.get('type') or data.get('noti_tipo') or 'info').lower()
        if raw_type in ('critical', 'mortalidad', 'salud'):
            data['noti_tipo'] = 'Mortalidad' if raw_type != 'salud' else 'Salud'
            tipo_front = 'critical'
            prioridad = data.get('prioridad') or 'alta'
        elif raw_type in ('warning', 'inventario', 'clasificacion'):
            data['noti_tipo'] = 'Inventario'
            tipo_front = 'warning'
            prioridad = data.get('prioridad') or 'media'
        elif raw_type in ('success', 'finanzas'):
            data['noti_tipo'] = 'Finanzas'
            tipo_front = 'success'
            prioridad = data.get('prioridad') or 'media'
        else:
            data['noti_tipo'] = 'Sistema'
            tipo_front = 'info'
            prioridad = data.get('prioridad') or 'baja'

        modulo = data.get('modulo') or data.get('modulo_origen') or 'Sistema'
        relacionado_id = data.get('relacionado_id') or data.get('registro_relacionado_id')
        produccion_id = data.get('produccion_id')
        subtipo = data.get('tipo_notificacion') or ''

        data['noti_mensaje'] = construir_mensaje_con_meta(
            desc,
            tipo_front=tipo_front,
            prioridad=prioridad,
            modulo=modulo,
            subtipo=subtipo,
            relacionado_id=relacionado_id,
            produccion_id=produccion_id,
        )

        if 'unread' in data and 'noti_estado_leido' not in data:
            data['noti_estado_leido'] = 0 if data['unread'] else 1
        elif 'leida' in data and 'noti_estado_leido' not in data:
            data['noti_estado_leido'] = 1 if data['leida'] else 0

        raw_galpon = data.get('galpon') or data.get('galpon_id')
        galpon_obj = resolver_galpon(raw_galpon) if raw_galpon else None

        ret = super().to_internal_value(data)
        if galpon_obj:
            ret['galpon'] = galpon_obj
        return ret
