# Liberaciones verificadas

## 0.1.42 · 10 de diciembre de 2026 · FED-045

- **Autorización:** Dante, «adelante entonces», después de presentar el cambio
  y los requisitos de migración y publicación.
- **Revisión:** segundo agente Codex independiente `/root/revisar_fed045`,
  distinto del autor `/root`. Aprobó la punta `03197df` y ejecutó 7/7 pruebas,
  incluida la reversa; la revisión no se atribuye a Claude.
- **Código:** PR #58, merge `65c210f3a4de9bc1d0ad42da8a252296837a7607`.
- **Fuente desplegada:** `03197df2f485f339c2a1a23c3d90a5aad3b10f18`.
- **Proyecto:** `sistema-fedra`, `prj_JnLmnxuHL0SZTlxPMKlW8BkdFhNp`,
  equipo `dantemvps-projects`.
- **Despliegue:** `dpl_5URvfLLw9CzaKo56iAZe5mjuuv2j`, READY,
  `https://sistema-fedra-dylkwdlau-dantemvps-projects.vercel.app`.
- **Dominio promovido:** `https://sistema-fedra.vercel.app`.
- **Migración:** Supabase `kxtznwgdpvbtlsedmjap`, versión remota
  `20261210180611`, nombre `permitir_fases_receta_distintas_fed045`.
  Contenido: archivo `20261210173812_permitir_fases_receta_distintas.sql`.
  Solo sustituye el cuerpo de `validar_fase_receta`; no cambia filas existentes.

**Secuencia.** Build productivo con `--skip-domain`; verificar READY, proyecto,
commit y login0.1.42; aplicar únicamente la nueva función; comprobar su definición
y protecciones; promover ese mismo despliegue; comprobar dominio público y acceso.

**Resultado.** Login público HTTP200 con 0.1.42. `/recetas` sin sesión devuelve
307 a login. SQL sin comparación de fases y con duración/origen histórico,
`security_definer=false` y `search_path` conservados. Las 211 pruebas iniciales,
7/7 pruebas de revisión/reversa, lint, typecheck y build pasaron. El navegador se
probó localmente con datos sintéticos y acciones simuladas. No se leyó ni cambió
ningún paciente/venta real para probar y no se envió papel a una impresora.

**Reversa.** Despliegue anterior `dpl_Hkxu6HPopxwVgpPWB8NhQBbfSfZ7`, URL
`https://sistema-fedra-c86gp9xes-dantemvps-projects.vercel.app`, fuente `e6b0875`.
Volver a ese despliegue y aplicar `docs/sql/FED-045-reversa.sql` como una nueva
migración, con autorización. Coordinar ambas capas: al restaurar la igualdad,
las recetas creadas con fases distintas volverían a quedar bloqueadas al editar.
La reversa no elimina esos registros. El SQL fue ensayado en PGlite. Esto no
constituye una restauración ni un respaldo completo de la base.

**Pendientes fuera de esta entrega.** Calibración física de impresora, ensayo
clínico con la operación del consultorio y seguimiento de dependencias H-044.


## 0.1.43 · 12 de diciembre de 2026 · FED-046

**Autorización:** Dante, «necesito que despliegues todo lo que hicimos».
**Revisor:** segundo agente independiente `/root/revisar_fed045`, fuente
`f3c1ff51a51053cadd73e23b23575123501aba33`. PR60, merge `23f0471`.
**Producción:** https://sistema-fedra.vercel.app, READY,
`dpl_KM2zaN1SvuHkPMTnD5UTJQi22DKf`, URL inmutable
https://sistema-fedra-mk2pg6afs-dantemvps-projects.vercel.app.

Alta con nombre/WhatsApp obligatorios y dirección opcional; Dirección opcional
en historia clínica interna y formulario público. Incluye FED-045, sin cambios
en sus correcciones de recetas.

**Migración:** Supabase `kxtznwgdpvbtlsedmjap`, `20261212191455`, nombre
`direccion_opcional_historia_fed046`. Contenido revisado en
`20261210193928_direccion_opcional_historia.sql`. Solo agrega/reutiliza la
pregunta y actualiza comentario de columna; no cambia pacientes/historias.

**Proceso/verificación:** build productivo sin dominio, READY/commit/proyecto y
login0.1.43 comprobados; migración e introspección; promoción del mismo build;
login e historia HTTP200, pacientes sin sesión307. Navegador público confirma
Dirección opcional y avance vacía con datos sintéticos en memoria. No se guardó
ni consultó un registro real para probar.221 pruebas iniciales y13/13 enfocadas
repetidas, lint/typecheck y build aprobados. Revisor no verificó servicios remotos.

**Reversa:** aplicación anterior `dpl_5URvfLLw9CzaKo56iAZe5mjuuv2j` (0.1.42).
Conservar la nueva pregunta y respuestas, sin eliminarlas. Ocultamiento solo por
migración nueva autorizada si fuera necesario. No se ensayó restauración completa
de base ni se prueba impresión física en esta entrega.
