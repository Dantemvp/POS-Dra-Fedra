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

## Cambio preparado: FED-046

- Trabajo actual: `codex/FED-046-direccion-whatsapp`, base `ce34ed4`, worktree
  separado. La referencia al cierre FED-045 arriba describe la entrega anterior.
- Nombre y WhatsApp obligatorios en alta; dirección opcional en alta y plantilla
  de historia clínica (captura interna y formulario remoto).
- 221 pruebas, lint, TypeScript, build y navegador sintético aprobados.
- Código aprobado por el segundo agente independiente `/root/revisar_fed045`.
- Migración preparada: `20261210193928_direccion_opcional_historia.sql`.
  No aplicada remotamente. FED-046 no está desplegado; la última publicación
  verificada sigue siendo 0.1.42 de FED-045.
- Evidencia y reversa: `docs/FED-046-REVISION.md`. Pendiente autorización
  específica de Dante para migración/despliegue de este nuevo cambio.
