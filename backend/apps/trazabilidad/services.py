from datetime import timedelta
from django.db import transaction
from django.utils import timezone

from apps.galpones.serializers import obtener_numero_galpon
from apps.notificaciones.services import notificar_evento
from apps.produccion.models import ProduccionHuevos, ClasificacionHuevos
from .models import EventoTrazabilidad, RelacionFinanzaProduccion


def _nombre_galpon(galpon):
    if not galpon:
        return 'Sin galpón'
    return f'Galpón {obtener_numero_galpon(galpon)}'


def _snapshot_produccion(produccion):
    return {
        'produccion_id': produccion.produccion_id,
        'fecha': str(produccion.prod_fecha_recoleccion),
        'hora': str(produccion.prod_hora_recoleccion),
        'semana_produccion': produccion.prod_semana_de_produccion,
        'jornada': produccion.prod_jornada_recoleccion,
        'huevos_buenos': produccion.prod_huevos_buenos,
        'huevos_rotos': produccion.prod_huevos_rotos,
        'huevos_descarte': produccion.prod_huevos_descarte,
        'total_huevos': (
            (produccion.prod_huevos_buenos or 0)
            + (produccion.prod_huevos_rotos or 0)
            + (produccion.prod_huevos_descarte or 0)
        ),
        'galpon_id': produccion.galpon_id,
    }


def _snapshot_clasificacion(clasificacion):
    total = (
        (clasificacion.clas_huevo_tipo_A or 0)
        + (clasificacion.clas_huevo_tipo_AA or 0)
        + (clasificacion.clas_huevo_tipo_AAA or 0)
        + (clasificacion.clas_huevo_tipo_B or 0)
        + (clasificacion.clas_huevo_tipo_C or 0)
        + (clasificacion.clas_huevo_tipo_Jumbo or 0)
    )
    return {
        'clasificacion_id': clasificacion.clasificacion_id,
        'produccion_id': clasificacion.produccion_id,
        'fecha': str(clasificacion.clas_fecha_clasificacion),
        'tipo_C': clasificacion.clas_huevo_tipo_C,
        'tipo_B': clasificacion.clas_huevo_tipo_B,
        'tipo_A': clasificacion.clas_huevo_tipo_A,
        'tipo_AA': clasificacion.clas_huevo_tipo_AA,
        'tipo_AAA': clasificacion.clas_huevo_tipo_AAA,
        'tipo_Jumbo': clasificacion.clas_huevo_tipo_Jumbo,
        'total_unidades': total,
        'panales': total // 30,
        'sobrantes': total % 30,
    }


def _snapshot_finanza(finanza):
    return {
        'finanza_id': finanza.finanzas_ud_avicola_id,
        'fecha': str(finanza.fnzs_fecha_operacion),
        'tipo_operacion': finanza.fnzs_tipo_operacion,
        'categoria': finanza.fnzs_categoria_gasto,
        'monto_total': float(finanza.fnzs_monto_total or 0),
        'estado': finanza.fnzs_estado_operacion,
        'panales_vendidos': finanza.fnzs_panales_vendidos or 0,
        'clasificacion_panal': finanza.fnzs_clasificacion_panal,
        'galpon_id': finanza.galpon_id,
    }


def registrar_evento(
    *,
    produccion=None,
    usuario,
    tipo_evento,
    modulo,
    descripcion,
    estado,
    clasificacion=None,
    finanza=None,
    galpon=None,
    relacionado_id=None,
    datos=None,
    unico_por_estado=False,
    ventana_dedup_segundos=3,
):
    """
    Registra un evento inmutable en `historico_trazabilidad` dentro de una transacción atómica,
    con protección anti-duplicados tanto para eventos únicos (creación/anulación) como para
    reintentos de red en modificaciones.
    """
    datos_limpios = datos or {}
    galpon_obj = galpon or (produccion.galpon if produccion else None)

    with transaction.atomic():
        if unico_por_estado:
            existe = EventoTrazabilidad.objects.filter(
                produccion=produccion,
                tipo_evento=tipo_evento,
                modulo=modulo,
                registro_relacionado_id=relacionado_id,
                estado=estado,
            ).exists()
            if existe:
                return None
        elif ventana_dedup_segundos > 0:
            limite = timezone.now() - timedelta(seconds=ventana_dedup_segundos)
            recientes = EventoTrazabilidad.objects.filter(
                produccion=produccion,
                tipo_evento=tipo_evento,
                modulo=modulo,
                registro_relacionado_id=relacionado_id,
                estado=estado,
                usuario=usuario,
                fecha_evento__gte=limite,
            )
            for ev in recientes:
                if ev.datos_adicionales == datos_limpios:
                    return None

        return EventoTrazabilidad.objects.create(
            produccion=produccion,
            clasificacion=clasificacion,
            finanza=finanza,
            usuario=usuario,
            galpon=galpon_obj,
            tipo_evento=tipo_evento[:80],
            modulo=modulo,
            registro_relacionado_id=relacionado_id,
            descripcion=descripcion[:500],
            estado=estado,
            datos_adicionales=datos_limpios,
        )


