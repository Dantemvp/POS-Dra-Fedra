# FED-045 · entrega para revisión independiente

Fecha: 10 de diciembre de 2026. Autor: Codex. Revisor requerido: Claude.
Estado: implementado y probado localmente; revisión cruzada pendiente.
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
No se ha aplicado a ninguna base remota. La aplicación nueva requiere esa
migración para que el guardado acepte diferencias en un entorno desplegado.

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
se obtuvo aprobación ni se modificaron credenciales. Requiere restablecer esa
sesión o que Claude revise el PR desde otra sesión autorizada.

## Qué revisar antes de integrar

Claude debe revisar el diff y la migración, confirmar la separación entre fase
archivada y etiqueta, probar alta/edición/guardado/reapertura en tester con datos
sintéticos, y comprobar cancelación, foco, confirmación única e impresión.
La revisión no está aprobada por el autor. No se despliega ni se aplica la
migración productiva sin autorización expresa de Dante.

## Reversa

Revertir el commit de aplicación y crear una migración compensatoria con el
cuerpo anterior de `validar_fase_receta` de la migración 052. Revertir solo la
interfaz no revierte la función SQL. Restaurar la función no borra recetas,
pero vuelve a impedir editar las que tengan valores distintos; coordinar
ambas capas y conservar esos registros. No reescribir migraciones aplicadas.

## Entornos y cambios externos

No se usaron secretos productivos ni datos de pacientes/ventas. No hubo
consultas o migraciones remotas, merge, modificación de configuración ni
despliegues. La rama y el PR borrador se entregan como unidad para revisión.
