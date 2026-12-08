'use client';

import { useState, useEffect } from 'react';
import FormMortalidad from '@/components/FormMortalidad'
import EstadisticasMortalidad from '@/components/EstadisticasMortalidad';
import ModalEditarMortalidad from '@/components/ModalEditarMortalidad';
import ModalEliminarMortalidad from '@/components/ModalEliminarMortalidad';
import TablaMortalidad from '@/components/TablaMortalidad';
import api from '@/services/api';

export default function Page() {
  const [modalEditarAbierto, setModalEditarAbierto] = useState(false);
  const [registroEditar, setRegistroEditar] = useState(null);
  const [modalEliminarAbierto, setModalEliminarAbierto] = useState(false);
  const [registroEliminar, setRegistroEliminar] = useState(null);
  const [mensaje, setMensaje] = useState("");

  const [cargado, setCargado] = useState(false);
  const [registros, setRegistros] = useState([]);
  const [galpones, setGalpones] = useState([]);

  useEffect(() => {
    async function cargarDatos() {
      try {
        const [mortRes, galpRes] = await Promise.all([
          api.get('/sanidad/mortalidad/'),
          api.get('/galpones/')
        ]);

        const mortList = Array.isArray(mortRes) ? mortRes : (mortRes?.results || []);
        setRegistros(mortList);

        const galpList = Array.isArray(galpRes) ? galpRes : (galpRes?.results || []);
        setGalpones(galpList.map(g => ({
          ...g,
          numeroAvesInicial: g.numeroAvesInicial ?? Number(g.numeroAves ?? g.numerodeaves ?? 0),
          numeroAves: Number(g.numeroAves ?? g.numerodeaves ?? 0),
        })));
      } catch {
        setRegistros([]);
        setGalpones([]);
        mostrarMensaje('No se pudieron cargar los datos desde el servidor.');
      } finally {
        setCargado(true);
      }
    }
    cargarDatos();
  }, []);

  // Poblaciones calculadas en tiempo real
  const poblacionActiva = galpones.reduce(
    (acc, g) => acc + Number(g.numeroAves ?? g.numerodeaves ?? 0),
    0
  );
  const poblacionInicialTotal = galpones.reduce(
    (acc, g) =>
      acc + Number(g.numeroAvesInicial ?? g.numeroAves ?? g.numerodeaves ?? 0),
    0
  );

  function abrirEditar(registro) {
    setRegistroEditar(registro);
    setModalEditarAbierto(true);
  }

  function abrirEliminar(registro) {
    setRegistroEliminar(registro);
    setModalEliminarAbierto(true);
  }

  async function refrescarGalpones() {
    const response = await api.get('/galpones/');
    const lista = Array.isArray(response) ? response : (response?.results || []);
    setGalpones(lista.map(g => ({
      ...g,
      numeroAvesInicial: g.numeroAvesInicial ?? Number(g.numeroAves ?? g.numerodeaves ?? 0),
      numeroAves: Number(g.numeroAves ?? g.numerodeaves ?? 0),
    })));
  }

  async function agregarRegistro(nuevoRegistro) {
    const cantidad = Number(nuevoRegistro.cantidad || 0);
    let registroFinal;
    try {
      registroFinal = await api.post('/sanidad/mortalidad/', nuevoRegistro);
      if (!registroFinal?.id) throw new Error('El servidor no confirmó el registro de mortalidad.');
      await refrescarGalpones();
    } catch (err) {
      mostrarMensaje(err?.message || 'No se pudo guardar la mortalidad en el servidor.');
      return;
    }

    setRegistros((prev) => [registroFinal, ...prev]);

    mostrarMensaje(`Registro guardado. El inventario del galpón se actualizó en la base de datos (${cantidad} aves).`);
  }

  async function editarRegistro(registroActualizado, registroAnterior) {
    if (!registroAnterior) return;

    const idReal = Number(registroActualizado.mortalidad_id ?? registroActualizado.id);
    let registroFinal;

    try {
      if (!idReal || Number.isNaN(idReal) || idReal >= 100000000000) {
        throw new Error('El registro aún no tiene un identificador persistido en el servidor.');
      }
      registroFinal = await api.put(`/sanidad/mortalidad/${idReal}/`, registroActualizado);
      if (!registroFinal?.id) throw new Error('El servidor no confirmó la actualización de mortalidad.');
      await refrescarGalpones();
    } catch (err) {
      mostrarMensaje(err?.message || 'No se pudo actualizar la mortalidad en el servidor.');
      return;
    }
    setRegistros((prev) => prev.map((r) => r.id === registroAnterior.id ? registroFinal : r));

    mostrarMensaje("Registro actualizado y conteo de aves actualizado desde la base de datos.");
  }

  async function eliminarRegistro(registroAEliminar) {
    if (!registroAEliminar) return;

    try {
      if (typeof registroAEliminar.id !== 'number' || registroAEliminar.id >= 100000000000) {
        throw new Error('El registro aún no tiene un identificador persistido en el servidor.');
      }
      await api.delete(`/sanidad/mortalidad/${registroAEliminar.id}/`);
      await refrescarGalpones();
    } catch (err) {
      mostrarMensaje(err?.message || 'No se pudo eliminar la mortalidad en el servidor.');
      return;
    }

    setRegistros((prev) => prev.filter((r) => r.id !== registroAEliminar.id));
    mostrarMensaje('Registro eliminado; inventario recalculado desde la base de datos.');
  }

  function mostrarMensaje(texto) {
    setMensaje(texto);

    setTimeout(() => {
      setMensaje("");
    }, 3000);
  }

  return (
    <>
      <div className="text-slate-900 dark:text-slate-100 min-h-screen font-sans">
        <main className="w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6 sm:mb-8">
            <section className="flex flex-col gap-1 max-w-3xl">
              <h1 className="text-slate-900 dark:text-white text-2xl sm:text-3xl font-bold leading-tight tracking-tight">
                Mortalidad de las aves
              </h1>
              <p className="text-slate-500 dark:text-slate-400 text-sm sm:text-base font-normal">
                Registra y gestiona organizadamente los datos relacionados con
                la mortalidad de las aves dentro de tu unidad avícola.
              </p>
            </section>
            <section className="w-full md:w-auto shrink-0">
              <FormMortalidad
                galpones={galpones}
                agregarRegistro={agregarRegistro}
                mostrarMensaje={mostrarMensaje}
              />
            </section>
          </header>

          <TablaMortalidad
            registros={registros}
            abrirEditar={abrirEditar}
            abrirEliminar={abrirEliminar}
          />

          <EstadisticasMortalidad
            registros={registros}
            poblacionTotal={poblacionInicialTotal}
            poblacionActiva={poblacionActiva}
          />

          <ModalEditarMortalidad
            abierto={modalEditarAbierto}
            cerrar={() => {
              setModalEditarAbierto(false);
              setRegistroEditar(null);
            }}
            registro={registroEditar}
            galpones={galpones}
            editarRegistro={editarRegistro}
            mostrarMensaje={mostrarMensaje}
          />

          <ModalEliminarMortalidad
            abierto={modalEliminarAbierto}
            cerrar={() => {
              setModalEliminarAbierto(false);
              setRegistroEliminar(null);
            }}
            registro={registroEliminar}
            eliminarRegistro={eliminarRegistro}
            mostrarMensaje={mostrarMensaje}
          />
        </main>
      </div>

      {mensaje && (
        <aside
          role="status"
          aria-live="polite"
          className="fixed top-5 left-1/2 -translate-x-1/2 max-w-[90vw] bg-green-500 text-white px-5 py-3 rounded-xl shadow-xl flex items-center gap-2 z-50 text-sm font-medium transition-all"
        >
          <span className="material-symbols-outlined shrink-0 text-base">check_circle</span>
          <span className="truncate">{mensaje}</span>
        </aside>
      )}
    </>
  );
}