# =========================================================
# EVENTOS DE PRODUCCIÓN DIARIA
# =========================================================

def registrar_creacion_produccion(produccion, usuario):
    snap = _snapshot_produccion(produccion)
    galpon_txt = _nombre_galpon(produccion.galpon)
    total = snap['total_huevos']

    evento = registrar_evento(
        produccion=produccion,
        usuario=usuario,
        tipo_evento='Creación de producción',
        modulo=EventoTrazabilidad.Modulo.PRODUCCION,
        descripcion=(
            f"Producción #{produccion.produccion_id} registrada en {galpon_txt}: "
            f"{total} huevos ({produccion.prod_huevos_buenos} buenos, "
            f"{produccion.prod_huevos_rotos} rotos, {produccion.prod_huevos_descarte} descarte)."
        ),
        estado=EventoTrazabilidad.Estado.CREADO,
        galpon=produccion.galpon,
        relacionado_id=produccion.produccion_id,
        datos=snap,
        unico_por_estado=True,
    )

    if evento is not None:
        notificar_evento(
            actor=usuario,
            titulo=f"Nueva producción #{produccion.produccion_id} registrada",
            mensaje=(
                f"{galpon_txt}: {total} huevos recolectados "
                f"({produccion.prod_huevos_buenos} buenos) por {usuario.usu_nombre_completo}."
            ),
            noti_tipo='Sistema',
            galpon=produccion.galpon,
            tipo_front='info',
            prioridad='media',
            modulo='Produccion',
            subtipo='produccion_creada',
            relacionado_id=produccion.produccion_id,
            produccion_id=produccion.produccion_id,
        )

        if (produccion.prod_huevos_buenos or 0) > 0:
            notificar_evento(
                actor=usuario,
                titulo=f"Producción #{produccion.produccion_id} pendiente de clasificación",
                mensaje=(
                    f"{galpon_txt}: {produccion.prod_huevos_buenos} huevos buenos esperan clasificación."
                ),
                noti_tipo='Inventario',
                galpon=produccion.galpon,
                tipo_front='warning',
                prioridad='media',
                modulo='Clasificacion',
                subtipo='clasificacion_pendiente',
                relacionado_id=produccion.produccion_id,
                produccion_id=produccion.produccion_id,
            )

    return evento


def registrar_modificacion_produccion(produccion, usuario, antes):
    despues = _snapshot_produccion(produccion)
    galpon_txt = _nombre_galpon(produccion.galpon)

    evento = registrar_evento(
        produccion=produccion,
        usuario=usuario,
        tipo_evento='Modificación de producción',
        modulo=EventoTrazabilidad.Modulo.PRODUCCION,
        descripcion=(
            f"Producción #{produccion.produccion_id} modificada en {galpon_txt} "
            f"por {usuario.usu_nombre_completo}. Total actual: {despues['total_huevos']} huevos."
        ),
        estado=EventoTrazabilidad.Estado.MODIFICADO,
        galpon=produccion.galpon,
        relacionado_id=produccion.produccion_id,
        datos={'antes': antes, 'despues': despues},
        unico_por_estado=False,
    )

    if evento is not None:
        notificar_evento(
            actor=usuario,
            titulo=f"Producción #{produccion.produccion_id} modificada",
            mensaje=(
                f"{galpon_txt}: actualizada por {usuario.usu_nombre_completo} "
                f"({despues['huevos_buenos']} huevos buenos, total {despues['total_huevos']})."
            ),
            noti_tipo='Sistema',
            galpon=produccion.galpon,
            tipo_front='info',
            prioridad='media',
            modulo='Produccion',
            subtipo='produccion_modificada',
            relacionado_id=produccion.produccion_id,
            produccion_id=produccion.produccion_id,
        )

    return evento


