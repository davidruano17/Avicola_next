# Modelo de datos físico y diccionario

## Estado del esquema

Los modelos Django inspeccionados declaran `managed = False`; describen el mapeo ORM a tablas existentes, pero Django no administra su esquema físico. El DDL, índices y restricciones reales deben cotejarse con la base de datos aprobada. No aplicar migraciones de dominio ni alterar producción basándose solo en esta tabla.

`PK` indica clave primaria; `FK` clave foránea. Los tipos y restricciones son los declarados en el modelo, no una certificación del DDL desplegado.

| Tabla | Campos declarados en el modelo ORM |
|---|---|
| `roles` | `rol_id` AutoField PK; `rol_nombre` CharField(50); `rol_estado` IntegerField default 1. |
| `usuarios` | `usuario_id` AutoField PK; `usu_nombre_completo` CharField(45); `usu_correo_electronico` CharField(100); `usu_numero_celular` CharField(15); `usu_tipo_doc_identificacion` CharField(9), choices; `usu_No_doc_identificacion` CharField(11), único; `usu_residencia` CharField(45); `usu_fecha_ingreso` DateField; `usu_password` CharField(255); `usu_estado` CharField(8), default `Activo`; `rol` FK a roles por `rol_id`, RESTRICT. |
| `galpones` | `galpon_id` AutoField PK; `galp_numero_galpon` IntegerField default 1; `galp_fecha_ingreso` DateField; `galp_hora_ingreso` TimeField; `galp_peso_promedio` DecimalField(10,2); `galp_numero_aves` IntegerField; `galp_numero_aves_inicial` IntegerField opcional; `galp_semana_de_vida` IntegerField; `galp_linea_de_aves` CharField(45); `galp_responsable` CharField(100) opcional; `galp_certificados` CharField(255) opcional; `galp_observaciones` CharField(300) opcional. |
| `produccionhuevos` | `produccion_id` AutoField PK; `prod_fecha_recoleccion` DateField; `prod_hora_recoleccion` TimeField; `prod_semana_de_produccion` IntegerField; `prod_jornada_recoleccion` CharField(30), choices; `prod_huevos_buenos`, `prod_huevos_rotos`, `prod_huevos_descarte` IntegerField default 0; `prod_observaciones` CharField(300) opcional; FK `galpon_id`; FK `usuario_id`. |
| `clasificacionhuevos` | `clasificacion_id` AutoField PK; `clas_fecha_clasificacion` DateField; campos `clas_huevo_tipo_A`, `clas_huevo_tipo_AA`, `clas_huevo_tipo_AAA`, `clas_huevo_tipo_B`, `clas_huevo_tipo_C`, `clas_huevo_tipo_Jumbo` IntegerField default 0; `clas_observaciones` CharField(300) opcional; FK a galpón y usuario; FK opcional `produccion_id` uno a uno, SET_NULL. |
| `alimentacionaves` | `alimentacion_id` AutoField PK; `alim_cant_alimento` DecimalField(10,2); `alim_fecha` DateField; `alim_tipo_alimento` CharField(45); FK `galpon_id`; FK `usuario_id`. |
| `mortalidadaves` | `mortalidad_id` AutoField PK; `mort_fecha` DateField; `mort_cantidad_aves` IntegerField; `mort_edad_semanas` IntegerField opcional default 1; `mort_causa_muerte` CharField(100); `mort_resultado_necropsia` CharField(300) opcional; `mort_disposicion_final` CharField(300); FK `galpon_id`; FK `usuario_id`. |
| `morbilidadaves` | `morbilidad_id` AutoField PK; `morb_fecha_reporte` DateField; `morb_grado_afectacion` CharField(10), choices; `morb_cant_aves_afectadas` IntegerField; `morb_sintomas` CharField(255); `morb_concepto_veterinario` CharField(255) opcional; FK `galpon_id`; FK `usuario_id`. |
| `tratamiento_aves` | `tratamiento_id` AutoField PK; `trat_fecha_tratamiento` DateField; `trat_diagnostico` CharField(300); `trat_tratamiento`, `trat_tipo_tratamiento`, `trat_via_administracion` CharField(50); `trat_dosis_suministro` CharField(20); `trat_duracion_tratamiento` IntegerField; `trat_medico_veterinario`, `trat_operario_encargado` CharField(45); `trat_observaciones` CharField(100) opcional; FK a galpón, usuario y morbilidad opcional (`morbilidad_id`, RESTRICT). |
| `finanzas_ud_avicola` | `finanzas_ud_avicola_id` AutoField PK; `fnzs_fecha_operacion` DateField; `fnzs_concepto_operacion` CharField(255); `fnzs_tipo_operacion` CharField(7), choices; `fnzs_categoria_gasto` CharField(50) opcional; `fnzs_cantidad` IntegerField default 0; `fnzs_precio_unitario`, `fnzs_precio_panal`, `fnzs_monto_total` DecimalField(12,2), los dos precios opcionales; `fnzs_clasificacion_panal` CharField(5), choices, opcional; `fnzs_panales_vendidos` IntegerField opcional default 0; `fnzs_estado_operacion` CharField(10), choices, default `Completado`; FK a galpón y usuario. |
| `notificaciones` | `notificacion_id` AutoField PK; `noti_titulo` CharField(100); `noti_mensaje` CharField(255); `noti_tipo` CharField(10), choices; `noti_estado_leido` IntegerField default 0; `noti_fecha_creacion` DateTimeField auto_now_add; FK opcional a galpón (SET_NULL); FK a usuario (CASCADE). |

## Pendientes para aprobar el DER físico

1. Obtener DDL actualizado de la base objetivo y proteger los datos personales.
2. Verificar tipos SQL, nulabilidad, valores por defecto, índices y unicidad.
3. Contrastar las columnas FK y reglas `ON DELETE` con el esquema real.
4. Generar el DER físico desde el esquema MySQL/MariaDB aprobado.
5. Registrar fecha, entorno y versión del esquema; mantener el diagrama en control de versiones.

<div style="min-height: 220px; border: 1px dashed #888; padding: 1rem; text-align: center;">
<p><strong>ESPACIO PARA EVIDENCIA EVD-04</strong></p>
<p>Insertar captura/exportación del DER físico validado contra el DDL, sin datos de registros reales.</p>
<p><br><br><br></p>
</div>
