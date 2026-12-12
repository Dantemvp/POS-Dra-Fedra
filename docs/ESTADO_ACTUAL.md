# Estado verificado para FED-045

Actualizado: 10 de diciembre de 2026, desde la Mac de Dante.

La copia inicial de este equipo estaba en FED-023, de septiembre. Tras
`git fetch origin --prune`, al iniciar, `origin/main` apuntaba a `e6b0875`
(PR #57) y contenía el editor que Dante describió. La integración antigua
estaba en `c8ba668`. FED-045 partió de esa punta de `main` y después se
fusionó mediante PR #58 en `65c210f`. No se cambió la configuración del repositorio.

- Rama del código: `codex/FED-045-editor-recetas-libre`, ya integrada.
- Cierre documental: `codex/FED-045-publicacion`, en el mismo worktree separado.
- Implementación: fases de archivo e impresión independientes, confirmación
  de plantillas en modal, controles visuales en desplegable.
- Evidencia: `docs/FED-045-REVISION.md`; alcance: `docs/TICKETS.md`.
- Estado: publicado y verificado, versión **0.1.42**.
- Revisor: segundo agente Codex independiente `/root/revisar_fed045`;
  aprobación sobre `03197df2f485f339c2a1a23c3d90a5aad3b10f18`.
- PR de código: #58, fusionado con autorización de Dante en
  `65c210f3a4de9bc1d0ad42da8a252296837a7607`.
- Producción actual: `https://sistema-fedra.vercel.app`, despliegue
  `dpl_5URvfLLw9CzaKo56iAZe5mjuuv2j`, fuente `03197df`, estado READY.
- Vercel: proyecto `prj_JnLmnxuHL0SZTlxPMKlW8BkdFhNp`, equipo
  `dantemvps-projects`. La nueva versión se construyó sin mover el dominio,
  se verificó y luego se promovió.
- Supabase: `kxtznwgdpvbtlsedmjap` (Fedra POS). Migración remota
  `20261210180611`, nombre `permitir_fases_receta_distintas_fed045`, corresponde
  al archivo revisado `20261210173812_permitir_fases_receta_distintas.sql`.
  Se sustituyó únicamente `validar_fase_receta()`, sin modificar filas.
- Verificación: login HTTP 200 con 0.1.42; `/recetas` sin sesión responde 307 a
  login. Función SQL sin comparación de fases, duración/origen histórico y
  ejecución sin privilegios elevados conservados. Sin pruebas con registros reales.
- Reversa: despliegue anterior `dpl_Hkxu6HPopxwVgpPWB8NhQBbfSfZ7` (`e6b0875`)
  y `docs/sql/FED-045-reversa.sql`, ensayada en PGlite. No equivale a respaldo
  completo/restauración de la base; no se modificaron datos de pacientes o ventas.

Evidencia completa: `docs/LIBERACIONES.md` y `docs/FED-045-REVISION.md`.
La calibración física de la impresora y una captura clínica real siguen fuera
de las pruebas realizadas. H-044 mantiene seguimiento separado de dependencias.

## Estado vigente · 12 de diciembre de 2026 · FED-046

Los datos anteriores describen la publicación previa FED-045. La versión activa
actual es **0.1.43**, con ambas entregas incluidas.

- Fuente desplegada `f3c1ff51a51053cadd73e23b23575123501aba33`, aprobada por
  segundo agente independiente `/root/revisar_fed045` y autorizada por Dante.
- PR60 integrado en `23f047164cb7b3920b0e667849d93304ba992da2`.
- Despliegue `dpl_KM2zaN1SvuHkPMTnD5UTJQi22DKf`, READY, dominio habitual
  https://sistema-fedra.vercel.app. Proyecto Vercel y equipo sin cambios.
- Alta: nombre/WhatsApp obligatorios, dirección opcional. Historia clínica
  interna/pública: Dirección opcional en I. Identificación.
- Migración Supabase `20261212191455`, `direccion_opcional_historia_fed046`,
  corresponde a `20261210193928_direccion_opcional_historia.sql`.
- Verificación HTTP y navegador público aprobadas; sin registros reales para
  probar. Evidencia y límites en `docs/FED-046-REVISION.md`.
- Reversa: despliegue anterior `dpl_5URvfLLw9CzaKo56iAZe5mjuuv2j`, conservar
  campo y respuestas. No borrar evidencia clínica.
- Cierre documental en `codex/FED-046-publicacion`; código en
  `codex/FED-046-direccion-whatsapp`, ya integrado.
