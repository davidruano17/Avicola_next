# Arquitectura lógica y componentes

## Patrón

El sistema implementa una arquitectura por capas: interfaz web Next.js/React, API REST en Django REST Framework y persistencia configurada para MySQL/MariaDB. Esta separación permite mantener presentación, reglas del servidor y acceso a datos en componentes distintos. La ruta de chat de Next.js integra Ollama como dependencia auxiliar.

## Diagrama lógico

```text
Navegador
   │ HTTP/JSON; Bearer JWT en rutas protegidas
   ▼
Frontend Next.js / React ───── /api/chat ─────► Ollama
   │                                            (modelo configurable)
   │ /api/...
   ▼
Django + Django REST Framework
   │ ORM / controlador PyMySQL
   ▼
MySQL o MariaDB compatible
```

El frontend usa `NEXT_PUBLIC_API_URL` si está definida. De lo contrario, el cliente API construye una URL local al puerto 8000. El asistente utiliza la ruta `avisena-col-next/src/app/api/chat/route.js`, que realiza la llamada a Ollama desde el servidor Next.js.

## Componentes

| Componente | Ruta del repositorio | Responsabilidad |
|---|---|---|
| Presentación | `avisena-col-next/src/app/`, `src/components/` | Páginas, navegación, formularios y vistas. |
| Cliente API | `avisena-col-next/src/services/api.js` | Solicitudes HTTP, cabecera Bearer, renovación de tokens y cola local de sincronización. |
| Usuarios | `backend/apps/usuarios/` | Login, perfil, recuperación de contraseñas, usuarios y roles. |
| Operación avícola | `backend/apps/galpones/`, `produccion/`, `sanidad/` | Galpones, producción, clasificación, alimentación y salud avícola. |
| Servicios complementarios | `backend/apps/finanzas/`, `notificaciones/`, `reportes/` | Transacciones, notificaciones y consultas agregadas. |
| API de chat | `avisena-col-next/src/app/api/chat/route.js` | Validación de solicitudes de chat y conexión a Ollama. |
| Configuración de backend | `backend/avisena_backend/` | Settings, URLs y puntos de entrada ASGI/WSGI. |

La cola offline y el almacenamiento en `localStorage` del frontend no sustituyen un respaldo de base de datos ni garantizan por sí solos sincronización sin duplicados. Validar ese flujo de extremo a extremo antes de depender de él.

## Tecnologías y versiones declaradas

| Tecnología | Declaración encontrada |
|---|---|
| Next.js | Rango `^15.4.0` en `avisena-col-next/package.json`. |
| React / React DOM | Rango `^19.1.1` en `package.json`. |
| Django | `>=5.1,<6.0` en `backend/requirements.txt`. |
| Django REST Framework | `>=3.15.0`. |
| Persistencia | Django MySQL backend y PyMySQL; configuración `utf8mb4`. |
| Node.js, Python y servidor MySQL | No se fijan en los manifiestos inspeccionados; registrar versiones concretas del entorno validado. |

## Despliegue

La configuración del repositorio no define una topología productiva completa, Docker/Compose ni CI/CD. Registrar por separado host del frontend, API, MySQL, dominios, TLS, variables de entorno, commit desplegado y reversión. Un frontend publicado en Vercel no implica que la API o MySQL estén alojados allí.

<div style="min-height: 200px; border: 1px dashed #888; padding: 1rem; text-align: center;">
<p><strong>ESPACIO PARA EVIDENCIA EVD-02</strong></p>
<p>Insertar diagrama de componentes/despliegue del entorno real y aprobado.</p>
<p><br><br><br></p>
</div>
