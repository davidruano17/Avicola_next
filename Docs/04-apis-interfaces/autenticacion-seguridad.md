# Autenticación y seguridad

## Mecanismo observado

Django REST Framework configura `UsuarioJWTAuthentication` y `SessionAuthentication`; el permiso predeterminado es `IsAuthenticated`. SimpleJWT usa algoritmo HS256, cabecera `Bearer`, access token de 1 día y refresh token de 7 días según `backend/avisena_backend/settings.py`.

El frontend almacena tokens en `localStorage` (`user_token`, `refresh_token`) y el cliente API intenta renovarlos ante respuestas 401 en rutas no-auth. Revisar este diseño frente a los requisitos de seguridad del entorno antes de desplegar.

## Rutas de autenticación

- `POST /api/auth/login/`
- `POST /api/auth/refresh/`
- `GET /api/auth/me/` y `PATCH /api/auth/me/`
- `POST /api/auth/cambiar-contrasena/`
- `POST /api/auth/recuperar-password/solicitar/`
- `POST /api/auth/recuperar-password/verificar/`
- `POST /api/auth/recuperar-password/restablecer/`

El frontend envía `email` y `password` al login. La recuperación utiliza un código de seis dígitos en el flujo del backend; para el envío externo se requiere configurar y probar el servicio de correo.

## Autorización

El rol se utiliza en la lógica de permisos del backend. La clase `IsAdminUserRole` restringe por rol administrativo; `IsAdminOrSelf` permite administrador o propietario del objeto; `IsInstructorOrReadOnly` permite lectura a usuarios autenticados y requiere instructor/administrador para escritura en las vistas donde se aplique. Otros ViewSets usan únicamente `IsAuthenticated`.

Verificar cada endpoint individualmente: la visibilidad de opciones en el frontend no sustituye la autorización del servidor. Probar como mínimo usuario anónimo, usuario autenticado, aprendiz, instructor e instructor líder donde aplique.

## Requisitos para producción

- No usar claves predeterminadas; generar y proteger `SECRET_KEY`.
- Desactivar `DEBUG` y configurar hosts/orígenes explícitos.
- Usar HTTPS y una configuración CORS/CSRF coherente.
- Limitar intentos de autenticación y recuperación.
- No registrar contraseñas, tokens o datos personales innecesarios.
- Revisar almacenamiento de tokens, expiración, renovación y cierre de sesión.
- No habilitar aislamiento SaaS sin filtro de tenant/granja aplicado en el servidor y pruebas de acceso cruzado.

## Códigos HTTP esperados

`200` operación correcta; `201` creado; `204` sin cuerpo; `400` entrada inválida; `401` no autenticado/token inválido; `403` sin permiso; `404` recurso inexistente; `5xx` error del servidor. Verificar el cuerpo real por endpoint.

<div style="min-height: 200px; border: 1px dashed #888; padding: 1rem; text-align: center;">
<p><strong>ESPACIO PARA EVIDENCIA EVD-06</strong></p>
<p>Insertar evidencia de pruebas de autenticación y permisos por rol. Anonimizar las cuentas y ocultar tokens.</p>
<p><br><br><br></p>
</div>
