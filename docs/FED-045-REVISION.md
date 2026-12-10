# FED-045 · entrega para revisión independiente

Fecha: 10 de diciembre de 2026. Autor: Codex. Revisor: segundo agente Codex independiente `/root/revisar_fed045`.
Estado: publicado y verificado como 0.1.42, tras revisión independiente y autorización de Dante.
Base exacta: `e6b0875`. Rama: `codex/FED-045-editor-recetas-libre`.

## Cambio y causa

El catálogo organiza plantillas por grupos que pueden diferir de su texto
impreso. El selector advertía esa diferencia y pedía una casilla de revisión
con Fedra. `errorFaseReceta` y el trigger `validar_fase_receta` la rechazaban.
Dante confirmó que el personal debe poder decidir y editar ambos valores.

El selector abre un `dialog` nativo con resumen de medicamentos, dosis, días
e indicaciones, “Sí, aplicar” y “Cancelar”. La selección solo reemplaza los
renglones al confirmar. El diálogo conserva teclado, foco, Escape, scroll para
listas largas y el renombrado para los roles que ya tenían ese permiso.

La fase numérica para archivo es ahora un campo explícito en el ajustador.
Ya no se deduce de la primera cifra del texto impreso: antes, abrir una receta
archivada como fase 1 y guardarla con texto FASE 3 la reclasificaba en silencio.
Aplicar una plantilla toma su fase de archivo y su texto por separado; ambos
son editables. Los cuatro deslizadores pasan a “Tamaño y posición”, cerrado por
defecto, debajo de los medicamentos. Se conservan valores, rangos y guardado.

La migración nueva reemplaza únicamente el cuerpo de la función del trigger:
retira el formato obligatorio `FASE N` y la igualdad con `recetas.fase`.
Conserva fase positiva, duración y restricciones del origen histórico.
No cambia filas existentes, RLS, permisos, roles ni las RPC de captura/edición.
Al terminar la implementación local todavía no se había aplicado en remoto.
Posteriormente se aplicó con autorización, antes de promover la aplicación,
como se detalla en el resultado de publicación.

## Verificación ejecutada

- Línea base anterior: las 6 pruebas de `tests/reunion-20261202.test.mjs` pasaron.
- `npm test`: 211 pruebas aprobadas, 0 fallidas.
- Prueba FED-045 en PGlite: reproduce el rechazo antes de la migración, después
  crea fase 1 con texto FASE 3 y edita texto libre con duración; la fase de
  archivo se conserva. Comprueba que la migración no cambia la fila previa,
  que farmacia sigue sin crear/editar y que no se puede forzar origen histórico.
- `npm run lint -- --quiet`, `npx tsc --noEmit --incremental false` y
  `npm run build`: aprobados. Aviso previo del build: deprecación de middleware.
- Navegador local: componentes reales con datos ficticios y acciones de guardar
  y renombrar simuladas, sin Supabase ni pacientes reales. Se verificaron:
  resumen sin avisos de discrepancia ni casilla, cancelación y Escape sin perder
  borrador, aplicación de grupo 3 con texto FASE 1, impresión habilitada entre
  fases distintas, desplegable inicialmente cerrado, cambiar tamaño a 1.4 y
  posición horizontal a 5.5, guardar/reabrir y recuperar esos valores y las
  fases independientes. Las pruebas SQL anteriores verifican el guardado real
  en base; la prueba del navegador verifica estado de interfaz.
- Lista sintética de 30 renglones: diálogo desplazable y botones visibles; el
  botón Imprimir conserva el rechazo por desbordar el área manuscrita.
- `window.print` se sustituyó por un stub: no se envió papel a ninguna impresora.
  La calibración física y un ensayo integrado en tester quedan al revisor.
- `git diff --check`: aprobado.

## Revisión independiente intentada

