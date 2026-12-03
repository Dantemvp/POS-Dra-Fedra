export function fechaNacimientoValida(valor: string, hoy = new Date()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const [a, m, d] = valor.split('-').map(Number);
  const fecha = new Date(Date.UTC(a, m - 1, d));
  return a >= 1900 && fecha.toISOString().slice(0, 10) === valor && valor <= hoy.toISOString().slice(0, 10);
}
