# Respaldos y recuperación

## Estado y política

No se encontró una política de backup/restore configurada ni una restauración probada. El responsable de base de datos debe aprobar periodicidad, retención, cifrado, ubicación independiente, control de acceso, RPO/RTO y calendario de pruebas.

## Ejemplos de respaldo lógico MySQL

Ejecutar desde `cmd.exe`, reemplazando los nombres de ejemplo. `-p` solicita la contraseña de forma interactiva:

```cmd
mysqldump --single-transaction --routines --triggers -u USUARIO -p BASE_DATOS > copia_avisena.sql
```

Restaurar primero en una base aislada:

```cmd
mysql -u USUARIO -p BASE_PRUEBA < copia_avisena.sql
```

No pasar contraseñas como argumento ni guardar copias sin cifrado/control de acceso. Validar comandos con la versión del motor y el volumen real antes de adoptarlos.

## Procedimiento de recuperación

1. Declarar el incidente, registrar hora y responsable, contener el riesgo y detener escrituras si procede.
2. Seleccionar una copia verificada y confirmar integridad y fecha.
3. Restaurar en un entorno aislado; no sobrescribir producción como primer paso.
4. Validar tablas, relaciones y muestras con responsables funcionales.
5. Aprobar la recuperación, restaurar según el plan y verificar API e interfaz.
6. Registrar pérdida estimada, duración, causa y medidas preventivas.

Probar periódicamente la restauración. La existencia de un archivo de backup no demuestra que sea recuperable.

<div style="min-height: 200px; border: 1px dashed #888; padding: 1rem; text-align: center;">
<p><strong>ESPACIO PARA EVIDENCIA EVD-10</strong></p>
<p>Insertar evidencia de restauración de prueba satisfactoria en entorno aislado, sin datos personales.</p>
<p><br><br><br></p>
</div>
