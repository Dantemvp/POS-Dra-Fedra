# Historial de versiones

## [0.1.41] - 2026-12-08

- El detalle de las gráficas ajusta nombres largos al ancho del celular; Productos más vendidos conserva el nombre completo en el detalle y abrevia las etiquetas del eje.
- Métodos de pago apila la gráfica y la leyenda en pantallas pequeñas para mantener visibles los importes.
- Regresión de navegador con datos ficticios en Chromium y WebKit, a 320, 360, 390, 430 y 1280 píxeles. La prueba compara el código de main con la corrección.

## [0.1.37] - 2026-11-13

- Recetas con presentación breve del envase y fase con duración editable, conservando los vínculos de inventario y el texto de recetas anteriores.
- Historia con antecedentes negados, etiquetas claras y detalle de medicamentos; conserva datos históricos al editar.
- Cuestionario remoto por etapas: respuestas parciales devueltas por archivo o texto y carga como borrador con identidad confirmada.
- Identificaciones mediante cámara o archivo en almacenamiento privado con acceso clínico. Migración 049 separada de las respuestas clínicas.
- 185 pruebas aprobadas, revisión independiente y recorridos con datos ficticios en navegador móvil y escritorio. El PR #52 de cobro permanece separado.

## [0.1.36] - 2026-10-12

- Simplifica el cierre de Farmacia y Consultorio: cuenta el efectivo, consulta el faltante o sobrante y guarda e imprime.
- Los ingresos detallados y la vista previa del ticket empiezan plegados; guardar abre el comprobante con la respuesta del servidor.
- Plegar y abrir no repite el cierre ni la impresión. El ticket sigue disponible al imprimir aunque esté plegado.
- Revisión independiente del PR #51 sobre 63d3889. Conserva permisos, validaciones y protección ante doble clic o resultado incierto; sin migraciones ni cambios a los cortes guardados.

## [0.1.35] - 2026-10-12

- Inicio muestra la agenda cerrada por defecto, con contador y enlace a la agenda completa visibles. Abrir y cerrar conserva el borrador de WhatsApp.
- Las opciones y grupos de los desplegables usan el fondo y el texto del mismo tema, tanto claro como oscuro.
- Revisión independiente del PR #50 sobre abc8555. Sin cambios a permisos, datos, sincronización ni migraciones.

## [0.1.34] - 2026-10-12

- Mejora claro y oscuro, contraste de botones y documentos imprimibles siempre blancos.
- Identifica Farmacia y Consultorio con sus logos, iconos, colores y selección activa; la cabecera mantiene el área visible con el menú cerrado en PC y celular.
- Separa Caja de Farmacia y Caja de Consultorio; el resumen de ambas áreas es de consulta y cada corte conserva su alcance al recuperar, reimprimir o exportar.
- La campana usa el último corte correspondiente a cada área. No cambia permisos de cierre: admin/gerente en ambas, farmacia solo en Farmacia.
- Cambia el rótulo a "Total del área" y prepara una reversa a la interfaz 0.1.33 compatible con los cortes nuevos, sin convertir metadatos en pagos.
- Sin migraciones, dependencias nuevas ni cambios a datos durante la publicación.

## [0.1.33] - 2026-10-11

- Campana operativa en escritorio y celular, con pendientes separados por área y permisos. No solicita permisos push ni resuelve avisos al abrirlos.
- Inicio del consultorio muestra próximas citas de Google y POS, su WhatsApp preparado e ingresos del día para perfiles de gestión.
- Comparte lecturas simultáneas de Google en memoria privada y mantiene avisos de error; refresca mientras el POS está visible.
- Corte térmico con logo, folio, métodos, contado, diferencia y firmas. Imprime después de guardar y permite reimprimir o exportar el resumen histórico.
- El ticket y CSV de un nuevo corte de Farmacia indican que Consultorio no está incluido; ese alcance se conserva al reimprimir, sin modificar importes ni permisos. Los cortes anteriores sin alcance guardado lo aclaran.
- El servidor recalcula el corte con ventas actuales y cobros activos, evita falsos ceros por errores de lectura y exige contado válido.
- Corrige el gráfico por método de pagos mixtos y desactiva autocorrección en la captura del lector.
- Sin migraciones, dependencias nuevas ni modificaciones de datos durante la revisión.

