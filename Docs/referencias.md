# 8. Referencias

1. Equipo AVISENA COL. *Manual Técnico - AVISENA COL*, versión 1.0, 27/10/2026. Documento interno recuperado de la biblioteca del proyecto.
2. SENA, Centro de Teleinformática y Producción Industrial, Regional Cauca. *Guía de Diseño, Estructuración y Arquitectura Documental del Manual Técnico de Software - Metodología Docs-as-Code*. Documento aportado por el equipo, 13 páginas.
3. Repositorio del proyecto: https://github.com/davidruano17/Avicola_next
4. Aplicación web pública documentada: https://avicola-next.vercel.app/
5. Next.js Documentation: https://nextjs.org/docs
6. Django Documentation: https://docs.djangoproject.com/
7. MySQL Documentation: https://dev.mysql.com/doc/
8. Vercel Documentation: https://vercel.com/docs
9. GitHub Documentation: https://docs.github.com/
10. ISO/IEC/IEEE 14764 e ISO/IEC/IEEE 26531, referenciadas por la guía metodológica aportada. Consultar las ediciones oficiales adoptadas por la institución/equipo antes de declarar conformidad normativa.

---

## Anexo A - Estructura Docs-as-Code aplicada

```text
docs/
├── MANUAL_TECNICO.md
├── README.md
├── 01-contexto/
│   ├── proposito-alcance.md
│   └── glosario.md
├── 02-arquitectura/
│   ├── arquitectura-logica.md
│   ├── modelo-datos-conceptual.md
│   └── modelo-datos-fisico.md
├── 03-despliegue/
│   ├── requisitos-previos.md
│   ├── variables-entorno.md
│   └── instalacion-local.md
├── 04-apis-interfaces/
│   ├── autenticacion-seguridad.md
│   ├── endpoints-openapi.md
│   └── interfaces.md
└── 05-mantenimiento-operaciones/
    ├── logs-monitoreo.md
    ├── backups-recuperacion.md
    ├── trazabilidad-cambios.md
    └── adr/
        └── ADR-000-template.md
```

## Anexo B - Datos que el equipo debe completar tras la inspección del repositorio

- SHA/commit y fecha exacta de la rama `main` revisada.
- Árbol real de carpetas y punto de entrada del frontend y backend.
- Versiones exactas de Node.js, Next.js, React, Python, Django y MySQL.
- Scripts reales de instalación, desarrollo, pruebas y build.
- Nombres reales de las variables de entorno (sin publicar sus valores secretos).
- Rutas privadas y matriz de permisos por rol.
- Endpoints, métodos, payloads, respuestas y códigos de error.
- Modelos Django, migraciones, tablas, índices, PK/FK y DER físico MySQL.
- Fórmulas implementadas de postura, merma, gramos/ave/día e ICA/FCR.
- Estado real de persistencia, autenticación, recuperación y exportación.
- Topología productiva, dominio de API, proveedor de base de datos y estrategia probada de backup/restore.
- Evidencia de pruebas por módulo y por rol.
- Decisión de arquitectura para multiempresa/aislamiento y módulo de suscripciones antes de operar como SaaS.
