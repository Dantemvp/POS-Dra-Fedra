"use client";

import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition } from "react";
import { crearReceta, ultimoInBody, type ItemReceta } from "./actions";
import ComboBuscador from "@/components/ComboBuscador";
import SelectorPlantillas from "./SelectorPlantillas";
import type { PlantillaReceta } from "./plantillas";
import { extraerInBody } from "../pacientes/actions";
import { createClient } from "@/lib/supabase/client";
import { fechaSinaloa } from "@/lib/tz";
import { nombreParaReceta, productosParaReceta } from "@/lib/receta-presentacion";
import { pesosSolicitados } from "@/lib/pesos-solicitados";
import { MAX_TEXTO_FASE } from "./ajustes-impresion";

// InBody guardado (claves legibles) -> métricas de la receta
function mapInBodyGuardado(d: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  if (d["Peso (kg)"] != null) out.peso = String(d["Peso (kg)"]);
  if (d["IMC"] != null) out.imc = String(d["IMC"]);
  if (d["Altura (cm)"] != null) {
    const cm = Number(d["Altura (cm)"]);
    if (!isNaN(cm)) out.estatura = (cm / 100).toFixed(2);
    const pesos = pesosSolicitados(cm);
    if (pesos) { out.peso_ideal = pesos.maximo.toFixed(2); out.peso_sugerido = pesos.sugerido.toFixed(2); }
  }
  return out;
}

// InBody recién extraído (claves crudas) -> métricas de la receta
function mapInBodyCrudo(d: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  if (d.peso_kg != null) out.peso = String(d.peso_kg);
  if (d.imc != null) out.imc = String(d.imc);
  if (d.altura_cm != null) {
    const cm = Number(d.altura_cm);
    if (!isNaN(cm)) out.estatura = (cm / 100).toFixed(2);
    const pesos = pesosSolicitados(cm);
    if (pesos) { out.peso_ideal = pesos.maximo.toFixed(2); out.peso_sugerido = pesos.sugerido.toFixed(2); }
  }
  return out;
}

const input =
  "w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900";

const filaVacia: ItemReceta = {
  medicamento: "",
  dosis: "",
  duracion_dias: null,
  indicaciones: "",
};

const METRICAS: [string, string][] = [
  ["peso", "Peso (kg)"],
  ["estatura", "Estatura (m)"],
  ["imc", "IMC"],
  ["cintura", "Cintura (cm)"],
  ["peso_ideal", "Peso máximo ideal (kg)"],
  ["peso_sugerido", "Peso sugerido (kg)"],
];

