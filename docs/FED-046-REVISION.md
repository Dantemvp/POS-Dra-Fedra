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

## Estado y operación pendiente

Implementación preparada para revisión/publicación. No se ha ejecutado esta
migración en una base remota ni desplegado FED-046. Solo se consultaron metadatos
de la plantilla productiva para confirmar su configuración, sin leer pacientes,
respuestas, ventas o secretos. No se usaron datos reales para probar.

Antes de publicar: autorización expresa de Dante según las reglas del proyecto,
confirmar destinos, construir candidato, aplicar únicamente esta migración y
verificar sus metadatos, promover la misma versión revisada y comprobar el
formulario público sin introducir datos personales reales.

## Reversa

Revertir el código de alta si es necesario. Conservar la nueva pregunta opcional
y sus respuestas: no borrar el campo ni reescribir historias existentes. Si se
decide ocultar la pregunta, hacerlo mediante otra migración autorizada, sin
eliminar evidencia. No se reescriben migraciones aplicadas.


## Publicación autorizada · 12 de diciembre de 2026

Dante solicitó explícitamente «necesito que despliegues todo lo que hicimos».
Se prepara versión 0.1.43; solo cambia el identificador de versión respecto al
código aprobado, sin actualizar dependencias. Verificación de destinos en curso.
