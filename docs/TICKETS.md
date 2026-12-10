# Tickets de cambios actuales

## FED-045 Editor de recetas sin bloqueos por diferencia de fase

Modo: Remediación · Riesgo: Rojo (validación de recetas y migración) · Carril: C.
Autor: Codex · Revisor: segundo agente Codex independiente `/root/revisar_fed045` · Autoriza producción: Dante.
Base: `e6b0875`, `origin/main`, punta al inicio del trabajo el 10 de diciembre de 2026.
Rama: `codex/FED-045-editor-recetas-libre`. Entornos: pruebas locales sintéticas; publicación productiva autorizada.

**Regla confirmada por Dante.** El personal puede elegir una combinación aunque
su grupo y la fase impresa difieran y editar la receta. Esa diferencia no debe
impedir guardar ni imprimir. Al elegir, una ventana muestra el contenido y pide
confirmar sin casilla de revisión con la doctora. Los ajustes de tamaño,
separación y posición se agrupan en un desplegable cerrado por defecto.

**Causa y alcance.** El selector muestra dos avisos y exige una casilla; la
validación TypeScript y el trigger SQL rechazan diferencias. El ajuste mínimo
retira esa comparación en ambas capas, conserva fase válida y duración, y no
modifica permisos, medicamentos, stock, pacientes ni recetas existentes.
Archivos permitidos: selector, ajustador, helpers de fase y catálogo, pruebas, migración
aditiva de la función de validación y documentación de este ticket.

**Aceptación y pruebas.** Elegir combinaciones entre grupos, cancelar sin perder
el borrador, confirmar una sola vez, editar/guardar/reabrir con fases distintas,
imprimir conservando el límite del área manuscrita y abrir/cerrar ajustes sin
perder valores. Pruebas SQL con PGlite y datos ficticios; pruebas de interacción,
typecheck, lint y build locales. Las pruebas de datos fueron locales; en
producción se inspeccionaron metadatos, se aplicó la migración autorizada y
se verificaron respuestas HTTP sin consultar registros clínicos.

**Reversa.** Revertir el commit de aplicación. Para SQL, aplicar una nueva
migración que restituya el cuerpo anterior de `validar_fase_receta` de la
migración 052; no reescribir migraciones aplicadas ni modificar recetas creadas.
La validación anterior volvería a impedir editar recetas con fases distintas;
coordinar la reversa de ambas capas y preservar esos datos.

**Entrega.** Publicado como 0.1.42, después de revisión independiente de
`/root/revisar_fed045` y autorización de Dante. PR #58 integrado en `65c210f`;
fuente desplegada `03197df`, despliegue `dpl_5URvfLLw9CzaKo56iAZe5mjuuv2j`.
Migración remota `20261210180611` aplicada y comprobada por introspección.
211 pruebas iniciales, 7/7 pruebas de revisión/reversa, lint, typecheck, build,
navegador local y smoke HTTP aprobados. Evidencia en `docs/LIBERACIONES.md` y
`docs/FED-045-REVISION.md`. No se probó con pacientes ni ventas reales.