## [0.1.32] - 2026-10-11

- Usa el mensaje aprobado: "Hola, buen día, [nombre]", fecha y hora de Sinaloa, y solicitud de confirmación.
- Incluye el motivo cuando Google lo declara en las notas o en el título; no interpreta códigos como tratamientos.
- Conserva un borrador por persona, su anticipo, el teléfono solo cuando falta y la edición opcional. Sin envíos ni confirmaciones automáticas.

## [0.1.31] - 2026-10-11

- Reconoce nombres y anticipos con los códigos y sufijos que Fer usa en Google.
- Prepara un mensaje por persona cuando un evento contiene varios contactos, sin repartir teléfonos ni anticipos compartidos.
- Lee teléfonos en notas con HTML, etiquetas en línea, texto sin etiqueta y enlaces de WhatsApp; pide captura si falta un número único.
- Conserva los invitados originales y no usa al organizador como paciente. Sin migraciones ni nuevos pagos.
- Verificado el refresco de Google cada minuto en producción; no se agregan permisos de Gmail ni se enlazan expedientes por nombre.

## [0.1.30] - 2026-10-11

- Interpreta el importe al final del título de Google como anticipo, según la convención de Fer.
- Precarga WhatsApp con contacto, teléfono y anticipo cuando la cita permite extraerlos.
- Conserva notas, invitados y campos adicionales; pide teléfono cuando falta y no liga expedientes por nombre.
- Los anticipos son anotaciones de agenda, no pagos nuevos. Sin migraciones.

## [0.1.29] - 2026-10-11

- Simplifica WhatsApp a un botón con mensaje preparado y teléfono solo cuando falta.
- Deja Editar mensaje cerrado por defecto y muestra el número de destino.
- Mantiene el campo visible al escribir números con lada internacional.
- Sin envío automático, confirmación de citas, migraciones ni cambios de datos.

## [0.1.28] - 2026-10-10

- Habilita pagos mixtos de Consultorio con redondeo por concepto y reversión atómica.
- Abre la impresión del ticket al completar el cobro en Farmacia y Consultorio.
- Agrega ticket de Consultorio guardado y reimpresión sin registrar otro cobro.
- Aplica únicamente la migración 047; Supabase la registra como 20261010204558
  (cobros_pagos_mixtos_047). No volver a aplicarla por su fecha local anterior.
- La impresión sin diálogo requiere configurar Chrome en el equipo de la impresora.

## [0.1.27] - 2026-10-10

- Agrega Preparar WhatsApp en la agenda del POS y en las citas de Google,
  con mensaje editable de agendamiento o recordatorio y hora de Sinaloa.
- Abre WhatsApp o WhatsApp Web sin enviar automáticamente ni confirmar la cita.
  El registro de recordatorio enviado exige confirmación humana.
- Mantiene las políticas opcionales hasta recibir el texto autorizado por Fer.
  No guarda borradores, modifica Google ni aplica migraciones.

## [0.1.26] - 2026-10-10

- Une Google y POS en el calendario y en la lista de próximas citas del mes,
  identificando el origen y respetando la hora de Sinaloa.
- Consulta Google cada minuto mientras la agenda está visible y al volver
  a la pestaña; conserva la última lectura con aviso si la actualización falla.
- Muestra notas, ubicación y enlace original de Google; conserva el WhatsApp
  de las citas del POS. No envía nuevos recordatorios ni liga pacientes por nombre.
- Simplifica los controles y adapta el calendario al tema y al ancho disponible.
- Sin migraciones ni copias de eventos a la base de datos.

## [0.1.25] - 2026-10-10

- Recupera el callback OAuth de junio para reutilizar el cliente de Google
  existente, conservando permisos de solo lectura, PKCE y tokens cifrados.
- Ajusta la cookie de autorización al callback recuperado y comprueba en
  pruebas la URI enviada a Google, el intercambio del código y el borrado de la cookie.
- No incluye migraciones ni cambios de pacientes, recetas o InBody.

## [0.1.24] - 2026-10-10

- Permite corregir nombre, apellidos y WhatsApp desde el mismo expediente,
  conservando sus recetas e InBody y comprobando permisos y cambios concurrentes.
