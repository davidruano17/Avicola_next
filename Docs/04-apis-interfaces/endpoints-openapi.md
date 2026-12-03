# Endpoints y contratos OpenAPI

Prefijo Django: `/api/`. Las vistas de DRF usan JSON y, salvo las rutas públicas de autenticación, permisos definidos en cada vista. Los ViewSets registrados con `DefaultRouter` exponen colecciones y detalles `/<pk>/` según sus permisos. No se encontró una configuración OpenAPI/Swagger en los archivos inspeccionados; los esquemas detallados deben completarse antes de declarar cerrado el contrato.

## Rutas

| Método | Ruta | Operación |
|---|---|---|
| `POST` | `/api/auth/login/` | Login; el frontend envía `email` y `password`. |
| `POST` | `/api/auth/refresh/` | Renovar access token. |
| `GET`, `PATCH` | `/api/auth/me/` | Consultar/actualizar el perfil. |
| `POST` | `/api/auth/cambiar-contrasena/` | Cambiar contraseña. |
| `POST` | `/api/auth/recuperar-password/solicitar/` | Solicitar código. |
| `POST` | `/api/auth/recuperar-password/verificar/` | Verificar código. |
| `POST` | `/api/auth/recuperar-password/restablecer/` | Restablecer contraseña. |
| CRUD | `/api/roles/`, `/api/usuarios/` | Roles y usuarios. |
| CRUD | `/api/galpones/` | Galpones. |
| CRUD | `/api/produccion/`, `/api/produccion/recoleccion/` | Producción/recolección. |
| `GET` | `/api/produccion/pendientes/`, `/api/produccion/recoleccion/pendientes/` | Recolecciones pendientes de clasificación. |
| CRUD | `/api/produccion/clasificacion/` | Clasificación de huevos. |
| CRUD | `/api/produccion/alimentacion/` | Registros de alimentación. |
| `GET` | `/api/produccion/alimentacion/acumulado_mes/?mes=AAAA-MM` | Resumen mensual de alimento; el mes es opcional. |
| CRUD | `/api/sanidad/mortalidad/` | Registros de mortalidad. |
| CRUD | `/api/sanidad/morbilidad/` | Registros de morbilidad. |
| CRUD | `/api/sanidad/tratamiento/`, `/api/sanidad/tratamientos/` | Tratamientos; las dos rutas están registradas. |
| `POST` | `/api/sanidad/tratamientos/{pk}/completar/`, `/api/sanidad/tratamiento/{pk}/completar/` | Marcar tratamiento completado. |
| CRUD | `/api/finanzas/`, `/api/finanzas/transacciones/` | Transacciones. |
| `GET` | `/api/finanzas/transacciones/resumen/` | Métricas financieras; también ruta `/api/finanzas/resumen/`. |
| CRUD | `/api/notificaciones/` | Consulta y gestión de notificaciones. |
| `PATCH`, `POST` | `/api/notificaciones/{pk}/marcar_leida/` | Marcar una notificación leída. |
| `PATCH`, `POST` | `/api/notificaciones/marcar_todas_leidas/` | Marcar como leídas las filtradas. |
| `GET` | `/api/notificaciones/contadores/` | Total, no leídas y críticas. |
| `GET` | `/api/reportes/dashboard/`, `/api/reportes/consolidado/` | Métricas agregadas. |
| `GET` | `/api/reportes/filtrar/` | Reporte filtrado; devuelve `datos` y `resumen`. |
| `POST` | `/api/chat` | Ruta Next.js para Ollama; no pertenece a las rutas Django. |

## Parámetros de consulta observados

- Reportes: `tipoReporte` o `tipo`, `galpon`, `fechaInicio`/`fechaFin` o `fecha_inicio`/`fecha_fin`.
- Dashboard/consolidado: `galpon_id`, `fecha_inicio`, `fecha_fin`.
- Producción: `galpon`/`galpon_id`, `fecha`, `fechaInicio`, `fechaFin`, `clasificado`, `jornada`.
- Clasificación: `galpon`/`galpon_id`, `produccion_id`, `fecha`, `fechaInicio`, `fechaFin`.
- Alimentación: `galpon`/`galpon_id`, `fecha`, `mes`.
- Finanzas: `galpon`/`galpon_id`, `tipo`, `estado`, `fechaInicio`, `fechaFin`.
- Notificaciones: `tab`, `tipo`, `unread`, `leido`.

Confirmar filtros y acciones contra la versión desplegada antes de automatizar integraciones. Los nombres de campos JSON deben tomarse de los serializers vigentes.

## Ejemplo de solicitud

```http
POST /api/auth/login/
Content-Type: application/json

{
  "email": "usuario@ejemplo.com",
  "password": "<contraseña>"
}
```

Las rutas protegidas utilizan `Authorization: Bearer <access_token>`. No adjuntar credenciales reales a la documentación.

## Contrato OpenAPI pendiente

Completar para cada operación: resumen, método, path/query/header params, esquema de entrada, esquema de respuesta, códigos de error, permiso y ejemplo anonimizado. Generar la especificación desde las rutas y serializers efectivos; no copiar estructuras de otra versión.

<div style="min-height: 220px; border: 1px dashed #888; padding: 1rem; text-align: center;">
<p><strong>ESPACIO PARA EVIDENCIA EVD-07</strong></p>
<p>Insertar captura de una petición API y respuesta exitosa/error con datos de prueba y secretos ocultos.</p>
<p><br><br><br></p>
</div>
