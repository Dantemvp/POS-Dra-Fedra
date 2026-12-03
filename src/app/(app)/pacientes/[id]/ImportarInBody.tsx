"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { CAMPOS_INBODY as CAMPOS, etiquetaInBody as etiquetaCompleta, CLAVE_ORIGINAL_INBODY,fechaInBodyParaRevision } from "@/lib/inbody-datos";
import { createClient } from "@/lib/supabase/client";
import {
  extraerInBody,
  crearHistoria,
  urlDocumento,
  descartarOriginalInBody,
  registrarOriginalInBody,
} from "../actions";

export default function ImportarInBody({
  pacienteId,
  inbodyTipoId,
}: {
  pacienteId: string;
  inbodyTipoId: string | null;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [fase, setFase] = useState<"idle" | "procesando" | "revision">("idle");
  const [documentoPath,setDocumentoPath] = useState<string|null>(null);
  const [docUrl, setDocUrl] = useState<string | null>(null);
  const [valores, setValores] = useState<Record<string, string>>({});
  const [fechaLeida,setFechaLeida]=useState('');
  const [error, setError] = useState<string | null>(null);
  const [guardando, startTransition] = useTransition();

  async function onArchivo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setFase("procesando");setValores({});setFechaLeida('');

    let subido=false;
    try {
    const supabase = createClient();
    const extension=file.name.split('.').at(-1)?.replace(/[^a-zA-Z0-9]/g,'').slice(0,8)||'jpg';
    const path = `inbody/${pacienteId}/${crypto.randomUUID()}.${extension}`;
    const { error: upErr } = await supabase.storage
      .from("archivos")
      .upload(path, file);
    if (inputRef.current) inputRef.current.value = "";
    if (upErr) {
      setError(upErr.message);
      setFase("idle");
      return;
    }
    subido=true;setDocumentoPath(path);
    const registro=await registrarOriginalInBody(pacienteId,path);
    if(!registro.ok){setError((registro.error??"No se pudo preparar el original.")+" Conserva esta pantalla y reintenta guardar o cancelar.");setFase("revision");return;}
    // URL firmada para mostrar la foto y poder cotejarla contra lo que leyó la IA.
    const doc = await urlDocumento(path);
    setDocUrl(doc.ok ? (doc.url ?? null) : null);

    const res = await extraerInBody(path);
    if (!res.ok || !res.datos) {
      setError((res.error ?? "No se pudo leer el InBody.")+" Puedes capturar las mediciones del original o cancelar la carga.");
      setFase("revision");
      return;
    }
    const init: Record<string, string> = {};
    for (const [key] of CAMPOS) {
      const v = res.datos[key];
      init[key] = v === null || v === undefined ? "" : String(v);
    }
    if(init.fecha_prueba){setFechaLeida(init.fecha_prueba);init.fecha_prueba=fechaInBodyParaRevision(init.fecha_prueba);}
    setValores(init);
    setFase("revision");
    }catch{setError('No se pudo confirmar la lectura. Conserva esta pantalla; puedes capturar las mediciones y reintentar o cancelar.');setFase(subido?'revision':'idle');}
    finally{if(inputRef.current)inputRef.current.value='';}
  }

  function guardar() {
    if(fechaLeida&&!valores.fecha_prueba){setError('Confirma la fecha de la prueba contra el original antes de guardar.');return;}
    if (!inbodyTipoId) {
      setError("Falta el tipo de historia InBody.");
      return;
    }
    const datos: Record<string, unknown> = {};
    for (const [key, label, unit] of CAMPOS) {
      if (valores[key] !== "" && valores[key] != null)
        datos[etiquetaCompleta(label, unit)] = valores[key];
    }
    if (guardando) return;
    if (documentoPath) datos[CLAVE_ORIGINAL_INBODY]=documentoPath;
    startTransition(async () => {
      try {
      if(documentoPath){const registro=await registrarOriginalInBody(pacienteId,documentoPath);if(!registro.ok){setError(registro.error??'No se pudo preparar el original.');return;}}
      const res = await crearHistoria(pacienteId, inbodyTipoId, datos);
      if (!res.ok) {
        setError(res.error ?? "Error al guardar.");
        return;
      }
      setFase("idle");
      setValores({});
      setDocUrl(null); setDocumentoPath(null);
      router.refresh();
      }catch{setError('No se pudo confirmar el guardado. Conserva esta pantalla y reintenta.');}
    });
  }

  return (
    <div className="mb-6 rounded-xl bg-white p-5 ring-1 ring-zinc-200">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-medium text-zinc-900">Importar InBody</h2>
          <p className="text-xs text-zinc-500">
            Sube la foto del reporte y la IA llena los datos (tú confirmas).
          </p>
        </div>
        {fase === "idle" && (
          <label className="cursor-pointer rounded-lg bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-zinc-800">
            Subir foto InBody
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={onArchivo}
            />
          </label>
        )}
      </div>

      {fase === "procesando" && (
        <p className="mt-4 text-sm text-zinc-500">
          Leyendo y verificando el reporte… (puede tardar unos segundos)
        </p>
      )}

      {error && (
        <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      {fase === "revision" && (
        <div className="mt-4">
          <p className="mb-3 rounded-lg bg-zinc-50 px-3 py-2 text-sm text-zinc-600">
            Datos leídos del reporte. Coteja contra la foto y edita cualquier campo antes de guardar.
          </p>
          {docUrl && (
            <a
              href={docUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mb-3 block overflow-hidden rounded-lg ring-1 ring-zinc-200"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={docUrl}
                alt="Reporte InBody"
                className="max-h-72 w-full bg-zinc-50 object-contain"
              />
            </a>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {CAMPOS.map(([key, label, unit]) => (
              <div key={key}>
                <label className="mb-1 block text-xs font-medium text-zinc-600">
                  {etiquetaCompleta(label, unit)}
                </label>
                <input
                  aria-label={etiquetaCompleta(label, unit)}
                  type={key==='fecha_prueba'?'date':'text'}
                  value={valores[key] ?? ""}
                  onChange={(e) =>
                    setValores((p) => ({ ...p, [key]: e.target.value }))
                  }
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900"
                />
                {key==='fecha_prueba'&&fechaLeida&&<p className="mt-1 text-xs text-zinc-600">El reporte dice: {fechaLeida}. Confirma día, mes y año contra el original.</p>}
              </div>
            ))}
          </div>
          <div className="mt-4 flex gap-2">
            <button
              onClick={guardar} disabled={guardando}
              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
            >
              Guardar en historia
            </button>
            <button
              disabled={guardando} onClick={() => startTransition(async () => {
                try {
                if (documentoPath) { await registrarOriginalInBody(pacienteId,documentoPath);const r = await descartarOriginalInBody(documentoPath); if (!r.ok) { setError(r.error ?? 'No se pudo cancelar la carga.'); return; } }
                setFase('idle');setError(null);setDocUrl(null);setDocumentoPath(null);setValores({});
                }catch{setError('No se pudo confirmar la cancelación. Conserva esta pantalla y reintenta.');}
              })}
              className="rounded-lg px-4 py-2 text-sm text-zinc-600 hover:bg-zinc-100"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