- Agrega el detalle condicional de inhibidores del apetito en la historia General,
  sin modificar respuestas clínicas anteriores (migración 048).
- Prepara en Agenda un panel mensual de Google Calendar de solo lectura,
  sin modificar eventos ni duplicar citas; requiere consentimiento de la cuenta confirmada.

## [0.1.23] - 2026-10-09

- Actualiza Next.js a 16.3.8 y las dependencias corregidas ya preparadas en la rama de trabajo.

- Muestra las hojas históricas importadas en Historial InBody de cada paciente,
  conservando sus estudios anteriores y permitiendo abrir el documento completo.
- Permite consultar las recetas históricas originales desde el expediente.
- Protege la apertura de documentos con rol clínico, pertenencia al paciente
  y enlaces temporales al archivo privado.
- Publicación de interfaz únicamente, sin migraciones ni cambios de datos.

## [0.1.22] - 2026-09-29

- Agrega al expediente desplegables para consultar las recetas anteriores y el
  historial InBody de cada paciente.
- Permite que la asistente consulte e imprima una receta guardada sin mostrarle
  controles que alteren medicamentos, dosis, fase o formato.
- Muestra las fechas de InBody e historias clinicas en la hora de Sinaloa.

## [0.1.21] - 2026-09-29

- Refuerza la impresion del ticket termico con tipografia mas grande, negro
  solido, logotipo legible y un codigo QR para reseñas en Google Maps.
- Conserva el cobro pendiente durante la sesion y lo limpia al cobrar,
  descartarlo o cerrar sesion, incluso si el navegador bloquea el almacenamiento.
- Cambia la edicion de servicios a guardado explicito y rechaza precios vacios.

## [0.1.20] - 2026-09-20

- Permite plegar el menu lateral y recuerda la preferencia en el equipo.
- Mantiene cerrados los formularios de inventario hasta que se necesitan y
  agrega filtros por existencia, tipo, antiguedad y fraccion COFEPRIS.
- Da prioridad al carrito en el punto de venta, muestra resultados solo durante
  la busqueda y agranda los controles operativos.
- Corrige contraste en tema oscuro y contiene la tabla de inventario en movil.

## [0.1.19] - 2026-09-19

- Prepara el conteo fisico de inventario desde el archivo actualizado sin
  modificar la fuente ni importar datos automaticamente.
- Ajusta el ticket a una banda imprimible de 72 mm para la prueba fisica con
  la impresora termica de 80 mm.
- Ordena el selector de plantillas de receta sin mostrar discrepancias internas
  entre carpeta y fase.

## [0.1.18] - 2026-09-15

- Agrega captura rapida de historia clinica con preguntas condicionales, IMC
  automatico y campos ginecoobstetricos no aplicables segun el paciente.
- Incorpora 54 plantillas de receta con 147 medicamentos y conserva el orden
  de los renglones al guardar.
- Ajusta fase, medidas e impresion de la receta segun la reunion con Fernanda.

## [0.1.17] - 2026-09-10

- Sustituye los datos operativos por la exportacion autorizada del AppSheet v5;
  conserva cuentas, permisos y plantillas, y marca cada registro importado como
  informacion historica visible en busquedas y filtros.

## [0.1.16] - 2026-09-10

- Registra las entradas rápidas de inventario como una sola transacción para
  impedir existencias sin lote o sin movimiento de trazabilidad.

## [0.1.15] - 2026-09-10

- Mantiene la versión visible en la barra superior aunque la página sea larga.

## [0.1.14] - 2026-09-10

- Mantiene visible el logotipo en escritorio y móvil aunque el dispositivo
  tenga guardada la preferencia de tema oscuro.

## [0.1.13] - 2026-09-10

- Muestra la versión instalada en escritorio, menú móvil e inicio de sesión.
- Integra el logotipo de la Dra. Fedra en la pantalla de acceso.
- Registra el service worker desde el arranque y conserva entre sesiones solo
  recursos públicos y compilados. No almacena páginas, APIs ni datos clínicos.

## [0.1.12] - 2026-09-09

- Sustituye las casillas ambiguas de la historia clínica por decisiones
  explícitas: Sí, No o Sin responder.
