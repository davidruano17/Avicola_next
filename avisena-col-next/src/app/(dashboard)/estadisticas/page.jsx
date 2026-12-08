'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import api from '@/services/api';
import { consultarAsistente } from '@/services/assistant';
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Filter,
  RefreshCw,
  Download,
  FileSpreadsheet,
  FileText,
  Sparkles,
  Send,
  HelpCircle,
  Activity,
  Layers,
  DollarSign,
  Info
} from 'lucide-react';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

export default function EstadisticasPage() {
  // ─── FILTROS Y PARÁMETROS ───
  const [fechaInicio, setFechaInicio] = useState('');
  const [fechaFin, setFechaFin] = useState('');
  const [galpon, setGalpon] = useState('todos');
  const [galpones, setGalpones] = useState([]);
  const [modulo, setModulo] = useState('general');
  const [filtroPreset, setFiltroPreset] = useState('todos');

  // ─── ESTADOS DE DATOS ───
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState(null);
  const [stats, setStats] = useState(null);

  // ─── ASISTENTE IA ───
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiMessages, setAiMessages] = useState([]);
  const [aiEngineStatus, setAiEngineStatus] = useState({ model: '', active: false });

  // ─── PAGINACIÓN TABLA ───
  const [currentPage, setCurrentPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState('');
  const recordsPerPage = 7;

  // ─── CARGA INICIAL DESDE DJANGO ───
  useEffect(() => {
    syncLocalAndFetch();
  }, [fechaInicio, fechaFin, galpon, modulo]);

  useEffect(() => {
    let cancelado = false;

    async function cargarGalpones() {
      try {
        const respuesta = await api.get('galpones/');
        const filas = Array.isArray(respuesta)
          ? respuesta
          : Array.isArray(respuesta?.results)
            ? respuesta.results
            : [];
        const existentes = filas
          .map((item) => {
            const id = item.galpon_id ?? item.galponId ?? item.id;
            const numero = item.galp_numero_galpon ?? item.numeroGalpon ?? item.galpon ?? id;
            return id == null ? null : { id: String(id), numero: String(numero) };
          })
          .filter(Boolean)
          .sort((a, b) => Number(a.numero) - Number(b.numero) || Number(a.id) - Number(b.id));

        if (!cancelado) {
          setGalpones(existentes);
          setGalpon((actual) =>
            actual === 'todos' || existentes.some((item) => item.id === String(actual))
              ? actual
              : 'todos'
          );
        }
      } catch (err) {
        console.error('No se pudieron cargar los galpones para el filtro:', err);
        if (!cancelado) setGalpones([]);
      }
    }

    cargarGalpones();
    return () => {
      cancelado = true;
    };
  }, []);

  // Aplica presets de fecha
  const aplicarPresetFechas = (preset) => {
    setFiltroPreset(preset);
    const hoy = new Date();
    if (preset === '7dias') {
      const inicio = new Date(hoy.getTime() - 7 * 86400000);
      setFechaInicio(inicio.toISOString().slice(0, 10));
      setFechaFin(hoy.toISOString().slice(0, 10));
    } else if (preset === '30dias') {
      const inicio = new Date(hoy.getTime() - 30 * 86400000);
      setFechaInicio(inicio.toISOString().slice(0, 10));
      setFechaFin(hoy.toISOString().slice(0, 10));
    } else {
      setFechaInicio('');
      setFechaFin('');
    }
  };

  /**
  * Consulta las métricas y registros persistidos mediante los endpoints Django existentes.
   */
  const syncLocalAndFetch = async () => {
    setLoading(true);
    setError(null);
    setSyncing(true);

    try {
      const filtros = {
        galpon: galpon !== 'todos' ? galpon : undefined,
        fechaInicio: fechaInicio || undefined,
        fechaFin: fechaFin || undefined,
      };
      const filtrosDashboard = {
        galpon_id: galpon !== 'todos' ? galpon : undefined,
        fecha_inicio: fechaInicio || undefined,
        fecha_fin: fechaFin || undefined,
      };
      const [dashboard, produccion, clasificacion, mortalidad, morbilidad] = await Promise.all([
        api.get('reportes/dashboard/', filtrosDashboard),
        api.get('reportes/filtrar/', { ...filtros, tipoReporte: 'Producción de huevos' }),
        api.get('reportes/filtrar/', { ...filtros, tipoReporte: 'Clasificacion de huevos' }),
        api.get('reportes/filtrar/', { ...filtros, tipoReporte: 'Mortalidad de aves' }),
        api.get('reportes/filtrar/', { ...filtros, tipoReporte: 'Morbilidad de aves' }),
      ]);

      const resumen = dashboard?.resumen_general || {};
      const produccionRows = Array.isArray(produccion?.datos) ? produccion.datos : [];
      const produccionPorFecha = new Map();
      const produccionPorGalpon = new Map();
      for (const registro of produccionRows) {
        const fecha = registro.fecha || registro.prod_fecha_recoleccion;
        if (!fecha) continue;
        const daily = produccionPorFecha.get(fecha) || { fecha, buenos: 0, rotos: 0, descarte: 0, total: 0 };
        daily.buenos += Number(registro.huevosBuenos || 0);
        daily.rotos += Number(registro.huevosRotos || 0);
        daily.descarte += Number(registro.descarte || 0);
        daily.total += Number(registro.totalHuevos || 0);
        produccionPorFecha.set(fecha, daily);

        const nombreGalpon = registro.galpon || 'Sin galpón';
        const resumenGalpon = produccionPorGalpon.get(nombreGalpon) || {
          galpon: nombreGalpon,
          totalHuevos: 0,
          fechas: new Set(),
        };
        resumenGalpon.totalHuevos += Number(registro.totalHuevos ?? registro.huevosBuenos ?? 0) || 0;
        resumenGalpon.fechas.add(fecha);
        produccionPorGalpon.set(nombreGalpon, resumenGalpon);
      }
      const tendenciaProduccion = [...produccionPorFecha.values()].sort((a, b) => a.fecha.localeCompare(b.fecha));
      const incluir = (nombre) => modulo === 'general' || modulo === nombre;
      const clasificacionRows = Array.isArray(clasificacion?.datos) ? clasificacion.datos : [];
      const calibres = ['AAA', 'AA', 'A', 'B', 'C', 'Jumbo'];
      const cantidadesPorCalibre = Object.fromEntries(calibres.map((tipo) => [tipo, 0]));

      for (const registro of clasificacionRows) {
        if (registro.anulado) continue;
        const detalles = registro.detalles || {};
        for (const tipo of calibres) {
          const cantidad = Number(detalles[tipo]?.hoy || 0);
          if (Number.isFinite(cantidad)) cantidadesPorCalibre[tipo] += cantidad;
        }
      }

      const calibreHuevos = calibres
        .map((tipo) => ({ tipo, cantidad: cantidadesPorCalibre[tipo] }))
        .filter((item) => item.cantidad > 0);

      const mortalidadRows = Array.isArray(mortalidad?.datos) ? mortalidad.datos : [];
      const causasAgrupadas = new Map();
      for (const registro of mortalidadRows) {
        const cantidad = Number(registro.cantidad ?? registro.mort_cantidad_aves ?? 0);
        if (!Number.isFinite(cantidad) || cantidad <= 0) continue;
        const causa = String(registro.causa || registro.mort_causa_muerte || 'No especificada').trim() || 'No especificada';
        causasAgrupadas.set(causa, (causasAgrupadas.get(causa) || 0) + cantidad);
      }
      const causasMortalidad = [...causasAgrupadas.entries()]
        .map(([causa, cantidad]) => ({ causa, cantidad }))
        .sort((a, b) => b.cantidad - a.cantidad);
      const kpis = {
        totalHuevosProducidos: incluir('produccion') ? Number(produccion?.resumen?.totalCantidad || 0) : 0,
        totalHuevosBuenos: incluir('produccion') ? Number(produccion?.resumen?.totalHuevosBuenos || 0) : 0,
        totalHuevosRotos: incluir('produccion') ? Number(produccion?.resumen?.totalHuevosRotos || 0) : 0,
        totalHuevosDescarte: incluir('produccion') ? Number(produccion?.resumen?.totalHuevosDescarte || 0) : 0,
        totalMortalidad: incluir('mortalidad') ? Number(mortalidad?.resumen?.totalCantidad || 0) : 0,
        totalMorbilidadAfectados: incluir('morbilidad') ? Number(morbilidad?.resumen?.totalCantidad || 0) : 0,
        ingresosTotales: incluir('finanzas') ? Number(dashboard?.balance_financiero?.total_ingresos || 0) : 0,
        gastosTotales: incluir('finanzas') ? Number(dashboard?.balance_financiero?.total_gastos || 0) : 0,
        balanceFinanciero: incluir('finanzas') ? Number(dashboard?.balance_financiero?.utilidad_neta || 0) : 0,
        variacionProduccion: null,
        variacionMortalidad: null,
        porcentajeHuevosBuenos: produccion?.resumen?.totalCantidad
          ? Number(((produccion.resumen.totalHuevosBuenos || 0) / produccion.resumen.totalCantidad * 100).toFixed(1))
          : 0,
        promedioHuevosDiarios: tendenciaProduccion.length
          ? Math.round(Number(produccion?.resumen?.totalCantidad || 0) / tendenciaProduccion.length)
          : 0,
      };
      const conclusiones = [
        `Producción consultada: ${kpis.totalHuevosProducidos.toLocaleString('es-CO')} huevos en ${tendenciaProduccion.length} días con registros.`,
        `Mortalidad consultada: ${kpis.totalMortalidad.toLocaleString('es-CO')} aves; morbilidad: ${kpis.totalMorbilidadAfectados.toLocaleString('es-CO')} aves afectadas.`,
      ];

      setStats({
        success: true,
        kpis,
        clasificaciones: clasificacionRows.slice(-20),
        tendencias: { produccion: tendenciaProduccion },
        distribuciones: {
          porGalpon: [...produccionPorGalpon.values()].map(({ galpon: galponNombre, totalHuevos, fechas }) => ({
            galpon: galponNombre,
            totalHuevos,
            promedioHuevosDiarios: fechas.size ? Number((totalHuevos / fechas.size).toFixed(1)) : 0,
          })),
          calibreHuevos: incluir('clasificacion') ? calibreHuevos : [],
          causasMortalidad: incluir('mortalidad') ? causasMortalidad : [],
        },
        conclusiones,
        anomalias: [],
        periodo: { inicio: fechaInicio || 'Todo el historial', fin: fechaFin || 'Hoy' },
        metadatos: { motorBaseDatos: 'MySQL mediante Django REST Framework', ultimaActualizacion: new Date().toISOString() },
      });

      // Iniciar el panel de IA con un diagnóstico predeterminado si está vacío
      if (aiMessages.length === 0 && conclusiones.length) {
        setAiMessages([
          {
            role: 'assistant',
            content: conclusiones.join('\n\n')
          }
        ]);
      }
    } catch (err) {
      console.error(err);
      setError(err.message || 'No se pudieron cargar las estadísticas.');
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  };

  // ─── CONSULTAR ASISTENTE IA ───
  const handleAskAI = async (questionToAsk) => {
    const q = (questionToAsk || aiQuestion).trim();
    if (!q || aiLoading || !stats) return;

    const userMsg = { role: 'user', content: q };
    setAiMessages((prev) => [...prev, userMsg]);
    setAiQuestion('');
    setAiLoading(true);

    try {
      const data = await consultarAsistente({
        message: q,
        history: aiMessages.slice(-4),
      });

      setAiEngineStatus({
        model: 'Gemini',
        active: true
      });

      setAiMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: data?.response || 'El asistente no devolvió contenido.',
        }
      ]);
    } catch (err) {
      setAiMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: err.message || 'No fue posible comunicar con el asistente. Inténtalo de nuevo más tarde.',
          fallback: true
        }
      ]);
    } finally {
      setAiLoading(false);
    }
  };

  // ─── EXPORTACIONES ───
  const exportarAExcel = () => {
    if (!stats) return;
    const wb = XLSX.utils.book_new();

    // Hoja 1: KPIs
    const kpiData = [
      ['Indicador', 'Valor', 'Variación'],
      ['Total Huevos Producidos', stats?.kpis?.totalHuevosProducidos, stats?.kpis?.variacionProduccion === null ? 'N/D' : `${stats?.kpis?.variacionProduccion ?? 0}%`],
      ['Huevos Buenos (Aptos)', stats?.kpis?.totalHuevosBuenos, `${stats?.kpis?.porcentajeHuevosBuenos}%`],
      ['Huevos Rotos', stats?.kpis?.totalHuevosRotos, ''],
      ['Huevos Descarte', stats?.kpis?.totalHuevosDescarte, ''],
      ['Total Mortalidad Aves', stats?.kpis?.totalMortalidad, stats?.kpis?.variacionMortalidad === null ? 'N/D' : `${stats?.kpis?.variacionMortalidad ?? 0}%`],
      ['Aves Afectadas Morbilidad', stats?.kpis?.totalMorbilidadAfectados, ''],
      ['Ingresos Totales (COP)', stats?.kpis?.ingresosTotales, ''],
      ['Gastos Totales (COP)', stats?.kpis?.gastosTotales, ''],
      ['Balance Neto (COP)', stats?.kpis?.balanceFinanciero, '']
    ];
    const wsKpis = XLSX.utils.aoa_to_sheet(kpiData);
    XLSX.utils.book_append_sheet(wb, wsKpis, 'Resumen_KPIs');

    // Hoja 2: Serie Temporal
    if (stats.tendencias?.produccion?.length) {
      const wsProd = XLSX.utils.json_to_sheet(stats.tendencias.produccion);
      XLSX.utils.book_append_sheet(wb, wsProd, 'Produccion_Diaria');
    }

    // Hoja 3: Galpones
    if (stats.distribuciones?.porGalpon?.length) {
      const wsGalp = XLSX.utils.json_to_sheet(stats.distribuciones.porGalpon);
      XLSX.utils.book_append_sheet(wb, wsGalp, 'Rendimiento_Galpones');
    }

    XLSX.writeFile(wb, `AVISENA_Estadisticas_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const exportarAPDF = () => {
    if (!stats) return;
    const doc = new jsPDF();

    doc.setFillColor(70, 200, 25);
    doc.rect(0, 0, 210, 24, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('AVISENA COL - INFORME ESTADÍSTICO Y ANALÍTICO', 14, 12);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text(`Generado: ${new Date().toLocaleString('es-CO')} | Periodo: ${stats.periodo?.inicio} al ${stats.periodo?.fin}`, 14, 18);

    doc.setTextColor(30, 30, 30);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('1. Indicadores Clave de Desempeño (KPIs)', 14, 34);

    const kpiRows = [
      ['Total Huevos Producidos', stats?.kpis?.totalHuevosProducidos?.toLocaleString('es-CO'), stats?.kpis?.variacionProduccion === null ? 'N/D' : `${stats?.kpis?.variacionProduccion ?? 0}%`],
      ['Huevos Buenos (Calidad Comercial)', stats?.kpis?.totalHuevosBuenos?.toLocaleString('es-CO'), `${stats?.kpis?.porcentajeHuevosBuenos}%`],
      ['Huevos Rotos y Descarte', `${(stats?.kpis?.totalHuevosRotos || 0) + (stats?.kpis?.totalHuevosDescarte || 0)}`, ''],
      ['Mortalidad Acumulada', `${stats?.kpis?.totalMortalidad || 0} aves`, stats?.kpis?.variacionMortalidad === null ? 'N/D' : `${stats?.kpis?.variacionMortalidad ?? 0}%`],
      ['Balance Financiero Operativo', `$${(stats?.kpis?.balanceFinanciero || 0).toLocaleString('es-CO')}`, '']
    ];

    autoTable(doc, {
      startY: 38,
      head: [['Métrica', 'Valor Registrado', 'Variación vs Periodo Previo']],
      body: kpiRows,
      theme: 'striped',
      headStyles: { fillColor: [40, 140, 20] }
    });

    const nextY = doc.lastAutoTable.finalY + 12;
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('2. Diagnóstico y Conclusiones Técnicas', 14, nextY);

    const conclusionLines = (stats.conclusiones || []).map((c) => [c]);
    autoTable(doc, {
      startY: nextY + 4,
      head: [['Conclusión y Hallazgo Estadístico']],
      body: conclusionLines,
      theme: 'grid',
      headStyles: { fillColor: [50, 60, 80] }
    });

    doc.save(`AVISENA_Reporte_Estadistico_${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  const exportarACSV = () => {
    if (!stats?.tendencias?.produccion?.length) return;
    const headers = ['Fecha', 'Huevos Buenos', 'Huevos Rotos', 'Descarte', 'Total'];
    const rows = stats.tendencias.produccion.map((r) => [r.fecha, r.buenos, r.rotos, r.descarte, r.total]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `produccion_estadisticas_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // ─── CONFIGURACIONES DE GRÁFICAS (CHART.JS) ───
  const lineChartData = useMemo(() => {
    const dates = stats?.tendencias?.produccion?.map((p) => p.fecha) || [];
    const buenos = stats?.tendencias?.produccion?.map((p) => p.buenos) || [];
    const rotos = stats?.tendencias?.produccion?.map((p) => p.rotos) || [];
    const descarte = stats?.tendencias?.produccion?.map((p) => p.descarte) || [];

    return {
      labels: dates,
      datasets: [
        {
          label: 'Huevos Buenos',
          data: buenos,
          borderColor: '#22c55e',
          backgroundColor: 'rgba(34, 197, 94, 0.1)',
          fill: true,
          tension: 0.35,
          borderWidth: 2.5
        },
        {
          label: 'Huevos Rotos',
          data: rotos,
          borderColor: '#f59e0b',
          backgroundColor: 'rgba(245, 158, 11, 0.05)',
          fill: false,
          tension: 0.3,
          borderWidth: 1.8
        },
        {
          label: 'Descarte',
          data: descarte,
          borderColor: '#ef4444',
          backgroundColor: 'rgba(239, 68, 68, 0.05)',
          fill: false,
          tension: 0.3,
          borderWidth: 1.8
        }
      ]
    };
  }, [stats]);

  const barChartGalponData = useMemo(() => {
    const galpones = stats?.distribuciones?.porGalpon?.map((g) => g.galpon) || [];
    const totales = stats?.distribuciones?.porGalpon?.map((g) => Number(g.totalHuevos) || 0) || [];
    const promedios = stats?.distribuciones?.porGalpon?.map((g) => Number(g.promedioHuevosDiarios) || 0) || [];

    return {
      labels: galpones,
      datasets: [
        {
          label: 'Huevos Producidos',
          data: totales,
          backgroundColor: '#3b82f6',
          borderRadius: 8
        },
        {
          label: 'Promedio Diario',
          data: promedios,
          backgroundColor: '#10b981',
          borderRadius: 8
        }
      ]
    };
  }, [stats]);

  const doughnutHuevoData = useMemo(() => {
    const items = stats?.distribuciones?.calibreHuevos || [];
    return {
      labels: items.map((i) => `Tipo ${i.tipo}`),
      datasets: [
        {
          data: items.map((i) => i.cantidad),
          backgroundColor: ['#22c55e', '#3b82f6', '#f59e0b', '#a855f7', '#06b6d4', '#64748b'],
          borderWidth: 2,
          hoverOffset: 6
        }
      ]
    };
  }, [stats]);

  const doughnutMortaData = useMemo(() => {
    const items = stats?.distribuciones?.causasMortalidad || [];
    return {
      labels: items.map((i) => i.causa),
      datasets: [
        {
          data: items.map((i) => i.cantidad),
          backgroundColor: ['#ef4444', '#f97316', '#eab308', '#ec4899', '#8b5cf6', '#6b7280'],
          borderWidth: 2,
          hoverOffset: 6
        }
      ]
    };
  }, [stats]);

  // ─── FILTRADO Y PAGINACIÓN DE TABLA DETALLADA ───
  const filteredTableData = useMemo(() => {
    const list = stats?.tendencias?.produccion || [];
    if (!searchTerm) return list;
    return list.filter((r) => r.fecha.toLowerCase().includes(searchTerm.toLowerCase()));
  }, [stats, searchTerm]);

  const totalPages = Math.ceil(filteredTableData.length / recordsPerPage) || 1;
  const currentTableRecords = useMemo(() => {
    const start = (currentPage - 1) * recordsPerPage;
    return filteredTableData.slice(start, start + recordsPerPage);
  }, [filteredTableData, currentPage]);

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-16">
      {/* ─── ENCABEZADO ─── */}
      <section className="bg-white dark:bg-[#0d121e] rounded-2xl p-6 sm:p-8 shadow-sm border border-slate-100 dark:border-[#1c2a44] flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-xl">
              <BarChart3 className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
                Estadísticas y Análisis
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Seguimiento de postura, rendimiento por galpón, análisis de mortalidad y gráficas estadísticas en tiempo real.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={syncLocalAndFetch}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-semibold rounded-xl transition-all cursor-pointer disabled:opacity-50"
            title="Recalcular indicadores desde la base de datos"
          >
            <RefreshCw className={`w-4 h-4 ${loading || syncing ? 'animate-spin text-emerald-500' : ''}`} />
            {syncing ? 'Sincronizando...' : 'Actualizar'}
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={exportarAExcel}
              disabled={!stats}
              className="flex items-center gap-2 px-3 py-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 text-xs sm:text-sm font-semibold rounded-xl transition-all cursor-pointer border border-emerald-200 dark:border-emerald-800"
              title="Descargar libro de cálculo en Excel (.xlsx)"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Excel</span>
            </button>

            <button
              onClick={exportarAPDF}
              disabled={!stats}
              className="flex items-center gap-2 px-3 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 text-xs sm:text-sm font-semibold rounded-xl transition-all cursor-pointer border border-rose-200 dark:border-rose-800"
              title="Descargar informe ejecutivo en PDF (.pdf)"
            >
              <FileText className="w-4 h-4" />
              <span>PDF</span>
            </button>
          </div>
        </div>
      </section>

      {/* ─── BARRA DE FILTROS INTERACTIVOS ─── */}
      <section className="bg-white dark:bg-[#0d121e] rounded-2xl p-5 shadow-sm border border-slate-100 dark:border-[#1c2a44] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200 font-semibold text-sm">
            <Filter className="w-4 h-4 text-emerald-500" />
            <span>Filtros de Análisis</span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={() => aplicarPresetFechas('todos')}
              className={`px-3 py-1 text-xs rounded-lg font-medium transition-colors cursor-pointer ${
                filtroPreset === 'todos'
                  ? 'bg-emerald-500 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              Histórico Completo
            </button>
            <button
              onClick={() => aplicarPresetFechas('7dias')}
              className={`px-3 py-1 text-xs rounded-lg font-medium transition-colors cursor-pointer ${
                filtroPreset === '7dias'
                  ? 'bg-emerald-500 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              Últimos 7 días
            </button>
            <button
              onClick={() => aplicarPresetFechas('30dias')}
              className={`px-3 py-1 text-xs rounded-lg font-medium transition-colors cursor-pointer ${
                filtroPreset === '30dias'
                  ? 'bg-emerald-500 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              Últimos 30 días
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
              Fecha Desde
            </label>
            <input
              type="date"
              value={fechaInicio}
              onChange={(e) => {
                setFechaInicio(e.target.value);
                setFiltroPreset('custom');
              }}
              className="w-full h-10 px-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
              Fecha Hasta
            </label>
            <input
              type="date"
              value={fechaFin}
              onChange={(e) => {
                setFechaFin(e.target.value);
                setFiltroPreset('custom');
              }}
              className="w-full h-10 px-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
              Galpón
            </label>
            <select
              value={galpon}
              onChange={(e) => setGalpon(e.target.value)}
              className="w-full h-10 px-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="todos">Todos los galpones</option>
              {galpones.map((item) => (
                <option key={item.id} value={item.id}>
                  Galpón {item.numero}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
              Módulo de Análisis
            </label>
            <select
              value={modulo}
              onChange={(e) => setModulo(e.target.value)}
              className="w-full h-10 px-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="general">Visión Integral (General)</option>
              <option value="produccion">Producción de Huevos</option>
              <option value="mortalidad">Mortalidad y Bajas</option>
              <option value="clasificacion">Calidad y Clasificación</option>
              <option value="finanzas">Finanzas y Rendimiento</option>
            </select>
          </div>
        </div>

        {stats?.metadatos && (
          <div className="flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500 pt-2 border-t border-slate-100 dark:border-slate-800/60">
            <span>Fuente: {stats.metadatos.motorBaseDatos}</span>
            <span>Último cálculo: {new Date(stats.metadatos.ultimaActualizacion).toLocaleTimeString('es-CO')}</span>
          </div>
        )}
      </section>

      {/* ─── MENSAJE DE ERROR ─── */}
      {error && (
        <div className="p-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-2xl text-rose-700 dark:text-rose-300 text-sm flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* ─── TARJETAS KPI PRINCIPALES ─── */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* KPI 1: Producción de Huevos */}
        <div className="bg-white dark:bg-[#0d121e] p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-[#1c2a44] relative overflow-hidden">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-slate-500 dark:text-slate-400 font-medium text-xs uppercase tracking-wider">
                Producción Total
              </p>
              <h3 className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
                {stats?.kpis?.totalHuevosProducidos?.toLocaleString('es-CO') || '0'}
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Promedio: {stats?.kpis?.promedioHuevosDiarios || 0} huevos/día
              </p>
            </div>
            <div className="p-2.5 bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400 rounded-xl">
              <Layers className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-lg ${
                stats?.kpis?.variacionProduccion === null
                  ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                  : stats?.kpis?.variacionProduccion >= 0
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                    : 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300'
              }`}
            >
              {stats?.kpis?.variacionProduccion === null ? (
                <Info className="w-3.5 h-3.5" />
              ) : stats?.kpis?.variacionProduccion >= 0 ? (
                <TrendingUp className="w-3.5 h-3.5" />
              ) : (
                <TrendingDown className="w-3.5 h-3.5" />
              )}
              {stats?.kpis?.variacionProduccion === null
                ? 'N/D'
                : `${stats?.kpis?.variacionProduccion > 0 ? '+' : ''}${stats?.kpis?.variacionProduccion}%`}
            </span>
            <span className="text-[11px] text-slate-400">vs periodo anterior</span>
          </div>
        </div>

        {/* KPI 2: Tasa de Calidad */}
        <div className="bg-white dark:bg-[#0d121e] p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-[#1c2a44]">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-slate-500 dark:text-slate-400 font-medium text-xs uppercase tracking-wider">
                Tasa de Calidad (Aptos)
              </p>
              <h3 className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
                {stats?.kpis?.porcentajeHuevosBuenos || 0}%
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                {stats?.kpis?.totalHuevosBuenos?.toLocaleString('es-CO') || 0} huevos buenos
              </p>
            </div>
            <div className="p-2.5 bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400 rounded-xl">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Rotos: {stats?.kpis?.totalHuevosRotos || 0}</span>
            <span>Descarte: {stats?.kpis?.totalHuevosDescarte || 0}</span>
          </div>
        </div>

        {/* KPI 3: Mortalidad Acumulada */}
        <div className="bg-white dark:bg-[#0d121e] p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-[#1c2a44]">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-slate-500 dark:text-slate-400 font-medium text-xs uppercase tracking-wider">
                Mortalidad Acumulada
              </p>
              <h3 className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
                {stats?.kpis?.totalMortalidad || 0}
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                {stats?.kpis?.eventosMortalidad || 0} incidentes registrados
              </p>
            </div>
            <div className="p-2.5 bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400 rounded-xl">
              <Activity className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-lg ${
                stats?.kpis?.variacionMortalidad === null
                  ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                  : stats?.kpis?.variacionMortalidad <= 0
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                    : 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300'
              }`}
            >
              {stats?.kpis?.variacionMortalidad === null ? (
                <Info className="w-3.5 h-3.5" />
              ) : stats?.kpis?.variacionMortalidad <= 0 ? (
                <TrendingDown className="w-3.5 h-3.5" />
              ) : (
                <TrendingUp className="w-3.5 h-3.5" />
              )}
              {stats?.kpis?.variacionMortalidad === null
                ? 'N/D'
                : `${stats?.kpis?.variacionMortalidad > 0 ? '+' : ''}${stats?.kpis?.variacionMortalidad}%`}
            </span>
            <span className="text-[11px] text-slate-400">vs periodo anterior</span>
          </div>
        </div>

        {/* KPI 4: Balance Financiero */}
        <div className="bg-white dark:bg-[#0d121e] p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-[#1c2a44]">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-slate-500 dark:text-slate-400 font-medium text-xs uppercase tracking-wider">
                Balance Operativo
              </p>
              <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
                ${Math.abs(stats?.kpis?.balanceFinanciero || 0).toLocaleString('es-CO')}
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                {(stats?.kpis?.balanceFinanciero || 0) >= 0 ? 'Superávit neto' : 'Déficit operativo'}
              </p>
            </div>
            <div className="p-2.5 bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400 rounded-xl">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Ingresos: ${(stats?.kpis?.ingresosTotales || 0).toLocaleString('es-CO')}</span>
            <span>Gastos: ${(stats?.kpis?.gastosTotales || 0).toLocaleString('es-CO')}</span>
          </div>
        </div>
      </section>
    </div>
  );
}
