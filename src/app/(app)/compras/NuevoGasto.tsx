"use client";
import { useActionState } from 'react';
import { registrarGasto } from './actions';
export default function NuevoGasto() {
  const [r, action, pending] = useActionState(registrarGasto, { ok: false });
  return <form action={action} className="mb-6 space-y-3 rounded-xl bg-white p-4 ring-1 ring-zinc-200">
    <h2 className="font-semibold text-zinc-900">Registrar gasto de farmacia</h2>
    <p className="text-sm text-zinc-600">Guarda el gasto y la referencia de la factura. Este registro no aumenta existencias.</p>
    <div className="grid gap-3 sm:grid-cols-2">{[['proveedor','Proveedor','text'],['factura','Número de factura','text'],['fecha','Fecha del gasto','date'],['importe','Importe pagado','number']].map(([name,label,type]) => <label key={name} className="text-sm text-zinc-700">{label}<input name={name} type={type} required={name!=='factura'} step={type==='number'?'0.01':undefined} min={type==='number'?'0.01':undefined} disabled={pending} className="mt-1 min-h-11 w-full rounded-lg border border-zinc-300 px-3 py-2" /></label>)}</div>
    <button disabled={pending} className="min-h-11 rounded-lg bg-zinc-900 px-4 py-2 text-white">{pending?'Guardando…':'Guardar gasto'}</button>
    {r.error && <p role="alert" className="text-red-700">{r.error}</p>}{r.ok && <p role="status">Gasto guardado, sin cambios de existencias.</p>}
  </form>;
}
