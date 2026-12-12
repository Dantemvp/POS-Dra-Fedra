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

## FED-046 Dirección opcional y WhatsApp en alta de pacientes

Modo: Remediación · Riesgo: Rojo (captura clínica y migración) · Carril: C.
Autor: Codex `/root` · Revisor: segundo agente independiente `/root/revisar_fed045`.
Base: `ce34ed4`, punta de main después del PR #59.
Rama: `codex/FED-046-direccion-whatsapp`. Entorno: local, datos sintéticos.

**Pedido de Dante.** Dirección opcional al registrar al paciente, WhatsApp
obligatorio en alta nueva y dirección opcional en historia clínica. Dante
confirmó explícitamente: «Nombre y WhatsApp obligatorios; dirección opcional».

**Alcance.** Formulario/acción de alta y validación compartida; migración aditiva
que añade Dirección opcional a I. Identificación de la plantilla clínica activa;
pruebas de alta, migración, exportación/importación e historias; documentación.
El formulario clínico y el público ya consumen esa misma plantilla. No se
sincroniza automáticamente la dirección histórica con `pacientes.direccion`.
No cambia edición de teléfonos antiguos, roles, pacientes/historias existentes,
farmacia, ventas ni reglas de impresión.

**Arquitectura revisada.** El segundo agente aprobó el diseño: guardias de
plantilla única, colisiones Dirección/Direccion y configuración incompatible;
no duplicar campos ni valores precargados; dirección vacía a null; WhatsApp
normalizado/validado en servidor sin mensaje que permita omitirlo en el alta.

**Aceptación.** Alta sin dirección y con WhatsApp válido; rechazo de WhatsApp
vacío/inválido y dirección >1000; dirección visible/opcional en captura clínica
interna y formulario remoto; exportar/importar sin perderla, archivos anteriores
compatibles; migración idempotente, sin cambiar otras preguntas ni historias.

**Reversa.** Revertir código de alta; para plantilla, ocultar el campo mediante
una migración nueva si fuera necesario. No borrar el campo ni respuestas si ya
fue utilizado. Migración y despliegue autorizados expresamente por Dante el12 de diciembre
con «necesito que despliegues todo lo que hicimos».

**Entrega.** Publicado y verificado como0.1.43 el12 de diciembre. Revisor
independiente aprobó fuente `f3c1ff5`; PR60 integrado en `23f0471`. Despliegue
`dpl_KM2zaN1SvuHkPMTnD5UTJQi22DKf`, migración remota `20261212191455`.
221 pruebas iniciales,13/13 enfocadas repetidas, lint/typecheck y build remoto
aprobados. Ver `docs/FED-046-REVISION.md` y `docs/LIBERACIONES.md`.
