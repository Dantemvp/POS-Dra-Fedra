import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getUsuarioActual } from '@/lib/auth';
import { idPacienteValido, puedeGestionarIdentificacion } from '@/lib/identificacion-paciente';
import IdentificacionesPaciente from '../../pacientes/[id]/IdentificacionesPaciente';

export default async function Captura({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await getUsuarioActual();
  if (!puedeGestionarIdentificacion(u?.rol)) redirect('/dashboard');
  if (!idPacienteValido(id)) notFound();
  const db = await createClient();
  const { data: p } = await db.from('pacientes').select('nombre,apellidos').eq('id',id).single();
  if (!p) notFound();
  return <main className="mx-auto max-w-xl"><h1 className="mb-3 text-xl font-semibold text-zinc-900">Identificación de {p.nombre} {p.apellidos}</h1><p className="mb-4 text-sm text-zinc-600">Comprueba el nombre antes de tomar las fotos. Selecciona frente y después reverso; la computadora actualizará la lista.</p><IdentificacionesPaciente key={id} pacienteId={id} captura /></main>;
}
