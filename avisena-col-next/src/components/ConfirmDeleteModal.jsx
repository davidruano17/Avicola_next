'use client';

export default function ConfirmDeleteModal({
  open,
  title = '¿Estás seguro de eliminar este registro?',
  description = 'Esta acción no se puede deshacer.',
  onCancel,
  onConfirm,
  loading = false,
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm">
      <section
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirmar-eliminacion-titulo"
        aria-describedby="confirmar-eliminacion-descripcion"
        className="w-full max-w-xl rounded-2xl bg-white px-6 py-7 text-center shadow-2xl sm:px-10 sm:py-8"
      >
        <svg className="mx-auto mb-5 h-8 w-8 text-red-500" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 3 22 20H2L12 3Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <path d="M12 9v5m0 3h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <h2 id="confirmar-eliminacion-titulo" className="text-xl font-extrabold text-slate-900 sm:text-2xl">
          {title}
        </h2>
        <p id="confirmar-eliminacion-descripcion" className="mx-auto mt-3 max-w-md text-sm text-slate-500 sm:text-base">
          {description}
        </p>
        <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="rounded-xl border border-slate-300 px-6 py-3 font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="rounded-xl bg-red-500 px-6 py-3 font-bold text-white transition-colors hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? 'Eliminando...' : 'Eliminar'}
          </button>
        </div>
      </section>
    </div>
  );
}
