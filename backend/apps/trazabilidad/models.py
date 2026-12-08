from django.db import models


class EventoTrazabilidad(models.Model):
    class Modulo(models.TextChoices):
        PRODUCCION = 'Produccion', 'Producción'
        CLASIFICACION = 'Clasificacion', 'Clasificación'
        FINANZAS = 'Finanzas', 'Finanzas'
        SISTEMA = 'Sistema', 'Sistema'

    class Estado(models.TextChoices):
        CREADO = 'Creado', 'Creado'
        MODIFICADO = 'Modificado', 'Modificado'
        COMPLETADO = 'Completado', 'Completado'
        ANULADO = 'Anulado', 'Anulado'

    evento_id = models.AutoField(primary_key=True)
    produccion = models.ForeignKey(
        'produccion.ProduccionHuevos',
        on_delete=models.RESTRICT,
        null=True,
        blank=True,
        db_column='produccion_id',
        related_name='eventos_trazabilidad',
    )
    clasificacion = models.ForeignKey(
        'produccion.ClasificacionHuevos',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        db_column='clasificacion_id',
        related_name='eventos_trazabilidad',
    )
    finanza = models.ForeignKey(
        'finanzas.FinanzasUdAvicola',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        db_column='finanza_id',
        related_name='eventos_trazabilidad',
    )
    usuario = models.ForeignKey(
        'usuarios.Usuario',
        on_delete=models.RESTRICT,
        db_column='usuario_id',
        related_name='eventos_trazabilidad',
    )
    galpon = models.ForeignKey(
        'galpones.Galpon',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        db_column='galpon_id',
        related_name='eventos_trazabilidad',
    )
    tipo_evento = models.CharField(max_length=80)
    modulo = models.CharField(max_length=20, choices=Modulo.choices)
    registro_relacionado_id = models.PositiveIntegerField(null=True, blank=True)
    descripcion = models.CharField(max_length=500)
    estado = models.CharField(max_length=20, choices=Estado.choices)
    datos_adicionales = models.JSONField(default=dict, blank=True)
    fecha_evento = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'historico_trazabilidad'
        ordering = ['-fecha_evento', '-evento_id']

    def __str__(self):
        return f'{self.tipo_evento} - Producción {self.produccion_id}'


class RelacionFinanzaProduccion(models.Model):
    """
    Tabla puente persistente en MySQL para vincular operaciones financieras
    (ventas / ingresos / gastos relacionados) con su Producción y/o Clasificación de origen
    sin alterar la tabla existente `finanzas_ud_avicola`.
    """
    relacion_id = models.AutoField(primary_key=True)
    finanza = models.OneToOneField(
        'finanzas.FinanzasUdAvicola',
        on_delete=models.CASCADE,
        db_column='finanza_id',
        related_name='relacion_produccion',
    )
    produccion = models.ForeignKey(
        'produccion.ProduccionHuevos',
        on_delete=models.RESTRICT,
        null=True,
        blank=True,
        db_column='produccion_id',
        related_name='finanzas_relacionadas',
    )
    clasificacion = models.ForeignKey(
        'produccion.ClasificacionHuevos',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        db_column='clasificacion_id',
        related_name='finanzas_relacionadas',
    )
    fecha_creacion = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'trazabilidad_relacion_finanza'

    def __str__(self):
        return f'Finanza #{self.finanza_id} -> Producción #{self.produccion_id}'
