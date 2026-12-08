'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  Egg,
  Layers,
  DollarSign,
  ShieldAlert,
  Clock,
  User,
  CheckCircle2,
  AlertTriangle,
  Ban,
  Edit3,
  PlusCircle,
} from 'lucide-react';
import api from '@/services/api';

const MODULO_CONFIG = {
  Produccion: {
    label: 'Producción',
    icon: Egg,
    badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
    dot: 'bg-[#39A900] text-white',
  },
  Clasificacion: {
    label: 'Clasificación',
    icon: Layers,
    badge: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
    dot: 'bg-amber-500 text-white',
  },
  Finanzas: {
    label: 'Finanzas',
    icon: DollarSign,
    badge: 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300',
    dot: 'bg-blue-600 text-white',
  },
  Sistema: {
    label: 'Sistema',
    icon: ShieldAlert,
    badge: 'bg-slate-100 text-slate-800 dark:bg-zinc-800 dark:text-slate-300',
    dot: 'bg-slate-600 text-white',
  },
};

const ESTADO_CONFIG = {
  Creado: {
    badge: 'bg-sky-100 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300',
    icon: PlusCircle,
  },
  Modificado: {
    badge: 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
    icon: Edit3,
  },
  Completado: {
    badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
    icon: CheckCircle2,
  },
  Anulado: {
    badge: 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300',
    icon: Ban,
  },
  Activo: {
    badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
    icon: CheckCircle2,
  },
  Pendiente: {
    badge: 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
    icon: Clock,
  },
};

const formatCurrency = (val) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: 0,
  }).format(Number(val || 0));

function renderDatosAdicionales(datos) {
  if (!datos || typeof datos !== 'object' || Object.keys(datos).length === 0) return null;

  const etiquetas = {
    fecha: 'Fecha',
    hora: 'Hora',
    jornada: 'Jornada',
    semana_produccion: 'Semana prod.',
    huevos_buenos: 'Buenos',
    huevos_rotos: 'Rotos',
    huevos_descarte: 'Descarte',
    total_huevos: 'Total huevos',
    total_unidades: 'Clasificados',
    panales: 'Panales',
    sobrantes: 'Sobrantes',
    monto_total: 'Monto',
    panales_vendidos: 'Panales vendidos',
    clasificacion_panal: 'Calibre',
    tipo_operacion: 'Tipo op.',
    categoria: 'Categoría',
    estado: 'Estado',
    anulado_por: 'Anulado por',
  };

  if (datos.antes && datos.despues) {
    const campos = Object.keys(datos.despues).filter(
      (k) => datos.antes[k] !== datos.despues[k] && etiquetas[k]
    );
    if (campos.length === 0) return null;
    return (
      <div className="mt-2.5 flex flex-wrap gap-2">
        {campos.map((k) => (
          <span
            key={k}
            className="inline-flex items-center gap-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-900/50 px-2.5 py-1 text-[11px] text-amber-900 dark:text-amber-200"
          >
            <strong>{etiquetas[k]}:</strong>
            <span className="line-through opacity-70">{String(datos.antes[k])}</span>
            <span>→</span>
            <span className="font-bold">{String(datos.despues[k])}</span>
          </span>
        ))}
      </div>
    );
  }

  const base = datos.registro_anulado || datos;
  const pares = Object.entries(base)
    .filter(([k, v]) => etiquetas[k] && v !== null && v !== undefined && v !== '')
    .slice(0, 8);

  if (pares.length === 0) return null;

  return (
    <div className="mt-2.5 flex flex-wrap gap-1.5">
      {pares.map(([k, v]) => (
        <span
          key={k}
          className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-zinc-800/80 px-2 py-0.5 text-[11px] text-slate-600 dark:text-slate-300"
        >
          <span className="font-semibold">{etiquetas[k]}:</span>
          <span>{k === 'monto_total' ? formatCurrency(v) : String(v)}</span>
        </span>
      ))}
    </div>
  );
}

