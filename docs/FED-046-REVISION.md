# FED-046 · dirección opcional y WhatsApp obligatorio en alta

Modo: Remediación. Riesgo: Rojo. Autor: Codex `/root`.
Revisor: segundo agente independiente `/root/revisar_fed045`, solo lectura.
Base: `ce34ed4f5f1981dfa3a810a86d1f3b94cd43d8ad`, main tras PR #59.
Rama: `codex/FED-046-direccion-whatsapp`. Entorno de pruebas: local y sintético.

## Regla confirmada por Dante

«Nombre y WhatsApp obligatorios; dirección opcional». La dirección también
se puede agregar opcionalmente en la historia clínica. La obligatoriedad nueva
del WhatsApp aplica al alta, sin impedir editar pacientes previos sin teléfono.

## Implementación

- Alta: nombre y WhatsApp requeridos en la interfaz y servidor. WhatsApp comparte
  la validación y normalización de edición: 10–15 dígitos con formatos comunes.
  Es validación sintáctica, sin consultar si el número está registrado en WhatsApp.
- Dirección vacía se guarda como null; la dirección opcional admite hasta 1000
  caracteres. Se retira la leyenda que la hacía obligatoria en toda alta.
- Migración aditiva `20261210193928_direccion_opcional_historia.sql`: agrega o
  reutiliza Dirección, tipo texto, opcional, visible, en I. Identificación de la
  plantilla clínica activa. Sin respuesta por omisión, rol, sexo o dependencia.
  Comprueba plantilla única, alias sin acento/espacios y configuración compatible;
  si algo difiere, aborta sin sobrescribir. No renumera ni modifica otras preguntas.
- La captura clínica interna, el formulario público y la exportación/importación
  ya consumen esa plantilla. No cambia formato/versionado de archivos; los
  anteriores siguen siendo válidos sin dirección. También se valida tipo y
  longitud al guardar la dirección clínica en el servidor.
- La dirección declarada en una historia queda en esa historia. No modifica ni
  rellena automáticamente `pacientes.direccion`, ni cambia historiales previos.

## Validación completada

- `npm test`: 221 pruebas aprobadas, 0 fallidas.
- `npm run lint -- --quiet`, `npx tsc --noEmit --incremental false` y
  `npm run build`: aprobados. Aviso previo: deprecación de middleware en Next.
- Altas/acciones: dirección vacía/null, dirección presente, nombres, teléfonos
  inválidos/vacíos, límite de dirección, normalización y edición sin teléfono.
- PGlite: idempotencia, compatibilidad de alias, abortar ante duplicados y
  configuración incompatible, conservación de preguntas, pacientes e historias.
- Importación/exportación: dirección se conserva, omisión permitida, archivos
  previos compatibles, límites de texto y campo interno/público opcional.
- Acción real de historia con conexiones sustituidas: guarda la dirección solo
  en `historias_clinicas`, no en `pacientes`; rechaza longitud/tipo inválidos.
- Navegador local con componentes reales y alta simulada, sin base remota:
  nombre sin WhatsApp impide enviar; nombre + WhatsApp registra sin dirección
  y muestra dirección:null; historia pública muestra Dirección en Identificación,
  permite avanzar vacía y conserva el texto al ir y volver entre secciones.
  No hubo errores de consola. No se registró ningún paciente real.
- Revisor independiente: aprobó el código inspeccionado y ejecutó por su cuenta
  13/13 pruebas enfocadas, TypeScript y `git diff --check`. No escribió cambios,
  no ejecutó navegador ni verificó producción; esa evidencia es del autor.

## Estado anterior a publicación

Al terminar la implementación local, la migración aún no se había ejecutado
en remoto ni se había desplegado FED-046. Solo se habían consultado metadatos
de la plantilla productiva para confirmar su configuración, sin leer pacientes,
respuestas, ventas o secretos. No se usaron datos reales para probar.

El procedimiento requerido era obtener autorización de Dante, confirmar
destinos, construir candidato, aplicar únicamente esta migración, comprobar
metadatos y promover la misma versión revisada sin registros reales.
Su ejecución se documenta abajo.

## Reversa

Revertir el código de alta si es necesario. Conservar la nueva pregunta opcional
y sus respuestas: no borrar el campo ni reescribir historias existentes. Si se
decide ocultar la pregunta, hacerlo mediante otra migración autorizada, sin
eliminar evidencia. No se reescriben migraciones aplicadas.


## Publicación autorizada · 12 de diciembre de 2026

Dante solicitó explícitamente «necesito que despliegues todo lo que hicimos».
Se preparó versión 0.1.43; solo cambió el identificador de versión respecto al
código aprobado, sin actualizar dependencias. El segundo agente independiente
aprobó de nuevo `f3c1ff51a51053cadd73e23b23575123501aba33` para publicación.


## Resultado de publicación · 12 de diciembre de 2026

Publicado **0.1.43** en https://sistema-fedra.vercel.app. Despliegue READY
`dpl_KM2zaN1SvuHkPMTnD5UTJQi22DKf`, fuente `f3c1ff5`, URL inmutable
https://sistema-fedra-mk2pg6afs-dantemvps-projects.vercel.app.
PR #60 integrado en `23f047164cb7b3920b0e667849d93304ba992da2`.
Se construyó sin mover dominio, se comprobó proyecto/commit/login, se aplicó la
migración autorizada y se promovió ese mismo despliegue.

Supabase `kxtznwgdpvbtlsedmjap`: migración registrada `20261212191455`, nombre
`direccion_opcional_historia_fed046`, contenido del archivo revisado
`20261210193928_direccion_opcional_historia.sql`. Introspección: Dirección,
texto, I. Identificación, requerido=false, oculto=false, sin defaults ni
restricción de rol/sexo/dependencia. La validación flexible de fases FED-045
sigue presente. No se ejecutaron otras migraciones pendientes.

Verificación pública: login HTTP200/version0.1.43; historia HTTP200 con plantilla
disponible y Dirección; pacientes sin sesión307 a login. Navegador en producción
con nacimiento/sexo sintéticos solo en memoria: Dirección visible, vacía,
required=false, maxLength1000 y permite pasar a la siguiente sección. No se
compartió archivo ni se guardó paciente/historia real. Las pruebas automatizadas
previas fueron221/221; se repitieron13/13 pruebas enfocadas y lint/typecheck.
El build remoto fue satisfactorio. La revisión independiente no verificó remoto.

Reversa de aplicación: despliegue anterior `dpl_5URvfLLw9CzaKo56iAZe5mjuuv2j`
(0.1.42). Conservar la pregunta y respuestas; no borrar registros. Ocultar el
campo solo mediante una migración posterior autorizada si se requiere.
