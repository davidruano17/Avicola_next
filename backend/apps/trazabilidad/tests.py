from django.test import TestCase
from rest_framework.test import APIClient
from rest_framework import status

from apps.galpones.models import Galpon
from apps.usuarios.models import Usuario
from apps.produccion.models import ProduccionHuevos, ClasificacionHuevos
from apps.finanzas.models import FinanzasUdAvicola
from apps.notificaciones.models import Notificacion
from apps.trazabilidad.models import EventoTrazabilidad, RelacionFinanzaProduccion
from apps.trazabilidad.services import registrar_creacion_produccion


class TrazabilidadYNotificacionesTestCase(TestCase):
    """
    Pruebas integrales de Notificaciones e Historial de Trazabilidad.
    Nota: Para ejecutar contra MySQL Aiven sin crear BD separada, usar el script
    de verificación con rollback atómico.
    """

    def setUp(self):
        self.client = APIClient()
        self.admin = Usuario.objects.filter(rol_id=1, usu_estado='Activo').first()
        self.aprendiz = Usuario.objects.filter(rol_id=2, usu_estado='Activo').first()
        self.galpon = Galpon.objects.first()

    def test_flujo_completo_produccion_clasificacion_finanzas_notificaciones(self):
        if not (self.admin and self.aprendiz and self.galpon):
            self.skipTest('Requiere usuarios y galpón base en la BD.')

        self.client.force_authenticate(user=self.admin)

        # 1. Registrar producción
        res_prod = self.client.post('/api/produccion/', {
            'fecha': '2026-12-06',
            'hora': '08:30',
            'jornada': 'Mañana',
            'galpon': f'Galpón {self.galpon.galp_numero_galpon}',
            'edadSemanas': 24,
            'huevosBuenos': 300,
            'huevosRotos': 5,
            'descarte': 2,
            'trabajador': self.admin.usu_nombre_completo,
            'notas': 'Prueba trazabilidad',
        }, format='json')
        self.assertEqual(res_prod.status_code, status.HTTP_201_CREATED)
        prod_id = res_prod.data['id']

        # Debe aparecer automáticamente en pendientes
        res_pend = self.client.get('/api/produccion/pendientes/')
        self.assertEqual(res_pend.status_code, status.HTTP_200_OK)
        self.assertTrue(any(p['id'] == prod_id for p in res_pend.data))

        # Debe haber generado evento histórico y notificaciones
        eventos = EventoTrazabilidad.objects.filter(produccion_id=prod_id)
        self.assertEqual(eventos.count(), 1)
        self.assertEqual(eventos.first().tipo_evento, 'Creación de producción')

        # Anti-duplicados: reintentar registrar creación no duplica evento
        prod_obj = ProduccionHuevos.objects.get(produccion_id=prod_id)
        self.assertIsNone(registrar_creacion_produccion(prod_obj, self.admin))
        self.assertEqual(EventoTrazabilidad.objects.filter(produccion_id=prod_id).count(), 1)

        # 2. Modificar producción
        res_upd = self.client.put(f'/api/produccion/{prod_id}/', {
            'fecha': '2026-12-06',
            'hora': '08:30',
            'jornada': 'Mañana',
            'galpon': f'Galpón {self.galpon.galp_numero_galpon}',
            'edadSemanas': 24,
            'huevosBuenos': 300,
            'huevosRotos': 6,
            'descarte': 2,
            'trabajador': self.admin.usu_nombre_completo,
            'notas': 'Prueba trazabilidad editada',
        }, format='json')
        self.assertEqual(res_upd.status_code, status.HTTP_200_OK)
        self.assertEqual(EventoTrazabilidad.objects.filter(produccion_id=prod_id).count(), 2)

        # 3. Clasificar huevos
        res_clas = self.client.post('/api/produccion/clasificacion/', {
            'fecha': '2026-12-06',
            'galpon': f'Galpón {self.galpon.galp_numero_galpon}',
            'produccion': prod_id,
            'responsable': self.admin.usu_nombre_completo,
            'detalles': {
                'C': {'hoy': 0, 'anterior': 0, 'precio': '10.500'},
                'B': {'hoy': 0, 'anterior': 0, 'precio': '12.000'},
                'A': {'hoy': 150, 'anterior': 0, 'precio': '13.500'},
                'AA': {'hoy': 150, 'anterior': 0, 'precio': '15.000'},
                'AAA': {'hoy': 0, 'anterior': 0, 'precio': '16.500'},
                'Jumbo': {'hoy': 0, 'anterior': 0, 'precio': '18.000'},
            },
        }, format='json')
        self.assertEqual(res_clas.status_code, status.HTTP_201_CREATED)
        clas_id = res_clas.data['clasificacion_id']

        # Ya no debe estar en pendientes
        res_pend2 = self.client.get('/api/produccion/pendientes/')
        self.assertFalse(any(p['id'] == prod_id for p in res_pend2.data))

        # 4. Registrar venta relacionada en finanzas
        res_fin = self.client.post('/api/finanzas/', {
            'fecha': '2026-12-06',
            'galpon': f'Galpón {self.galpon.galp_numero_galpon}',
            'concepto': 'Venta prueba trazabilidad',
            'tipo': 'Ingreso',
            'categoria': 'Venta de Huevos',
            'monto': 142500,
            'estado': 'Completado',
            'tipoHuevos': 'Mixto',
            'panalesVendidos': 10,
            'precioPorPanal': 14250,
            'produccion_id': prod_id,
            'clasificacion_id': clas_id,
        }, format='json')
        self.assertEqual(res_fin.status_code, status.HTTP_201_CREATED)
        fin_id = res_fin.data['id']
        self.assertTrue(RelacionFinanzaProduccion.objects.filter(finanza_id=fin_id, produccion_id=prod_id).exists())

        # 5. Consultar recorrido completo cronológico
        res_hist = self.client.get(f'/api/historial/produccion/{prod_id}/')
        self.assertEqual(res_hist.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_hist.data['eventos']), 4)
        self.assertEqual(res_hist.data['estado_clasificacion'], 'Completado')
        self.assertEqual(len(res_hist.data['finanzas']), 1)

        # 6. Historial inmutable desde la API
        self.assertEqual(
            self.client.delete(f"/api/historial/{res_hist.data['eventos'][0]['evento_id']}/").status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

        # 7. Notificaciones, contadores y lectura
        res_cnt = self.client.get('/api/notificaciones/contador/')
        self.assertGreater(res_cnt.data['unread'], 0)

        res_list = self.client.get('/api/notificaciones/no-leidas/')
        primera_id = res_list.data['results'][0]['id']
        res_read = self.client.patch(f'/api/notificaciones/{primera_id}/leida/', {})
        self.assertEqual(res_read.status_code, status.HTTP_200_OK)
        self.assertFalse(res_read.data['unread'])

        # 8. Permisos de aprendiz (no puede leer notificación de otro usuario ni ver Finanzas de admin)
        self.client.force_authenticate(user=self.aprendiz)
        res_other = self.client.patch(f'/api/notificaciones/{primera_id}/leida/', {})
        self.assertEqual(res_other.status_code, status.HTTP_404_NOT_FOUND)

        res_ap_notis = self.client.get('/api/notificaciones/', {'modulo': 'Finanzas'})
        self.assertEqual(res_ap_notis.data['count'], 0)
