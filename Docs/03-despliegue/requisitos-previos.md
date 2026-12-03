# Requisitos previos

| Recurso | Necesidad | Estado / verificación |
|---|---|---|
| Git | Clonar y actualizar el repositorio. | Registrar `git --version`, rama y commit utilizado. |
| Node.js y npm | Instalar y ejecutar Next.js. | `package.json` no fija `engines.node`; seleccionar y registrar una versión compatible. |
| Python y pip | Instalar y ejecutar Django. | No se declara una versión exacta de Python; validar compatibilidad con dependencias. |
| MySQL/MariaDB | Motor usado por settings Django. | Confirmar versión, esquema de dominio, charset, host, puerto y permisos. |
| Navegador actualizado | Uso de la aplicación web. | Probar en navegadores objetivo. |
| Ollama | Solo para el asistente de chat. | Opcional; necesita servicio accesible y modelo instalado. |
| MySQL Workbench | Inspección visual del esquema. | Opcional; es cliente de administración, no el servidor de base de datos. |

## Versiones declaradas en manifiestos

- Frontend: Next.js `^15.4.0`, React/React DOM `^19.1.1`.
- Backend: Django `>=5.1,<6.0`; Django REST Framework `>=3.15.0`; SimpleJWT `>=5.3.1`.
- Conector MySQL: PyMySQL `>=1.1.1`.
- Node.js, Python y servidor MySQL no tienen versión exacta fijada en los archivos inspeccionados.

Los rangos no son una certificación de compatibilidad. Guardar evidencia de las versiones realmente instaladas y de la ejecución de build/pruebas.
