'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Bell,
  History,
  CheckCheck,
  Check,
  Trash2,
  ExternalLink,
  RefreshCw,
  Search,
  Eye,
  AlertTriangle,
  Info,
  CheckCircle2,
  Package,
  GitBranch,
  ChevronLeft,
  ChevronRight,
  Filter,
} from 'lucide-react';
import api from '@/services/api';
import ModalTrazabilidad from '@/components/ModalTrazabilidad';

const MODULO_LABELS = {
  Produccion: 'Producción',
  Clasificacion: 'Clasificación',
  Finanzas: 'Finanzas',
  Sanidad: 'Sanidad',
  Sistema: 'Sistema',
};

const MODULO_BADGE_CLASSES = {
  Produccion: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  Clasificacion: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  Finanzas: 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300',
  Sanidad: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300',
  Sistema: 'bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-slate-300',
};

const PRIORIDAD_BADGE_CLASSES = {
  alta: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  media: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  baja: 'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-slate-400',
};

const ESTADO_HIST_BADGE = {
  Activo: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  Completado: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  Pendiente: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  Modificado: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
  Anulado: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  'Sin movimientos': 'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-slate-400',
};

const formatCurrency = (val) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: 0,
  }).format(Number(val || 0));

export default function NotificacionesYHistorialPage() {
  const router = useRouter();

  const [mainTab, setMainTab] = useState('notificaciones');

  // --- ESTADO PESTAÑA NOTIFICACIONES ---
  const [notifications, setNotifications] = useState([]);
  const [notiLoading, setNotiLoading] = useState(true);
  const [notiError, setNotiError] = useState('');
  const [contadores, setContadores] = useState({ total: 0, unread: 0, critical: 0 });
  const [filtroTipo, setFiltroTipo] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');
  const [notiSearch, setNotiSearch] = useState('');
  const [notiPage, setNotiPage] = useState(1);
  const [notiTotalCount, setNotiTotalCount] = useState(0);
  const notiPageSize = 10;

  // --- ESTADO PESTAÑA HISTORIAL ---
  const [historialRows, setHistorialRows] = useState([]);
  const [histLoading, setHistLoading] = useState(false);
  const [histError, setHistError] = useState('');
  const [galpones, setGalpones] = useState([]);
  const [histFiltros, setHistFiltros] = useState({
    produccion_id: '',
    fecha_inicio: '',
    fecha_fin: '',
    galpon: '',
    modulo: '',
    estado: '',
  });
  const [histPage, setHistPage] = useState(1);
  const [histTotalPages, setHistTotalPages] = useState(1);
  const [histTotalCount, setHistTotalCount] = useState(0);

  // --- MODAL TRAZABILIDAD ---
  const [modalProdId, setModalProdId] = useState(null);
  const [alertaAbrirNotificacion, setAlertaAbrirNotificacion] = useState(false);

  // Leer parámetros iniciales de URL (?tab=historial&produccion_id=X)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab');
    const prodParam = params.get('produccion_id');
    if (tabParam === 'historial') {
      setMainTab('historial');
    }
    if (prodParam) {
      setHistFiltros((prev) => ({ ...prev, produccion_id: prodParam }));
      setModalProdId(Number(prodParam) || null);
    }
  }, []);

  const emitirActualizacionSidebar = () => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('avisena:notifications-updated'));
    }
  };

  // Cargar contadores y lista de notificaciones desde Django/MySQL
  const cargarNotificaciones = useCallback(async (silencioso = false) => {
    if (!silencioso) setNotiLoading(true);
    setNotiError('');
    try {
      const params = {
        page: notiPage,
        page_size: notiPageSize,
      };
      if (filtroTipo) params.tipo = filtroTipo;
      if (filtroEstado) params.estado = filtroEstado;
      if (notiSearch.trim()) params.search = notiSearch.trim();

      const [listaRes, countRes] = await Promise.all([
        api.get('/notificaciones/', params),
        api.get('/notificaciones/contador/'),
      ]);

      const lista = Array.isArray(listaRes) ? listaRes : (listaRes?.results || []);
      const total = Array.isArray(listaRes) ? listaRes.length : (listaRes?.count ?? lista.length);

      setNotifications(lista);
      setNotiTotalCount(total);
      if (countRes) {
        setContadores({
          total: countRes.total ?? 0,
          unread: countRes.unread ?? countRes.no_leidas ?? 0,
          critical: countRes.critical ?? countRes.criticas ?? 0,
        });
      }
    } catch (err) {
      setNotiError(err?.message || 'No se pudieron cargar las notificaciones desde el servidor.');
    } finally {
      if (!silencioso) setNotiLoading(false);
    }
  }, [notiPage, filtroTipo, filtroEstado, notiSearch]);

  useEffect(() => {
    cargarNotificaciones();
  }, [cargarNotificaciones]);

  // Actualización periódica en tiempo real (polling cada 15s cuando la pestaña está visible)
  useEffect(() => {
    const intervalo = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        cargarNotificaciones(true);
      }
    }, 15000);
    return () => clearInterval(intervalo);
  }, [cargarNotificaciones]);

  // Cargar catálogo de galpones para filtro del Historial
  useEffect(() => {
    async function cargarGalpones() {
      try {
        const res = await api.get('/galpones/');
        const lista = Array.isArray(res) ? res : (res?.results || []);
        setGalpones(lista);
      } catch {
        setGalpones([]);
      }
    }
    cargarGalpones();
  }, []);

  // Cargar tabla de Historial de Trazabilidad desde Django/MySQL
  const cargarHistorial = useCallback(async () => {
    setHistLoading(true);
    setHistError('');
    try {
      const params = {
        page: histPage,
        page_size: 10,
      };
      if (histFiltros.produccion_id.trim()) params.produccion_id = histFiltros.produccion_id.trim();
      if (histFiltros.fecha_inicio) params.fecha_inicio = histFiltros.fecha_inicio;
      if (histFiltros.fecha_fin) params.fecha_fin = histFiltros.fecha_fin;
      if (histFiltros.galpon) params.galpon = histFiltros.galpon;
      if (histFiltros.modulo) params.modulo = histFiltros.modulo;
      if (histFiltros.estado) params.estado = histFiltros.estado;

      const res = await api.get('/historial/resumen/', params);
      setHistorialRows(res?.results || []);
      setHistTotalPages(res?.total_pages || 1);
      setHistTotalCount(res?.count || 0);
    } catch (err) {
      setHistError(err?.message || 'No se pudo cargar el historial de trazabilidad.');
      setHistorialRows([]);
    } finally {
      setHistLoading(false);
    }
  }, [histPage, histFiltros]);

  useEffect(() => {
    if (mainTab === 'historial') {
      cargarHistorial();
    }
  }, [mainTab, cargarHistorial]);

  // Acciones de notificaciones
  const handleMarkAsRead = async (notif) => {
    if (!notif.unread) return;
    try {
      await api.patch(`/notificaciones/${notif.id}/leida/`, {});
      setNotifications((prev) =>
        prev.map((n) => (n.id === notif.id ? { ...n, unread: false, leida: true, noti_estado_leido: 1 } : n))
      );
      setContadores((prev) => ({
        ...prev,
        unread: Math.max(0, prev.unread - 1),
      }));
      emitirActualizacionSidebar();
    } catch (err) {
      alert(err?.message || 'No se pudo marcar la notificación como leída.');
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await api.patch('/notificaciones/marcar-todas-leidas/', {});
      setNotifications((prev) =>
        prev.map((n) => ({ ...n, unread: false, leida: true, noti_estado_leido: 1 }))
      );
      setContadores((prev) => ({ ...prev, unread: 0 }));
      emitirActualizacionSidebar();
    } catch (err) {
      alert(err?.message || 'No se pudieron marcar todas las notificaciones como leídas.');
    }
  };

  const handleDeleteNotification = async (notif) => {
    if (!window.confirm('¿Eliminar esta notificación de tu bandeja?')) return;
    try {
      await api.delete(`/notificaciones/${notif.id}/`);
      await cargarNotificaciones(true);
      emitirActualizacionSidebar();
    } catch (err) {
      alert(err?.message || 'No se pudo eliminar la notificación.');
    }
  };

  const handleOpenRelated = async (notif) => {
    if (notif.unread) {
      try {
        await api.patch(`/notificaciones/${notif.id}/leida/`, {});
        setNotifications((prev) =>
          prev.map((n) => (n.id === notif.id ? { ...n, unread: false, leida: true, noti_estado_leido: 1 } : n))
        );
        setContadores((prev) => ({ ...prev, unread: Math.max(0, prev.unread - 1) }));
        emitirActualizacionSidebar();
      } catch {
        setAlertaAbrirNotificacion(true);
        return;
      }
    }
    if (notif.url_destino) {
      router.push(notif.url_destino);
    } else if (notif.produccion_id) {
      setModalProdId(notif.produccion_id);
    }
  };

  const notiTotalPages = Math.max(1, Math.ceil(notiTotalCount / notiPageSize));

  const renderIconoNotif = (notif) => {
    if (notif.type === 'critical') {
      return (
        <div className="w-10 h-10 rounded-full flex items-center justify-center bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400 shrink-0">
          <AlertTriangle className="w-5 h-5" />
        </div>
      );
    }
    if (notif.type === 'warning') {
      return (
        <div className="w-10 h-10 rounded-full flex items-center justify-center bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400 shrink-0">
          <Package className="w-5 h-5" />
        </div>
      );
    }
    if (notif.type === 'success') {
      return (
        <div className="w-10 h-10 rounded-full flex items-center justify-center bg-emerald-100 text-[#39A900] dark:bg-emerald-950/60 dark:text-[#49e619] shrink-0">
          <CheckCircle2 className="w-5 h-5" />
        </div>
      );
    }
    return (
      <div className="w-10 h-10 rounded-full flex items-center justify-center bg-sky-100 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400 shrink-0">
        <Info className="w-5 h-5" />
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Encabezado Principal */}
      <header className="bg-white dark:bg-[#0d121e] rounded-2xl p-6 sm:p-7 border border-slate-200 dark:border-[#1c2a44] shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <span className="h-10 w-10 rounded-xl bg-[#49e619]/15 text-[#39A900] dark:text-[#49e619] flex items-center justify-center">
              {mainTab === 'notificaciones' ? <Bell className="w-5 h-5" /> : <History className="w-5 h-5" />}
            </span>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                {mainTab === 'notificaciones' ? 'Centro de Notificaciones' : 'Historial de Trazabilidad'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                {mainTab === 'notificaciones'
                  ? 'Alertas operativas conectadas en tiempo real con MySQL Aiven.'
                  : 'Seguimiento completo de cada producción desde la recolección hasta clasificación y finanzas.'}
              </p>
            </div>
          </div>
        </div>

        {/* Selector de Pestañas Principales (Notificaciones / Historial) */}
        <div className="flex items-center gap-2 bg-slate-100 dark:bg-[#131b2e] p-1.5 rounded-xl border border-slate-200 dark:border-[#1c2a44] self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setMainTab('notificaciones')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all cursor-pointer border-none ${
              mainTab === 'notificaciones'
                ? 'bg-white dark:bg-[#1c2842] text-[#39A900] dark:text-[#49e619] shadow-xs'
                : 'bg-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Bell className="w-4 h-4" />
            <span>Notificaciones</span>
            {contadores.unread > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#39A900] text-white">
                {contadores.unread}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMainTab('historial')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all cursor-pointer border-none ${
              mainTab === 'historial'
                ? 'bg-white dark:bg-[#1c2842] text-[#39A900] dark:text-[#49e619] shadow-xs'
                : 'bg-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <History className="w-4 h-4" />
            <span>Historial</span>
          </button>
        </div>
      </header>

      {/* =========================================================
          PESTAÑA 1: NOTIFICACIONES
      ========================================================= */}
      {mainTab === 'notificaciones' && (
        <section className="space-y-5">
          {/* Resumen + Acciones Globales */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-[#0d121e] rounded-2xl p-4 border border-slate-200 dark:border-[#1c2a44] flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Total notificaciones</p>
                <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{contadores.total}</p>
              </div>
              <span className="h-10 w-10 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-slate-300 flex items-center justify-center">
                <Bell className="w-5 h-5" />
              </span>
            </div>

            <div className="bg-white dark:bg-[#0d121e] rounded-2xl p-4 border border-slate-200 dark:border-[#1c2a44] flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">No leídas</p>
                <p className="text-2xl font-black text-[#39A900] dark:text-[#49e619] mt-1">{contadores.unread}</p>
              </div>
              <span className="h-10 w-10 rounded-xl bg-[#49e619]/15 text-[#39A900] dark:text-[#49e619] flex items-center justify-center">
                <Check className="w-5 h-5" />
              </span>
            </div>

            <div className="bg-white dark:bg-[#0d121e] rounded-2xl p-4 border border-slate-200 dark:border-[#1c2a44] flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Críticas / Alertas</p>
                <p className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1">{contadores.critical}</p>
              </div>
              <span className="h-10 w-10 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5" />
              </span>
            </div>
          </div>

          {/* Barra de Filtros y Acciones */}
          <div className="bg-white dark:bg-[#0d121e] rounded-2xl p-4 sm:p-5 border border-slate-200 dark:border-[#1c2a44] space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 flex-1">
                {/* Buscador */}
                <div className="relative flex-1 min-w-[220px] max-w-sm">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Buscar notificación..."
                    value={notiSearch}
                    onChange={(e) => {
                      setNotiSearch(e.target.value);
                      setNotiPage(1);
                    }}
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-[#131b2e] border border-slate-200 dark:border-[#1c2a44] text-sm text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-[#39A900]/30"
                  />
                </div>

                {/* Filtro por Tipo / Módulo */}
                <select
                  aria-label="Filtrar notificaciones por tipo"
                  value={filtroTipo}
                  onChange={(e) => {
                    setFiltroTipo(e.target.value);
                    setNotiPage(1);
                  }}
                  className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#131b2e] border border-slate-200 dark:border-[#1c2a44] text-sm font-medium text-slate-700 dark:text-slate-200 outline-none"
                >
                  <option value="">Todos los tipos</option>
                  <option value="Produccion">Producción</option>
                  <option value="Clasificacion">Clasificación</option>
                  <option value="Finanzas">Finanzas</option>
                  <option value="Sanidad">Sanidad</option>
                  <option value="Sistema">Sistema</option>
                  <option value="critical">Solo críticas</option>
                </select>

                {/* Filtro por Estado */}
                <select
                  aria-label="Filtrar notificaciones por estado"
                  value={filtroEstado}
                  onChange={(e) => {
                    setFiltroEstado(e.target.value);
                    setNotiPage(1);
                  }}
                  className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#131b2e] border border-slate-200 dark:border-[#1c2a44] text-sm font-medium text-slate-700 dark:text-slate-200 outline-none"
                >
                  <option value="">Todos los estados</option>
                  <option value="no_leida">No leídas</option>
                  <option value="leida">Leídas</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleMarkAllAsRead}
                  disabled={contadores.unread === 0}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#39A900] hover:bg-[#329300] disabled:opacity-50 text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer border-none"
                >
                  <CheckCheck className="w-4 h-4" />
                  Marcar todas como leídas
                </button>

                <button
                  type="button"
                  onClick={() => cargarNotificaciones()}
                  title="Actualizar notificaciones"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#131b2e] hover:bg-slate-200 dark:hover:bg-[#1c2842] text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-semibold border border-slate-200 dark:border-[#1c2a44] cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${notiLoading ? 'animate-spin' : ''}`} />
                  <span className="hidden sm:inline">Actualizar</span>
                </button>
              </div>
            </div>
          </div>

          {/* Lista de Notificaciones */}
          <div className="bg-white dark:bg-[#0d121e] rounded-2xl border border-slate-200 dark:border-[#1c2a44] overflow-hidden shadow-xs">
            {notiError && (
              <div className="p-4 bg-rose-50 dark:bg-rose-950/30 border-b border-rose-200 dark:border-rose-900/50 text-sm text-rose-700 dark:text-rose-300">
                {notiError}
              </div>
            )}

            {notiLoading ? (
              <div className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">
                Cargando notificaciones desde MySQL...
              </div>
            ) : notifications.length === 0 ? (
              <div className="py-16 px-4 text-center space-y-2">
                <Bell className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
                <p className="text-sm font-bold text-slate-600 dark:text-slate-300">
                  No hay notificaciones para mostrar con los filtros actuales.
                </p>
                <p className="text-xs text-slate-400 dark:text-slate-500">
                  Las alertas se generan automáticamente cuando se registran o modifican operaciones en Producción, Clasificación, Finanzas o Sanidad.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-[#1c2a44]">
                {notifications.map((notif) => {
                  const borderColor =
                    notif.type === 'critical'
                      ? 'border-l-rose-500'
                      : notif.type === 'warning'
                      ? 'border-l-amber-400'
                      : notif.type === 'success'
                      ? 'border-l-[#39A900]'
                      : 'border-l-sky-500';

                  return (
                    <article
                      key={notif.id}
                      className={`p-4 sm:p-5 border-l-4 ${borderColor} transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                        notif.unread
                          ? 'bg-emerald-50/40 dark:bg-[#131d2d]'
                          : 'bg-white dark:bg-[#0d121e] opacity-90'
                      }`}
                    >
                      <div className="flex items-start gap-3.5 min-w-0 flex-1">
                        {renderIconoNotif(notif)}

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {notif.unread && (
                              <span className="inline-block w-2 h-2 rounded-full bg-[#39A900] dark:bg-[#49e619]" title="No leída" />
                            )}
                            <h3 className={`text-sm sm:text-base leading-snug ${notif.unread ? 'font-extrabold text-slate-900 dark:text-white' : 'font-semibold text-slate-700 dark:text-slate-300'}`}>
                              {notif.title}
                            </h3>
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${MODULO_BADGE_CLASSES[notif.modulo] || MODULO_BADGE_CLASSES.Sistema}`}>
                              {MODULO_LABELS[notif.modulo] || notif.modulo}
                            </span>
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${PRIORIDAD_BADGE_CLASSES[notif.prioridad] || PRIORIDAD_BADGE_CLASSES.media}`}>
                              Prioridad {notif.prioridad}
                            </span>
                            {notif.galpon && (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-slate-300">
                                {notif.galpon}
                              </span>
                            )}
                          </div>

                          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                            {notif.description}
                          </p>

                          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 dark:text-slate-500 pt-0.5">
                            <span>{notif.time}</span>
                            {notif.registro_relacionado_id && (
                              <span>Registro #{notif.registro_relacionado_id}</span>
                            )}
                            <span>{notif.unread ? 'No leída' : 'Leída'}</span>
                          </div>
                        </div>
                      </div>

                      {/* Acciones de fila */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {notif.unread && (
                          <button
                            type="button"
                            onClick={() => handleMarkAsRead(notif)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-[#131b2e] hover:bg-slate-200 dark:hover:bg-[#1c2842] text-slate-700 dark:text-slate-200 text-xs font-bold border border-slate-200 dark:border-[#1c2a44] cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Marcar leída
                          </button>
                        )}

                        {notif.produccion_id && (
                          <button
                            type="button"
                            onClick={async () => {
                              if (notif.unread) await handleMarkAsRead(notif);
                              setModalProdId(notif.produccion_id);
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-[#39A900] dark:text-[#49e619] text-xs font-bold border border-emerald-200 dark:border-emerald-900/50 cursor-pointer"
                          >
                            <GitBranch className="w-3.5 h-3.5" />
                            Trazabilidad
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleOpenRelated(notif)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#39A900] hover:bg-[#329300] text-white text-xs font-bold cursor-pointer border-none"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Abrir
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteNotification(notif)}
                          title="Eliminar notificación"
                          aria-label="Eliminar notificación"
                          className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-600 dark:text-rose-400 border border-rose-200/70 dark:border-rose-900/40 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* Paginación de Notificaciones */}
            <footer className="px-5 py-3.5 bg-slate-50/70 dark:bg-[#111827] border-t border-slate-200 dark:border-[#1c2a44] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
              <span>
                Mostrando página <strong>{notiPage}</strong> de <strong>{notiTotalPages}</strong> ({notiTotalCount} registros) · Sincronización automática activa
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={notiPage <= 1}
                  onClick={() => setNotiPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white dark:bg-[#0d121e] border border-slate-200 dark:border-[#1c2a44] font-bold disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" /> Anterior
                </button>
                <button
                  type="button"
                  disabled={notiPage >= notiTotalPages}
                  onClick={() => setNotiPage((p) => Math.min(notiTotalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white dark:bg-[#0d121e] border border-slate-200 dark:border-[#1c2a44] font-bold disabled:opacity-40 cursor-pointer"
                >
                  Siguiente <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </footer>
          </div>
        </section>
      )}

      {/* =========================================================
          PESTAÑA 2: HISTORIAL DE REGISTROS Y TRAZABILIDAD
      ========================================================= */}
      {mainTab === 'historial' && (
        <section className="space-y-5">
          {/* Filtros de Trazabilidad */}
          <div className="bg-white dark:bg-[#0d121e] rounded-2xl p-4 sm:p-5 border border-slate-200 dark:border-[#1c2a44] space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Filter className="w-4 h-4 text-[#39A900]" />
                Filtros de Trazabilidad
              </div>
              <button
                type="button"
                onClick={() => {
                  setHistFiltros({
                    produccion_id: '',
                    fecha_inicio: '',
                    fecha_fin: '',
                    galpon: '',
                    modulo: '',
                    estado: '',
                  });
                  setHistPage(1);
                }}
                className="text-xs font-bold text-[#39A900] dark:text-[#49e619] hover:underline bg-transparent border-none cursor-pointer"
              >
                Limpiar filtros
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              {/* ID de producción */}
              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                  ID Producción
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Ej. 6"
                    value={histFiltros.produccion_id}
                    onChange={(e) => {
                      setHistFiltros((prev) => ({ ...prev, produccion_id: e.target.value }));
                      setHistPage(1);
                    }}
                    className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-[#131b2e] border border-slate-200 dark:border-[#1c2a44] text-sm text-slate-800 dark:text-slate-100 outline-none"
                  />
                </div>
              </div>

              {/* Fecha Inicio */}
              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                  Desde
                </label>
                <input
                  type="date"
                  value={histFiltros.fecha_inicio}
                  onChange={(e) => {
                    setHistFiltros((prev) => ({ ...prev, fecha_inicio: e.target.value }));
                    setHistPage(1);
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#131b2e] border border-slate-200 dark:border-[#1c2a44] text-sm text-slate-800 dark:text-slate-100 outline-none"
                />
              </div>

              {/* Fecha Fin */}
              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                  Hasta
                </label>
                <input
                  type="date"
                  value={histFiltros.fecha_fin}
                  onChange={(e) => {
                    setHistFiltros((prev) => ({ ...prev, fecha_fin: e.target.value }));
                    setHistPage(1);
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#131b2e] border border-slate-200 dark:border-[#1c2a44] text-sm text-slate-800 dark:text-slate-100 outline-none"
                />
              </div>

              {/* Galpón */}
              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                  Galpón
                </label>
                <select
                  value={histFiltros.galpon}
                  onChange={(e) => {
                    setHistFiltros((prev) => ({ ...prev, galpon: e.target.value }));
                    setHistPage(1);
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#131b2e] border border-slate-200 dark:border-[#1c2a44] text-sm text-slate-800 dark:text-slate-100 outline-none"
                >
                  <option value="">Todos los galpones</option>
                  {galpones.map((g) => {
                    const num = g.galp_numero_galpon ?? g.numeroGalpon ?? g.galpon ?? g.id;
                    return (
                      <option key={g.galpon_id || g.id} value={String(num)}>
                        Galpón {num}
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* Módulo */}
              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                  Módulo
                </label>
                <select
                  value={histFiltros.modulo}
                  onChange={(e) => {
                    setHistFiltros((prev) => ({ ...prev, modulo: e.target.value }));
                    setHistPage(1);
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#131b2e] border border-slate-200 dark:border-[#1c2a44] text-sm text-slate-800 dark:text-slate-100 outline-none"
                >
                  <option value="">Todos los módulos</option>
                  <option value="Produccion">Producción</option>
                  <option value="Clasificacion">Clasificación</option>
                  <option value="Finanzas">Finanzas</option>
                </select>
              </div>

              {/* Estado */}
              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                  Estado
                </label>
                <select
                  value={histFiltros.estado}
                  onChange={(e) => {
                    setHistFiltros((prev) => ({ ...prev, estado: e.target.value }));
                    setHistPage(1);
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#131b2e] border border-slate-200 dark:border-[#1c2a44] text-sm text-slate-800 dark:text-slate-100 outline-none"
                >
                  <option value="">Todos los estados</option>
                  <option value="Activo">Activo</option>
                  <option value="Pendiente">Pendiente</option>
                  <option value="Completado">Completado</option>
                  <option value="Modificado">Modificado</option>
                  <option value="Anulado">Anulado</option>
                </select>
              </div>
            </div>
          </div>

          {/* Tabla de Registros de Trazabilidad */}
          <div className="bg-white dark:bg-[#0d121e] rounded-2xl border border-slate-200 dark:border-[#1c2a44] overflow-hidden shadow-xs">
            {histError && (
              <div className="p-4 bg-rose-50 dark:bg-rose-950/30 border-b border-rose-200 dark:border-rose-900/50 text-sm text-rose-700 dark:text-rose-300">
                {histError}
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[900px]">
                <thead>
                  <tr className="bg-slate-50 dark:bg-[#111827] border-b border-slate-200 dark:border-[#1c2a44] text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="px-4 py-3.5">ID Producción</th>
                    <th className="px-4 py-3.5">Fecha</th>
                    <th className="px-4 py-3.5">Galpón</th>
                    <th className="px-4 py-3.5">Cantidad producida</th>
                    <th className="px-4 py-3.5">Estado clasificación</th>
                    <th className="px-4 py-3.5">Estado financiero</th>
                    <th className="px-4 py-3.5">Responsable</th>
                    <th className="px-4 py-3.5 text-center">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1c2a44] text-sm">
                  {histLoading ? (
                    <tr>
                      <td colSpan={8} className="py-14 text-center text-slate-500 dark:text-slate-400">
                        Consultando trazabilidad en MySQL...
                      </td>
                    </tr>
                  ) : historialRows.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-14 text-center text-slate-500 dark:text-slate-400">
                        No se encontraron registros de producción con los filtros seleccionados.
                      </td>
                    </tr>
                  ) : (
                    historialRows.map((row) => (
                      <tr
                        key={row.produccion_id}
                        className="hover:bg-slate-50/70 dark:hover:bg-[#131b2e]/60 transition-colors"
                      >
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-extrabold text-slate-900 dark:text-white">
                              #{row.produccion_id}
                            </span>
                            {row.estado_produccion === 'Anulado' && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                                Anulada
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-slate-400 dark:text-slate-500">
                            {row.total_eventos} evento(s)
                          </span>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                            {row.fecha}
                          </span>
                          <span className="text-xs text-slate-400 dark:text-slate-500">
                            {row.hora ? `${row.hora} · ` : ''}{row.jornada}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-slate-200">
                            {row.galpon}
                          </span>
                        </td>

                        <td className="px-4 py-3.5">
                          <span className="font-extrabold text-slate-900 dark:text-white block">
                            {Number(row.cantidad_producida || 0).toLocaleString('es-CO')} uds
                          </span>
                          <span className="text-[11px] text-slate-400 dark:text-slate-500">
                            B:{row.huevos_buenos} · R:{row.huevos_rotos} · D:{row.huevos_descarte}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${ESTADO_HIST_BADGE[row.estado_clasificacion] || ESTADO_HIST_BADGE.Pendiente}`}>
                            {row.estado_clasificacion}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="flex flex-col items-start gap-0.5">
                            <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${ESTADO_HIST_BADGE[row.estado_financiero] || ESTADO_HIST_BADGE['Sin movimientos']}`}>
                              {row.estado_financiero}
                            </span>
                            {row.total_ingresos_relacionados > 0 && (
                              <span className="text-[11px] font-bold text-[#39A900] dark:text-[#49e619]">
                                {formatCurrency(row.total_ingresos_relacionados)}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 text-slate-700 dark:text-slate-300 font-medium">
                          {row.responsable}
                        </td>

                        <td className="px-4 py-3.5 text-center">
                          <button
                            type="button"
                            onClick={() => setModalProdId(row.produccion_id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#39A900] hover:bg-[#329300] text-white text-xs font-bold cursor-pointer border-none transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Ver detalles
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <footer className="px-5 py-3.5 bg-slate-50/70 dark:bg-[#111827] border-t border-slate-200 dark:border-[#1c2a44] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
              <span>
                Página <strong>{histPage}</strong> de <strong>{histTotalPages}</strong> ({histTotalCount} producciones)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={histPage <= 1}
                  onClick={() => setHistPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white dark:bg-[#0d121e] border border-slate-200 dark:border-[#1c2a44] font-bold disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" /> Anterior
                </button>
                <button
                  type="button"
                  disabled={histPage >= histTotalPages}
                  onClick={() => setHistPage((p) => Math.min(histTotalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white dark:bg-[#0d121e] border border-slate-200 dark:border-[#1c2a44] font-bold disabled:opacity-40 cursor-pointer"
                >
                  Siguiente <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </footer>
          </div>
        </section>
      )}

      {alertaAbrirNotificacion && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="alerta-abrir-notificacion-titulo"
            className="w-full max-w-xl rounded-2xl bg-white px-6 py-7 text-center shadow-2xl dark:bg-[#111827] sm:px-10 sm:py-8"
          >
            <AlertTriangle className="mx-auto mb-5 h-8 w-8 text-amber-500" aria-hidden="true" />
            <h2 id="alerta-abrir-notificacion-titulo" className="text-xl font-extrabold text-slate-900 dark:text-white sm:text-2xl">
              No se pudo abrir la notificaci?n
            </h2>
            <div className="mt-7 flex justify-center">
              <button
                type="button"
                onClick={() => setAlertaAbrirNotificacion(false)}
                className="rounded-xl border border-slate-300 px-6 py-3 font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Entendido
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Modal de Detalle de Trazabilidad */}
      <ModalTrazabilidad
        isOpen={Boolean(modalProdId)}
        produccionId={modalProdId}
        onClose={() => setModalProdId(null)}
      />
    </div>
  );
}
