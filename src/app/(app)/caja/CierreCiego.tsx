"use client";

import { useRef, useState, useTransition } from 'react';
import { registrarCorte } from './actions';
import CorteComprobante from '@/components/CorteComprobante';
import type { AreaCorte, ComprobanteCorte } from '@/lib/corte-resumen';

export default function CierreCiego({ area, puedeCerrar = true }: { area: AreaCorte; puedeCerrar?: boolean }) {
  const [contado, setContado] = useState('');
  const [corte, setCorte] = useState<ComprobanteCorte | null>(null);
  const [error, setError] = useState('');
  const [incierto, setIncierto] = useState(false);
  const [pending, iniciar] = useTransition();
  const cerrando = useRef(false);
  if (!puedeCerrar) return <p>Tu cuenta puede consultar cortes guardados. La encargada del día realiza el cierre.</p>;
  function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (cerrando.current || corte || incierto) return;
    const importe = Number(contado);
    if (!contado.trim() || !Number.isFinite(importe) || importe < 0 || !/^\d+(\.\d{1,2})?$/.test(contado)) { setError('Escribe el efectivo contado con máximo dos decimales.'); return; }
    cerrando.current = true; setError('');
    iniciar(async () => {
      try {
        const r = await registrarCorte({ area, efectivoContado: importe, totalVentas: 0, totalCobros: 0, efectivoEsperado: 0, diferencia: null, totalProductos: 0, pacientesAtendidos: 0, desglose: {} });
        if (r.ok && r.corte) setCorte(r.corte);
        else { setError(r.error ?? 'No se pudo confirmar el corte.'); cerrando.current = false; }
      } catch { setIncierto(true); setError('No se pudo confirmar el cierre. Revisa el historial antes de volver a intentarlo.'); }
    });
  }
  return <section aria-label="Corte ciego">
    {corte ? <><p role="status" className="mb-4 text-green-700">Corte guardado. Ya puedes consultar la diferencia e imprimirlo.</p><CorteComprobante corte={corte} automatico={false} /></> : <form onSubmit={guardar} className="space-y-4 rounded-xl bg-white p-5 ring-1 ring-zinc-200">
      <p className="text-sm text-zinc-600">Cuenta el efectivo de {area === 'farmacia' ? 'Farmacia' : 'Consultorio'} y guarda tu conteo. Después verás el esperado y la diferencia.</p>
      <label className="block text-sm font-semibold text-zinc-900">Efectivo contado
        <input type="text" inputMode="decimal" value={contado} onChange={e => setContado(e.target.value)} disabled={pending || incierto} required className="mt-2 min-h-11 w-full rounded-lg border border-zinc-300 px-3 py-2 text-zinc-900" placeholder="0.00" />
      </label>
      <p className="text-xs text-zinc-600">El resumen compara los ingresos en efectivo del día. Separa el fondo inicial y los retiros antes de contar.</p>
      <button disabled={pending || incierto} className="min-h-11 rounded-lg bg-zinc-900 px-4 py-2 font-semibold text-white disabled:opacity-50">{pending ? 'Guardando…' : 'Guardar conteo y cerrar'}</button>
    </form>}
    {error && <p role="alert" className="mt-3 text-red-700">{error}</p>}
  </section>;
}
