export function puedeEditarPaciente(rol: unknown): boolean {
  return typeof rol === "string" && ["admin", "doctora", "asistente", "gerente"].includes(rol);
}

import { fechaNacimientoValida } from "./fecha-nacimiento.ts";

function whatsappPacienteValido(telefono: string) {
  return /^[+\d\s()-]+$/.test(telefono) && /^\d{10,15}$/.test(telefono.replace(/\D/g, ""));
}

export function validarEdicionPaciente(entrada: Record<string, unknown>) {
  const nombre = typeof entrada.nombre === "string" ? entrada.nombre.trim() : "";
  const apellidos = typeof entrada.apellidos === "string" ? entrada.apellidos.trim() : "";
  const telefono = typeof entrada.telefono_wpp === "string" ? entrada.telefono_wpp.trim() : "";
  if (!nombre || nombre.length > 150 || apellidos.length > 200) {
    return { ok: false as const, error: "Revisa el nombre y los apellidos del paciente." };
  }
  if (telefono && !whatsappPacienteValido(telefono)) {
    return { ok: false as const, error: "Escribe un WhatsApp de 10 a 15 dígitos, o déjalo vacío." };
  }
  const nacimiento = entrada.fecha_nac;
  if (nacimiento !== undefined && (typeof nacimiento !== "string" || (nacimiento && !fechaNacimientoValida(nacimiento)))) return { ok: false as const, error: "Revisa el día, mes y año de nacimiento." };
  const extra: Record<string,string|null> = {};
  if (Object.hasOwn(entrada,'sexo')) {
    if (!['F','M','',null].includes(entrada.sexo as string|null)) return {ok:false as const,error:'Selecciona femenino, masculino o sin registrar.'};
    extra.sexo = entrada.sexo ? String(entrada.sexo) : null;
  }
  for (const [campo,maximo] of [['email',254],['direccion',1000]] as const) {
    if (!Object.hasOwn(entrada,campo)) continue;
    if (typeof entrada[campo] !== 'string') return {ok:false as const,error:'Revisa el correo y la dirección.'};
    const texto = (entrada[campo] as string).trim();
    if (texto.length>maximo || (campo==='email' && texto && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(texto))) return {ok:false as const,error:'Revisa el correo y la dirección.'};
    extra[campo]=texto || null;
  }
  return { ok: true as const, datos: { ...extra, ...(nacimiento !== undefined ? { fecha_nac: nacimiento || null } : {}), nombre, apellidos: apellidos || null, telefono_wpp: telefono.replace(/\D/g, "") || null } };
}

// El alta nueva exige WhatsApp; editar un expediente previo sigue permitiendo
// conservarlo vacío. Comparte las mismas reglas y normalización de contacto.
export function validarAltaPaciente(entrada: Record<string, unknown>) {
  const telefono = typeof entrada.telefono_wpp === "string" ? entrada.telefono_wpp.trim() : "";
  if (!telefono) return { ok: false as const, error: "El WhatsApp es obligatorio." };
  if (!whatsappPacienteValido(telefono)) {
    return { ok: false as const, error: "Escribe un WhatsApp de 10 a 15 dígitos." };
  }
  return validarEdicionPaciente(entrada);
}
