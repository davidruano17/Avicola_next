# Trazabilidad y gestión de cambios

## Flujo de mantenimiento

La guía relaciona el mantenimiento con ISO/IEC/IEEE 14764. Aplicar un flujo de cambio revisable y trazable:

1. Registrar solicitud/incidente, motivo, prioridad y criterio de aceptación.
2. Analizar impacto en frontend, API, datos, seguridad, operación y usuarios.
3. Crear rama de trabajo y registrar un ADR para decisiones de arquitectura relevantes.
4. Implementar; actualizar código, documentación, modelos y contratos afectados.
5. Ejecutar pruebas acordadas y adjuntar resultados sin secretos.
6. Revisar por pares mediante Pull Request antes de integrar.
7. Registrar commit y versión desplegada, monitorear y mantener procedimiento de reversión.

Tipos de mantenimiento:

| Tipo | Objetivo | Ejemplo |
|---|---|---|
| Correctivo | Corregir fallas observadas. | Resolver error al guardar una recolección. |
| Adaptativo | Adaptar a cambios de plataforma/entorno. | Compatibilidad con una actualización de Node, Python o MySQL. |
| Perfectivo | Mejorar rendimiento, mantenibilidad o funciones. | Mejorar filtros del historial. |
| Preventivo | Reducir riesgos futuros. | Actualizar dependencias con pruebas y validar restauraciones. |

## Matriz de trazabilidad

Completar una fila por cambio relevante y enlazar la solicitud, pruebas y documentación. Usar “No aplica” con justificación cuando un campo no corresponda.

| Solicitud/PR | Fecha | Requisito/incidente | Componentes, modelos y rutas | Pruebas/resultado | ADR/evidencia | Versión desplegada |
|---|---|---|---|---|---|---|
| Completar | Completar | Completar | Completar | Completar | Completar | Completar |

## Lista de liberación

- [ ] Secretos fuera del repositorio y configurados mediante almacenamiento seguro.
- [ ] `DEBUG=False`, hosts, CORS y HTTPS revisados.
- [ ] Esquema real contrastado con modelos/DER y respaldo disponible.
- [ ] Rutas y permisos probados por rol.
- [ ] Build frontend, chequeos backend y pruebas ejecutados.
- [ ] Restauración de respaldo probada en entorno aislado.
- [ ] Logs, alertas, responsables y reversión definidos.
- [ ] Manual, ADR y matriz actualizados en la misma solicitud.
- [ ] Evidencias insertadas y anonimizadas.

## Gestión de incidentes

Registrar el evento, impacto, hora y responsable; contenerlo sin cambios directos no aprobados; analizar la causa; probar una corrección en entorno seguro; desplegar con autorización y reversión; cerrar la incidencia y actualizar documentación y pruebas.

<div style="min-height: 180px; border: 1px dashed #888; padding: 1rem; text-align: center;">
<p><strong>ESPACIO PARA EVIDENCIA EVD-11</strong></p>
<p>Insertar Pull Request aprobado, pruebas asociadas o registro de versión, sin información sensible.</p>
<p><br><br><br></p>
</div>
