import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'apps'))

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'avisena_backend.settings')

with open('db_test.txt', 'w', encoding='utf-8') as f:
    try:
        import django
        django.setup()
        from apps.notificaciones.models import Notificacion
        from apps.trazabilidad.models import EventoTrazabilidad
        from apps.produccion.models import ProduccionHuevos, ClasificacionHuevos
        from apps.finanzas.models import FinanzasUdAvicola
        from apps.usuarios.models import Usuario

        f.write(f"Notificaciones count: {Notificacion.objects.count()}\n")
        f.write(f"Trazabilidad count: {EventoTrazabilidad.objects.count()}\n")
        f.write(f"Produccion count: {ProduccionHuevos.objects.count()}\n")
        f.write(f"Clasificacion count: {ClasificacionHuevos.objects.count()}\n")
        f.write(f"Finanzas count: {FinanzasUdAvicola.objects.count()}\n")
        f.write(f"Usuarios count: {Usuario.objects.count()}\n")
    except Exception as e:
        import traceback
        f.write(traceback.format_exc())

