# Estado verificado para FED-045

Actualizado: 10 de diciembre de 2026, desde la Mac de Dante.

La copia inicial de este equipo estaba en FED-023, de septiembre. Tras
`git fetch origin --prune`, `origin/main` apunta a `e6b0875` (PR #57) y contiene
el editor que Dante describió. `origin/codex/fedra-integration` apunta a
`c8ba668`, anterior a estos flujos. FED-045 parte de `origin/main`; no se cambió
la configuración del repositorio ni se fusionó ninguna rama.

- Trabajo actual: `codex/FED-045-editor-recetas-libre`, worktree separado.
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
