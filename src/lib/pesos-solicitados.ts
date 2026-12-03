// Fórmulas de la reunión del 2/12/2026. Entrada explícita en centímetros.
// Conserva precisión; la interfaz muestra dos decimales editables hasta validar D05.
export function pesosSolicitados(alturaCm: unknown) {
  if (typeof alturaCm !== 'number' && typeof alturaCm !== 'string') return null;
  const cm = Number(alturaCm);
  if (!Number.isFinite(cm) || cm < 50 || cm > 250) return null;
  const maximo = (cm / 100) ** 2 * 24.9;
  return { maximo, sugerido: maximo - 2 };
}