Se ejecutó Claude Code en modo de lectura, con el diff y el contexto del pedido.
No pudo comenzar la revisión: su sesión OAuth venció y no se pudo renovar. No
se obtuvo aprobación ni se modificaron credenciales. Se reasignó la revisión a un segundo agente Codex independiente, distinto del
autor `/root`, y su aprobación se registra a continuación.

## Revisión independiente completada

El segundo agente Codex `/root/revisar_fed045`, que no escribió cambios, aprobó
el código de `f7fb37e4e42760b6112065be136424c203f43f0b` para integración. Revisó
fase independiente, modal, cancelación, doble clic, respuesta tardía de
renombrado, trigger y desbordamiento. Ejecutó por su cuenta 7/7 pruebas de
`reunion-20261202.test.mjs` y typecheck; no encontró defectos materiales.
No se atribuye esta revisión a Claude. Sus límites: no ejecutó navegador,
tester remoto, migración productiva ni impresión física.

Dante autorizó continuar hasta publicar con «adelante entonces». La versión
0.1.42 solo identifica esta liberación; no cambia dependencias ni lógica
adicional. La verificación del despliegue y la migración está registrada abajo.

## Reversa

Revertir el commit de aplicación y crear una migración compensatoria con el
cuerpo anterior de `validar_fase_receta` de la migración 052. Revertir solo la
interfaz no revierte la función SQL. Restaurar la función no borra recetas,
pero vuelve a impedir editar las que tengan valores distintos; coordinar
ambas capas y conservar esos registros. No reescribir migraciones aplicadas.

## Autorización y preflight de publicación

Dante autorizó continuar el 10 de diciembre con «adelante entonces».
Antes de publicar, se comprobó por metadatos que producción estaba en
`e6b0875`, despliegue
`dpl_Hkxu6HPopxwVgpPWB8NhQBbfSfZ7`, proyecto `sistema-fedra`, equipo
`dantemvps-projects`. Supabase productivo es `kxtznwgdpvbtlsedmjap`.
Solo se inspeccionaron funciones, columnas, triggers e historial de migraciones.
No se leyeron pacientes/ventas ni se extrajeron secretos. La definición previa
del trigger quedó en `docs/sql/FED-045-reversa.sql`; la prueba PGlite ensaya
esa reversa y comprueba que no modifica las filas sintéticas ya creadas.

La conexión Vercel del plugin no tiene acceso al equipo; la CLI autorizada sí
lo tiene y permitió operar sobre los IDs verificados. La aplicación se construyó
con `--prod --skip-domain`, se verificó y luego se promovió. La migración
consistió únicamente en la nueva función, sin ejecutar otras migraciones.
La evidencia final de publicación se detalla a continuación.


## Resultado de publicación

Publicado el 10 de diciembre de 2026 como **0.1.42**, con la autorización de
Dante. La punta final `03197df` fue aprobada de nuevo por el revisor
`/root/revisar_fed045`, quien repitió las 7/7 pruebas incluida la reversa.
PR #58 fusionado en `65c210f`; no se cambió código después de esa aprobación.

Despliegue `dpl_5URvfLLw9CzaKo56iAZe5mjuuv2j`, fuente `03197df`, READY.
Se comprobó primero su URL sin asignar dominio y después se promovió a
`https://sistema-fedra.vercel.app`. Login público: HTTP 200 y versión0.1.42;
`/recetas` sin sesión: 307 a login. No se probó guardado sobre registros reales.

Se aplicó solo el SQL revisado de `20261210173812_permitir_fases_receta_distintas.sql`.
Supabase lo registró como `20261210180611`, nombre
`permitir_fases_receta_distintas_fed045`. Se comprobó por introspección la
eliminación de la comparación, conservación de duración/origen histórico,
`security_definer=false` y `search_path=public, pg_temp`. No hubo DML sobre
pacientes, recetas, ventas ni inventario. No se extrajeron secretos.

La vuelta al despliegue anterior y la migración compensatoria están identificadas
en `docs/LIBERACIONES.md`; la reversa SQL fue ensayada localmente, no en producción.