def registrar_anulacion_produccion(produccion, usuario):
    snap = _snapshot_produccion(produccion)
    galpon_txt = _nombre_galpon(produccion.galpon)

    evento = registrar_evento(
        produccion=produccion,
        usuario=usuario,
        tipo_evento='Anulación de producción',
        modulo=EventoTrazabilidad.Modulo.PRODUCCION,
        descripcion=(
            f"Producción #{produccion.produccion_id} anulada en {galpon_txt} "
            f"por {usuario.usu_nombre_completo}. Registro original conservado."
        ),
        estado=EventoTrazabilidad.Estado.ANULADO,
        galpon=produccion.galpon,
        relacionado_id=produccion.produccion_id,
        datos={'registro_anulado': snap, 'anulado_por': usuario.usu_nombre_completo},
        unico_por_estado=True,
    )

    if evento is not None:
        notificar_evento(
            actor=usuario,
            titulo=f"Producción #{produccion.produccion_id} anulada",
            mensaje=(
                f"{galpon_txt}: producción anulada por {usuario.usu_nombre_completo}."
            ),
            noti_tipo='Sistema',
            galpon=produccion.galpon,
            tipo_front='warning',
            prioridad='alta',
            modulo='Produccion',
            subtipo='produccion_anulada',
            relacionado_id=produccion.produccion_id,
            produccion_id=produccion.produccion_id,
        )

    return evento


# =========================================================
# EVENTOS DE CLASIFICACIÓN DE HUEVOS
# =========================================================

def registrar_creacion_clasificacion(clasificacion, usuario):
    snap = _snapshot_clasificacion(clasificacion)
    galpon_txt = _nombre_galpon(clasificacion.galpon)
    prod = clasificacion.produccion
    total_clas = snap['total_unidades']

    evento = registrar_evento(
        produccion=prod,
        clasificacion=clasificacion,
        usuario=usuario,
        tipo_evento='Clasificación completada',
        modulo=EventoTrazabilidad.Modulo.CLASIFICACION,
        descripcion=(
            f"Clasificación #{clasificacion.clasificacion_id} completada en {galpon_txt}: "
            f"{total_clas} huevos ({snap['panales']} panales, {snap['sobrantes']} sobrantes)."
        ),
        estado=EventoTrazabilidad.Estado.COMPLETADO,
        galpon=clasificacion.galpon,
        relacionado_id=clasificacion.clasificacion_id,
        datos=snap,
        unico_por_estado=True,
    )

    if evento is not None:
        notificar_evento(
            actor=usuario,
            titulo=f"Clasificación #{clasificacion.clasificacion_id} completada",
            mensaje=(
                f"{galpon_txt}: {total_clas} huevos ({snap['panales']} panales) "
                f"clasificados por {usuario.usu_nombre_completo}."
            ),
            noti_tipo='Inventario',
            galpon=clasificacion.galpon,
            tipo_front='success',
            prioridad='media',
            modulo='Clasificacion',
            subtipo='clasificacion_completada',
            relacionado_id=clasificacion.clasificacion_id,
            produccion_id=prod.produccion_id if prod else None,
        )

        # Verificación automática de inconsistencia entre huevos buenos y clasificados
        if prod and total_clas != (prod.prod_huevos_buenos or 0):
            notificar_evento(
                actor=usuario,
                titulo=f"Alerta de inconsistencia en clasificación #{clasificacion.clasificacion_id}",
                mensaje=(
                    f"Producción #{prod.produccion_id} reportó {prod.prod_huevos_buenos} huevos buenos "
                    f"pero se clasificaron {total_clas}."
                ),
                noti_tipo='Sistema',
                galpon=clasificacion.galpon,
                tipo_front='critical',
                prioridad='alta',
                modulo='Sistema',
                subtipo='inconsistencia_clasificacion',
                relacionado_id=clasificacion.clasificacion_id,
                produccion_id=prod.produccion_id,
            )

    return evento


