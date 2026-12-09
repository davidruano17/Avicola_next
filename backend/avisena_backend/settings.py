import logging
import os
import ssl

import sys

from pathlib import Path
from django.core.exceptions import ImproperlyConfigured

from datetime import timedelta

from dotenv import load_dotenv



BASE_DIR = Path(__file__).resolve().parent.parent



# Cargar variables de entorno desde .env

load_dotenv(BASE_DIR / '.env')



sys.path.insert(0, str(BASE_DIR / 'apps'))



SECRET_KEY = os.getenv('SECRET_KEY')
if not SECRET_KEY:
    raise ImproperlyConfigured('La variable SECRET_KEY es obligatoria.')



DEBUG = os.getenv('DEBUG', 'False').strip().lower() in ('true', '1', 'yes')



_allowed_hosts = os.getenv('ALLOWED_HOSTS', 'localhost,127.0.0.1' if DEBUG else '').split(',')

ALLOWED_HOSTS = [host.strip() for host in _allowed_hosts if host.strip()]

if not DEBUG and not ALLOWED_HOSTS:
    raise ImproperlyConfigured('ALLOWED_HOSTS debe contener el dominio de Render en producciÃƒÂ³n.')

if 'testserver' not in ALLOWED_HOSTS and (DEBUG or 'test' in sys.argv):

    ALLOWED_HOSTS.append('testserver')



# Application definition

INSTALLED_APPS = [

    'django.contrib.admin',

    'django.contrib.auth',

    'django.contrib.contenttypes',

    'django.contrib.sessions',

    'django.contrib.messages',

    'django.contrib.staticfiles',



    # Third party apps

    'rest_framework',

    'rest_framework_simplejwt',

    'corsheaders',



    # Local apps

    'apps.usuarios',

    'apps.galpones',

    'apps.produccion',

    'apps.sanidad',

    'apps.finanzas',

    'apps.notificaciones',

    'apps.reportes',

    'apps.trazabilidad',

]



MIDDLEWARE = [

    'corsheaders.middleware.CorsMiddleware',

    'django.middleware.security.SecurityMiddleware',

    'django.contrib.sessions.middleware.SessionMiddleware',

    'django.middleware.common.CommonMiddleware',

    'django.middleware.csrf.CsrfViewMiddleware',

    'django.contrib.auth.middleware.AuthenticationMiddleware',

    'django.contrib.messages.middleware.MessageMiddleware',

    'django.middleware.clickjacking.XFrameOptionsMiddleware',

]

if not DEBUG:
    MIDDLEWARE.insert(2, 'whitenoise.middleware.WhiteNoiseMiddleware')



ROOT_URLCONF = 'avisena_backend.urls'



TEMPLATES = [

    {

        'BACKEND': 'django.template.backends.django.DjangoTemplates',

        'DIRS': [],

        'APP_DIRS': True,

        'OPTIONS': {

            'context_processors': [

                'django.template.context_processors.debug',

                'django.template.context_processors.request',

                'django.contrib.auth.context_processors.auth',

                'django.contrib.messages.context_processors.messages',

            ],

        },

    },

]



WSGI_APPLICATION = 'avisena_backend.wsgi.application'



# Database: MariaDB / MySQL

_db_name = os.getenv('DB_NAME') or os.getenv('MYSQL_DATABASE')
_db_user = os.getenv('DB_USER') or os.getenv('MYSQL_USER')
_db_password = os.getenv('DB_PASSWORD') or os.getenv('MYSQL_PASSWORD')
_db_host = os.getenv('DB_HOST') or os.getenv('MYSQL_HOST')
_db_port = os.getenv('DB_PORT') or os.getenv('MYSQL_PORT') or '3306'
_missing_db_config = [
    name for name, value in (
        ('DB_NAME/MYSQL_DATABASE', _db_name),
        ('DB_USER/MYSQL_USER', _db_user),
        ('DB_PASSWORD/MYSQL_PASSWORD', _db_password),
        ('DB_HOST/MYSQL_HOST', _db_host),
    )
    if not value
]
if _missing_db_config:
    raise ImproperlyConfigured(
        'Faltan variables de conexiÃƒÂ³n MySQL: '
        + ', '.join(_missing_db_config)
    )

_mysql_ca = os.getenv('DB_SSL_CA') or os.getenv('MYSQL_SSL_CA')
if not DEBUG and not _mysql_ca:
    raise ImproperlyConfigured('DB_SSL_CA o MYSQL_SSL_CA es obligatorio para MySQL en producciÃƒÂ³n.')

_verify_mysql_certificate = os.getenv('MYSQL_SSL_VERIFY_CERT', 'True').strip().lower() in ('true', '1', 'yes')
if not _verify_mysql_certificate and not DEBUG:
    raise ImproperlyConfigured('No se permite desactivar la validaciÃƒÂ³n SSL de MySQL en producciÃƒÂ³n.')

if _mysql_ca:
    _mysql_ca_path = Path(_mysql_ca).expanduser()
    if not _mysql_ca_path.is_absolute():
        _mysql_ca_path = BASE_DIR / _mysql_ca_path
    if not _mysql_ca_path.is_file():
        raise ImproperlyConfigured(f'No se encontrÃƒÂ³ el certificado CA de MySQL: {_mysql_ca_path}')
    _mysql_ssl_context = ssl.create_default_context(cafile=str(_mysql_ca_path))
else:
    _mysql_ssl_context = ssl.create_default_context()

DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.mysql',
        'NAME': _db_name,
        'USER': _db_user,
        'PASSWORD': _db_password,
        'HOST': _db_host,
        'PORT': _db_port,
        'OPTIONS': {
            'charset': 'utf8mb4',
            'init_command': "SET sql_mode='STRICT_TRANS_TABLES'",
            'ssl': _mysql_ssl_context,
            'connect_timeout': 10,
        },
        'CONN_MAX_AGE': 60,
        'CONN_HEALTH_CHECKS': True,
    }
}



# Password validation

AUTH_PASSWORD_VALIDATORS = [

    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},

    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator'},

    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},

    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},

]



# Internationalization

LANGUAGE_CODE = 'es-co'

TIME_ZONE = 'America/Bogota'

USE_I18N = True

USE_TZ = True



# Static files (CSS, JavaScript, Images)

STATIC_URL = '/static/'

STATIC_ROOT = BASE_DIR / 'staticfiles'

if not DEBUG:
    STORAGES = {
        'default': {'BACKEND': 'django.core.files.storage.FileSystemStorage'},
        'staticfiles': {'BACKEND': 'whitenoise.storage.CompressedManifestStaticFilesStorage'},
    }



# Media files (Certificados, Avatares)

MEDIA_URL = 'media/'

MEDIA_ROOT = BASE_DIR / 'media'



DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'



# Django REST Framework Configuration

REST_FRAMEWORK = {

    'DEFAULT_AUTHENTICATION_CLASSES': (

        'apps.usuarios.authentication.UsuarioJWTAuthentication',

        'rest_framework.authentication.SessionAuthentication',

    ),

    'DEFAULT_PERMISSION_CLASSES': [

        'rest_framework.permissions.IsAuthenticated',

    ],

    'DEFAULT_PAGINATION_CLASS': None,
    'DEFAULT_THROTTLE_RATES': {
        'asistente': '10/min',
    },



}



# SimpleJWT Configuration

SIMPLE_JWT = {

    'ACCESS_TOKEN_LIFETIME': timedelta(days=1),

    'REFRESH_TOKEN_LIFETIME': timedelta(days=7),

    'ROTATE_REFRESH_TOKENS': False,

    'BLACKLIST_AFTER_ROTATION': False,

    'ALGORITHM': 'HS256',

    'SIGNING_KEY': SECRET_KEY,

    'AUTH_HEADER_TYPES': ('Bearer',),

}



# CORS Configuration

CORS_ALLOWED_ORIGINS = [
    origin.strip().rstrip('/')
    for origin in os.getenv(
        'CORS_ALLOWED_ORIGINS',
        'http://localhost:3000,http://127.0.0.1:3000'
    ).split(',')
    if origin.strip()
]

CORS_ALLOW_CREDENTIALS = True

CSRF_TRUSTED_ORIGINS = [
    origin.strip().rstrip('/')
    for origin in os.getenv('CSRF_TRUSTED_ORIGINS', '').split(',')
    if origin.strip()
]

class CorsPreflightAuditMiddleware:
    """Logs only match/header booleans for failed CORS preflights."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        origin = request.headers.get('Origin', '').strip().rstrip('/')
        if request.method == 'OPTIONS' and origin:
            origin_allowed = origin in CORS_ALLOWED_ORIGINS
            allow_origin_added = 'Access-Control-Allow-Origin' in response
            if not origin_allowed or not allow_origin_added:
                logging.getLogger('avisena.cors').warning(
                    'cors_preflight debug=%s origin_allowed=%s csrf_origin_trusted=%s allow_origin_added=%s allowed_origin_count=%s',
                    DEBUG,
                    origin_allowed,
                    origin in CSRF_TRUSTED_ORIGINS,
                    allow_origin_added,
                    len(CORS_ALLOWED_ORIGINS),
                )
        return response


MIDDLEWARE.insert(0, 'avisena_backend.settings.CorsPreflightAuditMiddleware')

SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
SECURE_SSL_REDIRECT = os.getenv(
    'SECURE_SSL_REDIRECT', 'False' if DEBUG else 'True'
).strip().lower() in ('true', '1', 'yes')
SESSION_COOKIE_SECURE = not DEBUG
CSRF_COOKIE_SECURE = not DEBUG
SECURE_HSTS_SECONDS = int(os.getenv('SECURE_HSTS_SECONDS', '0' if DEBUG else '31536000'))
SECURE_HSTS_INCLUDE_SUBDOMAINS = not DEBUG
SECURE_HSTS_PRELOAD = False




# Email Configuration (Soporte para recuperaciÃƒÂ³n de contraseÃƒÂ±as)
EMAIL_BACKEND = os.getenv('EMAIL_BACKEND', 'django.core.mail.backends.console.EmailBackend')
EMAIL_HOST = os.getenv('EMAIL_HOST', 'smtp.gmail.com')
EMAIL_PORT = int(os.getenv('EMAIL_PORT', 587))
EMAIL_USE_TLS = os.getenv('EMAIL_USE_TLS', 'True').lower() in ('true', '1')
EMAIL_HOST_USER = os.getenv('EMAIL_HOST_USER', '')
EMAIL_HOST_PASSWORD = os.getenv('EMAIL_HOST_PASSWORD', '')
DEFAULT_FROM_EMAIL = os.getenv('DEFAULT_FROM_EMAIL', 'AVISENA COL <no-reply@avisena.com>')