export default function NuevaReceta({
  pacientes,
  productos,
  plantillas,
  puedeRenombrar = false,
}: {
  pacientes: { id: string; nombre: string }[];
  productos: { id: string; nombre: string }[];
  plantillas: PlantillaReceta[];
  puedeRenombrar?: boolean;
}) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [pacienteId, setPacienteId] = useState("");
  const opcionesPaciente = useMemo(
    () => pacientes.map((p) => ({ value: p.id, label: p.nombre })),
    [pacientes],
  );
  // Mapa nombre(min)â†’id para ligar el medicamento al producto del inventario.
  const productoPorNombre = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of productos) m.set(p.nombre.trim().toLowerCase(), p.id);
    for (const p of productosParaReceta(productos)) m.set(p.nombre.trim().toLowerCase(), p.id);
    return m;
  }, [productos]);
  const [fase, setFase] = useState("");
  const [items, setItems] = useState<ItemReceta[]>([{ ...filaVacia }]);
  const [faseTexto, setFaseTexto] = useState<string | null>(null);
  const [metricas, setMetricas] = useState<Record<string, string>>({});
  const [inbodyMsg, setInbodyMsg] = useState<string | null>(null);
  const [inbodyLoading, setInbodyLoading] = useState(false);
  const solicitudInBody = useRef(0);
  function cambiarPaciente(id: string) {
    solicitudInBody.current++; setPacienteId(id); setMetricas({}); setInbodyMsg(null); setInbodyLoading(false);
  }
  const inbodyInputRef = useRef<HTMLInputElement>(null);

  function cargarUltimoInBody() {
    if (!pacienteId) {
      setInbodyMsg("Selecciona un paciente primero.");
      return;
    }
    setInbodyMsg(null);
    const solicitud = ++solicitudInBody.current;
    startTransition(async () => {
      const res = await ultimoInBody(pacienteId);
      if (solicitud !== solicitudInBody.current) return;
      if (!res.ok || !res.datos) {
        setInbodyMsg(res.error ?? "Sin datos.");
        return;
      }
      setMetricas(mapInBodyGuardado(res.datos!));
      setInbodyMsg(
        "Cargado del último InBody" +
          (res.fecha ? " (" + fechaSinaloa(res.fecha) + ")" : "") +
          ".",
      );
    });
  }

  async function subirInBody(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!pacienteId) {
      setInbodyMsg("Selecciona un paciente primero.");
      return;
    }
    setInbodyMsg(null);
    const solicitud = ++solicitudInBody.current;
    setInbodyLoading(true);
    const supabase = createClient();
    const path = `inbody/${pacienteId}/${Date.now()}-${file.name}`;
    const { error: upErr } = await supabase.storage
      .from("archivos")
      .upload(path, file);
    if (inbodyInputRef.current) inbodyInputRef.current.value = "";
    if (solicitud !== solicitudInBody.current) return;
    if (upErr) {
      setInbodyMsg(upErr.message);
      setInbodyLoading(false);
      return;
    }
    const res = await extraerInBody(path);
    if (solicitud !== solicitudInBody.current) return;
    setInbodyLoading(false);
    if (!res.ok || !res.datos) {
      setInbodyMsg(res.error ?? "No se pudo leer el InBody.");
      return;
    }
    setMetricas(mapInBodyCrudo(res.datos!));
    setInbodyMsg("Datos cargados desde la foto del InBody.");
  }
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function aplicarPlantilla(plantilla: PlantillaReceta) {
    setItems(plantilla.items.map((item) => ({
      medicamento: nombreParaReceta(item.medicamento),
      producto_id: productoPorNombre.get(item.medicamento.trim().toLowerCase()) ?? null,
      dosis: item.dosis,
      duracion_dias: item.duracion_dias,
      indicaciones: item.indicaciones,
    })));
    setFaseTexto(plantilla.fase_texto);
    setFase(plantilla.fases.length ? String(plantilla.fases[0]) : "");
    // La carpeta manda para archivar; la etiqueta impresa viaja aparte.
    if (plantilla.fases.length > 0) setFase(String(plantilla.fases[0]));
    setMsg(null);
  }

  function setItem(idx: number, patch: Partial<ItemReceta>) {
    if (patch.medicamento !== undefined) patch.producto_id = productoPorNombre.get(patch.medicamento.trim().toLowerCase()) ?? null;
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  }

  function guardar() {
    setMsg(null);
    // Liga cada renglón a un producto del inventario si el nombre coincide.
    const itemsLigados = items.map((it) => ({
      ...it,
      producto_id:
        it.producto_id ?? productoPorNombre.get(it.medicamento.trim().toLowerCase()) ?? null,
    }));
    startTransition(async () => {
      const res = await crearReceta(
        pacienteId,
        fase ? Number(fase) : null,
        itemsLigados,
        metricas,
        faseTexto,
      );
      if (!res.ok) {
        setMsg(res.error ?? "Error.");
        return;
      }
      router.push(`/recetas/${res.id}`);
    });
  }

  if (!abierto) {
    return (
      <button
        onClick={() => setAbierto(true)}
        className="mb-6 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
      >
        + Nueva receta
      </button>
    );
  }

  return (
    <div className="mb-6 rounded-xl bg-white p-5 ring-1 ring-zinc-200">
      <SelectorPlantillas plantillas={plantillas} onAplicar={aplicarPlantilla} puedeRenombrar={puedeRenombrar} />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-600">
            Paciente *
          </label>
          <ComboBuscador
            opciones={opcionesPaciente}
            value={pacienteId}
            onChange={cambiarPaciente}
            placeholder="Busca al paciente por nombre…"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-600">
            Fase *
          </label>
          <select value={fase} onChange={(e) => setFase(e.target.value)} className={input}>
            <option value="">Selecciona la fase</option>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                Fase {n}
              </option>
            ))}
          </select>
        </div>
        <label className="sm:col-span-2 text-xs font-medium text-zinc-600">
          Fase y duración que aparecerán en la receta
          <input className={`${input} mt-1`} value={faseTexto ?? ""} maxLength={MAX_TEXTO_FASE}
            placeholder={fase ? `FASE ${fase}: escribe la duración` : "Selecciona fase y escribe su duración"}
            onChange={(e) => setFaseTexto(e.target.value)} />
          <span className="mt-1 block font-normal">Escribe la duración indicada para esta fase. Los días de cada medicamento van por separado.</span>
        </label>
      </div>

      <div className="mt-4">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <p className="text-xs font-medium uppercase text-zinc-500">
            Control de peso (opcional)
          </p>
          <button
            type="button"
            onClick={cargarUltimoInBody}
            className="rounded-md border border-zinc-300 px-2 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
          >
            Cargar último InBody
          </button>
          <label className="cursor-pointer rounded-md border border-zinc-300 px-2 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50">
            {inbodyLoading ? "Leyendo…" : "Subir InBody (foto)"}
            <input
              ref={inbodyInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={subirInBody}
              disabled={inbodyLoading}
            />
          </label>
        </div>
        {inbodyMsg && <p className="mb-2 text-xs text-zinc-500">{inbodyMsg}</p>}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {METRICAS.map(([key, label]) => (
            <div key={key}>
              <label className="mb-1 block text-xs font-medium text-zinc-600">
                {label}
              </label>
              <input
                className={input}
                value={metricas[key] ?? ""}
                onChange={(e) =>
                  setMetricas((p) => ({ ...p, [key]: e.target.value }))
                }
              />
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 space-y-3">
        <p className="text-xs font-medium uppercase text-zinc-500">Medicamentos</p>
        {/* Sugerencias del inventario; el campo sigue aceptando texto libre. */}
        <datalist id="lista-medicamentos">
          {productosParaReceta(productos).map((p) => (
            <option key={p.id} value={p.nombre} />
          ))}
        </datalist>
        {items.map((it, idx) => (
          <div key={idx} className="grid grid-cols-1 gap-2 rounded-lg bg-zinc-50 p-3 sm:grid-cols-12">
            <input
              className={`${input} sm:col-span-4`}
              placeholder="Medicamento (busca o escribe)"
              list="lista-medicamentos"
              value={it.medicamento}
              onChange={(e) => setItem(idx, { medicamento: e.target.value })}
            />
            <textarea
              className={`${input} resize-y sm:col-span-3`}
              rows={2}
              placeholder={"Dosis. Enter para esquemas:\nSem 1: 0.25 mg\nSem 2: 0.5 mg"}
              value={it.dosis}
              onChange={(e) => setItem(idx, { dosis: e.target.value })}
            />
            <input
              className={`${input} self-start sm:col-span-2`}
              type="number"
              placeholder="Días"
              value={it.duracion_dias ?? ""}
              onChange={(e) =>
                setItem(idx, {
                  duracion_dias: e.target.value ? Number(e.target.value) : null,
                })
              }
            />
            <textarea
              className={`${input} resize-y sm:col-span-3`}
              rows={2}
              placeholder="Indicaciones"
              value={it.indicaciones}
              onChange={(e) => setItem(idx, { indicaciones: e.target.value })}
            />
          </div>
        ))}
        <button
          onClick={() => setItems((p) => [...p, { ...filaVacia }])}
          className="text-sm font-medium text-zinc-600 hover:text-zinc-900"
        >
          + Agregar medicamento
        </button>
      </div>

      {msg && (
        <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {msg}
        </p>
      )}

      <div className="mt-4 flex gap-2">
        <button
          onClick={guardar}
          disabled={pending}
          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
        >
          {pending ? "Generando…" : "Generar receta"}
        </button>
        <button
          onClick={() => setAbierto(false)}
          className="rounded-lg px-4 py-2 text-sm text-zinc-600 hover:bg-zinc-100"
        >
          Cancelar
        </button>
      </div>
    </div>
  );
}
