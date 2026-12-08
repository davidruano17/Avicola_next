'use client';

import React, { useState, useEffect, useRef } from "react";
import api from "@/services/api";
import { Search, Pencil } from "lucide-react";
import ConfirmDeleteModal from "@/components/ConfirmDeleteModal";

const formatDots = (num) => {
  if (!num) return "";
  let val = num.toString().replace(/\D/g, "");
  return val.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
};

const cleanNum = (str) => {
  if (!str) return 0;
  return parseFloat(str.toString().replace(/\./g, '').replace('$', '').trim()) || 0;
};

const formatCurrency = (val) => new Intl.NumberFormat('es-CO', {
  style: 'currency', currency: 'COP', minimumFractionDigits: 0
}).format(val);

const formatPanalesOriginal = (unidades) => {
  if (!unidades || unidades === 0) {
    return { principal: "0 panales", sobrante: "+0 uds para mañana" };
  }
  const panales = Math.floor(unidades / 30);
  const residuo = unidades % 30;
  return {
    principal: `${panales} ${panales === 1 ? 'panal' : 'panales'}`,
    sobrante: `+${residuo} uds para mañana`
  };
};

const formatExactPanalesText = (unidades) => {
  if (!unidades || unidades === 0) return "0 uds";
  const panales = Math.floor(unidades / 30);
  const residuo = unidades % 30;
  if (panales === 0) return `${residuo} uds`;
  if (residuo === 0) return `${panales} ${panales === 1 ? 'panal' : 'panales'}`;
  return `${panales} ${panales === 1 ? 'panal' : 'panales'} y ${residuo} uds`;
};

const getUnidades = (reg) => {
  return reg.unidades !== undefined ? reg.unidades : (reg.panales || 0);
};

const CLASIFICACIONES = ['C', 'B', 'A', 'AA', 'AAA', 'Jumbo'];

const PRECIOS_PANAL_BASE = {
  C: "10.500",
  B: "12.000",
  A: "13.500",
  AA: "15.000",
  AAA: "16.500",
  Jumbo: "18.000"
};

const initialTableData = {
  C: { hoy: "", anterior: 0, precio: PRECIOS_PANAL_BASE.C },
  B: { hoy: "", anterior: 0, precio: PRECIOS_PANAL_BASE.B },
  A: { hoy: "", anterior: 0, precio: PRECIOS_PANAL_BASE.A },
  AA: { hoy: "", anterior: 0, precio: PRECIOS_PANAL_BASE.AA },
  AAA: { hoy: "", anterior: 0, precio: PRECIOS_PANAL_BASE.AAA },
  Jumbo: { hoy: "", anterior: 0, precio: PRECIOS_PANAL_BASE.Jumbo }
};