def registrar_modificacion_clasificacion(clasificacion, usuario, antes):
    despues = _snapshot_clasificacion(clasificacion)
    galpon_txt = _nombre_galpon(clasificacion.galpon)
    prod = clasificacion.produccion

    evento = registrar_evento(
        produccion=prod,
        clasificacion=clasificacion,
        usuario=usuario,
        tipo_evento='Modificación de clasificación',
        modulo=EventoTrazabilidad.Modulo.CLASIFICACION,
        descripcion=(
            f"Clasificación #{clasificacion.clasificacion_id} modificada en {galpon_txt} "
            f"por {usuario.usu_nombre_completo}. Total: {despues['total_unidades']} huevos."
        ),
        estado=EventoTrazabilidad.Estado.MODIFICADO,
        galpon=clasificacion.galpon,
        relacionado_id=clasificacion.clasificacion_id,
        datos={'antes': antes, 'despues': despues},
        unico_por_estado=False,
    )

    if evento is not None:
        notificar_evento(
            actor=usuario,
            titulo=f"Clasificación #{clasificacion.clasificacion_id} modificada",
            mensaje=(
                f"{galpon_txt}: clasificación actualizada por {usuario.usu_nombre_completo} "
                f"({despues['total_unidades']} huevos)."
            ),
            noti_tipo='Inventario',
            galpon=clasificacion.galpon,
            tipo_front='warning',
            prioridad='media',
            modulo='Clasificacion',
            subtipo='clasificacion_modificada',
            relacionado_id=clasificacion.clasificacion_id,
            produccion_id=prod.produccion_id if prod else None,
        )

    return evento


def registrar_anulacion_clasificacion(clasificacion, usuario):
    snap = _snapshot_clasificacion(clasificacion)
    galpon_txt = _nombre_galpon(clasificacion.galpon)
    prod = clasificacion.produccion

    evento = registrar_evento(
        produccion=prod,
        clasificacion=clasificacion,
        usuario=usuario,
        tipo_evento='Anulación de clasificación',
        modulo=EventoTrazabilidad.Modulo.CLASIFICACION,
        descripcion=(
            f"Clasificación #{clasificacion.clasificacion_id} anulada en {galpon_txt} "
            f"por {usuario.usu_nombre_completo}. Registro original conservado."
        ),
        estado=EventoTrazabilidad.Estado.ANULADO,
        galpon=clasificacion.galpon,
        relacionado_id=clasificacion.clasificacion_id,
        datos={'registro_anulado': snap, 'anulado_por': usuario.usu_nombre_completo},
        unico_por_estado=True,
    )

    if evento is not None:
        notificar_evento(
            actor=usuario,
            titulo=f"Clasificación #{clasificacion.clasificacion_id} anulada",
            mensaje=(
                f"{galpon_txt}: clasificación anulada por {usuario.usu_nombre_completo}."
            ),
            noti_tipo='Inventario',
            galpon=clasificacion.galpon,
            tipo_front='warning',
            prioridad='alta',
            modulo='Clasificacion',
            subtipo='clasificacion_anulada',
            relacionado_id=clasificacion.clasificacion_id,
            produccion_id=prod.produccion_id if prod else None,
        )

    return evento


# =========================================================
# EVENTOS DE FINANZAS Y VÍNCULO CON PRODUCCIÓN
# =========================================================

def _resolver_vinculo_finanza(finanza, produccion_id=None, clasificacion_id=None):
    """
    Resuelve o recupera la Producción y Clasificación vinculadas a una operación financiera.
    """
    prod_obj = None
    clas_obj = None

    if clasificacion_id:
        clas_obj = ClasificacionHuevos.objects.select_related('produccion').filter(
            clasificacion_id=clasificacion_id
        ).first()
        if clas_obj and clas_obj.produccion:
            prod_obj = clas_obj.produccion

    if produccion_id and not prod_obj:
        prod_obj = ProduccionHuevos.objects.filter(produccion_id=produccion_id).first()

    if not prod_obj and not clas_obj:
        rel = RelacionFinanzaProduccion.objects.select_related('produccion', 'clasificacion').filter(
            finanza=finanza
        ).first()
        if rel:
            prod_obj = rel.produccion
            clas_obj = rel.clasificacion

    if prod_obj or clas_obj:
        RelacionFinanzaProduccion.objects.update_or_create(
            finanza=finanza,
            defaults={'produccion': prod_obj, 'clasificacion': clas_obj},
        )

    return prod_obj, clas_obj


