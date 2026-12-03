# Modelo de datos conceptual (MER)

Las relaciones siguientes se derivan de las relaciones ORM declaradas en los modelos Django. Representan el modelo lógico observado; no reemplazan el diagrama físico de la base MySQL/MariaDB.

## Entidades y relaciones

- Un **rol** se relaciona con varios **usuarios**.
- Un **usuario** y un **galpón** se asocian a registros de producción, clasificación, alimentación, mortalidad, morbilidad, tratamientos y finanzas.
- Una **producción** puede tener una clasificación asociada; el código declara una relación uno a uno opcional.
- Un **tratamiento** puede referenciar una morbilidad; una morbilidad puede relacionarse con varios tratamientos.
- Un **galpón** puede asociarse a varias notificaciones; cada notificación referencia un usuario.

```text
ROL 1 ─── N USUARIO
USUARIO 1 ─── N PRODUCCION_HUEVOS N ─── 1 GALPON
USUARIO 1 ─── N CLASIFICACION_HUEVOS N ─── 1 GALPON
PRODUCCION_HUEVOS 1 ─── 0..1 CLASIFICACION_HUEVOS
USUARIO 1 ─── N ALIMENTACION_AVES N ─── 1 GALPON
USUARIO 1 ─── N MORTALIDAD_AVES N ─── 1 GALPON
USUARIO 1 ─── N MORBILIDAD_AVES N ─── 1 GALPON
MORBILIDAD_AVES 1 ─── N TRATAMIENTO_AVES N ─── 1 GALPON
USUARIO 1 ─── N TRATAMIENTO_AVES
USUARIO 1 ─── N FINANZAS_UD_AVICOLA N ─── 1 GALPON
USUARIO 1 ─── N NOTIFICACIONES; GALPON 0..1 ─── N NOTIFICACIONES
```

No se observa una entidad `Lote` en los modelos Django inspeccionados; no asumir que lote y galpón son equivalentes. Validar el concepto y las relaciones con el dueño funcional.

## Integridad de negocio a validar

- Conteos de aves y huevos no negativos.
- Relaciones hacia galpones y usuarios existentes y autorizados.
- Clasificación conciliada con producción, sin doble conteo de huevos rotos/descarte.
- Reglas de actualización de aves vivas ante creación, edición o eliminación de mortalidad.
- Unidades, fechas y denominadores consistentes al calcular indicadores.

<div style="min-height: 220px; border: 1px dashed #888; padding: 1rem; text-align: center;">
<p><strong>ESPACIO PARA EVIDENCIA EVD-03</strong></p>
<p>Insertar el MER conceptual aprobado y legible. Identificar cardinalidades y supuestos funcionales.</p>
<p><br><br><br></p>
</div>
