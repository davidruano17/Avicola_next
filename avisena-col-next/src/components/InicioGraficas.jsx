"use client";

import { useEffect, useState } from 'react';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import api from '@/services/api';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Tooltip, Legend, Filler);

const cardClass = 'bg-white dark:bg-[#0d121e] p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-[#1c2a44]';
const emptyClass = 'h-64 flex items-center justify-center text-sm text-slate-400';

export default function InicioGraficas() {
  const [datos, setDatos] = useState({ produccion: [], galpones: [], calibres: [], mortalidad: [] });
  const [kpis, setKpis] = useState({ produccion: 0, buenos: 0, rotos: 0, descarte: 0, promedio: 0, calidad: 0, mortalidad: 0, incidentes: 0, ingresos: 0, gastos: 0, balance: 0 });
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    let activo = true;
    async function cargarGraficas() {
      try {
        const [produccionRes, clasificacionRes, mortalidadRes, dashboardRes] = await Promise.all([
          api.get('/reportes/filtrar/', { tipoReporte: 'Producci\u00f3n de huevos' }),
          api.get('/reportes/filtrar/', { tipoReporte: 'Clasificacion de huevos' }),
          api.get('/reportes/filtrar/', { tipoReporte: 'Mortalidad de aves' }),
          api.get('/reportes/dashboard/').catch(() => null),
        ]);
        const produccionRows = Array.isArray(produccionRes?.datos) ? produccionRes.datos : [];
        const porFecha = new Map();
        const porGalpon = new Map();
        for (const registro of produccionRows) {
          const fecha = registro.fecha || registro.prod_fecha_recoleccion;
          if (!fecha) continue;
          const dia = porFecha.get(fecha) || { fecha, buenos: 0, rotos: 0, descarte: 0 };
          dia.buenos += Number(registro.huevosBuenos || 0);
          dia.rotos += Number(registro.huevosRotos || 0);
          dia.descarte += Number(registro.descarte || 0);
          porFecha.set(fecha, dia);

          const galpon = registro.galpon || 'Sin galp\u00f3n';
          const resumen = porGalpon.get(galpon) || { galpon, total: 0, fechas: new Set() };
          resumen.total += Number(registro.totalHuevos ?? registro.huevosBuenos ?? 0) || 0;
          resumen.fechas.add(fecha);
          porGalpon.set(galpon, resumen);
        }

        const calibres = ['AAA', 'AA', 'A', 'B', 'C', 'Jumbo'];
        const totalesCalibre = Object.fromEntries(calibres.map((tipo) => [tipo, 0]));
        const clasificaciones = Array.isArray(clasificacionRes?.datos) ? clasificacionRes.datos : [];
        for (const registro of clasificaciones) {
          let detalles = registro.detalles || {};
          if (typeof detalles === 'string') {
            try { detalles = JSON.parse(detalles); } catch { detalles = {}; }
          }
          for (const tipo of calibres) totalesCalibre[tipo] += Number(detalles?.[tipo]?.hoy || 0);
        }

        const causas = new Map();
        const mortalidades = Array.isArray(mortalidadRes?.datos) ? mortalidadRes.datos : [];
        for (const registro of mortalidades) {
          const cantidad = Number(registro.cantidad ?? registro.mort_cantidad_aves ?? 0);
          if (cantidad <= 0) continue;
          const causa = String(registro.causa || registro.mort_causa_muerte || 'No especificada');
          causas.set(causa, (causas.get(causa) || 0) + cantidad);
        }

        const resumenProduccion = produccionRes?.resumen || {};
        const produccionTotal = Number(resumenProduccion.totalCantidad ?? produccionRows.reduce((sum, item) => sum + Number(item.totalHuevos ?? item.huevosBuenos ?? 0), 0));
        const huevosBuenos = Number(resumenProduccion.totalHuevosBuenos ?? produccionRows.reduce((sum, item) => sum + Number(item.huevosBuenos || 0), 0));
        const huevosRotos = Number(resumenProduccion.totalHuevosRotos ?? produccionRows.reduce((sum, item) => sum + Number(item.huevosRotos || 0), 0));
        const huevosDescarte = Number(resumenProduccion.totalHuevosDescarte ?? produccionRows.reduce((sum, item) => sum + Number(item.descarte || 0), 0));
        const resumenMortalidad = mortalidadRes?.resumen || {};
        const totalMortalidad = Number(resumenMortalidad.totalCantidad ?? mortalidades.reduce((sum, item) => sum + Number(item.cantidad ?? item.mort_cantidad_aves ?? 0), 0));
        const balance = dashboardRes?.balance_financiero || {};
        if (activo) setKpis({
          produccion: produccionTotal,
          buenos: huevosBuenos,
          rotos: huevosRotos,
          descarte: huevosDescarte,
          promedio: porFecha.size ? Math.round(produccionTotal / porFecha.size) : 0,
          calidad: produccionTotal ? Number((huevosBuenos / produccionTotal * 100).toFixed(1)) : 0,
          mortalidad: totalMortalidad,
          incidentes: mortalidades.length,
          ingresos: Number(balance.total_ingresos || 0),
          gastos: Number(balance.total_gastos || 0),
          balance: Number(balance.utilidad_neta || 0),
        });

        if (activo) setDatos({
          produccion: [...porFecha.values()].sort((a, b) => a.fecha.localeCompare(b.fecha)),
          galpones: [...porGalpon.values()].map(({ galpon, total, fechas }) => ({
            galpon,
            total,
            promedio: fechas.size ? Number((total / fechas.size).toFixed(1)) : 0,
          })),
          calibres: calibres.map((tipo) => ({ tipo, cantidad: totalesCalibre[tipo] })).filter((item) => item.cantidad > 0),
          mortalidad: [...causas.entries()].map(([causa, cantidad]) => ({ causa, cantidad })),
        });
      } catch (error) {
        console.error('No se pudieron cargar las gr?ficas de Inicio.', error);
        if (activo) setDatos({ produccion: [], galpones: [], calibres: [], mortalidad: [] });
      } finally {
        if (activo) setCargando(false);
      }
    }
    cargarGraficas();
    return () => { activo = false; };
  }, []);

  const lineData = {
    labels: datos.produccion.map((item) => item.fecha),
    datasets: [
      { label: 'Huevos Buenos', data: datos.produccion.map((item) => item.buenos), borderColor: '#22c55e', backgroundColor: 'rgba(34,197,94,.1)', fill: true, tension: .35, borderWidth: 2.5 },
      { label: 'Huevos Rotos', data: datos.produccion.map((item) => item.rotos), borderColor: '#f59e0b', backgroundColor: 'rgba(245,158,11,.05)', tension: .3, borderWidth: 1.8 },
      { label: 'Descarte', data: datos.produccion.map((item) => item.descarte), borderColor: '#ef4444', backgroundColor: 'rgba(239,68,68,.05)', tension: .3, borderWidth: 1.8 },
    ],
  };
  const barData = {
    labels: datos.galpones.map((item) => item.galpon),
    datasets: [
      { label: 'Huevos Producidos', data: datos.galpones.map((item) => item.total), backgroundColor: '#3b82f6', borderRadius: 8 },
      { label: 'Promedio Diario', data: datos.galpones.map((item) => item.promedio), backgroundColor: '#10b981', borderRadius: 8 },
    ],
  };
  const doughnutOptions = { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'right', labels: { boxWidth: 12 } } } };

  return (
    <section className="space-y-6">
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <article className={`${cardClass} p-6`}>
          <p className="text-slate-500 font-medium text-xs uppercase tracking-wider">Producci&oacute;n Total</p>
          <h2 className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">{kpis.produccion.toLocaleString('es-CO')}</h2>
          <p className="text-xs text-slate-400 mt-1">Promedio: {kpis.promedio.toLocaleString('es-CO')} huevos/d&#237;a</p>
          <p className="text-xs text-slate-500 mt-4"><span className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-1 font-bold">N/D</span> <span className="ml-2">vs periodo anterior</span></p>
        </article>
        <article className={`${cardClass} p-6`}>
          <p className="text-slate-500 font-medium text-xs uppercase tracking-wider">Tasa de Calidad (Aptos)</p>
          <h2 className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">{kpis.calidad}%</h2>
          <p className="text-xs text-slate-400 mt-1">{kpis.buenos.toLocaleString('es-CO')} huevos buenos</p>
          <div className="mt-4 flex justify-between text-xs text-slate-500"><span>Rotos: {kpis.rotos.toLocaleString('es-CO')}</span><span>Descarte: {kpis.descarte.toLocaleString('es-CO')}</span></div>
        </article>
        <article className={`${cardClass} p-6`}>
          <p className="text-slate-500 font-medium text-xs uppercase tracking-wider">Mortalidad Acumulada</p>
          <h2 className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">{kpis.mortalidad.toLocaleString('es-CO')}</h2>
          <p className="text-xs text-slate-400 mt-1">{kpis.incidentes.toLocaleString('es-CO')} incidentes registrados</p>
          <p className="text-xs text-slate-500 mt-4"><span className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-1 font-bold">N/D</span> <span className="ml-2">vs periodo anterior</span></p>
        </article>
        <article className={`${cardClass} p-6`}>
          <p className="text-slate-500 font-medium text-xs uppercase tracking-wider">Balance Operativo</p>
          <h2 className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">${Math.abs(kpis.balance).toLocaleString('es-CO')}</h2>
          <p className="text-xs text-slate-400 mt-1">{kpis.balance >= 0 ? 'Super&aacute;vit neto' : 'D&eacute;ficit operativo'}</p>
          <div className="mt-4 flex justify-between text-xs text-slate-500"><span>Ingresos: ${kpis.ingresos.toLocaleString('es-CO')}</span><span>Gastos: ${kpis.gastos.toLocaleString('es-CO')}</span></div>
        </article>
      </section>
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <article className={`${cardClass} lg:col-span-2`}>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-1">{"Evoluci\u00f3n Temporal de la Producci\u00f3n"}</h2>
          <p className="text-xs text-slate-500 mb-4">Monitoreo diario de huevos aptos, roturas y descartes</p>
          <div className="h-72 w-full">
            {cargando ? <div className={emptyClass}>Cargando datos...</div> : datos.produccion.length ? (
              <Line data={lineData} options={{ responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, plugins: { legend: { position: 'top', labels: { boxWidth: 12 } } }, scales: { y: { beginAtZero: true, grid: { color: 'rgba(200,200,200,.15)' } }, x: { grid: { display: false } } } }} />
            ) : <div className={emptyClass}>No hay registros para mostrar.</div>}
          </div>
        </article>
        <article className={cardClass}>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-1">{"Rendimiento por Galp\u00f3n"}</h2>
          <p className="text-xs text-slate-500 mb-4">Producci\u00f3n total acumulada vs promedio diario</p>
          <div className="h-72 w-full">
            {cargando ? <div className={emptyClass}>Cargando datos...</div> : datos.galpones.length ? (
              <Bar data={barData} options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { boxWidth: 10 } } }, scales: { y: { beginAtZero: true, grid: { color: 'rgba(200,200,200,.15)' } }, x: { grid: { display: false } } } }} />
            ) : <div className={emptyClass}>Sin datos de galpones.</div>}
          </div>
        </article>
      </section>
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <article className={cardClass}>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-1">{"Distribuci\u00f3n por Calibre (Clasificaci\u00f3n)"}</h2>
          <p className="text-xs text-slate-500 mb-4">Participaci\u00f3n porcentual de calibres AAA, AA, A, B, C y Jumbo</p>
          <div className="h-64 flex items-center justify-center">
            {cargando ? <div className={emptyClass}>Cargando datos...</div> : datos.calibres.length ? (
              <Doughnut data={{ labels: datos.calibres.map((item) => `Tipo ${item.tipo}`), datasets: [{ data: datos.calibres.map((item) => item.cantidad), backgroundColor: ['#22c55e', '#3b82f6', '#f59e0b', '#a855f7', '#06b6d4', '#64748b'], borderWidth: 2, hoverOffset: 6 }] }} options={doughnutOptions} />
            ) : <span className="text-sm text-slate-400">Sin clasificaciones en el periodo.</span>}
          </div>
        </article>
        <article className={cardClass}>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-1">Causas Principales de Mortalidad</h2>
          <p className="text-xs text-slate-500 mb-4">Diagn\u00f3stico de bajas biol\u00f3gicas y factores predisponentes</p>
          <div className="h-64 flex items-center justify-center">
            {cargando ? <div className={emptyClass}>Cargando datos...</div> : datos.mortalidad.length ? (
              <Doughnut data={{ labels: datos.mortalidad.map((item) => item.causa), datasets: [{ data: datos.mortalidad.map((item) => item.cantidad), backgroundColor: ['#ef4444', '#f97316', '#eab308', '#8b5cf6', '#06b6d4', '#64748b'], borderWidth: 2, hoverOffset: 6 }] }} options={doughnutOptions} />
            ) : <span className="text-sm text-slate-400">Mortalidad nula en este periodo.</span>}
          </div>
        </article>
      </section>
    </section>
  );
}