def registrar_creacion_finanza(finanza, usuario, *, produccion_id=None, clasificacion_id=None):
    prod_obj, clas_obj = _resolver_vinculo_finanza(
        finanza, produccion_id=produccion_id, clasificacion_id=clasificacion_id
    )
    snap = _snapshot_finanza(finanza)
    galpon_txt = _nombre_galpon(finanza.galpon)
    monto_fmt = f"${int(round(float(finanza.fnzs_monto_total or 0))):,}".replace(',', '.')

    es_ingreso = finanza.fnzs_tipo_operacion == 'Ingreso'
    es_venta = es_ingreso and (
        finanza.fnzs_categoria_gasto == 'Ventas'
        or 'venta' in (finanza.fnzs_concepto_operacion or '').lower()
    )

    if es_venta:
        tipo_ev = 'Registro de venta relacionada con producción' if prod_obj else 'Registro de venta'
        titulo_noti = f"Nueva venta registrada ({monto_fmt})"
        subtipo_noti = 'venta_registrada'
        desc = (
            f"Venta #{finanza.finanzas_ud_avicola_id} registrada en {galpon_txt} "
            f"por {monto_fmt} ({finanza.fnzs_panales_vendidos or 0} panales)."
        )
    elif es_ingreso:
        tipo_ev = 'Registro de ingreso relacionado' if prod_obj else 'Registro de ingreso'
        titulo_noti = f"Nuevo ingreso registrado ({monto_fmt})"
        subtipo_noti = 'ingreso_registrado'
        desc = f"Ingreso #{finanza.finanzas_ud_avicola_id} registrado en {galpon_txt} por {monto_fmt}."
    else:
        tipo_ev = 'Registro de gasto operativo'
        titulo_noti = f"Nuevo gasto registrado ({monto_fmt})"
        subtipo_noti = 'gasto_registrado'
        desc = f"Gasto #{finanza.finanzas_ud_avicola_id} ({finanza.fnzs_categoria_gasto or 'Otro'}) en {galpon_txt} por {monto_fmt}."

    estado_ev = (
        EventoTrazabilidad.Estado.COMPLETADO
        if finanza.fnzs_estado_operacion == 'Completado'
        else EventoTrazabilidad.Estado.CREADO
    )

    evento = registrar_evento(
        produccion=prod_obj,
        clasificacion=clas_obj,
        finanza=finanza,
        usuario=usuario,
        tipo_evento=tipo_ev,
        modulo=EventoTrazabilidad.Modulo.FINANZAS,
        descripcion=desc,
        estado=estado_ev,
        galpon=finanza.galpon,
        relacionado_id=finanza.finanzas_ud_avicola_id,
        datos=snap,
        unico_por_estado=True,
    )

    if evento is not None:
        notificar_evento(
            actor=usuario,
            titulo=titulo_noti,
            mensaje=f"{desc} Registrado por {usuario.usu_nombre_completo}.",
            noti_tipo='Finanzas',
            galpon=finanza.galpon,
            tipo_front='success' if es_ingreso else 'info',
            prioridad='media',
            modulo='Finanzas',
            subtipo=subtipo_noti,
            relacionado_id=finanza.finanzas_ud_avicola_id,
            produccion_id=prod_obj.produccion_id if prod_obj else None,
        )

        # Alerta de inconsistencia financiera (e.g., venta sin monto o monto negativo)
        if float(finanza.fnzs_monto_total or 0) <= 0 or (
            es_venta and (finanza.fnzs_panales_vendidos or 0) > 0 and float(finanza.fnzs_monto_total or 0) <= 0
        ):
            notificar_evento(
                actor=usuario,
                titulo=f"Alerta de inconsistencia financiera #{finanza.finanzas_ud_avicola_id}",
                mensaje=f"Movimiento en {galpon_txt} registrado con monto inválido ({monto_fmt}).",
                noti_tipo='Sistema',
                galpon=finanza.galpon,
                tipo_front='critical',
                prioridad='alta',
                modulo='Sistema',
                subtipo='inconsistencia_financiera',
                relacionado_id=finanza.finanzas_ud_avicola_id,
                produccion_id=prod_obj.produccion_id if prod_obj else None,
            )

    return evento


