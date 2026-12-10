"use client";

import { useEffect, useId, useMemo, useRef, useState, useTransition } from "react";
import { categoriasDe, type PlantillaReceta } from "./plantillas";
import { renombrarPlantilla } from "./actions";

export default function SelectorPlantillas({ plantillas, onAplicar, categoriaSugerida, puedeRenombrar = false }: {
  plantillas: PlantillaReceta[];
  onAplicar: (plantilla: PlantillaReceta) => void;
  categoriaSugerida?: string | null;
  puedeRenombrar?: boolean;
}) {
  const categorias = useMemo(() => categoriasDe(plantillas), [plantillas]);
  const [abierto, setAbierto] = useState(false);
  const [categoria, setCategoria] = useState(categoriaSugerida && categorias.includes(categoriaSugerida) ? categoriaSugerida : categorias[0] ?? "");
  const [elegida, setElegida] = useState<PlantillaReceta | null>(null);
  const [titulo, setTitulo] = useState("");
  const [nombres, setNombres] = useState<Record<string, string>>({});
  const [mensaje, setMensaje] = useState("");
  const [pending, iniciar] = useTransition();
  const dialogo = useRef<HTMLDialogElement>(null);
  const tituloId = useId();
  const descripcionId = useId();
  const elegidaId = elegida?.id;
  const boton = "min-h-11 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-800 disabled:opacity-40";

  useEffect(() => {
    const ventana = dialogo.current;
    if (!elegidaId || !ventana) return;
    ventana.showModal();
    ventana.querySelector<HTMLElement>("h3")?.focus();
    ventana.scrollTop = 0;
    return () => ventana.close();
  }, [elegidaId]);

  function elegir(plantilla: PlantillaReceta) {
    const nombre = nombres[plantilla.id] ?? plantilla.nombre;
    setElegida({ ...plantilla, nombre });
    setTitulo(nombre);
    setMensaje("");
  }

  function aplicar() {
    if (!elegida || pending || !dialogo.current?.open) return;
    dialogo.current.close();
    onAplicar(elegida);
    setAbierto(false);
    setElegida(null);
  }

  function guardarTitulo() {
    if (!elegida) return;
    const seleccion = elegida;
    const nuevoTitulo = titulo.trim();
    iniciar(async () => {
      try {
        const resultado = await renombrarPlantilla(seleccion.id, seleccion.nombre, nuevoTitulo);
        if (resultado.ok) {
          setNombres((actuales) => ({ ...actuales, [seleccion.id]: nuevoTitulo }));
          setElegida((actual) => actual?.id === seleccion.id ? { ...actual, nombre: nuevoTitulo } : actual);
          setMensaje("Título guardado. Los medicamentos permanecen iguales.");
        } else setMensaje(resultado.error ?? "No se pudo guardar.");
      } catch {
        setMensaje("No se pudo confirmar el cambio. Actualiza antes de reintentar.");
      }
    });
  }

  if (!plantillas.length) return null;

  return (
    <div className="mb-4 rounded-xl border border-zinc-200 bg-stone-50 p-3 no-print">
      <button type="button" aria-expanded={abierto} onClick={() => setAbierto((valor) => !valor)} className="flex min-h-12 w-full items-center justify-between rounded-lg bg-zinc-900 px-4 py-3 text-left text-sm font-semibold text-white">
        <span>Elegir fase o combinación</span><span>{abierto ? "Cerrar" : `${plantillas.length} opciones`}</span>
      </button>
      {abierto && (
        <div className="mt-3 space-y-3">
          <label className="block text-sm text-zinc-700">Grupo
            <select value={categoria} onChange={(evento) => setCategoria(evento.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-zinc-300 bg-white px-3">
              {categorias.map((grupo) => <option key={grupo}>{grupo}</option>)}
            </select>
          </label>
          <ul className="space-y-2">
            {plantillas.filter((plantilla) => plantilla.categoria === categoria).map((plantilla) => (
              <li key={plantilla.id}>
                <button type="button" className={`${boton} w-full text-left`} onClick={() => elegir(plantilla)}>
                  {nombres[plantilla.id] ?? plantilla.nombre}
                  <span className="block text-xs text-zinc-600">{plantilla.fase_texto ?? "Sin fase impresa"} · {plantilla.items.length} medicamentos</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <dialog ref={dialogo} aria-labelledby={tituloId} aria-describedby={descripcionId} onCancel={() => setElegida(null)} className="fixed inset-0 m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-5 text-zinc-900 shadow-xl backdrop:bg-black/50">
        {elegida && (
          <>
            <h3 id={tituloId} tabIndex={-1} className="text-lg font-semibold">¿Aplicar esta combinación?</h3>
            <p id={descripcionId} className="mt-2 text-sm text-zinc-700">Esto es lo que estás a punto de aplicar. Reemplazará los medicamentos capturados. ¿Estás de acuerdo?</p>
            <h4 className="mt-4 font-semibold">{elegida.nombre}</h4>
            <p className="text-sm text-zinc-600">Grupo: {elegida.categoria} · Texto impreso: {elegida.fase_texto ?? "Sin definir"}</p>
            <ol className="mt-3 space-y-3 text-sm text-zinc-700">
              {elegida.items.map((item, indice) => (
                <li key={indice}>
                  <p className="font-medium">{indice + 1}. {item.medicamento}</p>
                  <p className="whitespace-pre-wrap">{item.dosis}{item.duracion_dias ? ` · ${item.duracion_dias} días` : ""}</p>
                  <p className="whitespace-pre-wrap">{item.indicaciones}</p>
                </li>
              ))}
            </ol>
            <div className="sticky bottom-0 mt-4 flex justify-end gap-2 border-t border-zinc-200 bg-white py-3">
              <button type="button" className={boton} onClick={() => setElegida(null)}>Cancelar</button>
              <button type="button" disabled={pending} className="min-h-11 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40" onClick={aplicar}>Sí, aplicar</button>
            </div>
            {puedeRenombrar && (
              <div className="mt-3 space-y-2 border-t border-zinc-200 pt-3">
                <label className="block text-sm text-zinc-700">Título de esta combinación
                  <input value={titulo} maxLength={200} onChange={(evento) => setTitulo(evento.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-zinc-300 px-3" />
                </label>
                <button type="button" disabled={pending || !titulo.trim()} className={boton} onClick={guardarTitulo}>{pending ? "Guardando…" : "Guardar título"}</button>
              </div>
            )}
            {mensaje && <p role="status" className="mt-2 text-sm text-zinc-700">{mensaje}</p>}
          </>
        )}
      </dialog>
    </div>
  );
}
