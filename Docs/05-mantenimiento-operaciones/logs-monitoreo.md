# Logs y monitoreo

## Estado observado

La configuración revisada no declara logging centralizado, métricas, alertas ni una ruta de health check. Django conserva su configuración predeterminada de logging; el frontend y la ruta de chat emiten algunos mensajes a consola. Esto no sustituye la observabilidad productiva.

## Recomendaciones operativas

- Registrar fecha/hora, componente, nivel, ruta, código HTTP e identificador de solicitud.
- Usar niveles `DEBUG`, `INFO`, `WARNING`, `ERROR` y `CRITICAL` de forma consistente.
- Excluir contraseñas, JWT, claves, datos personales y cuerpos sensibles.
- Definir retención, rotación, acceso y almacenamiento protegido.
- Monitorear disponibilidad del frontend/API, base de datos, correo y Ollama si se usa.
- Configurar alertas, responsable, escalamiento y procedimiento de incidente.
- Crear health check que compruebe dependencias sin revelar configuración interna.

| Señal | Fuente actual | Acción |
|---|---|---|
| Error API | Log del proceso Django según el entorno. | Revisar hora, ruta y código; correlacionar sin divulgar secretos. |
| Error del asistente | Consola de Next.js y estado de Ollama. | Confirmar conectividad y disponibilidad del modelo. |
| Cola offline | Almacenamiento local del navegador. | Revisar resultado de sincronización y evitar duplicados al reintentar. |
| Disponibilidad | No se encontró monitor externo configurado. | Definir monitor y responsable antes de producción. |

<div style="min-height: 180px; border: 1px dashed #888; padding: 1rem; text-align: center;">
<p><strong>ESPACIO PARA EVIDENCIA EVD-09</strong></p>
<p>Insertar tablero de monitoreo/alertas aprobado o una muestra de logs anonimizados.</p>
<p><br><br><br></p>
</div>
