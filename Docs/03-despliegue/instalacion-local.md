# Instalación local y despliegue

## Preparar el esquema de base de datos

Crear una base MySQL/MariaDB de desarrollo, un usuario con permisos mínimos y configurar `backend/.env` según [Variables de entorno](variables-entorno.md). Importar el DDL de negocio aprobado: los modelos de dominio Django declaran `managed = False`, por lo que `migrate` no reemplaza la preparación de esas tablas.

## Backend Django en Windows PowerShell

Desde la raíz del repositorio:

```powershell
Set-Location .\backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Configurar `.env` localmente y luego ejecutar:

```powershell
python manage.py check
python manage.py migrate
python manage.py runserver 127.0.0.1:8000
```

`migrate` crea o actualiza las tablas de Django gestionadas por Django; no crear manualmente ni sobrescribir tablas de negocio sin contrastar el DDL y obtener aprobación.

## Frontend Next.js

En una segunda terminal:

```powershell
Set-Location .\avisena-col-next
npm ci
$env:NEXT_PUBLIC_API_URL = "http://127.0.0.1:8000/api"
npm run dev
```

Abrir `http://localhost:3000`. Para compilar y servir la build local:

```powershell
npm run build
npm run start
```

Los scripts disponibles se definen en `avisena-col-next/package.json`. La instalación requiere `package-lock.json`; `npm ci` usa el lockfile existente.

## Asistente (opcional)

Instalar y ejecutar Ollama fuera de Next.js, instalar el modelo configurado y establecer `OLLAMA_HOST`/`OLLAMA_MODEL` en el entorno del proceso Next.js. Verificar el servicio y el modelo antes de probar `/api/chat`.

## Despliegue productivo

No se encontró configuración Docker/Compose ni CI/CD en los archivos revisados. La topología productiva del frontend, backend y base de datos debe ser documentada con el equipo de infraestructura. Antes de liberar:

1. Fijar y registrar versiones compatibles.
2. Configurar variables en el gestor seguro del proveedor.
3. Aplicar HTTPS; definir `DEBUG=False`, `ALLOWED_HOSTS` y CORS de producción.
4. Verificar que la API y MySQL no expongan puertos administrativos públicamente.
5. Validar base, permisos por rol, correo y Ollama si aplica.
6. Ejecutar build, pruebas, respaldo, plan de reversión y verificación postdespliegue.

<div style="min-height: 200px; border: 1px dashed #888; padding: 1rem; text-align: center;">
<p><strong>ESPACIO PARA EVIDENCIA EVD-05</strong></p>
<p>Insertar capturas del backend y frontend locales funcionando. Ocultar secretos y datos personales.</p>
<p><br><br><br></p>
</div>
