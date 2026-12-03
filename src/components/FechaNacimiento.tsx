"use client";

import { useId, useState } from "react";

// Cada parte tiene su etiqueta. El navegador no decide el orden día/mes.
export default function FechaNacimiento({ name, value, defaultValue = "", onChange, disabled, invalid, required = false }: {
  name?: string; value?: string; defaultValue?: string; onChange?: (valor: string) => void;
  disabled?: boolean; invalid?: boolean; required?: boolean;
}) {
  const id = useId();
  const inicial = (value ?? defaultValue).split('-');
  const [partes, setPartes] = useState([inicial[2] ?? '', inicial[1] ?? '', inicial[0] ?? '']);
  function cambiar(indice: number, texto: string) {
    const copia = [...partes]; copia[indice] = texto.replace(/\D/g, '').slice(0, indice === 2 ? 4 : 2);
    setPartes(copia);
    onChange?.(copia.every(Boolean) ? `${copia[2]}-${copia[1].padStart(2,'0')}-${copia[0].padStart(2,'0')}` : '');
  }
  const iso = partes.every(Boolean) ? `${partes[2]}-${partes[1].padStart(2,'0')}-${partes[0].padStart(2,'0')}` : '';
  return <fieldset disabled={disabled} className="min-w-0">
    <legend className="mb-1 text-sm text-zinc-700">Fecha de nacimiento{required ? ' *' : ''}</legend>
    {name && <input type="hidden" name={name} value={iso || (partes.some(Boolean) ? 'incompleta' : '')} />}
    <div className="grid grid-cols-3 gap-2">{['Día','Mes','Año'].map((etiqueta,i) => <label key={etiqueta} htmlFor={`${id}-${i}`} className="text-xs text-zinc-600">{etiqueta}
      <input id={`${id}-${i}`} type="text" inputMode="numeric" autoComplete={['bday-day','bday-month','bday-year'][i]} placeholder={['DD','MM','AAAA'][i]} value={partes[i]} required={required} aria-invalid={invalid || undefined} onChange={e => cambiar(i,e.target.value)} className={`mt-1 min-h-11 w-full rounded-lg border bg-white px-3 py-2 text-zinc-900 ${invalid ? 'border-red-600' : 'border-zinc-300'}`} />
    </label>)}</div>
  </fieldset>;
}
