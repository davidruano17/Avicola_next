# Glosario y convenciones

## Acrónimos y términos de software

| Término | Definición |
|---|---|
| ADSO | Análisis y Desarrollo de Software. |
| API | Interfaz de programación que permite la comunicación entre componentes. |
| Backend | Componente servidor que aplica reglas de negocio y accede a los datos. |
| CORS | Política de origen cruzado para solicitudes web. |
| DER / MER | Diagrama / Modelo Entidad-Relación. |
| DRF | Django REST Framework. |
| Git | Sistema de control de versiones. |
| HU | Historia de usuario. |
| JWT | JSON Web Token usado para autenticar solicitudes API. |
| ORM | Mapeo objeto-relacional para consultar datos desde Django. |
| OTP | Código de un solo uso utilizado en el flujo de recuperación de contraseña. |
| SaaS | Software ofrecido como servicio a uno o más clientes. |
| SENA | Servicio Nacional de Aprendizaje. |

## Terminología de granja avícola

| Término | Definición |
|---|---|
| Ave de postura | Ave criada para producir huevos. |
| Bioseguridad | Medidas para prevenir la entrada y propagación de agentes que puedan afectar la salud de las aves. |
| Clasificación de huevos | Separación y registro de huevos por las categorías definidas por la operación. AVISENA contempla A, AA, AAA, B, C y Jumbo; los rangos de peso/calidad deben confirmarse con el estándar adoptado por la granja. |
| Consumo de alimento | Cantidad de alimento suministrada o consumida durante un período. El sistema registra una cantidad, fecha y tipo; confirmar la unidad y si representa alimento suministrado o consumo medido. |
| Conversión alimenticia (ICA/FCR) | Indicador que relaciona alimento utilizado con producción obtenida. La fórmula, unidad y período de cálculo dependen del tipo de producción y deben validarse antes de reportar el indicador. |
| Disposición final | Manejo definido para los animales muertos y sus residuos, de acuerdo con el protocolo sanitario y la normativa aplicable. |
| Galpón | Instalación física destinada al alojamiento y manejo de las aves; en el sistema es una unidad asociada a registros operativos. |
| Huevo bueno | Categoría de recolección que el sistema registra como `huevos buenos`; los criterios de aceptación deben estar definidos por la granja. |
| Huevo de descarte | Huevo separado de la producción comercial según los criterios operativos de la granja. |
| Huevo roto | Huevo cuya cáscara está quebrada; AVISENA dispone de un conteo separado para esta categoría. |
| Lote | Grupo de aves manejado como unidad para seguimiento, normalmente identificado por origen y ciclo. En los modelos inspeccionados no aparece una entidad Django independiente llamada lote. |
| Línea de aves | Estirpe o línea genética registrada para identificar características productivas del grupo de aves. |
| Mortalidad | Número de aves fallecidas en un período; puede registrarse con fecha, causa y galpón. |
| Morbilidad | Número de aves afectadas por una condición de salud durante un período, junto con síntomas o evaluación veterinaria. |
| Necropsia | Examen post mortem que ayuda a investigar la causa de muerte de un ave. |
| Panal | Bandeja o unidad de empaque/comercialización de huevos. La cantidad de huevos por panal y su precio deben corresponder a la presentación usada por la granja. |
| Población avícola | Cantidad de aves vivas asignadas a un galpón o lote en una fecha determinada. Distinguir población inicial de población actual. |
| Postura | Producción de huevos por aves ponedoras. |
| Recolección | Retiro y registro de los huevos producidos, normalmente asociado a fecha, hora y jornada. |
| Semana de vida | Edad del ave expresada en semanas desde el inicio del ciclo definido por la granja. |
| Tasa de postura | Relación entre huevos producidos y aves ponedoras durante un período. Documentar el numerador, denominador y período usados en cada cálculo. |
| Tratamiento veterinario | Intervención para atender una condición de salud; puede incluir diagnóstico, producto/procedimiento, vía, dosis y duración. |
| Jornada de recolección | Turno en que se registra la recolección. El sistema declara Mañana, Medio día y Tarde. |

> **Nota de alcance:** varios términos describen prácticas generales de producción avícola y no implican que exista una pantalla o módulo específico para gestionarlos. Las categorías de huevos, unidades, fórmulas e indicadores deben ajustarse a los protocolos de la granja y a la normativa aplicable.

## Convenciones de código

- Componentes React y clases Python: `PascalCase`.
- Funciones y variables JavaScript: `camelCase`.
- Módulos, funciones y campos Python: `snake_case`.
- Constantes: `UPPER_SNAKE_CASE` cuando aplique.
- Rutas API: minúsculas y segmentos separados por `/`; las rutas Django actuales terminan en `/`.
- Mantener en español los textos visibles al usuario y respetar las convenciones existentes en identificadores.
- Validar datos tanto en frontend (usabilidad) como en backend (integridad y seguridad).
- No guardar contraseñas, tokens, secretos ni datos personales reales en Git, logs o capturas.

## Convenciones documentales

- Cada cambio técnico debe actualizar los documentos afectados en el mismo Pull Request.
- Marcar explícitamente contenido **confirmado**, **pendiente de validación** o **recomendado**.
- Asociar las evidencias con el código de su recuadro (por ejemplo, EVD-01).
- No declarar conformidad ISO sin revisión y aprobación formal de las ediciones aplicables.
