import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getUsuarioActual } from "@/lib/auth";
import { etiquetaDiaCorta, fechaSinaloa, horaSinaloa } from "@/lib/tz";
import NuevaHistoria, { type Tipo } from "./NuevaHistoria";
import ImportarInBody from "./ImportarInBody";
import HistoriaCard from "./HistoriaCard";
import { BadgeHistorico } from "@/components/Historico";
import ProgresoPeso, { type PuntoProgreso } from "./ProgresoPeso";
import ReviewGoogle from "./ReviewGoogle";
import EditarPaciente from "./EditarPaciente";
import { puedeEditarPaciente } from "@/lib/paciente-edicion";
import { prepararCamposHistoria } from "@/lib/historia-campos";
import IdentificacionesPaciente from "./IdentificacionesPaciente";
import { puedeGestionarIdentificacion } from "@/lib/identificacion-paciente";

// Edad en años a partir de la fecha de nacimiento.
function edadDe(fnac: string | null): string | null {
  if (!fnac) return null;
  const d = new Date(fnac);
  if (isNaN(d.getTime())) return null;
  const años = Math.floor((Date.now() - d.getTime()) / 31_557_600_000);
  return años >= 0 && años < 130 ? `${años} años` : null;
}

// Limpia el teléfono a formato wa.me (México = 52).
function waLink(tel: string | null): string | null {
  if (!tel) return null;
  let d = tel.replace(/\D/g, "");
  if (!d) return null;
  if (d.length === 10) d = "52" + d;
  return `https://wa.me/${d}`;
}

// Saca un número de un valor JSON (soporta "72.5", "72,5", "72 kg").
function aNumero(v: unknown): number | null {
  if (v == null) return null;
  const m = String(v).replace(",", ".").match(/-?\d+(\.\d+)?/);
  if (!m) return null;
  const n = parseFloat(m[0]);
  return isNaN(n) ? null : n;
}

// Busca en las respuestas la primera clave que cumple el predicado.
function elegir(
  datos: Record<string, unknown>,
  pred: (clave: string) => boolean,
): number | null {
  for (const [k, v] of Object.entries(datos)) {
    if (pred(k.toLowerCase())) {
      const n = aNumero(v);
      if (n != null) return n;
    }
  }
  return null;
}

type Paciente = {
  id: string;
  nombre: string;
  apellidos: string | null;
  fecha_nac: string | null;
  sexo: string | null;
  telefono_wpp: string | null;
  email: string | null;
  direccion: string | null;
  review_google: boolean | null;
  es_historico: boolean | null;
};

type Historia = {
  id: string;
  fecha: string;
  datos: Record<string, unknown>;
  tipos_historia: { nombre: string } | null;
};

type RecetaPaciente = {
  id: string;
  folio: number;
  fecha: string;
  fase: number | null;
  es_historico: boolean | null;
  receta_items: { medicamento: string; orden: number | null }[];
};