def registrar_modificacion_finanza(finanza, usuario, antes, *, produccion_id=None, clasificacion_id=None):
    prod_obj, clas_obj = _resolver_vinculo_finanza(
        finanza, produccion_id=produccion_id, clasificacion_id=clasificacion_id
    )
    despues = _snapshot_finanza(finanza)
    galpon_txt = _nombre_galpon(finanza.galpon)
    monto_fmt = f"${int(round(float(finanza.fnzs_monto_total or 0))):,}".replace(',', '.')

    evento = registrar_evento(
        produccion=prod_obj,
        clasificacion=clas_obj,
        finanza=finanza,
        usuario=usuario,
        tipo_evento='Modificación de movimiento financiero',
        modulo=EventoTrazabilidad.Modulo.FINANZAS,
        descripcion=(
            f"Movimiento financiero #{finanza.finanzas_ud_avicola_id} modificado en {galpon_txt} "
            f"por {usuario.usu_nombre_completo}. Monto actual: {monto_fmt}."
        ),
        estado=EventoTrazabilidad.Estado.MODIFICADO,
        galpon=finanza.galpon,
        relacionado_id=finanza.finanzas_ud_avicola_id,
        datos={'antes': antes, 'despues': despues},
        unico_por_estado=False,
    )

    if evento is not None:
        notificar_evento(
            actor=usuario,
            titulo=f"Movimiento financiero #{finanza.finanzas_ud_avicola_id} modificado",
            mensaje=(
                f"{galpon_txt}: actualizado por {usuario.usu_nombre_completo}. Nuevo monto: {monto_fmt}."
            ),
            noti_tipo='Finanzas',
            galpon=finanza.galpon,
            tipo_front='warning',
            prioridad='media',
            modulo='Finanzas',
            subtipo='finanza_modificada',
            relacionado_id=finanza.finanzas_ud_avicola_id,
            produccion_id=prod_obj.produccion_id if prod_obj else None,
        )

    return evento


def registrar_anulacion_finanza(finanza, usuario):
    prod_obj, clas_obj = _resolver_vinculo_finanza(finanza)
    snap = _snapshot_finanza(finanza)
    galpon_txt = _nombre_galpon(finanza.galpon)
    monto_fmt = f"${int(round(float(finanza.fnzs_monto_total or 0))):,}".replace(',', '.')

    evento = registrar_evento(
        produccion=prod_obj,
        clasificacion=clas_obj,
        finanza=finanza,
        usuario=usuario,
        tipo_evento='Anulación de operación financiera',
        modulo=EventoTrazabilidad.Modulo.FINANZAS,
        descripcion=(
            f"Operación financiera #{finanza.finanzas_ud_avicola_id} ({monto_fmt}) anulada "
            f"en {galpon_txt} por {usuario.usu_nombre_completo}."
        ),
        estado=EventoTrazabilidad.Estado.ANULADO,
        galpon=finanza.galpon,
        relacionado_id=finanza.finanzas_ud_avicola_id,
        datos={'registro_anulado': snap, 'anulado_por': usuario.usu_nombre_completo},
        unico_por_estado=True,
    )

    if evento is not None:
        notificar_evento(
            actor=usuario,
            titulo=f"Operación financiera #{finanza.finanzas_ud_avicola_id} anulada",
            mensaje=(
                f"{galpon_txt}: operación de {monto_fmt} anulada por {usuario.usu_nombre_completo}."
            ),
            noti_tipo='Finanzas',
            galpon=finanza.galpon,
            tipo_front='warning',
            prioridad='alta',
            modulo='Finanzas',
            subtipo='finanza_anulada',
            relacionado_id=finanza.finanzas_ud_avicola_id,
            produccion_id=prod_obj.produccion_id if prod_obj else None,
        )

    return evento
