export function puedeModificarInventario(rol?: string | null) {
  return rol === 'admin' || rol === 'doctora';
}