export default async function PacienteDetalle({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const usuario = await getUsuarioActual();
  const esAdmin = usuario?.rol === "admin";

  const { data: paciente } = await supabase
    .from("pacientes")
    .select(
      "id, nombre, apellidos, fecha_nac, sexo, telefono_wpp, email, direccion, review_google, es_historico",
    )
    .eq("id", id)
    .single();

  if (!paciente) notFound();
  const p = paciente as Paciente;

  const { data: tiposData } = await supabase
    .from("tipos_historia")
    .select(
      "id, nombre, campos_historia(id, etiqueta, tipo_dato, opciones, orden, requerido, seccion, oculto, depende_de, depende_valor, solo_sexo, valor_default, rol)",
    )
    .eq("activo", true)
    .order("nombre");

  const tipos = ((tiposData ?? []) as Tipo[]).map((t) => ({
    ...t,
    campos_historia: prepararCamposHistoria([...(t.campos_historia ?? [])]).sort(
      (a, b) => a.orden - b.orden,
    ),
  }));

  // Mapa campoId -> etiqueta (para mostrar las respuestas guardadas)
  const etiquetas = new Map<string, string>();
  // Mapa campoId -> definición (tipo + opciones) para editar con el control correcto
  const defs: Record<string, { tipo_dato: string; opciones: string[] | null }> = {};
  for (const t of tipos)
    for (const c of t.campos_historia) {
      etiquetas.set(c.id, c.etiqueta);
      defs[c.id] = { tipo_dato: c.tipo_dato, opciones: c.opciones ?? null };
    }

  const { data: histData } = await supabase
    .from("historias_clinicas")
    .select("id, fecha, datos, tipos_historia(nombre)")
    .eq("paciente_id", id)
    .order("fecha", { ascending: false });

  const historias = (histData ?? []) as unknown as Historia[];
  const inbodys = historias.filter(
    (historia) => historia.tipos_historia?.nombre.trim().toLowerCase() === "inbody",
  );
  const historiasClinicas = historias.filter(
    (historia) => historia.tipos_historia?.nombre.trim().toLowerCase() !== "inbody",
  );

  const { data: recetasData } = await supabase
    .from("recetas")
    .select("id, folio, fecha, fase, es_historico, receta_items(medicamento, orden)")
    .eq("paciente_id", id)
    .order("fecha", { ascending: false })
    .order("orden", { referencedTable: "receta_items", ascending: true });
  const recetas = (recetasData ?? []) as unknown as RecetaPaciente[];

  const { data: documentosHistoricos } = await supabase.from("archivos_paciente_historicos")
    .select("id, tipo, nombre_archivo, fecha_documento")
    .eq("paciente_id",id).order("fecha_documento",{ascending:false,nullsFirst:false})
    .order("nombre_archivo", { ascending: false });
  const documentosReceta = (documentosHistoricos ?? []).filter(d => d.tipo === "receta");
  const documentosInBody = (documentosHistoricos ?? []).filter(d => d.tipo === "inbody");

  // Fase actual del tratamiento (de la última receta).
  const { data: ultRecetaArr } = await supabase
    .from("recetas")
    .select("fase, fecha")
    .eq("paciente_id", id)
    .not("fase", "is", null)
    .order("fecha", { ascending: false })
    .limit(1);
  const faseActual = (ultRecetaArr?.[0]?.fase as number | null) ?? null;

  // Progreso de peso: extrae métricas de las historias (InBody/control de peso),
  // de la más antigua a la más reciente, para graficar la evolución.
  const puntos: PuntoProgreso[] = [...historias]
    .reverse()
    .map((h) => {
      const d = h.datos ?? {};
      return {
        fecha: etiquetaDiaCorta(h.fecha),
        peso: elegir(
          d,
          (k) =>
            k.includes("peso") &&
            !k.includes("ideal") &&
            !k.includes("sugerido") &&
            !k.includes("perdido"),
        ),
        imc: elegir(d, (k) => k.includes("imc")),
        grasa: elegir(
          d,
          (k) => k.includes("grasa corporal") || (k.includes("grasa") && k.includes("%")),
        ),
        cintura: elegir(
          d,
          (k) => k.includes("cintura") && !k.includes("cadera") && !k.includes("relaci"),
        ),
      };
    })
    .filter((p) => p.peso != null || p.imc != null || p.grasa != null || p.cintura != null);

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href="/pacientes"
        className="text-sm text-zinc-500 hover:text-zinc-900"
      >
        ← Pacientes
      </Link>

      <div className="mt-2 mb-6 rounded-xl bg-white p-5 ring-1 ring-zinc-200">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold text-zinc-900">
              {p.nombre} {p.apellidos ?? ""}
            </h1>
            {faseActual != null && (
              <span className="rounded-full bg-[#efe7db] px-3 py-1 text-xs font-semibold text-[#8c7a63]">
                Fase {faseActual}
              </span>
            )}
            {p.es_historico && <BadgeHistorico />}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <ReviewGoogle pacienteId={p.id} inicial={!!p.review_google} />
            {waLink(p.telefono_wpp) && (
              <a
                href={waLink(p.telefono_wpp)!}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg bg-green-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-green-700"
              >
                WhatsApp
              </a>
            )}
          </div>
        </div>
        <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm text-zinc-600">
          {p.telefono_wpp && <span>WhatsApp: {p.telefono_wpp}</span>}
          {p.email && <span>{p.email}</span>}
          {p.sexo && <span>Sexo: {p.sexo}</span>}
          {edadDe(p.fecha_nac) && <span>{edadDe(p.fecha_nac)}</span>}
        </div>
      </div>

      {puedeEditarPaciente(usuario?.rol) && <div className="mb-6"><EditarPaciente key={`${p.nombre}|${p.apellidos}|${p.telefono_wpp}`} paciente={p} /></div>}
      {puedeGestionarIdentificacion(usuario?.rol) && <IdentificacionesPaciente key={p.id} pacienteId={p.id} />}
      {puntos.length > 0 && <ProgresoPeso puntos={puntos} />}

      <div className="mb-6 space-y-3">
        <details className="group overflow-hidden rounded-xl bg-white ring-1 ring-zinc-200">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-zinc-900 hover:bg-zinc-50">
            <span className="font-medium">Recetas históricas originales</span>
            <span className="text-sm text-zinc-500">{documentosReceta.length} documentos ⌄</span>
          </summary>
          <div className="space-y-3 border-t border-zinc-100 px-5 py-3">
            {!documentosReceta.length && <p className="text-sm text-zinc-500">Sin recetas históricas originales importadas.</p>}
            {documentosReceta.map(d => <div key={d.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-zinc-50 p-3">
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-medium text-zinc-900">{d.nombre_archivo}</p>
                <p className="text-xs text-zinc-600">Receta histórica · {d.fecha_documento ?? "Sin fecha original"}</p>
              </div>
              <Link href={`/pacientes/${id}/documentos/${d.id}`} target="_blank" rel="noreferrer"
                className="rounded-lg bg-zinc-900 px-3 py-2 text-sm font-semibold text-white">Ver PDF original</Link>
            </div>)}
          </div>
        </details>
        <details className="group overflow-hidden rounded-xl bg-white ring-1 ring-zinc-200">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-zinc-900 hover:bg-zinc-50">
            <span className="font-medium">Recetas anteriores</span>
            <span className="flex items-center gap-3 text-sm text-zinc-500">
              {recetas.length} {recetas.length === 1 ? "receta" : "recetas"}
              <span aria-hidden="true" className="transition-transform group-open:rotate-180">⌄</span>
            </span>
          </summary>
          <div className="border-t border-zinc-100 px-5 py-3">
            {recetas.length === 0 ? (
              <p className="py-3 text-sm text-zinc-400">Este paciente todavía no tiene recetas guardadas.</p>
            ) : (
              <div className="divide-y divide-zinc-100">
                {recetas.map((receta) => {
                  const medicamentos = receta.receta_items
                    .map((item) => item.medicamento)
                    .filter(Boolean);
                  return (
                    <div key={receta.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-zinc-900">Receta #{receta.folio}</span>
                          {receta.fase != null && (
                            <span className="rounded-full bg-[#efe7db] px-2 py-0.5 text-xs font-medium text-[#7b6a55]">
                              Fase {receta.fase}
                            </span>
                          )}
                          {receta.es_historico && <BadgeHistorico compacto />}
                        </div>
                        <p className="mt-1 text-xs text-zinc-500">
                          {fechaSinaloa(receta.fecha)}
                          {medicamentos.length > 0 && ` · ${medicamentos.join(", ")}`}
                        </p>
                      </div>
                      <Link
                        href={`/recetas/${receta.id}`}
                        className="shrink-0 rounded-lg border border-zinc-200 px-3 py-1.5 text-center text-sm font-medium text-zinc-700 hover:bg-zinc-50"
                      >
                        Ver e imprimir
                      </Link>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </details>

        <details className="group overflow-hidden rounded-xl bg-white ring-1 ring-zinc-200">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-zinc-900 hover:bg-zinc-50">
            <span className="font-medium">Historial InBody</span>
            <span className="flex items-center gap-3 text-sm text-zinc-500">
              {inbodys.length + documentosInBody.length} registros
              <span aria-hidden="true" className="transition-transform group-open:rotate-180">⌄</span>
            </span>
          </summary>
          <div className="space-y-3 border-t border-zinc-100 p-4">
            {documentosInBody.map(d => (
              <div key={d.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-zinc-50 p-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-zinc-900">Hoja InBody histórica · {d.fecha_documento ?? "Sin fecha original"}</p>
                  <p className="text-xs text-zinc-600">Exportada desde LookinBody. Diseño y valores de la hoja conservados.</p>
                </div>
                <Link href={`/pacientes/${id}/documentos/${d.id}`} target="_blank" rel="noreferrer"
                  className="rounded-lg bg-zinc-900 px-3 py-2 text-sm font-semibold text-white">Ver hoja InBody</Link>
              </div>
            ))}
            {inbodys.length === 0 && documentosInBody.length === 0 ? (
              <p className="px-1 py-3 text-sm text-zinc-400">Este paciente todavía no tiene registros InBody.</p>
            ) : (
              inbodys.map((historia) => (
                <HistoriaCard
                  key={historia.id}
                  historiaId={historia.id}
                  pacienteId={p.id}
                  titulo={historia.tipos_historia?.nombre ?? "InBody"}
                  fecha={`${fechaSinaloa(historia.fecha)} ${horaSinaloa(historia.fecha)}`}
                  datos={historia.datos ?? {}}
                  labels={Object.fromEntries(etiquetas)}
                  defs={defs}
                  esAdmin={esAdmin}
                />
              ))
            )}
          </div>
        </details>
      </div>

      <ImportarInBody
        pacienteId={p.id}
        inbodyTipoId={tipos.find((t) => t.nombre === "InBody")?.id ?? null}
      />

      <NuevaHistoria pacienteId={p.id} sexo={p.sexo} tipos={tipos} nombrePaciente={`${p.nombre} ${p.apellidos ?? ""}`.trim()} />

      <h2 className="mb-3 text-lg font-medium text-zinc-900">
        Historias clínicas
      </h2>
      <div className="space-y-3">
        {historiasClinicas.length === 0 && (
          <p className="rounded-xl bg-white p-6 text-center text-sm text-zinc-400 ring-1 ring-zinc-200">
            Sin historias clínicas aún.
          </p>
        )}
        {historiasClinicas.map((h) => (
          <HistoriaCard
            key={h.id}
            historiaId={h.id}
            campos={tipos.find(t => t.nombre === h.tipos_historia?.nombre)?.campos_historia ?? []}
            sexo={p.sexo}
            pacienteId={p.id}
            titulo={h.tipos_historia?.nombre ?? "Historia"}
            fecha={`${fechaSinaloa(h.fecha)} ${horaSinaloa(h.fecha)}`}
            datos={h.datos ?? {}}
            labels={Object.fromEntries(etiquetas)}
            defs={defs}
            esAdmin={esAdmin}
          />
        ))}
      </div>
    </div>
  );
}