export default function ClasificacionView() {
  const [modals, setModals] = useState({
    registro: false,
    exito: false,
    borrado: false,
    editar: false
  });

  const [step, setStep] = useState(1);
  const [tableData, setTableData] = useState(initialTableData);
  const [generalInfo, setGeneralInfo] = useState({
    fecha: new Date().toISOString().split('T')[0],
    galpon: "",
    responsable: "",
    observaciones: ""
  });

  const [historial, setHistorial] = useState([]);
  const [ingresosFinancieros, setIngresosFinancieros] = useState([]);
  const [alertaFinanzas, setAlertaFinanzas] = useState(false);
  const [filtroGalpon, setFiltroGalpon] = useState("");
  const filtroGalponRef = useRef(null);
  const [selectedRecordIndex, setSelectedRecordIndex] = useState(null);
  const [formEdicion, setFormEdicion] = useState({ fecha: "", responsable: "", observaciones: "", detalles: {} });
  const [huevosProduccionEditada, setHuevosProduccionEditada] = useState(null);
  const [produccionDraftEdicion, setProduccionDraftEdicion] = useState(null);
  const [confirmacionActualizar, setConfirmacionActualizar] = useState(null);
  const [confirmacionIrAProduccion, setConfirmacionIrAProduccion] = useState(false);
  const [guardandoEdicion, setGuardandoEdicion] = useState(false);
  const [clasificacionPorEliminar, setClasificacionPorEliminar] = useState(null);
  const [eliminandoClasificacion, setEliminandoClasificacion] = useState(false);

  const [produccionOrigen, setProduccionOrigen] = useState(null);
  const [produccionesPendientes, setProduccionesPendientes] = useState([]);
  const [galponesDisponibles, setGalponesDisponibles] = useState([]);
  const [nombreResponsable, setNombreResponsable] = useState("");
  const [alertaFormulario, setAlertaFormulario] = useState("");

  useEffect(() => {
    let activo = true;
    const cargarDatosFormulario = async () => {
      try {
        const respuesta = await api.get('/galpones/');
        const lista = Array.isArray(respuesta) ? respuesta : (respuesta?.results || []);
        if (activo) setGalponesDisponibles(lista);
      } catch (error) {
        console.error('No se pudieron cargar los galpones disponibles.', error);
      }
      try {
        const userId = localStorage.getItem('user_id') || 'admin';
        const perfil = JSON.parse(localStorage.getItem(`user_profile_${userId}`) || 'null');
        const nombre = perfil?.name?.trim();
        if (activo && nombre) setNombreResponsable(nombre);
      } catch (error) {
        console.error('No se pudo completar el responsable con el perfil autenticado.', error);
      }
    };
    cargarDatosFormulario();
    return () => { activo = false; };
  }, []);

  useEffect(() => {
    const galponProduccion = produccionOrigen?.galpon;
    const galponComparable = String(galponProduccion || '').replace(/^galp[oó]n\s*/i, '').trim();
    const galponCoincidente = galponesDisponibles.find((g) => {
      const numero = String(g.galp_numero_galpon ?? g.numeroGalpon ?? g.galpon ?? g.id ?? '').replace(/^galp[oó]n\s*/i, '').trim();
      return numero === galponComparable;
    });
    const valorGalponProduccion = galponCoincidente
      ? String(galponCoincidente.galp_numero_galpon ?? galponCoincidente.numeroGalpon ?? galponCoincidente.galpon ?? galponCoincidente.id ?? '')
      : galponComparable;
    const numeroGalponPrimero = galponesDisponibles.length
      ? String(galponesDisponibles[0].galp_numero_galpon ?? galponesDisponibles[0].numeroGalpon ?? galponesDisponibles[0].galpon ?? galponesDisponibles[0].id ?? '')
      : '';
    setGeneralInfo((prev) => ({
      ...prev,
      galpon: valorGalponProduccion || prev.galpon || numeroGalponPrimero,
      responsable: prev.responsable || produccionOrigen?.trabajador || nombreResponsable,
    }));
  }, [galponesDisponibles, nombreResponsable, produccionOrigen]);

  useEffect(() => {
    const selectedStr = localStorage.getItem("produccionSeleccionada");
    if (selectedStr) {
      try {
        const selected = JSON.parse(selectedStr);
        setProduccionOrigen(selected);
        setGeneralInfo({
          fecha: selected.fecha || new Date().toISOString().split('T')[0],
          galpon: selected.galpon || "",
          responsable: selected.trabajador || "",
          observaciones: selected.notes || selected.notas || ""
        });
        setModals(prev => ({ ...prev, registro: true }));
      } catch (e) {
        console.error("Error al cargar produccionSeleccionada:", e);
      }
    }
  }, []);

  useEffect(() => {
    async function sincronizarPendientes() {
      try {
        const res = await api.get('/produccion/pendientes/');
        const pList = Array.isArray(res) ? res : (res?.results || []);
        setProduccionesPendientes(pList);
      } catch {
        setProduccionesPendientes([]);
      }
    }
    sincronizarPendientes();
  }, [modals.registro]);

  const handleDesvincularRecoleccion = () => {
    localStorage.removeItem("produccionSeleccionada");
    setProduccionOrigen(null);
    setGeneralInfo({
      fecha: new Date().toISOString().split('T')[0],
      galpon: "",
      responsable: "",
      observaciones: ""
    });
  };

  useEffect(() => {
    async function cargarClasificaciones() {
      try {
        const [res, pendRes, finRes] = await Promise.all([
          api.get('/produccion/clasificacion/'),
          api.get('/produccion/pendientes/'),
          api.get('/finanzas/').catch(() => null),
        ]);
        const lista = Array.isArray(res) ? res : (res?.results || []);
        setHistorial(lista);
        const finanzasLista = Array.isArray(finRes) ? finRes : (finRes?.results || []);
        setIngresosFinancieros(finanzasLista.filter((item) => item.tipo === 'Ingreso' && item.estado !== 'Cancelado'));
        const pList = Array.isArray(pendRes) ? pendRes : (pendRes?.results || []);
        setProduccionesPendientes(pList);
      } catch {
        setHistorial([]);
        setProduccionesPendientes([]);
      }
    }
    cargarClasificaciones();
  }, []);

  useEffect(() => {
    if (historial.length > 0) {
      const ultimoRegistro = historial[historial.length - 1];
      const ultimosSobrantes = ultimoRegistro.sobrantesSiguiente || ultimoRegistro.sobrantesParaManana;
      if (ultimosSobrantes) {
        setTableData(prev => {
          const actualizado = { ...prev };
          CLASIFICACIONES.forEach(tipo => {
            actualizado[tipo] = {
              ...actualizado[tipo],
              anterior: ultimosSobrantes[tipo] || 0
            };
          });
          return actualizado;
        });
      } else {
        setTableData(prev => {
          const limpiado = { ...prev };
          CLASIFICACIONES.forEach(tipo => {
            limpiado[tipo] = { ...limpiado[tipo], anterior: 0 };
          });
          return limpiado;
        });
      }
    } else {
      setTableData(prev => {
        const limpiado = { ...prev };
        CLASIFICACIONES.forEach(tipo => {
          limpiado[tipo] = { ...limpiado[tipo], anterior: 0 };
        });
        return limpiado;
      });
    }
  }, [historial]);

  const openModal = (name) => setModals(prev => ({ ...prev, [name]: true }));
  const closeModal = (name) => {
    setModals(prev => ({ ...prev, [name]: false }));
    if (name === 'editar') {
      setHuevosProduccionEditada(null);
      setConfirmacionActualizar(null);
      setConfirmacionIrAProduccion(false);
      if (produccionDraftEdicion) {
        sessionStorage.removeItem('avisena_actualizacion_produccion_clasificada');
        setProduccionDraftEdicion(null);
      }
    }
    if (name === 'registro') {
      setStep(1);
      localStorage.removeItem("produccionSeleccionada");
      setProduccionOrigen(null);
    }
  };

  const obtenerSiguienteId = () => {
    if (historial.length === 0) return 1;
    const ultimoId = String(historial[historial.length - 1].codigo || historial[historial.length - 1].id || "");
    const partes = ultimoId.split('-');
    const num = parseInt(partes.length > 1 ? partes[1] : partes[0], 10);
    return isNaN(num) ? historial.length + 1 : num + 1;
  };

  const handleLimpiarFormulario = () => {
    setTableData(initialTableData);
    setGeneralInfo({
      fecha: new Date().toISOString().split('T')[0],
      galpon: "",
      lote: "",
      responsable: "",
      observaciones: ""
    });
    closeModal('registro');
    openModal('borrado');
  };

  const handleTableChange = (tipo, field, value) => {
    setTableData(prev => ({
      ...prev,
      [tipo]: {
        ...prev[tipo],
        [field]: field === 'precio'
          ? formatDots(value)
          : (value === "" ? "" : parseInt(value) || 0)
      }
    }));
  };

  const totales = CLASIFICACIONES.reduce((acc, key) => {
    const row = tableData[key];
    if (!row) return acc;

    const tieneIngreso = row.hoy !== "" && !isNaN(parseInt(row.hoy));
    const hoy = parseInt(row.hoy) || 0;
    const anterior = parseInt(row.anterior) || 0;
    const acumulado = tieneIngreso ? hoy + anterior : 0;
    const precio = cleanNum(row.precio);
    const panalesAcumulados = Math.floor(acumulado / 30);
    const sub = panalesAcumulados * precio;

    acc.unidades += hoy;
    acc.panales += panalesAcumulados;
    acc.dinero += sub;
    return acc;
  }, { unidades: 0, panales: 0, dinero: 0 });

  const sobrantesPorTipo = CLASIFICACIONES.reduce((acc, tipo) => {
    const row = tableData[tipo];
    if (row) {
      const tieneIngreso = row.hoy !== "" && !isNaN(parseInt(row.hoy));
      const hoy = parseInt(row.hoy) || 0;
      const anterior = parseInt(row.anterior) || 0;
      const totalAcumulado = tieneIngreso ? hoy + anterior : 0;
      acc[tipo] = totalAcumulado % 30;
    } else {
      acc[tipo] = 0;
    }
    return acc;
  }, {});

  const totalSobrantesUnidades = Object.values(sobrantesPorTipo).reduce((a, b) => a + b, 0);

  const obtenerTextoDesglose = (data) => {
    if (!data) return "Ninguno";
    return CLASIFICACIONES
      .map(tipo => {
        const row = data[tipo];
        if (!row) return null;
        const cant = parseInt(row.hoy) || 0;
        return cant > 0 ? `${cant} ${tipo}` : null;
      })
      .filter(Boolean)
      .join(', ') || "Ninguno";
  };

  const obtenerTextoSobrantes = (dataSobrantes) => {
    if (!dataSobrantes) return "Ninguno";
    return CLASIFICACIONES
      .map(tipo => {
        const cant = dataSobrantes[tipo] || 0;
        return cant > 0 ? `${cant} ${tipo}` : null;
      })
      .filter(Boolean)
      .join(', ') || "Ninguno";
  };

  const handleContinuarPaso2 = () => {
    if (!produccionOrigen) {
      setAlertaFormulario('Debe seleccionar una recolección de producción pendiente para clasificar.');
      return;
    }
    if (totales.unidades <= 0) {
      setAlertaFormulario('Por favor, ingrese cantidades en la recolección antes de continuar.');
      return;
    }
    if (produccionOrigen && totales.unidades !== Number(produccionOrigen.huevosBuenos)) {
      setAlertaFormulario(`La cantidad total de huevos clasificados (${totales.unidades}) debe ser exactamente igual a los huevos buenos recolectados (${produccionOrigen.huevosBuenos}).`);
      return;
    }
    setStep(2);
  };

  const handleSave = async (e) => {
    e.preventDefault();

    if (produccionOrigen && totales.unidades !== Number(produccionOrigen.huevosBuenos)) {
      setAlertaFormulario(`Error: La cantidad total de huevos clasificados (${totales.unidades}) no coincide con los huevos buenos recolectados (${produccionOrigen.huevosBuenos}).`);
      return;
    }

    const detallesNormalizados = {};
    CLASIFICACIONES.forEach(tipo => {
      detallesNormalizados[tipo] = {
        hoy: parseInt(tableData[tipo].hoy) || 0,
        anterior: parseInt(tableData[tipo].anterior) || 0,
        precio: tableData[tipo].precio || ""
      };
    });

    let registro = {
      id: `REC-${String(obtenerSiguienteId()).padStart(3, '0')}`,
      fecha: generalInfo.fecha,
      galpon: generalInfo.galpon,
      lote: generalInfo.lote || "N/A",
      responsable: generalInfo.responsable,
      total: formatCurrency(totales.dinero),
      unidades: totales.unidades,
      panales: totales.panales,
      obs: generalInfo.observaciones || "Sin observaciones",
      detalles: detallesNormalizados,
      sobrantesSiguiente: { ...sobrantesPorTipo },
      totalSobrantes: totalSobrantesUnidades
    };

    try {
      const creado = await api.post('/produccion/clasificacion/', {
        ...registro,
        produccion: produccionOrigen?.id && Number(produccionOrigen.id) < 100000000000 ? produccionOrigen.id : null,
      });
      const creadoId = creado?.clasificacion_id || creado?.id;
      if (!creadoId) throw new Error('El servidor no confirmó el registro de clasificación.');
      window.dispatchEvent(new Event('avisena:notifications-updated'));
      registro = {
        ...registro,
        ...creado,
        id: creado.codigo || `REC-${String(creadoId).padStart(3, '0')}`,
        clasificacion_id: creadoId,
      };
    } catch (err) {
      setAlertaFormulario(err?.message || 'No se pudo guardar la clasificación en el servidor.');
      return;
    }

    const nuevoHistorial = [...historial, registro];
    setHistorial(nuevoHistorial);
    localStorage.setItem('avisena_storage', JSON.stringify(nuevoHistorial));

    if (produccionOrigen) {
      const idProduccion = String(produccionOrigen.id ?? produccionOrigen.produccion_id ?? '');
      const siguePendiente = (item) => String(item.id ?? item.produccion_id ?? '') !== idProduccion;
      setProduccionesPendientes((prev) => prev.filter(siguePendiente));
      try {
        const pendientesGuardados = JSON.parse(localStorage.getItem("produccionesPendientes") || "[]");
        localStorage.setItem(
          "produccionesPendientes",
          JSON.stringify(pendientesGuardados.filter(siguePendiente))
        );
      } catch (err) {
        console.error("Error al actualizar pendientes:", err);
      }
      localStorage.removeItem("produccionSeleccionada");
      setProduccionOrigen(null);
    }

    closeModal('registro');
    openModal('exito');

    setTableData(initialTableData);
    setGeneralInfo({
      fecha: new Date().toISOString().split('T')[0],
      galpon: "",
      lote: "",
      responsable: "",
      observaciones: ""
    });
    setStep(1);
  };

  const editarRegistro = (index) => {
    const registro = historial[index];
    if (!registro) return;
    setSelectedRecordIndex(index);
    setHuevosProduccionEditada(null);
    setProduccionDraftEdicion(null);
    setFormEdicion({
      fecha: registro.fecha || "",
      responsable: registro.responsable || "",
      observaciones: registro.obs === "Sin observaciones" ? "" : (registro.obs || ""),
      detalles: Object.fromEntries(CLASIFICACIONES.map((tipo) => {
        const detalle = registro.detalles?.[tipo] || {};
        return [tipo, {
          hoy: Number(detalle.hoy) || 0,
          anterior: Number(detalle.anterior) || 0,
          precio: detalle.precio || PRECIOS_PANAL_BASE[tipo],
        }];
      })),
    });
    openModal('editar');
  };

  useEffect(() => {
    if (!historial.length) return;
    const params = new URLSearchParams(window.location.search);
    const produccionId = params.get('editar_produccion');
    if (!produccionId) return;

    const index = historial.findIndex((registro) =>
      String(registro.produccion_id || '') === String(produccionId)
    );
    if (index < 0) return;

    const borradorGuardado = sessionStorage.getItem('avisena_actualizacion_produccion_clasificada');
    let borrador = null;
    try {
      borrador = borradorGuardado ? JSON.parse(borradorGuardado) : null;
    } catch {
      sessionStorage.removeItem('avisena_actualizacion_produccion_clasificada');
    }

    window.history.replaceState({}, document.title, window.location.pathname);
    if (borrador && String(borrador.produccionId) === String(produccionId)) {
      editarRegistro(index);
      setProduccionDraftEdicion(borrador);
      setHuevosProduccionEditada(Number(borrador.produccion?.huevosBuenos) || 0);
      if (borrador.produccion?.trabajador) {
        setFormEdicion((prev) => ({ ...prev, responsable: borrador.produccion.trabajador }));
      }
      return;
    }

    api.get(`/produccion/${produccionId}/`)
      .then((produccion) => {
        editarRegistro(index);
        setHuevosProduccionEditada(Number(produccion.huevosBuenos) || 0);
      })
      .catch((err) => alert(err?.message || 'No se pudo cargar la producción vinculada para actualizar su clasificación.'));
  }, [historial]);

  const cambiarCantidadEdicion = (tipo, valor) => {
    const cantidad = valor === "" ? "" : Math.max(0, parseInt(valor, 10) || 0);
    setFormEdicion((prev) => ({
      ...prev,
      detalles: {
        ...prev.detalles,
        [tipo]: { ...prev.detalles[tipo], hoy: cantidad },
      },
    }));
  };

  const guardarEdicionClasificacion = (event) => {
    event.preventDefault();
    if (guardandoEdicion || selectedRecordIndex === null) return;

    const registro = historial[selectedRecordIndex];
    if (!registro) return;
    const rawId = registro.clasificacion_id ?? registro.id;
    const dbId = typeof rawId === "number"
      ? rawId
      : (typeof rawId === "string" && /^\d+$/.test(rawId)
        ? Number(rawId)
        : (typeof rawId === "string" && rawId.startsWith("REC-")
          ? Number(rawId.replace("REC-", ""))
          : null));

    if (!dbId || isNaN(dbId) || dbId >= 100000000000) {
      alert("El registro de clasificación no tiene un identificador persistido válido.");
      return;
    }

    const detallesEditados = Object.fromEntries(CLASIFICACIONES.map((tipo) => {
      const detalle = formEdicion.detalles?.[tipo] || {};
      return [tipo, {
        hoy: Number(detalle.hoy) || 0,
        anterior: Number(detalle.anterior) || 0,
        precio: detalle.precio || PRECIOS_PANAL_BASE[tipo],
      }];
    }));
    const unidadesEditadas = CLASIFICACIONES.reduce((total, tipo) => total + detallesEditados[tipo].hoy, 0);
    const unidadesVinculadas = Number(huevosProduccionEditada ?? getUnidades(registro)) || 0;
    if (unidadesEditadas !== unidadesVinculadas) {
      alert(`La distribución por calibre debe sumar exactamente ${unidadesVinculadas} huevos. Actualmente suma ${unidadesEditadas}.`);
      return;
    }

    const sobrantesEditados = Object.fromEntries(CLASIFICACIONES.map((tipo) => {
      const detalle = detallesEditados[tipo];
      return [tipo, (detalle.hoy + detalle.anterior) % 30];
    }));
    const totalDineroEditado = CLASIFICACIONES.reduce((total, tipo) => {
      const detalle = detallesEditados[tipo];
      return total + Math.floor((detalle.hoy + detalle.anterior) / 30) * cleanNum(detalle.precio);
    }, 0);

    setConfirmacionActualizar({
      dbId,
      index: selectedRecordIndex,
      payload: {
        fecha: formEdicion.fecha,
        galpon: produccionDraftEdicion?.produccion?.galpon || registro.galpon,
        lote: registro.lote || "",
        responsable: formEdicion.responsable.trim(),
        total: formatCurrency(totalDineroEditado),
        obs: formEdicion.observaciones.trim() || "Sin observaciones",
        detalles: detallesEditados,
        sobrantesSiguiente: sobrantesEditados,
        produccion_id: registro.produccion_id || null,
      },
      detallesEditados,
      sobrantesEditados,
      totalDineroEditado,
    });
  };

  const confirmarActualizacionClasificacion = async () => {
    if (!confirmacionActualizar || guardandoEdicion) return;
    const { dbId, index, payload, detallesEditados, sobrantesEditados, totalDineroEditado } = confirmacionActualizar;
    setGuardandoEdicion(true);
    try {
      const respuesta = produccionDraftEdicion
        ? await api.patch(`/produccion/${produccionDraftEdicion.produccionId}/actualizar-con-clasificacion/`, {
          produccion: produccionDraftEdicion.produccion,
          clasificacion: payload,
        })
        : await api.patch(`/produccion/clasificacion/${dbId}/`, payload);
      const actualizado = produccionDraftEdicion ? respuesta.clasificacion : respuesta;

      const siguienteHistorial = historial.map((item, itemIndex) =>
        itemIndex === index
          ? { ...item, ...actualizado, detalles: detallesEditados, sobrantesSiguiente: sobrantesEditados, total: formatCurrency(totalDineroEditado), clasificacion_id: dbId }
          : item
      );
      setHistorial(siguienteHistorial);
      localStorage.setItem("avisena_storage", JSON.stringify(siguienteHistorial));
      window.dispatchEvent(new Event("avisena:notifications-updated"));
      closeModal("editar");
    } catch (err) {
      alert(err?.message || "No se pudo actualizar la clasificación.");
    } finally {
      setGuardandoEdicion(false);
    }
  };

  const irAEditarProduccionVinculada = () => {
    const registro = selectedRecordIndex === null ? null : historial[selectedRecordIndex];
    const produccionId = Number(registro?.produccion_id);
    if (!Number.isInteger(produccionId) || produccionId <= 0) {
      alert('Esta clasificación no tiene una producción vinculada válida.');
      setConfirmacionIrAProduccion(false);
      return;
    }
    window.location.href = `/prodfunfinal?editar_produccion=${produccionId}`;
  };

  const eliminarRegistro = (index) => {
    const item = historial[index];
    if (item) setClasificacionPorEliminar({ item, index });
  };

  const confirmarEliminarClasificacion = async () => {
    if (!clasificacionPorEliminar || eliminandoClasificacion) return;
    const { item, index } = clasificacionPorEliminar;
    const rawId = item.clasificacion_id ?? item.id;
    const dbId = typeof rawId === 'number'
      ? rawId
      : (typeof rawId === 'string' && /^\d+$/.test(rawId)
        ? Number(rawId)
        : (typeof rawId === 'string' && rawId.startsWith('REC-')
          ? Number(rawId.replace('REC-', ''))
          : null));
    if (!dbId || isNaN(dbId) || dbId >= 100000000000) {
      alert('El registro de clasificación aún no tiene un identificador persistido.');
      setClasificacionPorEliminar(null);
      return;
    }

    setEliminandoClasificacion(true);
    try {
      await api.delete(`/produccion/clasificacion/${dbId}/`);
      window.dispatchEvent(new Event('avisena:notifications-updated'));
      setHistorial((prev) => {
        const copy = prev.filter((registro) => registro !== item);
        localStorage.setItem('avisena_storage', JSON.stringify(copy));
        return copy;
      });
      if (selectedRecordIndex === index) closeModal('editar');
      setClasificacionPorEliminar(null);
    } catch (err) {
      alert(err?.message || 'No se pudo eliminar la clasificación en el servidor.');
    } finally {
      setEliminandoClasificacion(false);
    }
  };

  const handleMandarAFinanzas = async (reg) => {
    let ingresos = ingresosFinancieros;
    try {
      const res = await api.get('/finanzas/');
      const lista = Array.isArray(res) ? res : (res?.results || []);
      ingresos = lista.filter((item) => item.tipo === 'Ingreso' && item.estado !== 'Cancelado' && item.clasificacion_id);
      setIngresosFinancieros(ingresos);
    } catch (err) {
      alert(err?.message || 'No fue posible verificar si esta clasificación ya tiene un ingreso en Finanzas.');
      return;
    }

    const idRaw = reg.clasificacion_id ?? reg.id;
    const idClasificacion = typeof idRaw === 'string' && idRaw.startsWith('REC-')
      ? Number(idRaw.replace('REC-', ''))
      : Number(idRaw);
    const idProduccion = Number(reg.produccion_id ?? reg.produccion);
    const yaEnviado = Number.isFinite(idClasificacion) && ingresos.some((ingreso) =>
      Number(ingreso.clasificacion_id) === idClasificacion
    ) || (Number.isFinite(idProduccion) && idProduccion > 0 && ingresos.some((ingreso) =>
      Number(ingreso.produccion_id) === idProduccion
    ));

    if (yaEnviado) {
      setAlertaFinanzas(true);
      return;
    }

    localStorage.setItem('avisena_transfer_data', JSON.stringify(reg));
    window.location.href = '/finanzas?action=importar_clasificacion';
  };

  const obtenerEstadoFinanzas = (reg) => {
    const monto = cleanNum(reg.total);
    if (monto <= 0) return 'No se puede enviar (monto 0)';
    const idRaw = reg.clasificacion_id ?? reg.id;
    const idClasificacion = typeof idRaw === 'string' && idRaw.startsWith('REC-')
      ? Number(idRaw.replace('REC-', ''))
      : Number(idRaw);
    const idProduccion = Number(reg.produccion_id ?? reg.produccion);
    const enviado = ingresosFinancieros.some((ingreso) =>
      (Number.isFinite(idClasificacion) && Number(ingreso.clasificacion_id) === idClasificacion)
      || (Number.isFinite(idProduccion) && idProduccion > 0 && Number(ingreso.produccion_id) === idProduccion)
    );
    return enviado ? 'Enviado a Finanzas' : 'Pendiente de enviar';
  };

  const historialFiltrado = historial.filter(reg =>
    reg.galpon && reg.galpon.toString().includes(filtroGalpon)
  );

  return (
    <span className="min-h-screen bg-slate-50 text-gray-800 antialiased font-sans block">
      <main className="max-w-6xl mx-auto mt-12 px-6 pb-16 space-y-12">
        <section className="flex flex-col md:flex-row md:justify-between md:items-center bg-white rounded-2xl p-8 shadow-sm border border-gray-100 gap-6">
          <header>
            <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Registro de Clasificación de Huevos</h1>
            <p className="text-gray-500 text-sm mt-1">Control y seguimiento de recolección diaria — Unidad Avícola SENA</p>
          </header>
          <button
            type="button"
            className=" bg-primary hover:bg-[#3dbd14] text-slate-950 font-extrabold py-3.5 px-6 rounded-xl transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2 tracking-wide text-sm"
            onClick={() => openModal('registro')}
          >
            <span className="text-lg font-black">+</span> Agregar Nueva Clasificación
          </button>
        </section>

        <section className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <header className="p-6 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <h2 className="text-lg font-bold text-slate-900">Historial de Clasificación</h2>
            <aside className="flex items-center gap-3">
              <input
                ref={filtroGalponRef}
                type="text"
                placeholder="Filtrar por galpón..."
                value={filtroGalpon}
                onChange={(e) => setFiltroGalpon(e.target.value)}
                className="bg-slate-50 border border-gray-200 rounded-xl px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-green-500 w-48 transition-all"
              />
              <button
                type="button"
                aria-label="Buscar por galpón"
                title="Buscar por galpón"
                className="bg-primary hover:bg-[#3dbd14] text-slate-950 p-2.5 rounded-xl transition-colors shadow-sm"
                onClick={() => filtroGalponRef.current?.focus()}
              >
                <Search className="w-5 h-5" aria-hidden="true" />
              </button>
            </aside>
          </header>

          <section className="overflow-x-auto block">
            <table className="w-full text-left border-collapse text-xs uppercase tracking-wider font-semibold">
              <thead className="bg-slate-50 border-b border-gray-200">
                <tr className="text-gray-400">
                  <th className="p-4 font-bold text-xs uppercase tracking-wider">ID / Fecha</th>
                  <th className="p-4 font-bold text-xs uppercase tracking-wider">Galpón</th>
                  <th className="p-4 font-bold text-xs uppercase tracking-wider">Producción Hoy</th>
                  <th className="p-4 font-bold text-xs uppercase tracking-wider">Sobrantes Siguiente</th>
                  <th className="p-4 font-bold text-xs uppercase tracking-wider">Total Dinero</th>
                  <th className="p-4 font-bold text-xs uppercase tracking-wider">Estado Finanzas</th>
                  <th className="p-4 font-bold text-xs uppercase tracking-wider">Responsable</th>
                  <th className="p-4 text-center font-bold text-xs uppercase tracking-wider">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 normal-case font-normal text-sm text-gray-700">
                {historialFiltrado.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="text-center py-16 text-gray-400 font-medium bg-slate-50/20">
                      <span className="flex flex-col items-center justify-center gap-2">
                        <span className="text-3xl">🥚</span>
                        <strong className="text-sm font-semibold text-slate-500">No se encontraron registros de clasificación</strong>
                        <span className="text-xs text-gray-450">Agrega una nueva clasificación para comenzar el historial.</span>
                      </span>
                    </td>
                  </tr>
                ) : historialFiltrado.map((reg, index) => (
                  <tr key={index} className="hover:bg-slate-50/60 transition-colors">
                    <td className="p-4">
                      <span className="font-bold text-slate-900 block font-mono tracking-tight">{reg.id}</span>
                      <span className="text-xs text-gray-400 block mt-0.5">{reg.fecha}</span>
                    </td>
                    <td className="p-4">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200 w-max">
                        Galpón {String(reg.galpon || '').replace(/^galp[oó]n\s*/i, '')}
                      </span>
                    </td>
                    <td className="p-4">
                      <span className="flex flex-col">
                        <span className="font-extrabold text-slate-950">
                          {getUnidades(reg)} <span className="text-[10px] text-gray-400 font-semibold">UDS</span>
                          <span className="text-xs font-normal text-gray-500 block normal-case" translate="no">
                            ({obtenerTextoDesglose(reg.detalles || {})})
                          </span>
                        </span>
                        <span className="text-xs font-semibold text-green-600 mt-0.5">{formatExactPanalesText(getUnidades(reg))}</span>
                      </span>
                    </td>
                    <td className="p-4">
                      <span className="flex flex-col">
                        <span className="font-bold text-amber-700">
                          {reg.totalSobrantes || 0} <span className="text-[10px] text-amber-500 font-semibold">UDS</span>
                        </span>
                        <span className="text-xs font-normal text-gray-400 block normal-case" translate="no">
                          ({obtenerTextoSobrantes(reg.sobrantesSiguiente || reg.sobrantesParaManana)})
                        </span>
                      </span>
                    </td>
                    <td className="p-4 font-extrabold text-green-600 text-base">{reg.total}</td>
                    <td className="p-4">
                      {(() => {
                        const estado = obtenerEstadoFinanzas(reg);
                        const estilo = estado === 'Enviado a Finanzas'
                          ? 'bg-green-50 text-green-700 border-green-200'
                          : estado === 'Pendiente de enviar'
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : 'bg-slate-100 text-slate-600 border-slate-200';
                        return <span className={`inline-flex rounded-full border px-3 py-1 text-xs font-bold whitespace-nowrap ${estilo}`}>{estado}</span>;
                      })()}
                    </td>
                    <td className="p-4 text-center">
                      <span className="flex items-center justify-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center text-[10px] font-bold uppercase border border-slate-200">
                          {reg.responsable ? reg.responsable.charAt(0) : 'U'}
                        </span>
                        <span className="text-gray-700 font-medium">{reg.responsable || "N/A"}</span>
                      </span>
                    </td>
                    <td className="p-4">
                      <span className="flex justify-center gap-1.5">
                        <button
                          type="button"
                          disabled={obtenerEstadoFinanzas(reg) !== 'Pendiente de enviar'}
                          className="bg-blue-50 hover:bg-blue-100 text-blue-600 w-8 h-8 flex items-center justify-center rounded-xl transition-all duration-150 shadow-sm disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-blue-50"
                          title={obtenerEstadoFinanzas(reg)}
                          aria-label={obtenerEstadoFinanzas(reg)}
                          onClick={() => handleMandarAFinanzas(reg)}
                        >
                          <span className="text-lg font-black leading-none">$</span>
                        </button>
                        <button
                          type="button"
                          className="bg-slate-100 hover:bg-slate-200/80 text-slate-700 w-8 h-8 flex items-center justify-center rounded-xl transition-all duration-150 shadow-sm"
                          title="Editar clasificación"
                          aria-label="Editar clasificación"
                          onClick={() => editarRegistro(historial.indexOf(reg))}
                        >
                          <Pencil className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="bg-red-50 hover:bg-red-100 text-red-600 w-8 h-8 flex items-center justify-center rounded-xl transition-all duration-150 shadow-sm"
                          title="Eliminar"
                          aria-label="Eliminar clasificación"
                          onClick={() => eliminarRegistro(historial.indexOf(reg))}
                        >
                          <span className="material-symbols-outlined text-lg">delete</span>
                        </button>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </section>

        {/* MODAL DE REGISTRO */}
        {modals.registro && (
          <span className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-0 sm:p-4 z-50 block overflow-hidden">
            <article className="bg-white rounded-none sm:rounded-3xl w-full max-w-6xl overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-200 h-[100dvh] sm:h-auto max-h-[100dvh] sm:max-h-[92dvh] flex flex-col">
              <header className="flex justify-between items-center px-4 sm:px-6 py-3 sm:py-4 border-b bg-gray-50 shrink-0">
                <h2 className="text-base sm:text-lg font-bold text-gray-900">
                  {step === 1 ? "1. Clasificación de Huevos" : "2. Información General y Cierre"}
                </h2>
                <button className="text-gray-400 hover:text-gray-600 text-2xl font-bold p-1" type="button" onClick={() => closeModal('registro')}>&times;</button>
              </header>

              <form onSubmit={step === 2 ? handleSave : (e) => e.preventDefault()} className="p-3 sm:p-6 overflow-y-auto overflow-x-hidden flex-1 space-y-4 sm:space-y-5">
                {step === 1 && (
                  <section className="space-y-5">
                    {produccionOrigen ? (
                      <div className="bg-green-50/85 border border-green-200 text-green-900 p-4 rounded-2xl flex flex-col gap-1.5 shadow-sm">
                        <div className="flex justify-between items-center">
                          <span className="font-bold text-sm flex items-center gap-1.5 text-green-800">
                            🥚 Recolección Vinculada
                          </span>
                          <button
                            type="button"
                            onClick={handleDesvincularRecoleccion}
                            className="text-xs text-red-600 hover:text-red-800 font-bold underline bg-transparent border-none cursor-pointer"
                          >
                            Desvincular
                          </button>
                        </div>
                        <div className="text-xs text-slate-650 grid grid-cols-2 sm:grid-cols-3 gap-2 mt-1 bg-white/60 p-2.5 rounded-xl border border-green-100 font-medium">
                          <span><strong>Fecha:</strong> {produccionOrigen.fecha}</span>
                          <span><strong>Galpón:</strong> {produccionOrigen.galpon}</span>
                          <span><strong>Huevos Buenos:</strong> <strong className="text-green-700 font-extrabold">{produccionOrigen.huevosBuenos}</strong></span>
                        </div>
                      </div>
                    ) : (
                      produccionesPendientes.length > 0 && (
                        <div className="bg-slate-50 border border-slate-200 p-4 rounded-2xl space-y-2 shadow-sm">
                          <label className="block text-xs font-extrabold text-slate-600 uppercase tracking-wide">
                            Vincular con Recolección Pendiente:
                          </label>
                          <select
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val) {
                                const found = produccionesPendientes.find(p => p.id.toString() === val);
                                if (found) {
                                  setProduccionOrigen(found);
                                  setGeneralInfo({
                                    fecha: found.fecha,
                                    galpon: found.galpon,
                                    responsable: found.trabajador || "",
                                    observaciones: found.notas || ""
                                  });
                                }
                              }
                            }}
                            className="w-full p-2.5 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none text-sm font-semibold transition-all"
                            value={produccionOrigen ? produccionOrigen.id : ""}
                          >
                            <option value="">-- Seleccionar Recolección Pendiente --</option>
                            {produccionesPendientes.map(p => (
                              <option key={p.id} value={p.id}>
                                {p.fecha} - {p.galpon} ({p.huevosBuenos} huevos buenos)
                              </option>
                            ))}
                          </select>
                        </div>
                      )
                    )}
                    <section className="hidden lg:block border border-gray-150 rounded-2xl shadow-sm overflow-hidden">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-50 text-xs font-bold text-gray-455 uppercase border-b border-gray-200">
                            <th className="px-4 py-3 text-left">Tipo</th>
                            <th className="px-4 py-3 text-center">Hoy (Uds)</th>
                            <th className="px-4 py-3 text-center">Panales (Conversion)</th>
                            <th className="px-4 py-3 text-center">Anterior </th>
                            <th className="px-4 py-3 text-center">Acumulado + Anterior</th>
                            <th className="px-4 py-3 text-center">Precio (Panal)</th>
                            <th className="px-4 py-3 text-right">Subtotal</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 text-sm">
                          {CLASIFICACIONES.map(tipo => {
                            const row = tableData[tipo] || { hoy: "", anterior: 0, precio: PRECIOS_PANAL_BASE[tipo] };
                            const tieneIngreso = row.hoy !== "" && !isNaN(parseInt(row.hoy));
                            const hoy = parseInt(row.hoy) || 0;
                            const anterior = parseInt(row.anterior) || 0;
                            const acum = tieneIngreso ? hoy + anterior : 0;
                            const panalesAcumulados = Math.floor(acum / 30);
                            const sub = panalesAcumulados * cleanNum(row.precio);

                            return (
                              <tr key={tipo} className="hover:bg-slate-50/50 transition-colors">
                                <td className="px-4 py-3 text-left font-bold text-gray-800">
                                  <span translate="no" className="notranslate">{tipo}</span>
                                </td>
                                <td className="px-4 py-3 text-center">
                                  <input
                                    type="number"
                                    className="w-20 p-1.5 border border-gray-300 rounded-lg text-center font-semibold focus:ring-2 focus:ring-green-500 focus:border-green-500 focus:outline-none transition-all duration-150"
                                    value={row.hoy}
                                    min="0"
                                    placeholder="0"
                                    onChange={(e) => handleTableChange(tipo, 'hoy', e.target.value)}
                                  />
                                </td>
                                <td className="px-4 py-3 text-center min-w-[130px]">
                                  <div className="flex flex-col items-center justify-center">
                                    {(() => {
                                      const infoPanal = formatPanalesOriginal(acum);
                                      return (
                                        <>
                                          <span className="bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-extrabold px-3 py-1 rounded-full inline-flex items-center justify-center">
                                            {infoPanal.principal}
                                          </span>
                                          <span className="bg-emerald-100/60 text-emerald-700 text-[10px] font-bold px-2 py-0.5 rounded-md inline-block mt-0.5 border border-emerald-100">
                                            {infoPanal.sobrante}
                                          </span>
                                        </>
                                      );
                                    })()}
                                  </div>
                                </td>
                                <td className="px-4 py-3 text-center">
                                  <input type="number" className="w-16 p-1.5 bg-slate-50 border border-transparent rounded-lg text-center text-slate-500 font-semibold" value={anterior} readOnly />
                                </td>
                                <td className="px-4 py-3 text-center">
                                  <input
                                    type="text"
                                    className="w-16 p-1.5 bg-slate-50 border border-transparent rounded-lg text-center text-slate-500 font-semibold"
                                    value={tieneIngreso ? acum : ""}
                                    placeholder="0"
                                    readOnly
                                  />
                                </td>
                                <td className="px-4 py-3 text-center">
                                  <input
                                    type="text"
                                    className="w-24 p-1.5 bg-slate-100 border border-slate-200 rounded-lg text-center font-bold text-slate-600 cursor-not-allowed select-none"
                                    value={`$ ${row.precio}`}
                                    readOnly
                                  />
                                </td>
                                <td className="px-4 py-3 text-right font-extrabold text-slate-900">{formatCurrency(sub)}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </section>

                    <section className="lg:hidden space-y-3">
                      {CLASIFICACIONES.map(tipo => {
                        const row = tableData[tipo] || { hoy: "", anterior: 0, precio: PRECIOS_PANAL_BASE[tipo] };
                        const tieneIngreso = row.hoy !== "" && !isNaN(parseInt(row.hoy));
                        const hoy = parseInt(row.hoy) || 0;
                        const anterior = parseInt(row.anterior) || 0;
                        const acum = tieneIngreso ? hoy + anterior : 0;
                        const panalesAcumulados = Math.floor(acum / 30);
                        const sub = panalesAcumulados * cleanNum(row.precio);
                        const infoPanal = formatPanalesOriginal(acum);

                        return (
                          <article key={tipo} className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
                            <header className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2">
                              <strong className="text-base font-black text-slate-800" translate="no">{tipo}</strong>
                              <span className="text-sm font-extrabold text-slate-900">{formatCurrency(sub)}</span>
                            </header>
                            <div className="grid grid-cols-2 gap-3 pt-3">
                              <label className="flex flex-col gap-1">
                                <span className="text-[11px] font-bold uppercase text-slate-500">Hoy (uds)</span>
                                <input
                                  type="number"
                                  className="w-full min-w-0 rounded-lg border border-gray-300 p-2 text-center font-semibold focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500"
                                  value={row.hoy}
                                  min="0"
                                  placeholder="0"
                                  onChange={(e) => handleTableChange(tipo, 'hoy', e.target.value)}
                                />
                              </label>
                              <div className="flex flex-col gap-1">
                                <span className="text-[11px] font-bold uppercase text-slate-500">Conversión</span>
                                <span className="flex min-h-10 flex-col items-center justify-center rounded-lg bg-emerald-50 px-2 py-1 text-center">
                                  <span className="text-xs font-extrabold text-emerald-700">{infoPanal.principal}</span>
                                  <span className="text-[10px] font-bold text-emerald-700">{infoPanal.sobrante}</span>
                                </span>
                              </div>
                              <div className="rounded-lg bg-slate-50 p-2">
                                <span className="block text-[10px] font-bold uppercase text-slate-500">Anterior</span>
                                <span className="font-semibold text-slate-700">{anterior} uds</span>
                              </div>
                              <div className="rounded-lg bg-slate-50 p-2">
                                <span className="block text-[10px] font-bold uppercase text-slate-500">Acumulado</span>
                                <span className="font-semibold text-slate-700">{tieneIngreso ? acum : 0} uds</span>
                              </div>
                              <div className="col-span-2 rounded-lg bg-slate-50 p-2">
                                <span className="text-[10px] font-bold uppercase text-slate-500">Precio por panal: </span>
                                <span className="font-semibold text-slate-700">$ {row.precio}</span>
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </section>

                    <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 bg-slate-50/60 rounded-2xl p-3 sm:p-4 border border-gray-150 shadow-sm">
                      <span className="text-center border-r-0 sm:border-r border-gray-200 block">
                        <span className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">Unidades Totales</span>
                        <strong className="text-base font-black text-slate-800 mt-1 block">{totales.unidades} uds</strong>
                        <span className="text-[11px] text-gray-500 font-medium" translate="no">({obtenerTextoDesglose(tableData)})</span>
                      </span>
                      <span className="text-center border-r-0 sm:border-r border-gray-200 px-1 block">
                        <span className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">Panales Totales</span>
                        <strong className="text-xs font-bold text-green-700 mt-1.5 block leading-tight">{formatExactPanalesText(totales.unidades)}</strong>
                      </span>
                      <span className="text-center block">
                        <span className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">Valor Total</span>
                        <strong className="text-lg font-black text-green-600 mt-0.5 block">{formatCurrency(totales.dinero)}</strong>
                      </span>
                    </section>

                    {produccionOrigen && (
                      <div className={`p-4 rounded-2xl border text-center flex flex-col items-center justify-center gap-1 shadow-sm transition-all duration-300 ${totales.unidades === Number(produccionOrigen.huevosBuenos)
                        ? 'bg-green-50 border-green-200 text-green-800'
                        : 'bg-red-50/80 border-red-200 text-red-800 animate-pulse'
                        }`}>
                        <span className="text-[10px] font-bold uppercase tracking-wider">Validación de Cantidad</span>
                        <strong className="text-lg font-black">
                          {totales.unidades} / {produccionOrigen.huevosBuenos} Huevos Clasificados
                        </strong>
                        <span className="text-xs font-semibold">
                          {totales.unidades === Number(produccionOrigen.huevosBuenos) ? (
                            <span className="text-green-700">✓ La cantidad coincide perfectamente. ¡Listo para continuar!</span>
                          ) : (
                            <span>
                              {totales.unidades < Number(produccionOrigen.huevosBuenos)
                                ? `⚠ Faltan clasificar ${Number(produccionOrigen.huevosBuenos) - totales.unidades} huevos.`
                                : `⚠ Sobran ${totales.unidades - Number(produccionOrigen.huevosBuenos)} huevos clasificados.`
                              }
                            </span>
                          )}
                        </span>
                      </div>
                    )}

                    <button type="button" className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-3.5 rounded-xl transition-colors shadow-md" onClick={handleContinuarPaso2}>
                      CONTINUAR &rarr;
                    </button>
                  </section>
                )}

                {step === 2 && (
                  <section className="space-y-5">
                    <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-none p-0">
                      <label className="flex flex-col gap-1">
                        <span className="text-xs font-bold text-gray-600 uppercase">Consecutivo</span>
                        <input type="text" value={`REC-${String(obtenerSiguienteId()).padStart(3, '0')}`} readOnly className="p-2.5 bg-gray-100 border rounded-xl font-bold text-green-600 outline-none" />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-xs font-bold text-gray-600 uppercase">Fecha</span>
                        <input type="date" value={generalInfo.fecha} onChange={e => setGeneralInfo({ ...generalInfo, fecha: e.target.value })} required className="p-2.5 border rounded-xl focus:ring-2 focus:ring-green-500 outline-none" />
                      </label>

                      <label className="flex flex-col gap-1">
                        <span className="text-xs font-bold text-gray-600 uppercase">
                          Galpón {produccionOrigen && <span className="text-green-600 font-normal text-[10px]">(Vinculado)</span>}
                        </span>
                        <select
                          value={generalInfo.galpon}
                          onChange={e => setGeneralInfo({ ...generalInfo, galpon: e.target.value })}
                          required
                          disabled={Boolean(produccionOrigen)}
                          className={`p-2.5 border rounded-xl outline-none transition-colors ${produccionOrigen
                            ? "bg-gray-100 text-gray-600 font-semibold cursor-not-allowed border-gray-200"
                            : "focus:ring-2 focus:ring-green-500"
                            }`}
                        >
                          <option value="">Selecciona un galpón</option>
                          {galponesDisponibles.map((g, index) => {
                            const num = String(g.galp_numero_galpon ?? g.numeroGalpon ?? g.galpon ?? g.id ?? '');
                            return <option key={g.galpon_id ?? g.id ?? index} value={num}>Galpón {num}</option>;
                          })}
                        </select>
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-xs font-bold text-gray-600 uppercase">
                          Responsable {produccionOrigen && <span className="text-green-600 font-normal text-[10px]">(Vinculado)</span>}
                        </span>
                        <input
                          type="text"
                          value={generalInfo.responsable}
                          onChange={e => setGeneralInfo({ ...generalInfo, responsable: e.target.value })}
                          placeholder="Nombre Completo"
                          autoComplete="name"
                          required
                          readOnly={Boolean(produccionOrigen)}
                          className={`p-2.5 border rounded-xl outline-none transition-colors ${produccionOrigen
                            ? "bg-gray-100 text-gray-600 font-semibold cursor-not-allowed border-gray-200"
                            : "focus:ring-2 focus:ring-green-500"
                            }`}
                        />
                      </label>

                      <span className="col-span-1 sm:col-span-2 bg-slate-50 border border-gray-200 rounded-2xl p-4 space-y-2 block text-xs">
                        <span className="block text-gray-600">
                          <strong className="font-bold text-slate-800 uppercase block mb-0.5">Producción Actual:</strong>
                          Se ingresaron <strong className="text-slate-900">{totales.unidades} uds</strong> <span translate="no">({obtenerTextoDesglose(tableData)})</span>.
                        </span>
                        <hr className="border-gray-200" />
                        <span className="block bg-amber-50/60 border border-amber-100 p-2.5 rounded-xl text-amber-900">
                          <strong className="font-bold uppercase block mb-1">📦 Inventario de Unidades Sobrantes:</strong>
                          Quedan <strong className="font-black text-amber-800">{totalSobrantesUnidades} unidades sueltas</strong> que no completaron panal de 30 y se acumularán automáticamente para el siguiente registro**.
                          <span className="block font-medium text-amber-700/90 mt-0.5" translate="no">Desglose: ({obtenerTextoSobrantes(sobrantesPorTipo)})</span>
                        </span>
                      </span>

                      <label className="flex flex-col gap-1 col-span-1 sm:col-span-2">
                        <span className="text-xs font-bold text-gray-600 uppercase">Observaciones</span>
                        <textarea rows="2" value={generalInfo.observaciones} onChange={e => setGeneralInfo({ ...generalInfo, observaciones: e.target.value })} className="p-2.5 border rounded-xl focus:ring-2 focus:ring-green-500 outline-none resize-none"></textarea>
                      </label>
                    </fieldset>
                    <footer className="flex flex-col-reverse sm:flex-row sm:justify-between sm:items-center gap-3 border-t pt-4">
                      <button type="button" className="text-gray-500 hover:text-gray-700 font-bold text-sm" onClick={() => setStep(1)}>&larr; Volver</button>
                      <span className="flex flex-col-reverse sm:flex-row gap-2 sm:gap-3">
                        <button type="button" className="bg-red-50 hover:bg-red-100 text-red-600 font-bold py-2.5 px-4 rounded-xl transition-colors text-sm" onClick={handleLimpiarFormulario}>
                          BORRAR TODO
                        </button>
                        <button type="submit" className="bg-slate-900 hover:bg-slate-800 text-white font-bold py-2.5 px-6 rounded-xl transition-colors shadow-md">
                          FINALIZAR Y GUARDAR
                        </button>
                      </span>
                    </footer>
                  </section>
                )}
              </form>
            </article>
          </span>
        )}

        {/* MODALES STATUS */}
        {modals.exito && (
          <span className="fixed inset-0 bg-slate-950/90 flex items-center justify-center p-4 z-50 block">
            <article className="text-center text-white max-w-sm flex flex-col items-center">
              <span className="text-4xl text-green-500 border-4 border-green-500 w-20 h-20 flex items-center justify-center rounded-full font-bold mb-4">✓</span>
              <h1 className="text-2xl font-black tracking-wide mb-2">¡REGISTRO EXITOSO!</h1>
              <button type="button" className="w-full bg-green-500 text-slate-950 font-black py-3 px-8 rounded-xl mt-6 hover:bg-green-400 transition-colors" onClick={() => closeModal('exito')}>CONTINUAR</button>
            </article>
          </span>
        )}

        {modals.borrado && (
          <span className="fixed inset-0 bg-slate-950/90 flex items-center justify-center p-4 z-50 block">
            <article className="text-center text-white max-w-sm flex flex-col items-center">
              <span className="text-4xl text-red-500 border-4 border-red-500 w-20 h-20 flex items-center justify-center rounded-full font-bold mb-4">✕</span>
              <h1 className="text-2xl font-black tracking-wide mb-2">¡FORMULARIO LIMPIADO!</h1>
              <button type="button" className="w-full bg-red-600 text-white font-black py-3 px-8 rounded-xl mt-6 hover:bg-red-500 transition-colors" onClick={() => closeModal('borrado')}>CONTINUAR</button>
            </article>
          </span>
        )}

        {alertaFinanzas && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm">
            <section
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="alerta-finanzas-titulo"
              aria-describedby="alerta-finanzas-descripcion"
              className="w-full max-w-xl rounded-2xl bg-white px-6 py-7 text-center shadow-2xl sm:px-10 sm:py-8"
            >
              <svg className="mx-auto mb-5 h-8 w-8 text-red-500" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 3 22 20H2L12 3Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                <path d="M12 9v5m0 3h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <h2 id="alerta-finanzas-titulo" className="text-xl font-extrabold text-slate-900 sm:text-2xl">
                Registro ya enviado a Finanzas
              </h2>
              <p id="alerta-finanzas-descripcion" className="mx-auto mt-3 max-w-md text-sm text-slate-500 sm:text-base">
                Esta clasificación ya tiene un ingreso registrado en Finanzas.
              </p>
              <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => setAlertaFinanzas(false)}
                  className="rounded-xl border border-slate-300 px-6 py-3 font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                >
                  Cerrar
                </button>
                <button
                  type="button"
                  onClick={() => { window.location.href = '/finanzas'; }}
                  className="rounded-xl bg-primary px-6 py-3 font-bold text-slate-950 transition-colors hover:bg-[#3dbd14]"
                >
                  Ir a Finanzas
                </button>
              </div>
            </section>
          </div>
        )}

        {alertaFormulario && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm">
            <section role="alertdialog" aria-modal="true" aria-labelledby="alerta-formulario-titulo" aria-describedby="alerta-formulario-descripcion" className="w-full max-w-xl rounded-2xl bg-white px-6 py-7 text-center shadow-2xl sm:px-10 sm:py-8">
              <svg className="mx-auto mb-5 h-8 w-8 text-red-500" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 3 22 20H2L12 3Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                <path d="M12 9v5m0 3h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <h2 id="alerta-formulario-titulo" className="text-xl font-extrabold text-slate-900 sm:text-2xl">No se puede continuar</h2>
              <p id="alerta-formulario-descripcion" className="mx-auto mt-3 max-w-md text-sm text-slate-500 sm:text-base">{alertaFormulario}</p>
              <div className="mt-7 flex justify-center">
                <button type="button" onClick={() => setAlertaFormulario("")} className="rounded-xl border border-slate-300 px-6 py-3 font-semibold text-slate-700 transition-colors hover:bg-slate-50">Entendido</button>
              </div>
            </section>
          </div>
        )}

        {/* MODAL EDICION DE CLASIFICACION */}
        {modals.editar && selectedRecordIndex !== null && (
          <span className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-0 sm:p-4 z-50 block overflow-hidden">
            <article className="bg-white rounded-none sm:rounded-3xl w-full max-w-6xl overflow-hidden shadow-2xl h-[100dvh] sm:h-auto max-h-[100dvh] sm:max-h-[92dvh] flex flex-col">
              {(() => {
                const r = historial[selectedRecordIndex];
                if (!r) return null;
                const filasEdicion = formEdicion.detalles || {};
                const totalHuevosEdicion = CLASIFICACIONES.reduce((total, tipo) => total + (Number(filasEdicion[tipo]?.hoy) || 0), 0);
                const totalHuevosVinculados = Number(huevosProduccionEditada ?? getUnidades(r)) || 0;
                const galponEdicion = produccionDraftEdicion?.produccion?.galpon || r.galpon;
                const totalPanalEdicion = CLASIFICACIONES.reduce((total, tipo) => {
                  const fila = filasEdicion[tipo] || {};
                  return total + Math.floor(((Number(fila.hoy) || 0) + (Number(fila.anterior) || 0)) / 30) * cleanNum(fila.precio);
                }, 0);
                return (
                  <form onSubmit={guardarEdicionClasificacion} className="flex min-h-0 flex-1 flex-col">
                    <header className="flex justify-between items-center px-4 sm:px-6 py-3 sm:py-4 border-b bg-gray-50 shrink-0">
                      <div>
                        <h2 className="text-base sm:text-lg font-bold text-gray-900">Editar clasificación de huevos</h2>
                        <p className="text-xs text-gray-500 mt-0.5">Registro {r.codigo || r.id} · Producción vinculada</p>
                      </div>
                      <button className="text-gray-400 hover:text-gray-600 text-2xl font-bold p-1" type="button" onClick={() => closeModal("editar")} aria-label="Cerrar edición">&times;</button>
                    </header>

                    <section className="p-3 sm:p-6 overflow-y-auto overflow-x-hidden flex-1 space-y-4 sm:space-y-5">
                      <div className="rounded-2xl border border-green-200 bg-green-50/80 p-3 sm:p-4 text-sm text-green-900">
                        <strong className="block text-xs uppercase tracking-wide text-green-800">Recolección vinculada</strong>
                        <div className="mt-2 grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                          <span><b>Producción:</b> {r.produccion_id || "Vinculada"}</span>
                          <span><b>Fecha:</b> {r.fecha}</span>
                          <span><b>Galpón:</b> {String(galponEdicion || "").replace(/^galp[oó]n\s*/i, "")}</span>
                          <span className="col-span-2 sm:col-span-1"><b>Total fijo:</b> {totalHuevosVinculados} huevos</span>
                        </div>
                      </div>
                      <section className="space-y-3">
                        <div>
                          <h3 className="text-sm font-extrabold text-slate-800">Clasificación por calibre</h3>
                          <p className="text-xs text-slate-500 mt-0.5">Ajusta la distribución. El total debe seguir coincidiendo con la recolección.</p>
                        </div>
                        <div className="hidden lg:block overflow-x-auto rounded-2xl border border-slate-200">
                          <table className="w-full min-w-[850px] text-xs">
                            <thead className="bg-slate-50 text-slate-500 uppercase">
                              <tr>
                                <th className="px-3 py-3 text-left">Calibre</th>
                                <th className="px-3 py-3 text-center">Hoy (uds)</th>
                                <th className="px-3 py-3 text-center">Conversión</th>
                                <th className="px-3 py-3 text-center">Anterior</th>
                                <th className="px-3 py-3 text-center">Acumulado</th>
                                <th className="px-3 py-3 text-center">Precio (Panal)</th>
                                <th className="px-3 py-3 text-right">Subtotal</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                              {CLASIFICACIONES.map((tipo) => {
                                const fila = filasEdicion[tipo] || { hoy: 0, anterior: 0, precio: PRECIOS_PANAL_BASE[tipo] };
                                const hoy = Number(fila.hoy) || 0;
                                const anterior = Number(fila.anterior) || 0;
                                const acumulado = hoy + anterior;
                                const conversion = formatPanalesOriginal(acumulado);
                                const subtotal = Math.floor(acumulado / 30) * cleanNum(fila.precio);
                                return (
                                  <tr key={tipo} className="hover:bg-slate-50/60">
                                    <td className="px-3 py-3 font-bold text-slate-800">{tipo}</td>
                                    <td className="px-3 py-3 text-center"><input type="number" min="0" step="1" value={fila.hoy} onChange={(e) => cambiarCantidadEdicion(tipo, e.target.value)} className="w-20 rounded-lg border border-gray-300 p-1.5 text-center font-semibold focus:outline-none focus:ring-2 focus:ring-green-500" /></td>
                                    <td className="px-3 py-3 text-center"><span className="block font-bold text-emerald-700">{conversion.principal}</span><span className="text-[10px] text-emerald-700">{conversion.sobrante}</span></td>
                                    <td className="px-3 py-3 text-center text-slate-500">{anterior}</td>
                                    <td className="px-3 py-3 text-center text-slate-600">{acumulado}</td>
                                    <td className="px-3 py-3 text-center text-slate-500">$ {fila.precio}</td>
                                    <td className="px-3 py-3 text-right font-bold">{formatCurrency(subtotal)}</td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>

                        <div className="lg:hidden space-y-3">
                          {CLASIFICACIONES.map((tipo) => {
                            const fila = filasEdicion[tipo] || { hoy: 0, anterior: 0, precio: PRECIOS_PANAL_BASE[tipo] };
                            const hoy = Number(fila.hoy) || 0;
                            const anterior = Number(fila.anterior) || 0;
                            const acumulado = hoy + anterior;
                            const conversion = formatPanalesOriginal(acumulado);
                            const subtotal = Math.floor(acumulado / 30) * cleanNum(fila.precio);
                            return (
                              <article key={tipo} className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
                                <header className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2">
                                  <strong className="text-base font-black text-slate-800">{tipo}</strong>
                                  <span className="text-sm font-extrabold text-slate-900">{formatCurrency(subtotal)}</span>
                                </header>
                                <div className="grid grid-cols-2 gap-3 pt-3">
                                  <label className="flex flex-col gap-1">
                                    <span className="text-[11px] font-bold uppercase text-slate-500">Hoy (uds)</span>
                                    <input type="number" min="0" step="1" value={fila.hoy} onChange={(e) => cambiarCantidadEdicion(tipo, e.target.value)} className="w-full min-w-0 rounded-lg border border-gray-300 p-2 text-center font-semibold focus:outline-none focus:ring-2 focus:ring-green-500" />
                                  </label>
                                  <div className="flex flex-col gap-1"><span className="text-[11px] font-bold uppercase text-slate-500">Conversión</span><span className="flex min-h-10 flex-col items-center justify-center rounded-lg bg-emerald-50 px-2 py-1 text-center"><b className="text-xs text-emerald-700">{conversion.principal}</b><span className="text-[10px] text-emerald-700">{conversion.sobrante}</span></span></div>
                                  <div className="rounded-lg bg-slate-50 p-2"><span className="block text-[10px] font-bold uppercase text-slate-500">Anterior</span><span className="font-semibold text-slate-700">{anterior} uds</span></div>
                                  <div className="rounded-lg bg-slate-50 p-2"><span className="block text-[10px] font-bold uppercase text-slate-500">Acumulado</span><span className="font-semibold text-slate-700">{acumulado} uds</span></div>
                                  <div className="col-span-2 rounded-lg bg-slate-50 p-2"><span className="text-[10px] font-bold uppercase text-slate-500">Precio por panal: </span><span className="font-semibold text-slate-700">$ {fila.precio}</span></div>
                                </div>
                              </article>
                            );
                          })}
                        </div>
                      </section>

                      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 bg-slate-50/60 rounded-2xl p-3 sm:p-4 border border-gray-200 shadow-sm">
                        <div className="text-center sm:border-r border-gray-200"><span className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">Unidades Totales (fijas)</span><strong className="block text-base font-black text-slate-800 mt-1">{totalHuevosEdicion} / {totalHuevosVinculados} uds</strong></div>
                        <div className="text-center sm:border-r border-gray-200"><span className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">Panales Totales</span><strong className="block text-sm font-bold text-green-700 mt-1">{formatExactPanalesText(totalHuevosEdicion)}</strong></div>
                        <div className="text-center"><span className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">Valor Total</span><strong className="block text-lg font-black text-green-600 mt-0.5">{formatCurrency(totalPanalEdicion)}</strong></div>
                      </section>

                      <div className={`p-3 sm:p-4 rounded-2xl border text-center text-xs font-semibold ${totalHuevosEdicion === totalHuevosVinculados ? "bg-green-50 border-green-200 text-green-800" : "bg-red-50 border-red-200 text-red-800"}`}>
                        {totalHuevosEdicion === totalHuevosVinculados
                          ? "✓ La cantidad total coincide con los huevos de la producción vinculada."
                          : totalHuevosEdicion < totalHuevosVinculados
                            ? `⚠ Faltan distribuir ${totalHuevosVinculados - totalHuevosEdicion} huevos por calibre.`
                            : `⚠ Sobran ${totalHuevosEdicion - totalHuevosVinculados} huevos en la distribución.`}
                      </div>

                      <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-none p-0">
                        <label className="flex flex-col gap-1"><span className="text-xs font-bold text-gray-600 uppercase">Fecha</span><input type="date" required value={formEdicion.fecha} onChange={(e) => setFormEdicion((prev) => ({ ...prev, fecha: e.target.value }))} className="p-2.5 border rounded-xl focus:ring-2 focus:ring-green-500 outline-none" /></label>
                        <label className="flex flex-col gap-1"><span className="text-xs font-bold text-gray-600 uppercase">Galpón (vinculado)</span><input type="text" readOnly value={"Galpón " + String(galponEdicion || "").replace(/^galp[oó]n\s*/i, "")} className="p-2.5 bg-gray-100 border rounded-xl font-semibold text-gray-600 cursor-not-allowed outline-none" /></label>
                        <label className="flex flex-col gap-1"><span className="text-xs font-bold text-gray-600 uppercase">Responsable</span><input type="text" required maxLength={100} value={formEdicion.responsable} onChange={(e) => setFormEdicion((prev) => ({ ...prev, responsable: e.target.value }))} className="p-2.5 border rounded-xl focus:ring-2 focus:ring-green-500 outline-none" /></label>
                        <label className="flex flex-col gap-1 sm:col-span-2"><span className="text-xs font-bold text-gray-600 uppercase">Observaciones</span><textarea rows="2" maxLength={300} value={formEdicion.observaciones} onChange={(e) => setFormEdicion((prev) => ({ ...prev, observaciones: e.target.value }))} className="p-2.5 border rounded-xl focus:ring-2 focus:ring-green-500 outline-none resize-none" /></label>
                      </fieldset>
                    </section>

                    <footer className="flex justify-end gap-3 border-t bg-gray-50 px-4 sm:px-6 py-3 sm:py-4 shrink-0">
                      {r.produccion_id && (
                        <button
                          type="button"
                          onClick={() => setConfirmacionIrAProduccion(true)}
                          className="mr-auto rounded-xl bg-primary px-5 py-2 text-sm font-bold text-slate-950 transition-colors hover:bg-[#3dbd14]"
                        >
                          Editar cantidad de huevos en Producción
                        </button>
                      )}
                      <button type="button" onClick={() => closeModal("editar")} disabled={guardandoEdicion} className="px-4 py-2 rounded-xl text-sm font-bold text-gray-600 hover:bg-gray-100 disabled:opacity-50">
                        Cancelar
                      </button>
                      <button type="submit" disabled={guardandoEdicion || totalHuevosEdicion !== totalHuevosVinculados} className="px-5 py-2 rounded-xl bg-primary hover:bg-[#3dbd14] text-slate-950 text-sm font-bold disabled:opacity-50">
                        {guardandoEdicion ? "Guardando..." : "Guardar cambios"}
                      </button>
                    </footer>
                  </form>
                );
              })()}
            </article>
          </span>
        )}
        {confirmacionIrAProduccion && (
          <div className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm">
            <section
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="confirmar-edicion-produccion-titulo"
              className="w-full max-w-xl rounded-2xl bg-white px-6 py-7 text-center shadow-2xl sm:px-10 sm:py-8"
            >
              <svg className="mx-auto mb-5 h-8 w-8 text-amber-500" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 3 22 20H2L12 3Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                <path d="M12 9v5m0 3h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <h2 id="confirmar-edicion-produccion-titulo" className="text-xl font-extrabold text-slate-900 sm:text-2xl">
                ¿Está seguro de continuar?
              </h2>
              <p className="mx-auto mt-3 max-w-md text-sm text-slate-500 sm:text-base">
                Se abrirá el formulario de edición de la producción vinculada. Después podrás terminar de actualizar su clasificación.
              </p>
              <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => setConfirmacionIrAProduccion(false)}
                  className="rounded-xl border border-slate-300 px-6 py-3 font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={irAEditarProduccionVinculada}
                  className="rounded-xl bg-primary px-6 py-3 font-bold text-slate-950 transition-colors hover:bg-[#3dbd14]"
                >
                  Continuar
                </button>
              </div>
            </section>
          </div>
        )}
        {confirmacionActualizar && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm">
            <section
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="confirmar-actualizacion-clasificacion"
              className="w-full max-w-xl rounded-2xl bg-white px-6 py-7 text-center shadow-2xl sm:px-10 sm:py-8"
            >
              <svg className="mx-auto mb-5 h-8 w-8 text-amber-500" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 3 22 20H2L12 3Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                <path d="M12 9v5m0 3h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <h2 id="confirmar-actualizacion-clasificacion" className="text-xl font-extrabold text-slate-900 sm:text-2xl">
                ¿Está seguro de que quiere actualizar?
              </h2>
              <p className="mx-auto mt-3 max-w-md text-sm text-slate-500 sm:text-base">
                {produccionDraftEdicion
                  ? "Se guardarán juntos los cambios de producción y su clasificación vinculada."
                  : "Se guardarán los cambios de esta clasificación."}
              </p>
              <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
                <button
                  type="button"
                  disabled={guardandoEdicion}
                  onClick={() => setConfirmacionActualizar(null)}
                  className="rounded-xl border border-slate-300 px-6 py-3 font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={guardandoEdicion}
                  onClick={confirmarActualizacionClasificacion}
                  className="rounded-xl bg-primary px-6 py-3 font-bold text-slate-950 transition-colors hover:bg-[#3dbd14] disabled:opacity-60"
                >
                  {guardandoEdicion ? "Actualizando..." : "Actualizar"}
                </button>
              </div>
            </section>
          </div>
        )}
        <ConfirmDeleteModal
          open={Boolean(clasificacionPorEliminar)}
          title="¿Estás seguro de eliminar este registro?"
          description="Esta clasificación se anulará y dejará de aparecer en el historial. Esta acción no se puede deshacer."
          onCancel={() => setClasificacionPorEliminar(null)}
          onConfirm={confirmarEliminarClasificacion}
          loading={eliminandoClasificacion}
        />
      </main>
    </span>
  );
}
