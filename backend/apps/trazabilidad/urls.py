from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    EventoTrazabilidadViewSet,
    HistorialProduccionResumenView,
    HistorialProduccionView,
)

router = DefaultRouter()
router.register(r'', EventoTrazabilidadViewSet, basename='trazabilidad')

urlpatterns = [
    path('resumen/', HistorialProduccionResumenView.as_view(), name='trazabilidad-resumen'),
    path('produccion/<int:produccion_id>/', HistorialProduccionView.as_view(), name='trazabilidad-produccion'),
    path('', include(router.urls)),
]
