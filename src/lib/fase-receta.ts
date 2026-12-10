export function errorFaseReceta(fase: number | null, texto?: string | null): string | null {
  if (!Number.isInteger(fase) || !fase || fase < 1) return 'Selecciona la fase de la receta.';
  // El grupo de archivo y el texto impreso se eligen por separado en el consultorio.
  if (!/\b[1-9]\d*\s+d[ií]as?\b/i.test(texto ?? '')) return 'Escribe la duración indicada para la fase, por ejemplo: Fase 1: 21 días.';
  return null;
}
