import Link from 'next/link';
import { getUsuarioActual } from '@/lib/auth';
import { puedeCerrarArea } from '@/lib/corte-resumen';
import CierreCiego from './CierreCiego';
export default async function CajaPage() {
 const usuario = await getUsuarioActual();
 return <div className="mx-auto max-w-xl space-y-5"><h1 className="text-2xl font-semibold text-zinc-900">Corte de Farmacia</h1>
 <CierreCiego area="farmacia" puedeCerrar={!!usuario && puedeCerrarArea(usuario.rol,'farmacia')} />
 <Link href="/cortes" className="block text-sm underline">Consultar cortes guardados</Link>
 <Link href="/caja/actividad" className="block text-sm underline">Consultar ventas y libro de control</Link></div>;
}
