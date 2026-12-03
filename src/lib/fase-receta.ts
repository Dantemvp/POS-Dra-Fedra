export function errorFaseReceta(fase: number | null, texto?: string | null): string | null {
  if (!Number.isInteger(fase) || !fase || fase < 1) return 'Selecciona la fase de la receta.';
  const impresa = texto?.match(/^\s*FASE\s+(\d+)\b/i);
  if (!impresa || Number(impresa[1]) !== fase) return 'La fase seleccionada y la fase que se imprime deben coincidir. Revisa la plantilla con la doctora.';
  if (!/\b[1-9]\d*\s+d[ií]as?\b/i.test(texto ?? '')) return 'Escribe la duración indicada para la fase, por ejemplo: Fase 1: 21 días.';
  return null;
}
