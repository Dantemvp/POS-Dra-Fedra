# Hallazgos · Sistema Fedra

Hallazgos nuevos de FED-045. La numeración continúa después de H-041 del
historial de `origin/codex/fedra-integration`; no se reescribe ese historial.

### H-042 Diferencia de fase bloquea plantillas autorizadas por el consultorio

Severidad: Ámbar
Carril: C pacientes
Encontró: Dante, reproducido por Codex
Estado: Cerrado por el segundo agente Codex independiente (revisión de código)
Ticket: FED-045

**Evidencia.** En la base `e6b0875`, `SelectorPlantillas.tsx` muestra avisos de
revisión por diferencia de grupo/etiqueta; `errorFaseReceta` y el trigger de la
migración 052 exigen igualdad. La prueba FED-045 reproduce el rechazo antes de
aplicar la migración nueva y el guardado válido después.
**Impacto.** Impide capturar e imprimir combinaciones que el consultorio quiere
usar aun con fases distintas. Los controles visuales además ocupan espacio.
**Verificación.** Revisar selector, guardado SQL, impresión y desplegable según
`docs/FED-045-REVISION.md`; el autor no cierra el hallazgo.

### H-043 Guardar desde el ajustador reclasifica la fase sin editarla

Severidad: Rojo
Carril: C pacientes
Encontró: Codex
Estado: Cerrado por el segundo agente Codex independiente (revisión de código)
Ticket: FED-045

**Evidencia.** En `e6b0875`, `AjustadorReceta.tsx` envía a guardar
`faseNumericaDe(faseTexto)`, sin conservar `faseInicial`. Una receta archivada
como fase 1 con texto FASE 3 se guarda como fase 3 aunque solo se cambie tamaño.
**Impacto.** Puede alterar la clasificación de una receta y sus filtros/gráficas.
**Verificación.** Mantener un campo independiente de archivo. Prueba local de
navegador confirma archivo 1 / impresa 3 al guardar y reabrir con ajustes;
PGlite verifica que la RPC conserva fase y texto por separado. Revisión independiente aprobada sobre `f7fb37e`; el ensayo de navegador sigue
siendo evidencia del autor, no del revisor.

### H-044 Dependencias vigentes con avisos de seguridad de severidad alta/crítica

Severidad: Rojo
Carril: F operación
Encontró: Codex
Estado: Abierto
Ticket: ninguno; seguimiento separado de FED-045

**Evidencia.** `npm ci --ignore-scripts` y `npm audit --omit=dev --json` sobre el
lockfile vigente de `e6b0875`, sin modificar dependencias, reportan Next.js
16.3.8 (crítica) y DOMPurify transitivo (alta). El reporte incluye
[GHSA-2464-fhr4-w9xw](https://github.com/advisories/GHSA-2464-fhr4-w9xw) y
[GHSA-673q-mjm6-r5xr](https://github.com/advisories/GHSA-673q-mjm6-r5xr).
**Impacto.** Los avisos describen ejecución remota en usos concretos del
framework. No se ha demostrado exposición de este despliegue a esas rutas;
requiere triage antes de una nueva liberación. FED-045 no cambia versiones ni
pretende corregir esos avisos.
**Verificación.** Determinar aplicabilidad y actualizar dependencias en un ticket
separado con revisión cruzada y pruebas, luego repetir la auditoría.

**Triage previo a liberar FED-045.** El lockfile instala Sharp 0.35.5,
que cumple el workaround oficial de GHSA-2464-fhr4-w9xw (>=0.35.5). El código
no habilita Cache Components ni usa `use cache`/`unstable_cache`, por lo que no
se identificó la condición descrita en GHSA-673q-mjm6-r5xr. Esto reduce el
alcance de esos dos avisos en esta entrega; el seguimiento y la actualización
de dependencias continúan abiertos. No se declara saneamiento completo.
