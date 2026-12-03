export function usuarioAccesoValido(valor: string) {
  return /^[a-z][a-z0-9._-]{2,31}$/.test(valor);
}
