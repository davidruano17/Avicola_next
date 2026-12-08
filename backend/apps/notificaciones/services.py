from datetime import timedelta
from django.db import transaction
from django.utils import timezone

from apps.usuarios.models import Usuario
from .models import Notificacion


META_PREFIX = '[META:'
META_DELIM = ']::'


def parsear_metadata_notificacion(text):
    """
    Extrae metadatos empaquetados en `noti_mensaje` usando el formato
    `[META:k1=v1;k2=v2]:: Mensaje legible` (con respaldo para `[META:...] Mensaje`).
    """
    meta = {}
    if not text:
        return meta, ''
    if not text.startswith(META_PREFIX):
        return meta, text

    try:
        fin = text.find(META_DELIM)
        delim_len = len(META_DELIM)
        if fin == -1:
            fin = text.find(']')
            delim_len = 1
        if fin != -1:
            header = text[len(META_PREFIX):fin]
            clean = text[fin + delim_len:].strip()
            for part in header.split(';'):
                if '=' in part:
                    k, v = part.split('=', 1)
                    meta[k.strip()] = v.strip()
            return meta, clean
    except Exception:
        pass
    return meta, text


def construir_mensaje_con_meta(
    mensaje,
    *,
    tipo_front='info',
    prioridad='media',
    modulo='Sistema',
    subtipo='',
    relacionado_id=None,
    produccion_id=None,
):
    """
    Empaqueta metadatos compactos dentro del límite VARCHAR(255) de `noti_mensaje`
    sin truncar el encabezado de metadatos.
    """
    partes = [
        f'T={tipo_front}',
        f'P={prioridad}',
        f'M={modulo}',
    ]
    if subtipo:
        partes.append(f'S={subtipo}')
    if relacionado_id is not None:
        partes.append(f'R={relacionado_id}')
    if produccion_id is not None:
        partes.append(f'PR={produccion_id}')

    header = f"{META_PREFIX}{';'.join(partes)}{META_DELIM}"
    espacio_msg = max(0, 255 - len(header))
    cuerpo = str(mensaje or '').strip()
    if len(cuerpo) > espacio_msg:
        cuerpo = cuerpo[: max(0, espacio_msg - 3)].rstrip() + '...' if espacio_msg > 3 else cuerpo[:espacio_msg]
    return f"{header}{cuerpo}"[:255]


def obtener_destinatarios(modulo, actor=None):
    """
    Determina qué usuarios activos deben recibir la notificación según el módulo y permisos.
    - Finanzas: Administradores, Instructores y el usuario actor (si está activo).
    - Producción / Clasificación / Sanidad / Sistema: Todos los usuarios activos.
    """
    activos = Usuario.objects.filter(usu_estado=Usuario.Estado.ACTIVO).select_related('rol')
    destinatarios = {}

    for u in activos:
        if modulo == 'Finanzas' and not (u.es_instructor or (actor and u.usuario_id == getattr(actor, 'usuario_id', None))):
            continue
        destinatarios[u.usuario_id] = u

    if actor and getattr(actor, 'usuario_id', None) and getattr(actor, 'is_active', True):
        destinatarios[actor.usuario_id] = actor

    return list(destinatarios.values())


def crear_notificacion_usuario(
    *,
    usuario,
    titulo,
    mensaje,
    noti_tipo='Sistema',
    galpon=None,
    tipo_front='info',
    prioridad='media',
    modulo='Sistema',
    subtipo='',
    relacionado_id=None,
    produccion_id=None,
    ventana_dedup_segundos=5,
):
    """
    Crea una notificación persistente en MySQL para un usuario específico,
    evitando duplicados por reintentos o doble envío en una ventana corta.
    """
    if not usuario or not getattr(usuario, 'usuario_id', None):
        return None

    titulo_limpio = str(titulo or 'Notificación del sistema').strip()[:100]
    mensaje_codificado = construir_mensaje_con_meta(
        mensaje,
        tipo_front=tipo_front,
        prioridad=prioridad,
        modulo=modulo,
        subtipo=subtipo,
        relacionado_id=relacionado_id,
        produccion_id=produccion_id,
    )

    if ventana_dedup_segundos > 0:
        limite = timezone.now() - timedelta(seconds=ventana_dedup_segundos)
        duplicada = Notificacion.objects.filter(
            usuario=usuario,
            noti_titulo=titulo_limpio,
            noti_tipo=noti_tipo,
            galpon=galpon,
            noti_mensaje=mensaje_codificado,
            noti_fecha_creacion__gte=limite,
        ).exists()
        if duplicada:
            return None

    return Notificacion.objects.create(
        usuario=usuario,
        noti_titulo=titulo_limpio,
        noti_mensaje=mensaje_codificado,
        noti_tipo=noti_tipo,
        galpon=galpon,
        noti_estado_leido=0,
    )


def notificar_evento(
    *,
    actor=None,
    titulo,
    mensaje,
    noti_tipo='Sistema',
    galpon=None,
    tipo_front='info',
    prioridad='media',
    modulo='Sistema',
    subtipo='',
    relacionado_id=None,
    produccion_id=None,
    destinatarios=None,
    ventana_dedup_segundos=5,
):
    """
    Genera notificaciones en MySQL para todos los destinatarios correspondientes
    dentro de una transacción atómica.
    """
    lista_dest = destinatarios if destinatarios is not None else obtener_destinatarios(modulo, actor=actor)
    creadas = []
    with transaction.atomic():
        for dest in lista_dest:
            noti = crear_notificacion_usuario(
                usuario=dest,
                titulo=titulo,
                mensaje=mensaje,
                noti_tipo=noti_tipo,
                galpon=galpon,
                tipo_front=tipo_front,
                prioridad=prioridad,
                modulo=modulo,
                subtipo=subtipo,
                relacionado_id=relacionado_id,
                produccion_id=produccion_id,
                ventana_dedup_segundos=ventana_dedup_segundos,
            )
            if noti is not None:
                creadas.append(noti)
    return creadas
