# Variables de entorno

## Backend

La plantilla disponible es `backend/.env.example`. Copiarla localmente como `backend/.env` y sustituir los valores de ejemplo por valores privados. No leer, copiar ni publicar el `.env` real.

| Variable | Propósito | Nota |
|---|---|---|
| `SECRET_KEY` | Firma de sesiones y tokens Django/JWT. | Generar valor aleatorio privado; no usar la clave predeterminada de desarrollo. |
| `DEBUG` | Modo de depuración Django. | `True` en plantilla; establecer `False` en producción. |
| `ALLOWED_HOSTS` | Hosts permitidos por Django. | Lista separada por comas. |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Base, usuario y contraseña MySQL. | Usar credenciales de mínimo privilegio. |
| `DB_HOST`, `DB_PORT` | Host y puerto de MySQL. | La plantilla usa `127.0.0.1` y `3306`. |
| `EMAIL_BACKEND` | Backend de correo. | Por defecto es consola; para SMTP real, configurar y probar el proveedor. |
| `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USE_TLS` | Parámetros SMTP. | La plantilla propone Gmail, puerto 587 y TLS. |
| `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD` | Credenciales SMTP. | Vacíos en plantilla; inyectar desde un gestor seguro. |
| `DEFAULT_FROM_EMAIL` | Remitente predeterminado. | Cambiar por una dirección autorizada del entorno. |

## Frontend y asistente

| Variable | Componente | Propósito |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | Next.js | URL base de Django, incluyendo el prefijo `/api`, por ejemplo `http://127.0.0.1:8000/api` en desarrollo. |
| `OLLAMA_HOST` | Ruta `src/app/api/chat/route.js` | Dirección del servicio Ollama; valor local por defecto `http://127.0.0.1:11434`. |
| `OLLAMA_MODEL` | Ruta de chat | Modelo del asistente; existe un valor por defecto en el código. Confirmar que esté instalado y admita las funciones usadas. |

`NEXT_PUBLIC_API_URL` es visible para el navegador y no debe contener secretos. La configuración CORS observada en Django permite orígenes locales `localhost:3000` y `127.0.0.1:3000`; cambiarla explícitamente para dominios de otros entornos.

## Reglas de protección

- No versionar archivos `.env` reales ni publicar sus valores.
- No incluir secretos en capturas, tickets, logs o ejemplos.
- Separar valores por ambiente y rotar credenciales ante exposición.
- En producción: `DEBUG=False`, `SECRET_KEY` seguro, hosts y CORS restrictivos, HTTPS y credenciales de base protegidas.
