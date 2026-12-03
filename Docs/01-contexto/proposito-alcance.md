# Propósito y alcance

## Descripción

AVISENA COL es un sistema para registrar y consultar información operativa de una unidad avícola. El repositorio incluye una aplicación web, una API REST y módulos para usuarios, galpones, producción, sanidad, finanzas, notificaciones y reportes. La interfaz incluye además un asistente que se integra con Ollama.

El proyecto está asociado al programa Tecnólogo en Análisis y Desarrollo de Software (ADSO, código 228118) del SENA, Centro de Teleinformática y Producción Industrial, Regional Cauca.

## Problema y objetivo

Los registros de recolección, lotes, galpones y sanidad pueden quedar dispersos en planillas o anotaciones físicas. Esto dificulta reconstruir el historial, revisar inconsistencias y consolidar indicadores. AVISENA COL busca centralizar estos registros y hacerlos consultables según los permisos asignados.

**Objetivo:** proporcionar una herramienta digital para registrar, organizar y consultar información operativa de la unidad avícola, de modo que sus responsables puedan hacer seguimiento de la producción y de eventos asociados a las aves.

## Alcance funcional observado

| Área | Función |
|---|---|
| Usuarios y roles | Inicio de sesión, perfiles, cambio y recuperación de contraseña, administración de cuentas y roles. |
| Galpones | Registro y consulta de galpones y datos de población avícola. |
| Producción | Recolección de huevos, jornadas y cantidades por estado. |
| Clasificación | Registro de cantidades por categorías comerciales. |
| Alimentación | Registro de alimento por galpón y fecha. |
| Sanidad | Registros de mortalidad, morbilidad y tratamientos. |
| Finanzas | Registro y consulta de transacciones. |
| Notificaciones | Consulta de notificaciones y acciones para marcarlas como leídas. |
| Reportes | Consultas de métricas y reportes filtrados. |
| Asistente | Ruta de chat en Next.js que utiliza Ollama; requiere servicio y modelo disponibles. |

La disponibilidad de cada operación depende de permisos y configuración del entorno. Las fórmulas avícolas y las reglas de negocio deben verificarse con las pruebas y requisitos aprobados por el equipo.

## Límites

- No se afirma que exista facturación recurrente, pasarela de pago o gestión de suscripciones.
- No se certifica aislamiento multiempresa/multigranja. Debe diseñarse antes de ofrecer una instancia SaaS a varias organizaciones.
- El directorio `avisena_mobile/` no tiene un manifiesto de dependencias reproducible visible en la estructura inspeccionada; su proceso de build no se cubre aquí.
- No se certifican la topología de producción, el proveedor de base de datos, los dominios productivos, los niveles de servicio ni una política de backup ya operativa.
- La referencia a normas ISO en la guía metodológica no constituye una certificación de conformidad.

## Actores de referencia

| Actor | Responsabilidad general |
|---|---|
| Usuario no autenticado | Acceder a páginas públicas e iniciar o recuperar una cuenta. |
| Administrador / Instructor Líder | Gestionar cuentas y funciones administrativas autorizadas. |
| Instructor | Supervisar y operar funciones permitidas por sus permisos. |
| Aprendiz / operador | Registrar o consultar información operativa autorizada. |
| Instructor investigador | Consultar información habilitada para análisis. |

No asumir que ocultar un botón protege una operación: los permisos deben aplicarse y probarse en el servidor.

<div style="min-height: 180px; border: 1px dashed #888; padding: 1rem; text-align: center;">
<p><strong>ESPACIO PARA EVIDENCIA EVD-01</strong></p>
<p>Insertar una captura de la pantalla inicial o del contexto funcional, sin información personal real.</p>
<p><br><br><br></p>
</div>