export default function ModalTrazabilidad({ isOpen, produccionId, onClose }) {
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [detalle, setDetalle] = useState(null);

  useEffect(() => {
    if (!isOpen || !produccionId) return;
    let cancelado = false;

    async function cargarDetalle() {
      setCargando(true);
      setError('');
      try {
        const res = await api.get(`/historial/produccion/${produccionId}/`);
        if (!cancelado) setDetalle(res);
      } catch (err) {
        if (!cancelado) {
          setError(err?.message || 'No se pudo cargar el detalle de trazabilidad.');
          setDetalle(null);
        }
      } finally {
        if (!cancelado) setCargando(false);
      }
    }

    cargarDetalle();
    return () => {
      cancelado = true;
    };
  }, [isOpen, produccionId]);

  if (!isOpen) return null;

  return (
    <dialog
      open
      className="fixed inset-0 z-50 flex items-center justify-center bg-transparent p-3 sm:p-4 m-0 w-full h-full max-w-none"
    >
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />

      <article className="relative z-10 w-full max-w-4xl max-h-[92vh] overflow-hidden rounded-3xl bg-white dark:bg-[#0d121e] border border-slate-200 dark:border-[#1c2a44] shadow-2xl flex flex-col">
        {/* Header */}
        <header className="flex items-center justify-between gap-4 px-5 sm:px-7 py-4 border-b border-slate-200 dark:border-[#1c2a44] bg-slate-50/80 dark:bg-[#111827]">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#49e619]/15 text-[#39A900] dark:text-[#49e619]">
                <Clock className="w-5 h-5" />
              </span>
              <div>
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white leading-tight">
                  Trazabilidad de Producción #{produccionId}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Recorrido cronológico completo: recolección, clasificación, finanzas y auditoría
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar detalle de trazabilidad"
            className="h-9 w-9 rounded-xl flex items-center justify-center bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-500 hover:text-slate-800 dark:text-slate-300 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Body */}
        <div className="p-5 sm:p-7 overflow-y-auto space-y-6 flex-1">
          {cargando && (
            <div className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">
              Cargando línea de tiempo desde MySQL...
            </div>
          )}

          {!cargando && error && (
            <div className="rounded-2xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 p-4 text-sm text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {!cargando && !error && detalle && (
            <>
              {/* Tarjetas resumen del ciclo */}
              <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* 1. Producción */}
                <div className="rounded-2xl border border-slate-200 dark:border-[#1c2a44] bg-slate-50/60 dark:bg-[#131b2e] p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#39A900] dark:text-[#49e619]">
                      1. Producción
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${(ESTADO_CONFIG[detalle.estado_produccion] || ESTADO_CONFIG.Activo).badge}`}>
                      {detalle.estado_produccion}
                    </span>
                  </div>
                  <p className="text-xl font-black text-slate-900 dark:text-white">
                    {Number(detalle.cantidad || 0).toLocaleString('es-CO')} huevos
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Buenos: <strong>{detalle.huevos_buenos}</strong> · Rotos: <strong>{detalle.huevos_rotos}</strong> · Descarte: <strong>{detalle.huevos_descarte}</strong>
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {detalle.galpon} · {detalle.fecha} {detalle.hora ? `(${detalle.hora})` : ''}
                  </p>
                </div>

                {/* 2. Clasificación */}
                <div className="rounded-2xl border border-slate-200 dark:border-[#1c2a44] bg-slate-50/60 dark:bg-[#131b2e] p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                      2. Clasificación
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${(ESTADO_CONFIG[detalle.estado_clasificacion] || ESTADO_CONFIG.Pendiente).badge}`}>
                      {detalle.estado_clasificacion}
                    </span>
                  </div>
                  {detalle.clasificacion ? (
                    <>
                      <p className="text-xl font-black text-slate-900 dark:text-white">
                        {detalle.clasificacion.codigo} ({detalle.clasificacion.unidades} uds)
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {detalle.clasificacion.panales} panales · {detalle.clasificacion.totalSobrantes} sobrantes
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Valor ref.: <strong>{detalle.clasificacion.total}</strong> · {detalle.clasificacion.fecha}
                      </p>
                    </>
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400 pt-2">
                      Aún no se ha registrado clasificación para esta recolección.
                    </p>
                  )}
                </div>

                {/* 3. Finanzas */}
                <div className="rounded-2xl border border-slate-200 dark:border-[#1c2a44] bg-slate-50/60 dark:bg-[#131b2e] p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                      3. Finanzas
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                      {detalle.finanzas?.length || 0} mov.
                    </span>
                  </div>
                  {detalle.finanzas && detalle.finanzas.length > 0 ? (
                    <div className="space-y-1.5 max-h-24 overflow-y-auto pr-1">
                      {detalle.finanzas.map((f) => (
                        <div
                          key={f.id}
                          className="flex items-center justify-between text-xs border-b border-slate-200/60 dark:border-zinc-800 pb-1 last:border-none"
                        >
                          <span className="truncate max-w-[140px] font-semibold text-slate-700 dark:text-slate-200" title={f.concepto}>
                            #{f.id} {f.concepto}
                          </span>
                          <span className={`font-bold ${f.estado === 'Cancelado' ? 'line-through text-rose-500' : f.tipo === 'Ingreso' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-700 dark:text-slate-300'}`}>
                            {formatCurrency(f.monto)}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400 pt-2">
                      Sin ventas u operaciones financieras asociadas aún.
                    </p>
                  )}
                </div>
              </section>

              {/* Línea de tiempo cronológica */}
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    Línea de tiempo cronológica ({detalle.eventos?.length || 0} eventos)
                  </h4>
                  {detalle.responsable && (
                    <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                      <User className="w-3.5 h-3.5" />
                      Responsable inicial: <strong className="text-slate-700 dark:text-slate-200">{detalle.responsable}</strong>
                    </span>
                  )}
                </div>

                {(!detalle.eventos || detalle.eventos.length === 0) ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 dark:border-zinc-700 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    No hay eventos históricos registrados todavía para esta producción.
                  </div>
                ) : (
                  <ol className="relative border-l-2 border-slate-200 dark:border-[#1c2a44] ml-4 space-y-5 pl-6">
                    {detalle.eventos.map((ev) => {
                      const modCfg = MODULO_CONFIG[ev.modulo] || MODULO_CONFIG.Sistema;
                      const estCfg = ESTADO_CONFIG[ev.estado] || ESTADO_CONFIG.Creado;
                      const ModIcon = modCfg.icon;
                      return (
                        <li key={ev.evento_id} className="relative">
                          <span
                            className={`absolute -left-[35px] top-1 flex h-7 w-7 items-center justify-center rounded-full ring-4 ring-white dark:ring-[#0d121e] ${modCfg.dot}`}
                          >
                            <ModIcon className="w-3.5 h-3.5" />
                          </span>

                          <div className="rounded-2xl border border-slate-200 dark:border-[#1c2a44] bg-white dark:bg-[#111827] p-4 shadow-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${modCfg.badge}`}>
                                  {modCfg.label}
                                </span>
                                <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${estCfg.badge}`}>
                                  {ev.estado}
                                </span>
                                <h5 className="text-sm font-bold text-slate-900 dark:text-white">
                                  {ev.tipo_evento}
                                </h5>
                              </div>
                              <span className="text-xs font-medium text-slate-400 dark:text-slate-500">
                                {ev.fecha_formateada || ev.fecha_evento}
                              </span>
                            </div>

                            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                              {ev.descripcion}
                            </p>

                            {renderDatosAdicionales(ev.datos_adicionales)}

                            <div className="mt-2.5 flex flex-wrap items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400">
                              <span className="inline-flex items-center gap-1">
                                <User className="w-3 h-3" />
                                Usuario: <strong className="text-slate-700 dark:text-slate-200">{ev.usuario_nombre || 'Sistema'}</strong>
                              </span>
                              {ev.galpon && <span>{ev.galpon}</span>}
                              {ev.registro_relacionado_id && (
                                <span>Registro relacionado #{ev.registro_relacionado_id}</span>
                              )}
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </section>
            </>
          )}
        </div>

        {/* Footer */}
        <footer className="px-5 sm:px-7 py-3.5 border-t border-slate-200 dark:border-[#1c2a44] bg-slate-50/70 dark:bg-[#111827] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#39A900] hover:bg-[#329300] text-white font-bold text-sm cursor-pointer border-none"
          >
            Cerrar
          </button>
        </footer>
      </article>
    </dialog>
  );
}
