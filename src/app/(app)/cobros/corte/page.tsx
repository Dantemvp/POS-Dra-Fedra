import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getUsuarioActual } from '@/lib/auth';
import { puedeCerrarArea } from '@/lib/corte-resumen';
import CierreCiego from '../../caja/CierreCiego';
export default async function CajaConsultorioPage() {
 const usuario = await getUsuarioActual();
 if (!usuario || !['admin','gerente','doctora','asistente'].includes(usuario.rol)) redirect('/dashboard');
 return <div className="mx-auto max-w-xl space-y-5"><h1 className="text-2xl font-semibold text-zinc-900">Corte de Consultorio</h1>
 <CierreCiego area="consultorio" puedeCerrar={puedeCerrarArea(usuario.rol,'consultorio')} />
 <Link href="/cortes" className="block text-sm underline">Consultar cortes guardados</Link></div>;
}