- Valida los campos obligatorios también en el servidor y conserva vacíos
  numéricos como vacíos en lugar de convertirlos en cero.
- Mantiene la estructura completa de la plantilla en el PDF y evita cortar
  secciones, renglones y firma entre dos hojas.

## [0.1.11] - 2026-09-09

- Sustituye la máscara rectangular de las métricas por seis máscaras pequeñas
  que eliminan solo las palabras y preservan las formas del membrete.

## [0.1.10] - 2026-09-09

- Ajusta la máscara de métricas al ancho real del texto para no cortar la
  ilustración derecha del membrete.
- Permite crear viñetas y sangrías dentro de dosis y aclaraciones mediante
  asteriscos o la tecla Tab.

## [0.1.9] - 2026-09-09

- Coloca los controles de ajuste en un panel lateral para mantener visible la
  receta mientras se modifica.
- Oculta las métricas impresas por defecto y permite mostrarlas con una casilla.
- Permite guardar en una sola transacción el texto, orden, fase y configuración
  visual de la receta.

## [0.1.8] - 2026-09-09

- Añade un modo de ajuste previo a la impresión que no modifica la receta
  clínica guardada.
- Permite editar y reordenar medicamentos, dosis y aclaraciones, agregar
  renglones y ajustar tamaño, separación y posición dentro de límites seguros.
- Mantiene la fase como cierre del texto impreso y conserva el bloqueo de
  desbordamiento antes de abrir el diálogo de impresión.

## [0.1.7] - 2026-09-09

- Coloca la etiqueta de fase después del último medicamento para evitar que se
  encime con el membrete o con el tratamiento.
- Reserva todo el espacio posterior a la fase para las anotaciones manuscritas
  de la doctora.

## [0.1.6] - 2026-09-09

- Impide imprimir recetas cuyo contenido invade la franja reservada para el
  código de barras y el folio.
- El control falla cerrado si no puede medir el documento y explica cómo
  corregir una receta demasiado larga.
- Corrige la semántica de la lista de medicamentos sin alterar su apariencia.

## [0.1.5] - 2026-09-09

- Sube la etiqueta de fase de la receta: se encimaba sobre la palabra "PESO:"
  impresa en el recetario.

## [0.1.4] - 2026-09-09

- Corrige el ajuste del código de barras de la receta: la medida que genera
  JsBarcode trae unidad y un viewBox no la admite, así que el navegador lo
  descartaba y el dibujo salía recortado por la derecha.

## [0.1.3] - 2026-09-09

- La receta deja en blanco la columna de peso, estatura, IMC, peso ideal, peso
  sugerido y cintura, para que la Dra. Fedra anote ahí la evolución a mano.
- La fase pasa a una etiqueta destacada arriba de esa columna.
- Cada medicamento abre con asterisco y lleva su duración junto al nombre.
- La posología y las aclaraciones bajan a renglones propios y conservan sus
  saltos de línea, en lugar de unirse en una sola línea.
- El código de barras del folio ya no se imprime fuera de la hoja ni encima de
  la línea de firma: ahora se ajusta al área que se le asigna y va abajo a la
  izquierda, sobre el folio.

## [0.1.2] - 2026-09-09

- Retira la conexión OAuth y la sincronización de escritura con Google Calendar.
- Conserva la agenda interna, sus citas y los recordatorios por WhatsApp.
- El Inicio consulta únicamente el área visible, en lugar de cargar Farmacia y
  Consultorio al mismo tiempo.
- Añade respuesta visual inmediata durante la navegación entre pantallas.

## [0.1.1] - 2026-09-09

- Organiza el panel en las vistas Farmacia y Consultorio sin eliminar opciones.
- Conserva las rutas y permisos existentes para cada rol.
- Añade accesos rápidos y un inicio específico para cada área.
- Integra el logo, la paleta y las formas del membrete de la Dra. Fedra.
- Mantiene la identidad visual fuera de recetas, historias y tickets impresos.

## [0.1.0] - 2026-08-12

- Línea base identificada en el commit `ae7aaed` y el despliegue productivo
  `sistema-fedra-8x4uge5y0-dantemvps-projects.vercel.app`.
