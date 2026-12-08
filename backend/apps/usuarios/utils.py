from .models import Usuario


def get_request_user(request):
    """
    Retorna el usuario autenticado desde el request o un usuario por defecto
    activo de la base de datos si se está en desarrollo/pruebas.
    """
    if request and hasattr(request, 'user') and getattr(request.user, 'is_authenticated', False):
        if isinstance(request.user, Usuario):
            return request.user

    return None
