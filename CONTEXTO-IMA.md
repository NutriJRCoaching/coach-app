# CONTEXTO-IMA — léelo primero

Resumen para retomar el desarrollo en un chat nuevo sin el historial. Actualizado: 2-ene-2027, versión **1.144.1**.

> **Repo público: aquí y en el código NO van datos de clientes** (nombres, correos, ids de fichas, metas, pagos, notas, ciudad). Escribir "un cliente" y dejar solo lo técnico. El detalle por cliente vive en la ficha del panel; la versión completa anterior de este archivo está en los archivos privados del proyecto (`contexto-privado/`). Las reparaciones de datos de un cliente se hacen desde el navegador, nunca con código publicado.

## Qué es
**IMA · Inteligencia Muscular Aplicada** (antes "Team JR"). Es la app de coaching de Joaquín Rojas (nutricionista y coach online), inspirada en tracked.gg.
- **Clientes:** la usan en el celular (PWA instalable desde Chrome).
- **Coach:** usa el panel de escritorio.
- **Él mismo** también la usa como cliente, con la opción "Mi registro (vista cliente)".
- **Sin conexión:** funciona offline y sincroniza al volver la señal.
- **Costo:** todo con planes gratuitos, no usar servicios pagados.

- App: https://nutrijrcoaching.github.io/coach-app/
- Repositorio: `NutriJRCoaching/coach-app` (rama main). GitHub Pages publica solo al hacer push.
- Copia local en su PC: `~/OneDrive/Escritorio/Claudio App/App (código)/` (sincronizar a mano tras los cambios).
- Firebase: proyecto `jr-coach` (plan Spark; Firestore en nam5; Auth con correo/contraseña).

## Stack
- JS vanilla con módulos ES, **sin compilación**. Enrutado por hash (`#inicio`, `#comida`, `#coach/...`).
- Acciones por delegación: `data-a="nombre"` para clic, y `data-a-change` / `data-a-input`, más el registro `act("nombre", fn)` (en ui.js).
- Firebase v10.12.2 desde gstatic, con `persistentLocalCache` (offline). Las escrituras **no se esperan**.
- Modo demo: si `apiKey` está vacío usa IndexedDB local. La copia de pruebas está en /tmp/demoapp con `apiKey: ""`.
- `sw.js`: desde v1.99.4 **caché primero** para todo lo de SHELL (la versión nueva lo baja todo al instalarse); lo demás, red con plazo de 4 s. **Todo archivo JS nuevo debe agregarse a SHELL** (si falta, la app puede no abrir sin señal). **Cada versión: subir `VERSION` en sw.js y `appVersion` en js/config.js.** El aviso "Nueva versión disponible" sale cuando cambia sw.js.
- Íconos con `?v=ima2` para romper el caché.

## Archivos
| Archivo | Qué hace |
|---|---|
| js/config.js | Firebase, `coachEmailHash` (SHA-256 del correo del coach; el correo NO va en el código), `vapidKey`, `appName`, `appVersion`, comidas por defecto |
| js/offline.js | (v1.139) Videos sin internet: caché `ima-media` (ejecución y retro semanal) |
| js/journal.js | (v1.135.1) Copia en el celular de agua, sueño, peso, pasos y cardio; repone lo que falte en el servidor y avisa si no sube. **No importar ui.js** (data.js lo usa también scripts/reminders.mjs) |
| js/db.js | Capa de datos (`get`, `list`, `set`, `del`, `watch`, auth). Lectura rápida: caché si ya se descargó + revisión del servidor en segundo plano (`onStale` → re-render). v1.17.1: **memoria de 20 s** (`remember`/`forget`) que entrega al instante lo ya leído y comparte lecturas iguales; al guardar se olvida el doc y su colección. El panel precarga las colecciones del cliente al abrir su ficha (era lento cambiar de pestaña) |
| js/app.js | Login (recordar correo; la sesión siempre queda guardada), roles, `enterClient` (el coach como cliente, carga su rutina y sus metas una vez), render, transición `.enter`, aviso de actualización |
| js/client.js | Vistas del cliente: inicio (campana de pendientes que se mueve, días con rutina abreviada), comida (Comida 1…N + "Agregar otra comida", sin mostrar hora, comidas con borde rojo brillante, voz, código de barras (lee una vez y espera ~1 s con "Cargando datos del producto…"), macros C/L/P de cada alimento bajo su nombre, renombrar alimento escaneado o registrado), agua (+200), peso (dos preguntas Sí/No: "¿En ayunas?" → `weightFast` y "¿Después de ir al baño?" → `weightBath`; obliga a responder ambas), progreso, ajustes (recordatorios, horario, avisos push, "Probar notificación"), pasos de ayer + informe de ayer en 3 niveles con confeti |
| js/train.js | Entrenamiento: semana (botón **Ver** rutina sin empezarla, con la última vez), sesión (reps del plan pegadas a la izquierda del casillero de reps, estilo app de referencia) (objetivo destacado, técnica Mejor/Igual/Peor en azul/verde/rojo, unilaterales Izq/Der con diferencia, video por serie guardado en el celular, descanso ajustable con pantalla encendida y alarma a pantalla completa que suena y vibra, reiniciar/descartar), resumen con progreso por serie y botón "Eliminar este entrenamiento" (borra sesión + audio), imagen para compartir, audio para el coach (graba en m4a si se puede; se guarda en el panel y se comparte con un toque) |
| js/data.js | Helpers de datos, `weekPlan`, `setVerdict` / `suggest` (progresión), `setProgress`, `mealList`, etapas (`applyStage`), CHECKIN |
| js/coach.js | Panel coach: clientes (tabla por estado + campana), timeline, etapas, entrenamientos (con audio y progreso), rutinas, alimentación, check-ins (responder / marcar respondido), feedback, datos (acceso, asesoría, pendientes a mano, notas), biblioteca (+ casillas de servicios), importar clientes, clientes de ejemplo |
| js/board.js | (v1.128) **Tablero**: todas las rutinas del cliente juntas, una fila por ejercicio. Modo `live` (rutinas de hoy) y `draft` (borrador del bloque siguiente) + publicar bloque |
| js/blockreport.js | (v1.129) **Informe del bloque** en PDF: `blockData` (cálculo), `sections` (hojas), `openReport` (pantalla en un iframe). Se carga al pedirlo |
| js/alerts.js | Pendientes del coach por cliente: `alertsFor(c, ctx)` → rojo (urgente) / amarillo (pendiente) / gris (info). `loadCtx` carga rutinas, sesiones, 7 días, check-ins, feedbacks y `access` |
| js/fatloss.js | (v1.135) Pestaña **Pérdida de grasa** del panel: proyección a la meta, punto de partida, números iniciales y seguimiento semanal |
| js/features.js | **Qué incluye cada servicio**: lista `FEATURES` (32 funciones × 1-1 / solo entrenamiento / solo nutrición) con valores de fábrica; el coach las cambia con casillas (doc `library/services`). En la app del cliente todo se pregunta con `has("clave")` |
| js/voice.js | Registro de comidas por voz o texto: separa los alimentos, cantidades, medidas caseras y gramos estimados |
| js/menus.js | **Plan por opciones** (editor del coach + vista del cliente), **reemplazos** por grupo, **lista de compras** y **escala de hambre** con carita (`faceSvg`) |
| js/sessinfo.js | (v1.80) Orden real de los ejercicios (`execOrder`, `orderInfo`, `realPos`, `orderNote`, `lastOrderCard`, `orderHtml`), preguntas de antes de entrenar (`PRE_FOOD`, `PRE_MEAL`, `PRE_WATER`, con lo ideal de cada opción) y preparación para la sesión (`readiness`, `readyHtml`, `surveyPills`) |
| js/backup.js | (v1.78.4) Respaldo completo .json (`bkOpen/bkGo`, lee solo del servidor con `db.listServer`) y recuperación de un cliente (`bkRestore`: ficha con merge + solo los registros que faltan; nunca borra ni pisa). Aviso en Hoy si el último respaldo (`library/backup.at`) tiene 7 días o más |
| js/mp3.js | (v1.78) `toMp3(blob)`: pasa el audio grabado (m4a/webm de MediaRecorder) a MP3 mono 64 kbps con js/vendor/lame.min.js (lamejs, LGPL, se carga solo al usarlo) |
| js/push.js | Token de FCM para avisos con la app cerrada; `refreshPush` lo renueva al abrir la app (los tokens caducan) |
| js/realfoods.js | **997 alimentos** (+ KFC): 514 de la Tabla de Composición de Alimentos **INTA 2018** + 86 del USDA que la tabla no trae + **397 del USDA agregados en v1.79.0** (al final del arreglo). [nombre, grupo, kcal, CHO disponibles, lip, prot por 100 g, g por porción de intercambio, medida, g de la medida, fuente]. Carnes/pescados crudos dicen "(crudo)" |
| js/label-ocr.js | Lee la tabla nutricional desde una foto (Tesseract.js desde jsdelivr, corre en el celular, gratis). `readWith` ubica la tabla, la recorta de la foto original y la lee de varias formas; `solve` (puro) junta las lecturas por posición y elige los números que cuadran (100 g × porción, kcal con macros). Lo que no se confirma queda vacío. Ver v1.126.0 |
| js/offporc.js | (v1.108) `OFF_POR` {código: [grupo, g porción, medida]} para 412 envasados simples (leches blancas, arroz, fideos secos, avena, atún, huevos, aceites, mantequilla, azúcar, legumbres secas, frutos secos, pan de molde, pavo) con la porción del manual. Lo genera `scripts/base-alimentos/porciones-off.mjs` (regla por nombre + el macro del grupo en los g del manual debe calzar 65–140 %). En SHELL |
| js/offchile.js | **8.392 productos envasados chilenos** de Open Food Facts (ODbL; `en:chile` o código 780…), verificados (kcal cuadran con macros), con fibra/azúcares/saturada/sodio de la etiqueta. Se carga al buscar/escanear; el escáner lo revisa antes de ir a internet (funciona sin señal) |
| scripts/base-alimentos/ | Transcripción de la tabla INTA, scripts para regenerar ambas bases y LEEME con el proceso |
| js/seed-plan.js | Plan de ejemplo de Joaquín (4 alternativas: Entreno AM, Entreno PM, Con legumbres, Entreno · 4 comidas; pauta ≈ P 120 · C 380 · G 60). Se carga una vez en "Mi registro" si no tiene opciones (`planDemo1911`) |
| js/silhouettes.js + js/sil-paths.js | Siluetas de guía para las fotos: SOLO contorno en línea punteada (`.sil-o`). `bodySvg(tipo, sexo)` frente/espalda/perfil, `POSES` + `poseSvg(id, sexo)` (ideas de pose libre), versión mujer si `sex === "F"`, `PHOTO_TIPS`. Los contornos (`SIL_PATHS`) se generan con scripts/siluetas: `node figuras.mjs > /tmp/figuras.json && python3 trazar.py /tmp/figuras.json > js/sil-paths.js` (figuras rellenas con proporciones antropométricas → Chrome las dibuja → OpenCV saca el borde suavizado) |
| js/exnames.js | (v1.94) Nombres de ejercicios casi iguales: `nkEx` (sin tildes/mayúsculas), `exTokens` (sin palabras de relleno, plurales simples, DB = mancuerna), `sameEx(a, b)` y `dupGroups(items)` (respeta `notDup`) |
| js/templates.js | Plantillas de rutinas de fábrica (`BUILTIN_TEMPLATES`, v1.65) con los nombres de ejercicios de la rutina de Joaquín |
| js/seed-jr.js | Rutina de Joaquín (Lun–Sáb, LD/PG; serie 1 8 reps @RIR1, serie 2 6 reps @RIR1) |
| scripts/reminders.mjs + .github/workflows/reminders.yml | "Reloj" de avisos cada 15 min (GitHub Actions + firebase-admin + FCM). Necesita el secreto `FIREBASE_SERVICE_ACCOUNT` y la variable `PUSH_ON=1` (ya configurados). Borra tokens caducados y solo marca un aviso como enviado si llegó. Ojo: GitHub corre el cron más o menos cada hora, no cada 15 min |
| firestore.rules | Plantilla (las reglas reales están publicadas en la consola con el correo del coach, incluida `barcodes`) |

## Acceso de clientes (v1.16)
- El coach crea la ficha (`clients/{id}` con id propio, ya no es el uid) y `access/{correo en minúsculas}` = `{cid, name, ok}`.
- El cliente toca **"Crear mi cuenta"** con ese correo → Firebase le manda correo de verificación → entra solo si verificó y `ok == true` (si no, ve una pantalla de espera). El coach da/quita acceso en "Datos y objetivos" y copia la invitación para WhatsApp.
- Fichas antiguas cuyo id = uid (el registro propio de Joaquín) siguen funcionando.
- **Reglas nuevas** en `firestore.rules` (hay que pegarlas en la consola manteniendo su correo en `isCoach`): `access`, `hasAccess(cid)` con `email_verified`, y rutinas editables por el cliente si su `service == 'nutricion'`.
- Archivar un cliente le quita el acceso.

## Tipos de asesoría (v1.16)
- `client.service`: `completa` (1-1), `entrenamiento`, `nutricion`. Otros campos nuevos: `modalidad`, `checkinDay` (0–6), `checkinForm` (usa Google Forms), `endDate`, `city`, `sheetUrl` (planilla anterior), `todo` (pendientes a mano; "!" = urgente), `notes` (internas), `ranges` (guía de macros g/kg), `planPdf`, `weightStart`, `seen.entrenos`, `example`.
- **Solo entrenamiento**: sin plan de alimentación; "Mi guía de macros" con rangos por kg (`macroGuide` en data.js; por defecto P 1,6–2,2 · G 0,7–1 · C 3–5). Si no hay kcal/macros fijos, la meta del inicio es el punto medio.
- **Solo nutrición**: el cliente arma sus rutinas (editor en Entreno: nombre, días, ejercicios de la biblioteca, n° de series; `routine.own`, `routine.days` → arma el calendario). Sin videos, rangos, sugerencias de carga, técnica, videos de series ni audio. Ve los **tips** de la biblioteca (`library/exercises[].tips`).
- Todo esto se ajusta en Biblioteca → "Servicios" (casillas).

## Panel del coach (v1.16)
- Tabla de clientes ordenada por gravedad, con resumen (urgentes / pendientes / al día / con acceso), campana con todos los pendientes y punto de color por cliente en la barra lateral.
- Check-in "respondido" = existe `feedbacks/{semana}` con `at` o `answered` (al publicar la retro o con "Marcar respondido").
- La retro del coach le aparece al cliente en el inicio ("Tu coach respondió tu check-in") y en Progreso durante 9 días desde que se publica (`freshFb`).
- **"Ver como cliente"**: abre la app del cliente (`S.preview`), con barra amarilla; no activa avisos ni pide pasos de ayer.
- **Importar clientes**: sube un `ima-clientes.json` (no se guarda en el repo porque es público). Crea/actualiza fichas, rutinas, entrenamientos anteriores (`imported: true`), notas de configuración y la biblioteca. Nunca da acceso.
- **Clientes de ejemplo**: uno por servicio, con 4 semanas de datos (`seedClient` en demo.js).
- Importación del 18-nov-2026: clientes desde "PANEL DE CONTROL - Asesorías" y sus planillas. La historia de entrenamiento se acomodó para que el último registro de la planilla quede en la semana pasada. Quien no tenía plan por opciones queda con "plan en PDF: pásalo a la app".

## Bienvenida y etapas (v1.17)
- **Bienvenida (onboarding)** en js/onboarding.js: se abre sola la primera vez que el cliente entra (no en la vista previa) y queda en Más → "Bienvenida a IMA". Pantallas: video + mensaje del coach, su asesoría (según `has()`), instalar y activar avisos, día a día, entrenamientos, check-in, listo. El coach configura video, mensaje y link al manual en Biblioteca (`library/onboarding`). Al terminar: `clients/{id}/settings/onboarding.done`. El panel muestra en gris "Aún no completa la bienvenida".
- **Ajuste del plan por etapa**: `stage.adj = { grupo: ±porciones }` (Etapas → botón "Ajuste del plan"). `applyStage` cambia la pauta, achica/agranda en la misma proporción los gramos de ese grupo en las opciones del plan y, si la etapa no fija kcal/macros, los recalcula con los macros de intercambio. El cliente ve un aviso con el ajuste arriba de su plan.
- Decisiones de Joaquín (18-nov): **no trabaja con bloques fijos ni descargas** (los bloques duran lo más posible y se ajustan de forma natural); los **videos de las series siguen por WhatsApp** (descartado subirlos a Drive); quien deja la asesoría pierde el acceso.

## Check-in v1.18 (inspirado en un carrusel de @logandube.3dfit que mandó Joaquín)
- Idea: preguntas que no se contestan con "bien"; escuchar progreso, barreras y lo que viene; acordar **una acción** y hacerle seguimiento.
- Abre con "Lo más importante de tu semana": `facil` (qué se hace más fácil que hace un mes), `barrera` (qué hizo más fácil/difícil seguir el plan), `orgullo`, `proxSemana` (qué pasa la próxima semana que debamos planificar), `foco` (una cosa concreta hasta el próximo check-in).
- Si hay foco anterior (primera línea de `weeklyGoals`, o el `foco` del check-in pasado): "Tu foco de la semana pasada" con `accion` (Lo logré / A medias / No lo logré) + `accionDet`; se guarda `accionFoco`.
- Ya no se pregunta lo que la app sabe: entrenos hechos (se guarda `entrenos` "4/4" automático) y días con registro. Se quitaron progCarga, progTec, top2/top3, motivación nutricional, "contribuyen", comentarios genéricos, tiempo de respuesta y servicio general. Nuevas: `confianza` (qué ejercicio domina sin el coach y cuál no), `momentoDificil`.
- Panel: recuadro destacado con seguimiento, progreso, barreras, orgullo, próxima semana y foco; las respuestas de preguntas antiguas salen en "Otras respuestas (versión anterior)" (`CHECKIN_OLD`). En Retroalimentación, "Foco de la semana" viene prellenado con el foco que propuso el cliente.

## Panel v1.19 (revisión con un cliente, 18-nov)
- Servicios se llaman **Coaching 1-1 / Entrenamiento / Nutrición**; la barra lateral agrupa a los clientes por servicio.
- **Timeline semanal**: arriba un calendario del mes con los días pintados por etapa (`monthCal` en data.js; tocar un día cambia la semana), entrenamientos, peso promedio y días con registro (en lista). Gráfico **peso vs métrica elegida** (calorías, CHO, grasa, proteína, pasos, agua, sueño, cardio) de 56 días con media móvil de 7 (`dualChart` en ui.js). Colores con criterio (`judge`): pasarse en pasos/agua/sueño/proteína no es malo; calorías sobre la meta es malo en déficit/mantención y bajo la meta en superávit. **Peso corregido** = si se pesó sin ir al baño se restan 0,12 kg (mediana 128 g/día y 1,1 deposiciones/día, Rose et al. 2015). Fila de **cafeína PM** (se pregunta al registrar el sueño: `day.cafPM`). Timeline por semanas en orden 1 → N con scroll.
- **Etapas**: calendario de 2 meses donde se elige una etapa (incluye **Break de dieta**) y se pintan semanas completas; las etapas se rearman solas como tramos seguidos. Fórmula: kcal = mantención (del cliente `kcalMaint` o de la etapa `maint`) × (1 + % de la etapa; % por defecto editables en `library/phases`), proteína y grasa en g/kg (`protKg`/`fatKg`), CHO completa. Se guarda calculado en `stage.auto` (lo usa `applyStage` si no hay número a mano). **Agua automática** = 40 ml × kg del último peso (`waterAuto`), si no hay meta a mano. El ajuste del plan muestra en vivo kcal/macros de la pauta y su cambio.
- **Rutinas**: editor por serie (reps y RIR por serie), descanso, **tempo** (excéntrica-pausa-concéntrica-pausa, `ex.tempo`), link de video (cualquiera), tips uno por línea (el cliente los ve en punteo), **reemplazos con link y tips propios**. Se quitó "salto de carga". El cliente ve tempo y descanso en "Lo que tienes que hacer hoy"; al usar un reemplazo se cargan sus tips.
- **Biblioteca de ejercicios**: agrupada por grupo muscular (`MUSCLES`), con ✓ de video y tips, botón para asignar grupo automáticamente (`guessMuscle`). Joaquín va a mandar cues de Tracked y un Excel de otra base de ejercicios.
- **Alimentación** (coach): resumen semanal con porciones promedio por grupo vs pauta, lo más comido y lo que quedó fuera de la pauta.
- **Plan de alimentación** (editor y reemplazos del cliente): usa la **base de porciones de intercambio de Joaquín** (`js/intercambio.js`, 426 alimentos de su "Base de Datos NT": 1 porción = lo que aporta los macros del grupo) + alimentos propios de Biblioteca. El registro diario sigue con INTA + Open Food Facts.
- **Datos**: inicio y fin del servicio arriba, sin "modalidad" ni "check-in por formulario"; objetivos del formulario de ingreso; muestra los objetivos vigentes por etapa; **próximo pago** (`payDate`, `payEvery`): aviso al coach 3 días antes y tarjeta amable al cliente en el inicio (`payMsg` en data.js; vista previa en Datos); **cumpleaños**: aviso el día antes y el mismo día.
- **Retroalimentación**: botón para dictar el mensaje (Web Speech, Chrome) y "Sacar puntos clave del mensaje" (separa frases). **Progreso**: gráfico de fuerza estimada (1RM con RIR) por ejercicio.

## v1.20 (18-nov, noche)
- **Revisión semanal de rutina** (`reviewWindow` en data.js): desde el día del último entrenamiento de la semana hasta que parte la siguiente, el panel avisa "Revisa su rutina para la semana N" (rojo el último día). En Rutinas: "Seguir igual la semana N" o guardar cambios (marca `client.rutReview = {week, same}`). Los cambios guardados dentro de esa ventana se marcan para la semana siguiente. Por ejercicio: **indicación de la semana** (`weekNote`) y **peso sugerido** (`wSug`); el cliente los ve arriba del ejercicio y en "Ver rutina".
- **Preanálisis** arriba de Retroalimentación: Destacar / A trabajar / Responder / Foco / Puedes omitir + guion de 3–4 min. Se quitaron los botones de dictado (Joaquín quiere video tipo Loom/Capso con burbuja).
- Progreso por ejercicio: primera vez vs última (kg y reps de la mejor serie), sin 1RM.
- Pago: el cliente ve el mensaje solo el día del pago; si pasó la fecha, "Pago pendiente" en rojo. Al coach se le avisa 3 días antes. Cumpleaños: solo aviso al coach.
- Pestaña "Datos y objetivos" quedó primera.
- Cafeína: "¿Tomaste alguna fuente de cafeína después de las 12:00 el día de ayer?".
- **Grabador de retro (v1.21, js/recorder.js)**: en Retroalimentación, "● Grabar" → `getDisplayMedia` (prefiere esta pestaña) + cámara y micrófono; compone en un canvas la pantalla + burbuja redonda con la cara (abajo a la izquierda, borde rojo) a 30 fps con un reloj en Web Worker (no se congela si la pestaña queda atrás); MediaRecorder webm en 720p a ~1,2 Mbps (≈9 MB por minuto, para no llenar los 15 GB gratis de Drive). Barra flotante con tiempo, pausar y terminar. Transcripción en vivo con el reconocimiento de voz de Chrome (es-CL, se reinicia solo). Al terminar: vista previa, descargar, descartar, "Pasar a puntos clave" y **subir a su Google Drive** (Google Identity Services, permiso `drive.file`, carpeta "IMA · Retroalimentaciones", link visible para quien lo tenga, se pone solo en "Link del video"). Ya configurado (18-nov) `CONFIG.googleClientId` (ID de cliente OAuth "Aplicación web" con origen https://nutrijrcoaching.github.io y Google Drive API habilitada en el proyecto jr-coach). El cliente ve los videos de Drive incrustados (`embedUrl` acepta links de Drive).
- **Guías**: siguen como PDF en Drive (Joaquín no quiere páginas, son de 20+ páginas); el cliente las lee dentro de la app con el visor de Drive.
- Pendiente acordado (antes): ~~grabador de retro tipo Loom~~ (pantalla + burbuja de cámara, subir a su Google Drive, transcripción en vivo con el reconocimiento de voz de Chrome); **guías dentro de la app** como páginas de texto; revisar macros de alimentos de la base del registro (ej. lentejas con arroz); cues de Tracked para la biblioteca.

## Datos (Firestore)
- `users/{uid}`
- `library/exercises`, `library/foods`
- `barcodes/{code}` (compartida)
- `clients/{cid}` (metas, `schedule`, `startDate`, `stages`, `pauta`, `plan` {pdfUrl, notes}, `menus`)
  - `days/{fecha}`: `meals` (`{"Comida 1": [items]}`, cada item con `t` = hora, que ya no se muestra), `water`, `steps`, `weight`, `weightFast` y `weightBath` (true/false), `sleep`, `mealCount`, `hunger` (`{"Comida 1": {a: 1–10 antes, d: 1–10 después}}`), `stress` (1–10)
  - Otras subcolecciones: `sessions`, `routines`, `foods`, `checkins`, `exnotes`, `photos`, `audios`, `settings` (`reminders`, `push`, `pushlog`)
- Reglas: el cliente escribe sus subcolecciones, salvo `routines` y `feedbacks`. El doc del cliente solo lo escribe el coach.

## Agregar alimento (v1.12.1, inspirado en FatSecret)
- Pantalla completa (`sheet(..., { full: true })`) con el **buscador fijo arriba**; al escribir pasa solo a resultados y al borrar vuelve a la pestaña anterior.
- Pestañas: Frecuentes (lo más registrado en 30 días; al tocarlo queda con los gramos de la última vez), Favoritos, Recetas, Por voz, Añadir rápido, Suplementos, Crear.
- `pickFood`: con medida casera parte en 1 unidad; al cambiar a **Gramos el campo queda vacío ("–")**, no se convierte el número.
- Ojo: los ids de la base (`r0`, `r1`…) cambiaron con la base INTA; los registros viejos guardan `fid` antiguos. Siempre buscar alimentos por **nombre** (Frecuentes ya lo hace).
- Inicio: calorías, agua y pasos muestran "Llevas el X %".
- ~~Idea pendiente: mostrar los alimentos de las opciones del plan como atajo en el agregador~~ (hecho en v1.24.0, pestaña "Mi plan").

## Base de alimentos (v1.12)
- Búsqueda: genéricos (INTA) primero, después marcas; varias palabras deben aparecer todas (nombre o marca).
- Ficha del alimento muestra la **fuente** y un aviso si los datos parecen raros (`foodCheck` en data.js: kcal vs macros ±20 %, proteína alta para cereales/frutas/verduras).
- El coach corrige un alimento de la base subiendo un CSV en Biblioteca con **el mismo nombre** (reemplaza al de la base).
- FatSecret descartado: lo gratis solo trae datos de EE.UU. (Chile es de pago) y su API exige un servidor con IP fija.
- La tabla INTA 2018 escaneada no trae plátano, pera, uva, piña ni sandía (salen del USDA).

## Plan de alimentación por opciones (v1.13)
- `menus` en el doc del cliente: `[{id, name, note, meals: [{name, time, note, items: [{name, cat, por, gp, g, medida, medidaG}]}]}]`. `gp` = g por porción de intercambio del alimento (de la base), `g` = por × gp. Alimentos sin grupo de intercambio van solo en gramos.
- **Coach**: pestaña "Plan alimentación" del cliente. Copia de trabajo local (`MW`) que se publica con "Guardar y publicar". Opciones con duplicar/eliminar; tiempos de comida con hora sugerida, subir/bajar; buscador de alimentos (datalist de la base) que completa grupo, gramos y medida. Muestra kcal/macros por intercambio y porciones de la opción vs la `pauta` (verde igual, amarillo faltan, rojo sobran). Por defecto: Desayuno, Colación, Almuerzo, Once, Cena.
- **Cliente** ("Mi plan"): pestañas por opción, comidas con hora, cada alimento con porciones · gramos · medida casera. Al tocarlo: hoja con **todos los alimentos del mismo grupo** y los gramos equivalentes a esas porciones (filtro de búsqueda). El PDF, las notas y la pauta siguen abajo.
- **Lista de compras** (`#compras`): el cliente elige cuántos días de cada opción; suma los gramos por alimento, agrupa por grupo de intercambio, ≈ medida casera, check para tachar (guardado en localStorage del celular), compartir como texto.
- `homeMeasure(g, medida, medidaG)` convierte gramos a medida casera multiplicando la cantidad que trae la medida ("1 ½ taza", "5 unidades") y usa plural.

## Escala de hambre (v1.13 · QUITADA de las comidas en v1.14.1)
- Joaquín pidió sacarla de cada comida (no era para eso). El código (`faceSvg`, `openHunger`, `hungerBtn`) sigue en menus.js por si se reutiliza; los datos `day.hunger` ya guardados quedan.
- Antes: carita en cada comida (junto a ⋯). Abría una hoja con dos deslizadores 1–10: "¿Con cuánta hambre llegaste?" y "¿Cómo quedaste después de comer?". La carita cambia de forma al deslizar (cejas preocupadas → ojos cerrados tranquilos con sonrisa en 6–7 → mejillas infladas y boca ondulada en 10) y el color pastel (coral → verde menta → lavanda).
- Niveles: Muerto de hambre, Mucha hambre, Con hambre, Un poco de hambre, Ni hambre ni lleno, Satisfecho, Tranquilo en su punto, Lleno, Muy lleno, A punto de reventar.
- El coach lo ve en Alimentación ("Hambre 3 → 7" junto a cada comida).

## Estrés del día (QUITADO en v1.15.2)
- Se probó una barra deslizable de estrés con carita (en peso y luego en el inicio). A Joaquín no le convenció y se quitó completa, igual que la escala de hambre en las comidas. Los valores ya guardados (`day.stress`, `day.hunger`) quedan en Firestore, pero no se muestran. No volver a proponerla salvo que él lo pida.

## Descanso entre series (v1.15)
- Al terminar el descanso sigue contando hacia arriba: "+0:12" = segundos después del descanso (botón y barra en amarillo, sin texto). La barra flotante ya no tiene los botones −15/+15, solo el tiempo y ✕. Se apaga con ✕, al iniciar otro descanso o solo a los 10 min.
- Al terminar sigue igual: alarma en la app + notificación que vibra si la app está en segundo plano. Lo de pantalla completa fuera de la app quedó descartado por ahora.

## Reglas de colores y cumplimiento (v1.11)
- **Barras de macros**: color fijo por macro (Calorías rojo, CHO amarillo, Lípidos azul, Proteína verde; igual en inicio y en comida) y un ✓ cuando llegan al 95 % de la meta. Joaquín descartó los colores según % de cumplimiento.
- **Informe de ayer**: ±5 % cumplido · 6–10 % "un pelito" · >10 % "hay que mejorar". En agua y pasos, pasarse cuenta como cumplido. Confeti completo solo si todo está cumplido.

## Notificaciones
- Ícono pequeño (`badge`) = `icons/badge-96.png`, silueta blanca del logo sobre transparente (Android exige monocromo; si no, muestra una campana).
- El texto "· nutrijrcoaching.github.io" lo agrega Chrome a todo aviso web, incluso con la app instalada (comprobado 17-nov). No se puede quitar desde el código: solo con la app Android nativa (Capacitor/TWA, ya pendiente por Health Connect) o con un dominio propio (pagado) en vez de github.io.

## Compartir con el coach
- Una web no puede mandar un archivo directo a un número de WhatsApp (wa.me solo acepta texto). Se usa el menú de compartir del celular; tras la primera vez el chat del coach aparece arriba como acceso directo. El audio y la sesión quedan igual en el panel del coach.
- Se quitó "Enviar como texto" y el "(imagen)" del botón.
- El audio fallaba porque Android no deja compartir `audio/webm;codecs=opus`: ahora el archivo va con tipo limpio (`audio/x-m4a` .m4a o `audio/webm` .weba) y se comparte con un toque (el permiso para compartir se pierde si se espera a que termine de guardar).

## Pendientes / ideas acordadas
- **Temporizador de descanso fuera de la app / con el celular bloqueado** (en pausa por decisión de Joaquín, 18-nov): una web no puede ponerse a pantalla completa sobre otras apps ni sobre la pantalla de bloqueo, y con la pantalla apagada el navegador puede congelar los temporizadores (el aviso de fin de descanso no es confiable). Opciones conversadas: (1) audio de fondo durante el descanso que suena al terminar (funciona bloqueado, pero pausa la música del cliente); (2) app Android nativa (Capacitor, misma que para Health Connect) con alarma a pantalla completa estilo despertador. En iPhone solo con app nativa en App Store (99 USD/año).
- **Verificar en el celular** (v1.11): que llegue la notificación de prueba y los avisos con la app cerrada; que el audio se comparta a WhatsApp.
- **Criterio completo de progresión de cargas.** Actualmente: técnica primero; bajar el peso si hay fallo o faltan 2 o más reps; unilaterales con el mismo peso en ambos lados.
- **"Loom" dentro de IMA** para retroalimentación en video al cliente: grabador con burbuja de cámara, guardado en Google Drive, contador de vistas, comentarios con minuto, subtítulos y velocidad.
- **App Android (Capacitor) para leer los pasos desde Health Connect** (hoy se anotan a mano).
- **Tips de ejecución por ejercicio** desde su hoja "Programa y tips".
- **Plan de alimentación**: verificar en el celular las opciones, reemplazos y lista de compras (v1.13). Idea: mostrar la escala de hambre como gráfico semanal en el panel.

## Forma de trabajar con Joaquín
- Habla en español de Chile, informal. Prefiere ver el código en el chat y no como adjunto.
- Pedir permiso antes de acciones irreversibles o en sus cuentas.
- Para ahorrar uso: chats nuevos, Sonnet para cambios chicos, varios pedidos juntos; "sin probar" para cambios simples.

## v1.22.0 — Grabador tipo Loom/Zoom
- Al grabar: ventana flotante (Document Picture-in-Picture de Chrome) con controles + preanálisis; no sale en el video. Sin PiP, la barra queda arriba al centro en la página.
- body.rec-on oculta sidebar (otros clientes), alertbar y la tarjeta del grabador; solo se ve el cliente que se graba.
- Burbuja de cámara visible (#recbub) arrastrable, 3 tamaños (LS bubSize/bubPos), ocultable. Si se comparte "Esta pestaña" se graba la pestaña tal cual (burbuja + dibujos incluidos); si es ventana/pantalla, se compone en canvas con la burbuja abajo-izq.
- Dibujo (#recdraw): rojo, blanco, destacador; trazos se borran solos ~4 s. Pausa/reanudar. Cuenta regresiva 3-2-1 antes de empezar.
- "⬆ Subir un video que ya tengo": sube cualquier archivo de video del computador a la carpeta de Drive y pone el link.
- ui.js exporta bindActions(doc) para que data-a funcione en la ventana PiP.

## v1.23.0 — Reproductor de retroalimentación + encuesta al terminar
- js/player.js (cliente, se carga con import dinámico desde openFeedback): si videoUrl es archivo directo (firebasestorage/.webm/.mp4/blob:) usa <video> propio con velocidad 1/1,25/1,5/2x (LS fbSpeed), subtítulos WebVTT generados de fb.cues (LS fbCC), capítulos fb.chapters [{s,t}] clicables. Drive/YouTube siguen en iframe (capítulos solo como lista).
- Encuesta al terminar (o abajo si es iframe): estrellas 1–5, "¿Tienes alguna duda o consulta?", "¿Sientes que hubo algo que faltó mencionar?" → clients/{cid}/fbreplies/{week} {rating, duda, falto, viewed %, at, seen}. Guarda % visto cada 20 %.
- Grabador: cues con tiempo (Web Speech, sin contar pausas) y botón 🔖 para marcar capítulos → se prellenan en "Capítulos del video" (formato "1:20 Sentadilla").
- Coach: tarjeta "Respuesta del cliente a tu retro" en Retroalimentación + "Marcar leída"; alertas: duda = rojo, faltó / ≤3★ = amarillo, resto = info.
- Pendiente: activar Blaze + Storage (us-east1), subir grabaciones a Storage en vez de Drive, reglas de Storage y caché offline del último video.
- 18-nov: Blaze NO activado (Google pidió prepago de $30.000; Joaquín no quiere dejarlo inmovilizado). Se sigue con Drive. RECORDARLE averiguar si puede activar Blaze con tarjeta de crédito sin prepago; cuando se active: Storage us-east1, alerta de presupuesto US$1, subir grabaciones a Storage y caché offline.

## v1.23.1 — Grabador: controles a la izquierda, guion a la derecha
- Sin PiP. Al grabar: barra vertical fija a la izquierda (86 px: tiempo, pausa, capítulo, lápiz+colores, borrar, espejo, cámara, guion, terminar), guion (preanálisis) en panel derecho plegable (360 px, LS recGuide), y #recstage al medio: con "Esta pestaña" el track se recorta al escenario con Region Capture (CropTarget/cropTo), así barra y guion no salen en el video.
- Burbuja: tamaño libre 90–460 px (esquina roja o rueda del mouse, LS bubPx), arrastrable dentro del escenario, espejo activable (LS bubMirror, por defecto espejo).
- allAlerts: usa el último cálculo y recalcula por detrás cada 60 s (no durante la grabación); cambio de pestaña ~0,3 s.

## v1.23.2 — Retro del cliente más limpia
- Sin texto automático, miniatura, foco de la semana, tarjeta neutra y la pregunta "¿Sientes que me faltó mencionar algo?".

## v1.24.0 (19-nov) — Planes desde PDF, plan de ejemplo y atajo "Mi plan"
- **Importar plan** (Plan alimentación → botón "Importar plan"): sube `ima-planes.json` (`{type: "ima-planes", plans: [{name, pauta, menus}]}`; NO va en el repo, es público). Busca el plan por nombre y apellido del cliente (si no calza, deja elegir de la lista), avisa que reemplaza las opciones actuales y lo carga en la copia de trabajo; recién se publica con "Guardar y publicar", que también guarda la **pauta** (`MW.pauta`).
- El archivo se armó desde los PDF: el nombre del plato queda como nota de cada comida. Se extrajo con pdfplumber (globos de color = grupo y porciones; a la derecha alimento y medida) y se verificó contra las kcal impresas en cada tarjeta: calzan todas salvo los extras en gramos (chía, Nutella, KFC), que no tienen grupo y no suman en el editor.
- La pauta del "día con legumbres" no se importa (la app tiene una sola pauta).
- **Pestaña "Mi plan" en Agregar alimento** (si el servicio tiene `plan_menus` y hay opciones): alimentos de la opción elegida por tiempo de comida (recuerda la opción en LS `ima-plan-opt`). Al tocar uno: si el nombre (sin paréntesis) calza con la base real, abre la ficha con los gramos del plan; si no, busca (acorta la búsqueda si no hay resultados) y el alimento que elija queda con esos gramos (`FS.planG`). Se descartó el emparejamiento automático por palabras (daba errores tipo "Huevos" → clara de huevo).
- `homeMeasure` escala cada parte de "6 cdas o ½ taza" (antes salía "12 cdas o ½ taza").
- Editor del coach: el color de las porciones compara sin redondear (4,75 ya no sale rojo como 4,8).

## v1.25.0 (20-nov) — Menos ruido para el cliente, extras con macros y día con legumbres
- **Decisión de Joaquín:** al cliente NO se le muestra a cuántas porciones equivale lo que registra ni cuántas lleva de su pauta (la porción de intercambio no calza con el aporte real y confunde). Se compara solo con sus macros. Se quitó: la tarjeta "Porciones de tu pauta" en Comida, el "· X porc." de cada alimento registrado y la unidad "Porción de intercambio" al registrar (queda la porción propia de productos creados/escaneados, ej. 1 scoop, `ownPor`). Los ítems siguen guardando `cat` y `por` para el análisis del coach. El plan (opciones, reemplazos, "Porciones por día") sí muestra porciones.
- **Extras en el plan** (`isExtra(it)` = sin grupo de intercambio de la pauta): llevan sus macros de la cantidad del plan (`kcal, cho, fat, prot`) y suman al total de la opción en el editor (no a las porciones). Botón "＋ Extra" en cada comida; si el nombre calza con un alimento de la base sin grupo, guarda `p100` y recalcula al cambiar los gramos (si se edita un macro a mano se borra `p100`). El cliente ve "Extra" y sus kcal (sin ⇄; al tocarlo ve sus macros).
- `ima-planes.json` regenerado: chía (INTA, por 100 g), Nutella (etiqueta 539/57,5/30,9/6,3), jalea sin azúcar = 0, y los extras de comida rápida de un cliente con el total de su tarjeta del PDF. Se quitó el "(" que quedaba al final de algunas medidas.
- **Día con legumbres:** `client.pautaLeg` (se edita en Datos y objetivos junto a la pauta normal; viene en el import desde la 2ª columna de la pauta del PDF; `applyStage` le aplica el mismo ajuste de etapa). Una opción con `leg: true` ("Es el día con legumbres" en el editor) se compara con esa pauta (ej. la opción "Con legumbres" del plan de ejemplo de Joaquín, migración `planLeg2011`). Si ninguna opción es de legumbres, el cliente ve una pestaña "Día con legumbres" en Mi plan con lo que cambia (−2 cereales, −1 carnes, +2 legumbres…) y la tabla normal vs legumbres (`legHtml`).
- **Coach → Alimentación (resumen semanal):** macros del día a día vs meta (verde ±5 %, amarillo 6–10 %, rojo >10 %; proteína sobre la meta = bien) con promedio; cuánto comió de cada grupo en la semana (gramos reales + ≈ porciones/día vs pauta, aproximadas); lo más consumido (días y gramos promedio) y **lo que no está en su plan** (comparando nombres con las opciones `menus`; "habitual" si lo comió 3+ días) para ajustar el plan.

## v1.26.0 (20-nov) — Mi plan más visual, lista de compras y preparaciones caseras
- **Mi plan (cliente):** cada tiempo de comida en su tarjeta con borde rojo (como en Comida) y el nombre ("Desayuno · pre entreno") en una cápsula roja (`.card.pmeal`, `.pmh b`). Sin macros: Joaquín prefiere solo cantidades.
- **Lista de compras:** queda guardada en el celular (LS `ima-shop-{cid}`): los días por opción y lo tachado se mantienen hasta "Nueva lista" (pide confirmar, desmarca todo y guarda la fecha `started`, que se muestra). No se reinicia sola.
- **Agregar alimento:** la pestaña "Mi plan" resaltada en rojo (`.plantab`); el botón del escáner ahora es un ícono de código de barras con el texto "Escanear" (`BARCODE`, `.scanbtn`). La medida casera muestra sus gramos ("1 cda (15 g)"); la porción de intercambio no aparece (decisión de Joaquín: el cliente ya la ve en su plan).
- **Crear → Preparación casera:** guía de 3 pasos; ingredientes crudos con gramos (datalist de la base + alimentos propios), peso total de la preparación lista → guarda un alimento propio por 100 g (`prep: true`, `ings`, `cookedG`) y abre la ficha para registrar los gramos servidos. "Producto con etiqueta" tiene su guía de cuándo usarlo. Las preparaciones aparecen también en la pestaña Recetas.

## v1.27.0 (20-nov) — Sin horario, comida libre, colores por comida y lista en crudo
- **Opción sin horario** (`menu.noTime`, casilla en el editor): el cliente no ve las horas y ve "Sin horario fijo: come cada 3 a 4 horas".
- **Comida libre durante el día** (`meal.free`, casilla por comida): sin hora; el cliente ve "Libre durante el día". Puede llevar un **aporte total** (`meal.budget` {kcal, cho, fat, prot}) que reemplaza la suma de los extras de esa comida en los totales del editor (`hasBudget`).
- Un plan importado usa `noTime` y una comida libre con el total de su PDF; los productos quedan como referencia sin macros propios.
- **Colores por tiempo de comida** en Mi plan (`mealColor`): desayuno ámbar, colación AM turquesa, almuerzo rojo, colación PM violeta, once azul, cena índigo, pre entreno verde, libre gris; borde y cápsula con `--mc`.
- **Lista de compras en crudo** (`toRaw`): lo cocido con par crudo en la base de intercambio y del mismo grupo se pasa a crudo con las mismas porciones (arroz, fideos, quínoa, cous cous, legumbres). Las carnes quedan como están hasta que Joaquín defina si las porciones de su base son en crudo o cocido (por los macros, 50 g = 11 g de proteína calza más con carne cruda).
- Import: el PDF guarda "(" y "×" como caracteres privados (U+E081, U+E09F); `fixtxt` los convierte. Ya no quedan medidas con "(" suelto.
- Casillas del editor con estilo `label.chk`.

## v1.27.1 (20-nov)
- Pestaña "Mi plan" de Agregar alimento: cada tiempo de comida en su tarjeta con el mismo color que en Mi plan (`.pmini`, `mealColor`).
- Decisión de Joaquín (20-nov): **no** pasar el plan a crudo ni poner un aviso de "todo es en crudo" (la gente cocina para varios y pesa cocido). Las carnes del plan quedan como están; solo la lista de compras pasa a crudo arroz, fideos, quínoa, cous cous y legumbres.

## v1.28.0 (20-nov) — Editor del plan (coach) rehecho
- **Regla de Joaquín:** todo plan nuevo lleva un **día con legumbres planificado como opción propia** (no una modificación de otra opción). Si ninguna opción tiene `leg`, el editor avisa y ofrece "＋ Día con legumbres" (copia la opción elegida, `leg: true`, y se ajusta a la pauta del día con legumbres). La pestaña "Día con legumbres" del cliente (solo la regla) queda para planes antiguos sin esa opción.
- **Pauta de alimentación** dentro de la pestaña Plan alimentación (tarjeta plegable, abierta si está vacía): porciones por grupo del día normal y del día con legumbres, con kcal y macros por intercambio y % de las metas del cliente (verde ±5 %, amarillo ±10 %, rojo más). Botón para copiar el día normal al de legumbres (−2 cereales, −1 carne grasa o magra, +2 legumbres). `MW.pauta`/`MW.pautaLeg` se guardan siempre con "Guardar y publicar" (también se siguen editando en Datos y objetivos).
- **Colores:** cada opción tiene su color (`optColor`: pestaña, borde de sus comidas y de la tabla lateral) y cada grupo de alimentos el suyo (`GCOL`: franja en cada fila de alimento y punto en las tablas).
- **Tabla lateral fija** (`.me-side`, sticky al hacer scroll; abajo en pantallas angostas): porciones de la opción / pauta por grupo (verde igual, amarillo faltan, rojo sobran) y kcal/CHO/lípidos/proteína contra las metas. Reemplaza las cápsulas de arriba.
- **Macros por tiempo de comida** bajo el nombre de cada comida en el editor (`mealTot`).

## v1.29.0 (20-nov) — Entrenamiento del coach: bloque semana a semana, progreso por rutina y cardio con descripción
- **Rutinas → vista del bloque** (`blockGrid`, se abre sola la primera rutina): tabla por rutina con cada ejercicio y, por semana (últimas 5), lo **indicado** (series×reps @RIR, en rojo si cambió respecto de la semana anterior) y lo **hecho** por serie (verde subió, rojo bajó). A la derecha, columnas editables de la **semana siguiente**: series, reps por serie ("8, 6" o una sola), RIR, kg sugerido y comentario del ejercicio (`weekNote`). Arriba, **comentario general de la rutina** (`routine.note`), que el cliente ve al empezarla (se copia a `session.coachNote`) y en "Ver rutina". "Guardar cambios" marca los cambios como antes. El detalle por ejercicio (video, tips, tempo, descanso, reemplazos) quedó en un desplegable debajo.
- Datos del bloque: `routineBlock(routine, sessions)` en data.js (último entrenamiento terminado de cada semana; unilaterales juntan izquierda y derecha), `planStr`, `setStr`.
- **Entrenamientos:** bajo cada sesión, "✎ Para la próxima vez" con el comentario general de la rutina y la indicación + kg sugerido por ejercicio; se guarda al salir de la casilla (`patchRoutine`, marca cambios y la revisión semanal).
- **Progreso por rutina** (reemplaza el progreso por ejercicio): tarjetas por rutina; por ejercicio, serie 1 y 2: 1ª vez · semana anterior · última semana, y diferencia en kg y reps contra la 1ª vez y contra la semana anterior.
- **Cardio:** fila compacta (veces/semana, tipo, minutos, intensidad) + **descripción** (`cardio.desc`). El cliente la ve completa en "Ver" del cuadro de Cardio del inicio y al registrar (`cardioPlanHtml`).
- **Plan alimentación (editor):** en la tabla lateral, kcal/CHO/lípidos/proteína en verde/amarillo/rojo según % de la meta.

## v1.30.0 (20-nov) — Requerimientos y etapa en el plan
- **Etapas → Cálculo de requerimientos** (`reqCard`/`reqCalc`): sexo, fecha de nacimiento (edad), estatura, último peso, fórmula (Mifflin-St Jeor por defecto, Harris-Benedict revisada o Katch-McArdle con % de grasa) y factor de actividad (1,2–1,9 con descripción en pasos/entrenos). Muestra gasto en reposo y total; "Usar X kcal como mantención" guarda `kcalMaint` y recalcula todas las etapas. Campos nuevos del cliente: `bodyFat`, `reqFormula`, `actFactor` (sexo, nacimiento y estatura ya existían en Datos).
- **Plan alimentación → cabecera de etapa** (`planBanner`, `planCtx` en coach.js): nombre grande de la etapa de esta semana con su color, semanas, ajuste del plan y metas (kcal/CHO/lípidos/proteína de la etapa). Selector para cambiar la etapa (cambia la etapa completa y borra sus números fijados a mano para que se recalculen; si no hay etapa, crea una de 8 semanas desde esta semana). El editor del plan compara contra las metas de la etapa.
- **Aviso de pauta** (`pautaWarn` en menus.js): verde si la pauta (con el ajuste del plan de la etapa) calza con las metas (kcal ±5 %, macros ±10 %); si no, rojo "Ajusta la pauta para calzar…" con la diferencia de cada uno.

## v1.31.0 (20-nov) — Un plan de alimentación por etapa y una sola pestaña de Entrenamiento
- **Idea de Joaquín:** Plan alimentación es el **diseño de los planes de cada etapa** (Mantención, Déficit, Recomposición…). La app del cliente muestra el plan de la etapa marcada en el Timeline esa semana. Las semanas pasadas quedan como se planificaron (se quitó el selector que cambiaba la etapa desde el plan).
- Datos: `client.plans = { [etapa]: { menus, pauta, pautaLeg, targets: {kcal, cho, fat, prot}, calc: {maint, pct, protKg, fatKg}, at } }`. `applyStage` usa `plans[etapa de la semana]` (opciones, pautas y metas; las metas del plan mandan). Sin plan para esa etapa queda el plan general (`menus`, `pauta`…). Al guardar el plan de la etapa actual también se copia al plan general. `phaseAt`, `hasPlans`, `PHASE_PCT` en data.js.
- **Migración:** al abrir Plan alimentación de un cliente sin `plans`, su plan único pasa a ser el de la etapa actual con sus metas generales (`planCtx`).
- **Editor:** pestañas por etapa (`phaseStrip`), "Partir de una copia de X" / "Empezar vacío", **Metas de la etapa** con calculadora propia (`targetsCard`: mantención × (1 + %), proteína y grasa g/kg; "Usar el cálculo" / "Usar los macros de la pauta"), aviso de pauta vs metas y tabla lateral contra esas metas.
- **Etapas:** la tabla muestra por etapa su plan (listo con metas / falta + link), pasos, cardio y nota; los % y macros por etapa ahora viven en cada plan.
- **Avisos:** rojo si la etapa actual no tiene plan; amarillo si una etapa parte en ≤ 2 semanas sin plan o un plan vigente no tiene metas.
- **ima-planes.json** (fuera del repo) trae por plan su etapa y las metas tal como se calcularon en el PDF; al importar se carga en la pestaña de esa etapa. Los datos de clientes no se escriben en este archivo porque el repositorio es público.
- **Entrenamiento (una sola pestaña, `trainingView`):** lo que hizo la semana (tarjetas compactas, detalle por serie plegado), revisión semanal, rutina semana a semana (`blockGrid` con técnica, 💬 notas, ⇄ reemplazo y "vs 1ª vez") y, plegados, el detalle de ejercicios y la configuración (calendario y cardio). Se quitaron la pestaña Rutinas (la ruta sigue) y "Para la próxima vez"; en Progreso el resumen por rutina quedó plegado.

## v1.32.0 (20-nov) — Avisos de "algo no calza" en los planes
- `planChecks` (alerts.js) revisa los planes de la etapa actual y de las que parten en ≤ 3 semanas y avisa en la campana:
  - pauta vs metas del plan (kcal ±5 %, macros ±10 %) y pauta faltante;
  - cada opción vs las metas (amarillo, con la diferencia) o, si los macros calzan, porciones distintas a su pauta en ≥ 0,5 (gris); la opción de legumbres se compara con la pauta de legumbres;
  - falta el día con legumbres (gris);
  - metas vs requerimiento de la etapa = mantención (del plan o del cliente) × (1 + % de la etapa), si difiere más de 8 %;
  - el peso (promedio de los últimos 7 días) cambió ≥ 2 kg o ≥ 3 % respecto del peso con que se pusieron las metas (`plan.calc.kg`, se guarda al usar la calculadora, los macros de la pauta, editar metas o publicar; el import trae el peso del PDF).
- Al publicar un plan se recalculan los avisos (evento `ima-alerts`).

## v1.33.0 (20-nov) — Revisión semanal por rutina
- **Pendientes para la semana N** (arriba de las rutinas): una cápsula por rutina del calendario (`reviewWindow(...).list`): "por revisar" (amarillo), "cambios sin guardar" (rojo), "con ajustes" / "sin cambios" (verde). Cada rutina se cierra con "Guardar cambios" (guarda `routine.review = {week, same}`) o "Sin cambios para la semana N" (`rSameOne`); cuando están todas, la semana queda revisada (`client.rutReview`). "Todas sin cambios" y "Deshacer" siguen. El aviso de la campana nombra las rutinas pendientes.
- **Tabla semana a semana:** la semana siguiente ahora tiene una fila por serie con sus reps y su RIR (desplegable: fallo, 0–5), según la cantidad de series. Indicador "Cambios sin guardar" y confirmación al cambiar de rutina sin guardar.
- **Lo que ve el cliente:** los cambios se describen serie por serie ("serie 1: 8 → 10 reps", "serie 2: RIR 1 → al fallo", "se agrega la serie 3…") más descanso, tempo, comentarios y kg sugerido, en la tarjeta "Esta semana hubo modificaciones en tu rutina" de la semana en que aplican.
- **Detalle de ejercicios:** solo lo fijo (nombre y orden, video, tips, tempo, descanso, reemplazos). Se quitaron de ahí las series, el peso sugerido y la indicación semanal (viven en la tabla).

## v1.33.1 (20-nov)
- Se quitó "Subir video de tu serie" de la sesión y la función "Videos de sus series" de Servicios: Joaquín prefiere que le manden los videos por WhatsApp (los ve en el celular). Los videos ya guardados se siguen pudiendo ver ("Ver tu video"). La bienvenida dice que los manden por WhatsApp.

## v1.33.2 (20-nov)
- Vuelve "Videos de sus series (vía WhatsApp)": botón "🎥 Video para tu coach (WhatsApp)" en cada serie; graba o elige el video y lo comparte por el menú del celular con los datos de la serie. Se quitó el campo de enlace a Drive/YouTube.
- Arreglo: en ejercicios con Izq/Der la etiqueta usaba la clase `side`, que choca con la barra lateral del panel (`.side` con alto de pantalla completa) y descuadraba la serie. Ahora es `sidel`. Pasaba también en el celular.

## v1.33.3 (20-nov) — Actualizaciones que no llegaban
- GitHub Pages manda los archivos con caché de 10 min, y el service worker (red primero) los pedía pasando por ese caché: la app podía seguir con la versión anterior un rato. Ahora: `install` baja cada archivo con `cache: "reload"`, el `fetch` de archivos propios usa `cache: "no-cache"` (revalida con el servidor) y el registro usa `updateViaCache: "none"`.

## v1.33.4 (20-nov)
- Videos de las series: la función "Videos de sus series (vía WhatsApp)" queda en Servicios para distinguir los planes, pero en la sesión ya no hay botón para grabar/subir: solo un recordatorio al pie de cada ejercicio ("Recuerda mandarle a tu coach el video de tu ejecución por WhatsApp…"). Las acciones `setVideo`/`vidShare` siguen en train.js sin uso.

## v1.34.0 (20-nov) — Check-in reescrito (pedido de Joaquín)
- Textos: "¿Pasa algo la próxima semana que debamos planificar?", "¿En qué cosa en particular quieres enfocarte…?". Opciones en el género que corresponde (entrenamientos "Muy malos…Muy buenos"; disposición "Muy baja…Muy alta"; energía "Muy baja…Muy alta"; digestión "Muy mala…Muy buena"; salud "Terrible, Mal, Regular, Bien, Muy bien, Excelente").
- **Detalle condicional** (`why(when, ph)` en data.js; en client.js el campo `#det-clave` se muestra/oculta al tocar la opción): otro deporte → "¿Cuál y cuánto?" solo con Sí; entrenamientos Muy malos/Malos/Regulares → "¿Por qué?"; disposición Muy baja/Baja → "¿Por qué?"; fuerza y rendimiento Muy malos/Malos → "¿A qué lo asocias?"; dolor articular Leve/Moderado/Alto → "¿Dónde y en qué ejercicio?"; sueño Peor → "¿Por qué?".
- DOMS: Sin dolor, Molestias leves, Adolorido, Muy adolorido, Dolor incapacitante. "Top 3 series o ejercicios de la semana" con 3 casillas (tipo `list3`, claves top1–top3) y "El ejercicio o la serie que más te costó".
- Nutrición: sin "(automático)" ni cintura; se agregan qué le costó más, qué fue más fácil y qué podría mejorar para seguir el plan. Hambre: Sin hambre, Poca hambre, Lo normal, Hambriento, Muy hambriento. Saciedad: Poca, Satisfecho, Muy satisfecho, Incómodamente satisfecho. Deposiciones: se agrega "Pastosas (entre blandas y líquidas)". "Si hubo, describe tus molestias o síntomas intestinales".
- Recuperación: resumen automático de la semana (sueño promedio, calidad y cafeína después de las 12 en cuántos de 7 días, `sleepSum`) y "¿Cómo describirías tu sueño comparado con la semana anterior?".
- Experiencia: progreso (No he visto progreso, Podría ser mejor, Satisfecho, Muy satisfecho, Increíble); "¿Qué tan útil fue mi retroalimentación para esta semana?" (No la vi, No me sirvió, No la apliqué, Útil, Muy útil); "¿Tienes alguna sugerencia sobre qué podría hacer yo para facilitar tu proceso?"; "¿Necesitas algo en particular de mí esta semana? ¿Tienes dudas o consultas…?".
- Preanálisis de la retro: suma los "por qué" de las respuestas negativas y lo que más le costó / podría mejorar del plan. Respuestas antiguas (cintura, momentoDificil) siguen en "versión anterior".

## v1.34.1 (20-nov)
- Ajustes del cliente: la lista de recordatorios (agua, comidas, pasos, peso, entrenamiento, check-in, avisos con la app cerrada) se ve siempre, atenuada hasta que activa "Activar recordatorios" (antes solo aparecía con los avisos activados y el permiso dado). Los recordatorios se guardan en el celular de cada cliente (LS `rem`), no en su ficha: en "Ver como cliente" se ve la configuración del navegador del coach.
- Arreglo: "Tu horario de todos los días" usaba la clase `sched` del calendario del panel (7 columnas) y se veía apretado; ahora `remsched`.

## v1.34.2 (20-nov)
- Progreso del cliente: "Timeline" con la descripción "Un resumen de tus estadísticas semana a semana". En el Timeline, el calendario nutricional es un calendario del mes (`monthCal`, con flechas para cambiar de mes; `TLM`) con los días pintados por etapa y su leyenda, en vez de la barra de etapas.

## v1.34.3 (20-nov)
- Datos y objetivos se guarda solo al cambiar cualquier campo (`dataAuto` → `saveData`, con aviso si falla); el botón Guardar sigue. Al cambiar la fecha de inicio avisa que las semanas y etapas se cuentan desde ese día.
- OJO pendiente: cambiar la fecha de inicio de un cliente con historial renumera las semanas. Sesiones (`weekKey`), check-ins y retros (`S01`, `S02`…) guardan el número de semana viejo, y un check-in nuevo de la "semana 1" pisaría el antiguo de la semana 1. Falta decidir cómo manejar un "nuevo bloque" sin perder lo anterior.

## v1.35.0 (20-nov) — Empezar de cero
- Datos y objetivos → tarjeta "Empezar de cero…": hoja con fecha de semana 1 (por defecto mañana), etapa inicial (por defecto Mantención) y duración en semanas; confirmar escribiendo el primer nombre del cliente. Borra subcolecciones days, sessions, checkins, feedbacks, fbreplies, photos, measures, audios; limpia en rutinas changes/review/changed; en la ficha pone startDate, stages=[{phase,from:1,to:N}], rutReview/feedback null, weeklyGoals [], seen {}, resetAt. Mantiene ficha, rutinas, planes (plans) y acceso. No se puede deshacer.
- Cliente con fecha de inicio futura: cabecera "empieza el …", aviso informativo "Empieza el …", el coach ve la semana 1 (no la 0), sin pendientes de revisión de rutinas hasta que parte (reviewWindow devuelve null si hoy < startDate).

## v1.35.1 (20-nov) — Extras en la pauta
- La pauta (porciones de intercambio) ahora suma los extras que están en TODAS las opciones (ej. un postre fijo en gramos), fuera de comidas libres con presupuesto. Se muestran como filas "Extra" (solo lectura, vienen de las opciones) en la tabla de la pauta, y cuentan en el aviso pauta vs metas, en "Usar los macros de la pauta" y en las alertas. Helpers `pautaExtras(menus, leg)` y `pautaMac(pauta, extras)` en foods.js.
- Ojo al revisar planes pasados desde PDF: si el huevo se contó como "carne baja en grasa" (11 g P, 2 g L por porción) pero las metas del PDF usan valores reales del huevo, la pauta queda con más proteína y menos grasa que las metas.

## v1.35.2 (20-nov) — Importar rutinas
- Entrenamiento (coach) → "Importar rutinas" junto a "＋ Nueva rutina": sube `ima-rutinas.json` (`{type:"ima-rutinas", client, routines:[{name, days:[0-6 getDay], note?, exercises:[{name, sets:[{reps, rir}], notes?, video?, wSug?, weekNote?}]}]}`). Reemplaza TODAS las rutinas del cliente (borra las anteriores; los entrenamientos registrados no se tocan), enlaza cada ejercicio con la biblioteca por nombre sin tildes (video, reemplazos, libId) y agrega a la biblioteca los que falten, arma el calendario (schedule con null explícito en los días sin rutina porque Firestore mezcla mapas) y limpia rutReview.
- El JSON se arma fuera del repo desde la hoja de entrenamiento del cliente (ojo: Sheets guarda "8-10" como 10.8 y "6-8" como fecha 6-ago; pesos con punto como fecha d-m).

## v1.35.3 (20-nov) — Cliente que aún no parte
- Si hoy < startDate: el cliente no tiene pendientes (campana en 0, "Todo al día"), ve una tarjeta "Tu plan parte mañana / el …" con la invitación a recorrer Mi plan, Entreno y Ajustes, la franja dice "Partes el …" y los días antes de partir no muestran rutina. weekPlan deja sin entrenamientos las semanas que terminan antes de startDate (no hay "atrasados").

## v1.36.0 (22-nov) — Rotación de rutinas (motor) + appFrom
- `appStart(c)` = la fecha mayor entre `startDate` y `appFrom`. `appFrom` (opcional) = día en que el cliente empieza a usar la app cuando la semana 1 parte antes (ej. semanas dom–sáb y empieza el lunes). Lo usan pendientes, la tarjeta "Tu plan parte…", la franja de días, weekPlan, reviewWindow, la cabecera del panel y el aviso "Empieza (a usar la app) el …".
- `c.rotation = { on, order:[routineId…], perWeek, days:[dow sugeridos], minRest }` + `isRotation(c)`, `nextInRotation(c, sessions)`. weekPlan en rotación: lo hecho en la semana queda en su fecha; lo que falta se reparte desde hoy en los días sugeridos respetando minRest desde el último entreno (si no alcanza, usa días no sugeridos); la rutina sigue la alternancia desde la última sesión (A→B→A…). Devuelve además `rotation, missing, next:{rid,name}, total` y en slots `sug`, `rot`, `freeToday`.
- `plan.total` reemplaza a `plan.planned.length` en todos lados (en rotación = perWeek).

## v1.37.0 (22-nov) — Rotación con interfaz, dos fechas de inicio y check-in de la semana anterior
- **Panel → Entrenamiento → Configuración**: "Días fijos" / "Rotación" (`schedCfg`, acciones `tMode`, `rotMove`, `rotDel`, `rotAdd`, `rotSet`, `rotDay`). Al activar la rotación parte con todas las rutinas en orden, 3 por semana, L-Mi-V, 1 día de descanso mínimo (`ROT_DEF`). Muestra "Próximo entrenamiento". Volver a días fijos deja `rotation.on = false` (se conserva el orden).
- **Importar rutinas** acepta `rotation: {perWeek, days, minRest}` en el JSON: deja las rutinas en rotación en el orden del archivo. Si el cliente ya estaba en rotación, el orden se reemplaza por las rutinas nuevas.
- **Entreno del cliente** (train.js `rotCard`): tarjeta "Próximo entrenamiento: X" con Empezar si hoy puede, explicación de la regla, y aviso si ya no alcanzan los días. Badges "Sugerido" (clase `sugd`, ojo: `.sug` ya existía para las sugerencias de carga) y "Para completar" (día no sugerido que la app usó para que alcance). Día de descanso con `freeToday`: "(puedes entrenar si quieres)" + Empezar.
- **Panel Timeline**: en rotación muestra "Rotación · próximo X", badges sugerido / para completar y "Le faltan N" si `missing`.
- **Campana (alerts.js)**: en rotación avisa `missing` y si entrenó sin el descanso mínimo ("Entrenó 2 días seguidos (…)", mira desde el último día de la semana anterior). reviewWindow lista las rutinas de `rotation.order` en vez de las del calendario.
- **Empezar de cero**: dos fechas, "Semana 1 desde" y "Empieza a usar la app el" (tiene que caer dentro de la semana 1; guarda `appFrom` o null). En Datos y objetivos también está el campo `appFrom`.
- **Check-in del día de inicio de semana** (data.js `ciOff`, `ciLate`, `ciWeek`, `ciOverdue`): si el día de check-in cae ≤ 2 días después de que parte la semana (ej. domingo con semanas dom–sáb), el check-in de ese día es el de la SEMANA ANTERIOR. `ciWeek(c, date)` → `{w, open}`: el sábado (último día) ya puede mandar el de esa semana; del domingo en adelante es el de la semana anterior; el pendiente/recordatorio sale el último día de la semana, el día de check-in y el siguiente. Sin `checkinDay` o con día a mitad de semana, todo sigue como antes (semana actual, pendiente los 2 últimos días). Lo usan checkinView, ciSave, el pendiente del inicio, el recordatorio y el ítem de Más. "¿Cuántos días registraste?" cuenta solo desde `appStart` (ej. "de 6"). En el panel, "No ha enviado el check-in de la semana N" sale recién pasado el día siguiente al de check-in (`ciOverdue`).
- Las planillas de Google se leen con el navegador integrado vía `gviz/tq?tqx=out:csv&sheet=…` (el conector de Drive solo trae la estructura, no los valores).


## v1.37.1 (22-nov) — Recordatorio de pago nuevo (pedido de Joaquín)
- `payMsg(c, pay, late)` en data.js. Día del pago: "Hola {nombre} 👋 / Hoy, {martes 1 de diciembre}, se renueva tu asesoría." + datos para transferir + "Una vez transferido recuerda enviarme el comprobante. Cualquier duda o consulta puedes escribirme por WhatsApp." Vencido ("Pago pendiente", en rojo): "Tu asesoría se renovaba el … y aún no tengo registrado el pago." + datos + comprobante + "Si ya pagaste, ignora este mensaje. Si tienes alguna dificultad, escríbeme por WhatsApp y lo vemos." Fecha con el mes completo (`longDate`). Se descartó el texto anterior ("lo que llevamos hasta ahora es puro trabajo tuyo").
- **Datos para transferir** en `library/payment` {name, rut, bank, type, number, email} (`PAY_FIELDS`), editables en Biblioteca → "Datos para transferir". NO van en el código (repo público). El cliente los lee solo el día del pago o si está vencido. Datos y objetivos muestra la vista previa de los dos mensajes.


## v1.37.2 (22-nov) — Kg sugerido por serie y semana correcta en la tabla
- **Kg sugerido por serie** (pedido de Joaquín): en la tabla semana a semana cada serie tiene su casilla de kg junto a reps y RIR (`sets[j].w`, opcional; se guarda con punto). Se quitó la columna única "Kg sug." (`e.wSug`). Las rutinas con `wSug` antiguo se migran al abrirlas en el panel (`migrateWSug`: "43 / 48" → serie 1 = 43, serie 2 = 48) sin marcarlo como cambio; queda guardado al tocar "Guardar cambios". El cliente ve "8 reps @RIR 1 · 43 kg" en "Lo que tienes que hacer hoy" y en "Ver rutina", y el kg sugerido como texto gris en la casilla de peso. Un cambio de kg sugerido se avisa al cliente ("serie 1: peso sugerido 45 kg"). La app sigue mostrando `wSug` viejo si una rutina no se ha vuelto a guardar.
- **Semana de "lo que va a hacer"**: ahora es la misma semana a la que se marcan los cambios al guardar: la siguiente si ya se abrió la revisión semanal; si no, la actual (y la 1 si el cliente aún no parte). Antes decía "Semana 2" para una clienta que todavía no empezaba. El botón "Sin cambios para la semana N" sigue usando la semana de la revisión.
- RE (rutina en edición) ahora es copia profunda de la rutina (antes copia superficial que compartía los ejercicios con la caché).


## v1.37.3 (22-nov) — Medidas "Próximamente", check-in antes de partir, femenino e indicaciones del plan
- **Medidas en pausa**: `MEASURES_SOON = true` en client.js. El cliente ve "Medidas · Próximamente" en Progreso y una tarjeta "Próximamente" en vez del formulario; la guía "Cómo medir" no se abre. Joaquín no está conforme con las indicaciones por zona (MEASURE_ZONES en data.js) y va a grabar videos de cómo medirse. Para reactivar: `MEASURES_SOON = false` (y revisar los textos de MEASURE_ZONES con él).
- **Check-in antes de partir**: `ciWeek` ya no devuelve la semana 0 (el domingo antes de que una clienta partiera decía "Semana 0 · lun 23 nov – sáb 21 nov"). Si la semana que tocaría es anterior a `appStart`, muestra la semana en que parte (S01) sin pedirlo (`open: false`).
- **Textos en femenino**: `gtxt(texto, c)` e `isFem(c)` en data.js (c.sex === "F"). Cambia orgulloso, adolorido, seguro, hambriento, satisfecho, recuperado, relajado y despierto. Se aplica a las preguntas, opciones y "¿Por qué?" del check-in y a "Minutos despierto/a" del sueño. **Las respuestas se guardan en masculino** (valor canónico, para que las comparaciones y el panel no cambien); solo cambia lo que se muestra. La bienvenida ya usaba "Bienvenida". Si aparecen textos nuevos con género, pasarlos por `gtxt` o agregar la palabra a `FEM`.
- **Indicaciones del plan** (`client.plan.notes`, se muestran abajo de "Mi plan"): vuelve el campo en Datos y objetivos → Plan de alimentación ("Indicaciones del plan…"); antes venían del import y no se podían editar. Para quitar una nota, dejar el campo vacío.


## v1.37.4 (22-nov)
- Campana: "Falta el calendario semanal" ya no sale para clientes en rotación (no tienen días fijos).


## v1.37.5 (22-nov)
- Tabla de Clientes: la columna Pendientes queda plegada (`pendDrop`): puntos con la cantidad de rojos, amarillos e informativos (verde ✓ si no hay rojos ni amarillos); al tocarlos se despliega la lista de pendientes (queda abierta mientras no se recargue, `OPEN_P`). Pedido de Joaquín: la lista completa ocupaba demasiado espacio.


## v1.37.6 (22-nov)
- "Cambios sin guardar" en las rutinas aparecía en la cuenta real de Joaquín sin haber tocado nada (en el demo no se reproducía). Ahora se compara el contenido normalizado (`exDiff`/`canonX`: claves ordenadas, números como texto, sin campos vacíos ni `changed`) en vez del JSON tal cual. Si sigue apareciendo, la causa es otra (revisar el listener global de `change` en `[data-rdirty]`).


## v1.38.0 (22-nov) — Metas del plan balanceadas
- En Plan alimentación → "Metas de la etapa" (`tgBalance`, `tgSet` en menus.js): Calorías, Proteína, Lípidos y Carbohidratos en tarjetas, cada macro en **g y g/kg** (con el último peso, `c.lastKg`, o el peso guardado `calc.kg`), **% de las kcal** y lo que aporta la pauta (verde si calza: kcal ±5 %, macros ±10 %).
- **Compensador** (`MW.calc.comp`, se guarda con el plan; por defecto Lípidos, se elige con "Al cambiar un macro se ajusta: Lípidos / Carbohidratos"): al cambiar un macro, el compensador absorbe la diferencia para mantener las kcal; al cambiar las kcal, se ajusta el compensador; al cambiar el compensador mismo, cambian las kcal. Si el compensador quedaría negativo, queda en 0 y suben las kcal. Pedido de Joaquín: subir la proteína a 2 g/kg y que bajen solas las grasas para acercar las metas a la pauta.
- La calculadora de abajo (mantención × %, "Usar el cálculo", "Usar los macros de la pauta") sigue igual. `meTg` (casillas antiguas) quedó sin uso.


## v1.38.1 (22-nov)
- Etapas: se quitó la tarjeta "Base del cálculo" (mantención actual, peso, proteína y grasa por defecto): a Joaquín le confundía y sobraba. La mantención se fija con "Usar X kcal como mantención" del cálculo de requerimientos o en la calculadora de cada plan; proteína y grasa se ajustan en las metas balanceadas del plan. Los "% por defecto de cada etapa" quedaron plegados al final de Etapas. `kcalMaint`, `protKg`, `fatKg` siguen en la ficha (los usa la calculadora como valores de partida).


## v1.38.2 (23-nov) — Pago: "Pagó" y "Posponer"
- Datos y objetivos, junto al próximo pago: **✓ Pagó** y **Posponer…**. Badge "vencido" / "hoy" / "pospuesto al …".
- v1.38.3: **la fecha de pago es fija** (pedido de Joaquín: no depende de cuándo pagó, porque se puede atrasar). "Pagó" avanza `payDate` exactamente un período desde la fecha que tocaba (1 mes = mismo día del mes siguiente), borra `payGrace` y guarda `lastPaid`/`paidAt`; sin `payEvery` borra la fecha. "Posponer" NO mueve `payDate`: guarda `payGrace` (plazo acordado) y hasta ese día el cliente no ve el aviso; después vuelve a salir "Pago pendiente" con la fecha original. `payState(c)` en data.js → null / "pronto" (≤ 3 días, solo coach) / "hoy" / "vencido" / "pospuesto"; lo usan el inicio del cliente, la campana (gris "pospuesto hasta…") y Datos.


## v1.38.4 (23-nov) — Adherencia proporcional a lo que va de la semana
- Regla de Joaquín: la adherencia se mide contra lo que corresponde **hasta hoy** en la semana del cliente (que puede partir cualquier día), no contra 7 días ni contra la semana completa. Ej.: el martes, 2 de 2 entrenamientos está perfecto.
- data.js: `regSoFar(c, w, dayMap, test, today)` → `{k, n}`: días desde el inicio de la semana (o `appStart`) hasta ayer; hoy suma solo si ya lo registró. `trainSoFar(plan)` → `{done, due, total}`: `due` = total del plan menos lo que queda por delante (hoy incluido si no lo ha hecho; sirve para días fijos y rotación). `hasFood`, `ratioCls` (verde ≥ 70 %, amarillo ≥ 40 %, rojo).
- Se usa en: tabla de Clientes (Entrenos "hechos/hasta hoy" con "de N"; Comida y Pesajes k/n), Timeline semanal ("Días con registro" k/n y "X de Y hasta hoy" en Entrenamientos), preanálisis de la retro, tabla de semanas del cliente ("Días reg." k/n) y campana (comida: avisa si le faltan 2 o más días de esta semana; pesajes: menos de 3 de cada 7, desde 3 días). loadCtx ahora carga los días desde el inicio de la semana actual (o 7 días atrás, lo que sea antes).


## v1.38.5 (23-nov) — Fotos que no se subían
- Un cliente reportó que no se le subían las fotos. Causas posibles que fallaban en silencio: imagen que el celular no puede leer (HEIC en Android → `img.onerror` sin aviso, quedaba en "Subiendo…"), foto que pasa de 1 MB en base64 (Firestore la rechaza) y errores del servidor que solo iban a la consola.
- `compressImage` (util.js): usa `createImageBitmap` (respeta la orientación) con respaldo `<img>`; baja calidad y luego tamaño hasta quedar bajo ~800 KB; si no puede leer el archivo lanza un error con explicación (HEIC → cómo sacar en JPG). Fotos de progreso, de comida y de equipo muestran ese error en un toast; al guardar dice "Foto guardada ✓" (o "se sube al volver la señal").
- `db.set` (Firestore): si el servidor rechaza el guardado dispara `ima-write-error`; app.js muestra un toast ("sin permiso", "demasiado grande" o el código). Antes esos errores se perdían.
- Pendiente: confirmar con el cliente qué pasaba exactamente (celular, mensaje) si sigue fallando.

## v1.39.0 (23-nov) — Extra junto a su ejercicio, reps + RIR, progreso por ejercicio, base de alimentos confiable, Deshacer y guardado automático, audio de calidad
- **Ejercicio extra** (train.js `addExtraOk`): se inserta justo después del ejercicio en que está el cliente (y de los extras que ya le agregó), no al final; guarda `after` = exId del ejercicio anterior. En la tira de ejercicios sale "+" en vez de número (`exNum` cuenta solo los de la rutina) y en azul; título "Extra · fuera de la rutina". Las sesiones ya guardadas con el extra al final quedan como estaban.
- **Reps efectivas = reps + RIR** (`repsEff` en data.js; fallo = reps hechas). Regla de Joaquín: 7 reps RIR 1 = 8; 7 reps RIR 7 = 14. Se usa en "Lados parejos" (`pairDiff`: parejo si la diferencia es ≤ 1 rep efectiva y mismo peso; si no, "Der. vs Izq.: +6 reps contando el RIR (8 vs 14)") y en `setProgress` (con RIR en ambas semanas compara reps efectivas: 10 RIR 2 → 11 RIR 1 = se mantuvo).
- **Progreso por ejercicio, no por serie** (`exProgress`, `sessionProgress` en data.js): progresó = alguna serie mejor y ninguna peor; bajó; mixto; técnica peor; se mantuvo. Resumen del cliente: "X de Y ejercicios con progreso" + desglose, y una etiqueta por ejercicio. El preanálisis de la retro también cuenta ejercicios.
- **Base de alimentos** (client.js): causa de los "0 kcal": `offToFood` solo leía `energy-kcal_100g`; si el producto de Open Food Facts venía en kJ, solo por porción o sin tabla, quedaba todo en 0 **y se guardaba así en la base compartida `barcodes`**, por lo que cada escaneo posterior devolvía 0. Ahora: kJ → kcal, por porción → por 100 g, kcal desde macros si falta; sin datos = `incomplete` → abre "Crear" con código, nombre y marca para copiar la etiqueta. `saveBarcode` nunca guarda productos vacíos y repara uno propio que había quedado en 0. `lookupCode` ignora lo guardado en 0 y vuelve a consultar (`foodEmpty`; `zeroOk` = de verdad 0, ej. bebida zero). La búsqueda oculta los códigos compartidos en 0 y los resultados de OFF sin tabla. `foodCheck` avisa "todos los valores en 0". Los registros viejos en 0 en Firestore siguen ahí pero ya no se usan.
- **Panel: guardado automático + Deshacer / Rehacer** (js/undo.js, pedido de Joaquín: "se me va a olvidar guardar"). Fuentes registradas con `undoSource`: plan de alimentación de la etapa (`savePlan(W, silent)` en menus.js) y la rutina abierta (`saveRoutine(R, silent)` en coach.js). Después de cada acción (`afterActs` en ui.js) y de cada render se compara una foto canónica; si cambió se apila para deshacer y se guarda a los 1,2 s (o al cambiar de rutina/etapa/cliente, ocultar o cerrar la pestaña). Barra flotante abajo a la derecha: ↶ Deshacer · ↷ · "Guardando… / Guardado ✓". Ctrl+Z / Ctrl+Y fuera de los campos de texto. Se quitaron "Guardar y publicar", "Guardar cambios", "Cambios sin guardar" y la confirmación al cambiar de rutina/etapa. Importar un plan lo publica al tiro (se deshace con ↶). `forget("rutina")` al eliminar/importar rutinas para que el guardado no las recree.
- **Avisos al cliente de cambios en la rutina**: ahora se calculan contra cómo estaba la rutina antes de los cambios de esa semana (`changes.base`, `baseNote`, `pre`), así el guardado automático no apila pasos intermedios; si se deshace todo, `changes = null`. Guardar dentro de la revisión semanal marca la rutina como revisada (como antes al tocar Guardar).
- **Campana**: "su peso bajó/subió X kg desde que calculaste las metas", "Se pesó k de n días" y "Registró comida k de n días" pasan a gris (dato): Joaquín no los puede "arreglar". Amarillo/rojo = cosas que él tiene que resolver.
- **Audio del cliente**: se grababa a 24 kbps (sonaba distorsionado). Ahora 64 kbps m4a (48 kbps si es Opus), mono, sin cancelación de eco. Como pasa de 1 MB, se guarda en partes (js/audiostore.js: `audios/{id}` con `parts` + `audios/{id}~p2`…); los audios antiguos se leen igual.
- Pendiente: lo demás del panel (Datos ya se guardaba solo; Biblioteca, retro, etapas) no tiene Deshacer todavía.

## Notas técnicas del paso de clientes a la app (22 al 24-nov)
- En las planillas antiguas el RIR puede venir como RPE: @10 = RIR 0, @9 = RIR 1, @8 = RIR 2. Casillas de reps vacías: 8, 6 (decisión de Joaquín: "ante la duda, 8, 6"). Con 3 series y reps "8, 6" la 3ª repite la última.
- Zona horaria: la app del cliente usa la hora de su celular y los recordatorios usan su zona (`settings/reminders.tz`); el panel del coach calcula "hoy" con la hora de Chile (con un cliente en otro país, el panel puede ir un día atrás). Idea si molesta: `client.tz` y calcular el hoy de cada cliente en el panel.

## v1.39.1 (23-nov) — Calendario solo para una semana
- `client.weekSched = { S0N: {0..6: routineId|null} }` + `schedFor(c, weekKey)` en data.js: si esa semana tiene calendario propio se usa ese; si no, el de siempre (`schedule`). Lo usan `weekPlan` (devuelve `special`) y la franja de días del cliente (`dayTag`).
- En una semana especial, si ese día el cliente hizo OTRA de sus rutinas (siguen todas en "Todas tus rutinas"), cuenta como hecho.
- Panel → Entrenamiento → Configuración (días fijos): "＋ Calendario distinto solo esta semana" / "＋ Solo la semana N+1" (parte copiando el de siempre), selects por día (`wsSet`) y "Quitar" (`wsDel`, deja `null`). La revisión semanal y "Falta el calendario" siguen mirando el calendario de siempre.

## v1.40.0 (24-nov) — Solo entrenamiento revisado con un cliente
- **Calculadora de macros del cliente** (`#calc`, "Mi calculadora de macros" en Más; reemplaza "Mi guía de macros"; tarjeta "Calcula tus calorías y macros" en el inicio mientras no la use, y aviso si su peso cambió ≥ 2 kg desde el cálculo). Datos (sexo, nacimiento, estatura, peso = último pesaje, actividad `ACT_LEVELS`) → mantención Mifflin-St Jeor × actividad → objetivo `SELF_GOALS`: Mantención 0 %, Déficit ligero −10 %, Déficit moderado −20 %, Superávit ligero +10 % (nada más agresivo sin el coach) → proteína y grasa en g/kg con flechas de 0,1 dentro de los rangos del coach (`c.ranges`, por defecto P 1,6–2,0 · G 0,8–1,2; `DEFAULT_RANGES`), CHO = el resto, con % de kcal y barra; consejo de priorizar carbohidratos. Se guarda en `clients/{id}/settings/calc` (el cliente no puede escribir su ficha). `selfCalc(x)` en data.js.
- **Metas**: `applyStage` (ahora envuelve a `applyStage0`) usa `c.selfCalc` en solo entrenamiento: kcal/CHO/grasa/proteína de su cálculo mandan sobre las de la ficha y las etapas. `selfCalc` se adjunta en clientView (cliente), clientPanel (coach) y loadCtx (alertas). Pasos y agua los sigue fijando el coach.
- Panel → Datos (solo entrenamiento): resumen de su cálculo y rangos sugeridos de proteína y grasa (se quitó el de CHO).
- **Digestión** en el inicio también para solo entrenamiento (`home_digest` por defecto en los 3 servicios; si en Biblioteca → Servicios estaba desmarcado, manda la casilla).
- **Rotación "día por medio"** (`rotation.everyOther`, casilla en Configuración; fija minRest 1): sin días fijos; cada entreno sugerido al primer día que respeta el descanso; `perWeek` = objetivo mínimo; cumplido el objetivo siguen sugerencias **opcionales** (`slot.extra`, badge "Opcional", no cuentan para adherencia ni `missing`).
- **Timeline del cliente** (solo entrenamiento): sin calendario nutricional ni etapa; tarjeta "Tu objetivo" con lo de su calculadora.
- **Check-in**: sin plan de alimentación se ocultan `PLAN_Q` (adhPlan, nutDificil, nutFacil, nutMejorar, fueraPlan); se mantiene la tendencia de consumo, hambre, saciedad y antojos.

- v1.40.1: panel del coach para solo entrenamiento sin nada de plan ni etapas: sin pestañas Etapas ni Plan alimentación, sin etapa en la cabecera, Timeline semanal con el calendario sin etapas, tabla de semanas con "Objetivo" (de su calculadora) en vez de "Etapa" (también en el Timeline del cliente), y en Datos sin selector de etapa, link al PDF ni pauta ("Indicaciones de alimentación" las ve en su calculadora). Campana: gris "Aún no calcula sus macros".

- v1.40.2: campana: "Le toca pagar el …" y "Hoy le toca pagar" pasan a gris (dato); solo el pago vencido queda en rojo. Calculadora: fecha de nacimiento y estatura NO se prellenan con la ficha (son aproximadas): las llena el cliente; sexo y peso sí.

- v1.40.3: arreglo urgente — la 1.40.2 no cargaba: un comentario `//` agregado a mitad de línea comentó el resto del código (alerts.js y client.js). **Antes de publicar, revisar SIEMPRE con `node --input-type=module --check < archivo`** (el `node --check archivo.js` a secas no detecta estos errores) y cargar los módulos en el demo.

## v1.41.0 (24-nov) — Grabar en cualquier momento
- Botón "🎥 Grabar video" en la cabecera de la ficha de cada cliente y "🎥 Grabar" en la barra amarilla de "Ver como cliente" (para grabar mostrándole la app). Usa el mismo grabador (`startRecording` sin guion). Al terminar (`freeRecSheet`): título, "Subir a mi Drive y mandárselo a X" (`frSend` → `clients/{id}/videos/{id}` {title, url, secs, at, seen}), "Solo subir y copiar el link" (`frLink`), descargar o descartar.
- Cliente: tarjeta "🎥 Tu coach te mandó un video" en el inicio mientras no lo vea (al abrirlo se marca `seen`, salvo en la vista previa del coach) y Más → "Videos de tu coach" (`#videos`).
- v1.42.0: velocidad 1x–2x también en videos de Drive (retro semanal y videos del coach): `CONFIG.driveKey` (clave de API restringida a Google Drive API y a https://nutrijrcoaching.github.io/*) → `directSrc` en player.js lee el archivo por la API (`files/{id}?alt=media`) con el reproductor propio (`speedPlayer`). La clave de Firebase NO sirve (está restringida a APIs de Firebase: 403). Sin driveKey sigue el iframe de Drive. v1.43.1 (25-nov): clave creada por Joaquín ("Videos Drive IMA" en Credenciales de jr-coach, restringida a Google Drive API + https://nutrijrcoaching.github.io/*) y puesta en `driveKey`; probado: 206 con Range y reproducción a 1,5x.
- v1.41.5: aviso al celular cuando el coach le manda un video (scripts/reminders.mjs): videos con `seen == false` y sin `notified` → push "🎥 Tu coach te mandó un video" + título, entre 8:00 y 22:00 hora del cliente, aunque no tenga los recordatorios activados (basta con los avisos con la app cerrada); marca `notified`. Llega cuando corre el reloj de GitHub (≈ cada hora).
- v1.41.4: botón "⬆ Mandar un video" en la cabecera de la ficha (archivo del computador → mismo flujo que Grabar: título, subir a Drive y mandárselo). La subida siempre parte con un clic ("Subir…"), porque si parte al elegir el archivo Chrome bloquea la ventana de permiso de Drive y quedaba colgado sin aviso (pasaba con "Subir un video que ya tengo" de la retro; ahora pide un segundo clic). `getToken` con `error_callback`: avisa si la ventana se bloquea o se cierra.
- v1.41.3: Retroalimentación → "🎥 Videos que le mandaste": título, fecha, "Visto el … ✓" / "Aún no lo ve", abrir y quitar (`vidDelSent`; el archivo queda en Drive).
- v1.41.2: grabador en 1080p a 3 Mbps (antes 720p a 1,2 Mbps; ≈ 22 MB por minuto en Drive) y cámara de la burbuja en 720×720.
- v1.41.1: burbuja de la cámara sin borde rojo (en pantalla y en el video compuesto). Audio del grabador: Opus 96 kbps (antes 64), mono, sin cancelación de eco (no hay llamada), con supresión de ruido y ganancia automática.


## v1.44.0 (26-nov) — Resumen de la sesión más entendible (pedido de Joaquín)
- **Serie a serie lado a lado** (train.js `setCell`, CSS `.scmp`): "Vez anterior | Hoy" con kg × reps y RIR, separados por una línea; en "Hoy" lo que cambió va en verde (mejor) o rojo (peor). Debajo, una frase simple (`perfText` en data.js): "Mismas reps, con 1 menos en reserva", "+1 rep", "Subió 12 kg (2 reps menos)", "Bajó 7 kg e hizo 2 reps más", "+1 rep, pero con 1 menos en reserva (equivale a lo mismo)". Se eliminó la jerga "(con RIR) · 7+1 → 7". Igual en la diferencia entre lados de unilaterales (`pairDiff`) y en la tabla del panel. `setProgress` devuelve además `s` (texto corto para la imagen para compartir).
- **Regla de Joaquín: manda la 1ª serie** (`exProgress`): si la serie 1 progresa (sin técnica peor), el ejercicio "Progresó" aunque la 2ª baje o salga con técnica peor (nota: "La serie 2 salió con técnica peor: es normal después de progresar en la primera" — la 1ª deja más fatiga). Si la 1ª se mantiene y otra progresa sin que ninguna baje → Progresó. Si progresa otra serie pero no la 1ª y alguna baja → `part` "Progresó en la serie N". Técnica peor solo cuenta como veredicto si es en la 1ª serie. Se quitó "mixto".
- **Resumen final**: "X de Y ejercicios con progreso" + "N ejercicio con progreso en una serie · N se mantuvo · N bajó · N con técnica peor" y explicación de la regla. `sessionProgress` devuelve `part` en vez de `mix`.

## v1.45.0 (26-nov) — Última vez por ejercicio, reemplazo SOS y serie a serie en la sesión
- **Última vez por ejercicio** (`lastEx`, `prevFor`, `refInfo` en data.js): la referencia ya no es la sesión anterior de la misma rutina, sino la **última sesión terminada en que se hizo ese ejercicio** (cualquier rutina). Original = por exId o nombre y solo si NO fue reemplazado; reemplazo SOS = por nombre (aunque haya sido extra u otra semana). `prevFor` arma una sesión "virtual" que se usa igual que antes con `refSet` (sesión, resumen, imagen, panel del coach, preanálisis). "Ver rutina" también usa la última vez real.
- **Reemplazo SOS** (train.js `sosOpen`, `doReplace`, `sosBack`): botón amarillo "¿Ocupada o no está? Reemplazo SOS" en cada ejercicio (no en extras). Opciones: reemplazos del coach, "Reemplazos que ya usaste" (de sesiones anteriores de ese ejercicio) y "Otro ejercicio" (texto libre). La rutina no cambia: la sesión guarda `replaced`, `replacedFrom`, `orig` {name, video, notes}; "Volver a X" deshace. Badge "SOS · en vez de X". La próxima vez vuelve el original con SU última vez.
- **Sesión, bajo cada serie** (`setInfo`): tarjeta "Última vez · fecha" con kg × reps, RIR y técnica de esa vez; antes de anotar, sugerencia (`nextHint`: técnica peor → afírmala; fallo sin pedirlo → deja 1 en reserva; faltaron reps → baja; sobró margen → sube; si no, mantén y suma 1 rep o mejor técnica); al anotar, "Hoy: …" con `perfText` (cuenta el RIR: 11.9×6 RIR 0 vs 11.9×5 RIR 1 = "equivale a lo mismo"). Nota de la última vez en barra amarilla (`.lastnote`) y botón azul punteado "✎ Agregar nota a esta serie" (`.notebtn`).
- **Veredicto** (`exProgress`): técnica peor en una serie y bien en otra → `mix` "Mixto · técnica peor en la serie N" + nota "Bien la serie 1; ajusta tu técnica para que la serie 2 también salga bien". Todas peor → "Técnica peor". Se quitó la nota de "técnica peor es normal" (Joaquín: perder técnica nunca es normal; sí es normal que la 2ª baje en reps tras progresar en la 1ª, y esa nota se mantiene). Se quitó la frase sobre la 2ª serie del resumen final.
- **Fallo**: mismas reps y peso, al fallo vs RIR 0 = se mantuvo. Si el plan no pedía fallo: aviso "Tu plan no pedía llegar al fallo: la próxima vez deja al menos 1 rep en reserva" (sesión y resumen).
- Las indicaciones semanales del coach por ejercicio (`weekNote`) el cliente las ve en la sesión arriba de "Lo que tienes que hacer hoy" ("Tu coach: …") y en "Ver rutina".

## v1.45.1 (26-nov)
- Resumen de la sesión: en la columna "Hoy" cada dato (kg, reps, RIR) va en verde si subió, **azul si se mantuvo** y rojo si bajó (`setCell`). Para el RIR, el fallo cuenta como menos que RIR 0 (pasar de fallo a RIR 0 = verde).

## v1.46.0 (26-nov) — Resumen de la sesión simple (pedido de Joaquín: "entre más simple, mejor")
- Reemplaza el lado a lado de v1.44 y los colores por dato de v1.45.1 (descartados: bajar reps al subir peso es lógico y no debe verse como malo). Ahora cada ejercicio: nombre + veredicto (único color) + "vs fecha de la última vez"; una línea por serie: `S1  45 × 8 @2 → 47.5 × 8 @2` (lo anterior en gris) y a la derecha cápsulas neutras con lo que cambió (`deltaChips`: "+2.5 kg", "−1 rep", "+1 RIR"; fallo cuenta como RIR −1; sin cambios "Igual"; sin referencia "1ª vez"). Badge chico de técnica ("↑ téc."). Se quitó la frase por serie; queda el aviso de fallo no planificado. `setCell` quedó sin uso.

## v1.46.1–1.46.2 (26-nov)
- Resumen: se escribe "RIR 1" / "Fallo" (no "@1" / "F"). **Regla de Joaquín: el fallo NO es un RIR** (es una rep incompleta y su fatiga varía: fallar apenas intentas la rep vs pelearla 5 s). Las cápsulas no restan fallo contra RIR: solo "Al fallo" (antes tenía RIR) o "Sin fallo" (antes fue al fallo); "± RIR" solo entre dos RIR numéricos. v1.46.2: igual en `perfText` (frases de la sesión y veredicto): el fallo no suma ni resta reserva; se dice "y al fallo" / "sin llegar al fallo".

## v1.47.0 (26-nov) — Retro por entrenamiento (pedido de Joaquín)
- Datos: `clients/{id}/sretros/{sessionId}` = `{ text, at, seen, seenAt }` o `{ skip: true, at }` (revisado sin comentario). Las reglas actuales ya lo cubren (comodín de subcolecciones: el cliente lo lee y marca `seen`).
- **Panel → Entrenamiento**, en cada sesión: recuadro "💬 Tu retro de este entrenamiento" (amarillo "Pendiente" / verde "✓ Enviada · la vio" / "Revisado sin comentario"); se guarda al salir del campo (`srSave`; vacío = borra) y botón "Revisado, sin comentario" (`srSkip`). Clase `.sretro` / `.srp` (ojo: `.pend` ya existía para la lista de pendientes).
- **Campana** (`alertsFor`, `loadCtx` carga `sretros`): "Anota tu retro de N entrenamientos: Rutina (fecha)…" por cada entrenamiento terminado (no importado, desde `appStart` y máx. 21 días atrás) sin retro; amarillo, rojo si alguno tiene 3+ días. Reemplaza el gris "N entrenamientos nuevos para revisar".
- **Cliente**: tarjeta en el inicio "💬 Tu coach comentó tu entrenamiento" hasta que la abre (`sretroCard` en client.js → `#resumen/{id}`); en el resumen de la sesión sale arriba "💬 Tu coach: …" y se marca `seen` (no en la vista previa del coach).

## v1.48.0 (27-nov) — "Modificaciones en tu rutina" solo con lo que de verdad cambia (pedido de Joaquín: "es horrible")
- **Regla:** al cliente solo se le avisan cambios en **series, reps/rango, RIR, orden y cambio/alta/baja de ejercicios**. NO son modificaciones: peso sugerido, comentarios por ejercicio (`weekNote`), tips, descanso, tempo ni el comentario general de la rutina.
- `modsBetween(old, exercises)` y `setChanges` viven en data.js (los usa `saveRoutine` en coach.js; marca `e.changed`). `routineMods(r, weekKey)` → `{list, ids}`: si hay `changes.base` recalcula con la regla; los textos antiguos (`pre` o `list` sin base) se filtran (fuera "peso sugerido", descanso, tempo, "Comentario de la rutina" y los `Nombre: weekNote`). Lo usan la tarjeta de la semana y "modificada" en Entreno, la insignia "Modificado" de "Ver rutina" y `newSession` (`changed`).
- Los comentarios del coach por ejercicio (`weekNote`) y el peso sugerido el cliente los ve **solo en la sesión, sobre ese ejercicio** ("Tu coach: …" y el kg sugerido en la serie). Se quitaron de "Ver rutina".

## v1.49.0 (27-nov) — Sesión más compacta (pedido de Joaquín: ocupaba mucho, el azul feo)
- Bajo cada serie: una línea gris "Última vez (fecha): **kg × reps** · RIR · téc." (técnica peor en rojo, mejor en verde); "Hoy: …" al anotar; sugerencia solo si hay algo que cambiar ("→ Te sobró margen: intenta subir el peso", "→ Te faltaron reps…", "→ Técnica peor la última vez…", "→ Llegaste al fallo…"), sin la genérica de "mejor técnica" (la técnica tiene un techo); nota anterior como línea amarilla "Tu nota: …"; "+ nota" como enlace gris chico. Sin recuadros ni azul.
- "Reemplazos SOS": botón chico en la cabecera del ejercicio, junto a Izq/Der (se quitó la franja amarilla). En Tips también se llama "Reemplazos SOS".

## v1.49.1 (27-nov)
- "Modificado" con avisos antiguos sin `changes.base`: ahora solo marca los ejercicios que siguen nombrados en la lista ya filtrada (antes usaba `e.changed`, que contaba el peso sugerido: a un cliente le salían todos como modificados).
- "Ver rutina": insignia amarilla "💬 Comentario de Joacoach" en los ejercicios con `weekNote` (el texto se ve solo en la sesión). En la sesión el comentario dice **"Joacoach:"** (antes "Tu coach:"). `.coachnote` pasó de azul a amarillo.

## v1.49.2 (27-nov) — Cambios de rutina para la semana que corresponde
- Regla de Joaquín: si el cliente **ya hizo esa rutina esta semana**, los cambios que guardas son para la **semana siguiente** (antes solo si la revisión semanal estaba abierta). `saveRoutine` lo aplica al guardar; `changesWeek(r, sessions)` en data.js corrige los avisos ya guardados (si había una sesión terminada de esa rutina en `changes.week` antes de `changes.at`, cuenta como semana + 1). Lo usan `routineMods(r, week, sessions)` (tarjeta de Entreno, "modificada", "Ver rutina", `newSession(..., sessions)`) y `reviewWindow`.
- (Superado en v1.50: ahora los cambios siempre esperan a la semana siguiente.)

## v1.50.0 (28-nov) — Los cambios de rutina SIEMPRE esperan a la semana siguiente (decisión de Joaquín)
- `saveRoutine`: la semana de los cambios es la siguiente a la actual (o la de la revisión abierta, o la semana 1 si el cliente aún no parte).
- `routineFor(r, weekKey, sessions)` en data.js: si los cambios son para una semana posterior, esa semana se usa la versión anterior (`changes.base`, `baseNote`). Lo usan `newSession` (metas, comentarios y peso sugerido de la sesión) y "Ver rutina". Desde la semana de los cambios, el cliente ve la versión nueva + la tarjeta "Esta semana hubo modificaciones" + "Modificado".
- Ojo: solo hay versión anterior si la rutina tiene `changes.base` (todo lo guardado desde v1.39). Rutinas nuevas o importadas se ven al tiro.

## v1.51.0 (28-nov) — Entrenamiento del coach más claro (3 bloques con color)
- **Semana destino de los ajustes** (`targetWeek(c, sessions)` en data.js, una sola regla para todo): si el cliente **aún no entrena** en su semana actual → esta semana; si **ya entrenó** al menos una vez → la siguiente; antes de partir → su semana 1. Lo usan `saveRoutine` y la tabla semana a semana. (Reemplaza "siempre la siguiente" de v1.50: el sábado que parte la semana 2 de un cliente, los ajustes eran "para la semana 3" y confundía.)
- **Pestaña Entrenamiento**: ① **Lo que hizo · semana N** (borde verde; si la semana actual aún no tiene entrenamientos, muestra la pasada) con la retro en cada sesión · ② **Ajustes para la semana N** (borde rojo; explica si lo verá desde su próximo entrenamiento o desde la semana siguiente; pestañas de rutinas con su estado) · ③ Configuración (calendario/rotación y cardio, plegado).
- Se quitó el recuadro "Pendientes para la semana N" (chips). Estado por rutina (`routineReview`): ✓ verde = revisada (con ajustes o sin cambios) · ● amarillo "por revisar" = la hizo la semana anterior a la destino y aún no la revisas · sin marca = no hay nada nuevo. "Dejar sin cambios" por rutina con **Deshacer** (`rSameUndo`).
- Tabla semana a semana: lo hecho dice "RIR 1"/"Fallo" en vez de "@1".
- La campana sigue usando `reviewWindow` ("Revisa X para la semana N" desde el último entreno de la semana).

## v1.52.0–1.52.1 (28-nov) — Alimentos KFC en la base
- 57 filas al final de `REAL_FOODS` (fuente `k`), desde el PDF "Contenido Nutricional" de KFC que mandó Joaquín (actualizado 19/05/2026, Reglamento UE 1169/2011 = carta de KFC España; reemplaza la versión 1.52.0 sacada de kfc.cl). Por 100 g; la medida casera (1 tira 40 g, 1 pieza Original 97 g / Crujiente 113 g, 1 alita 28 g, hamburguesas, wraps, ensaladas, papas pequeña 92 g / grande 127 g, sundaes, shakes…) se calculó con las kcal por porción del mismo PDF. Sin grupo de intercambio. Todas pasan el chequeo kcal vs macros (±20 %). Se omitieron combos/menús/buckets (son sumas de lo mismo), papas medianas (dato inconsistente) y la salsa queso XXL.
- Si se regenera realfoods.js con scripts/base-alimentos, volver a agregar estas filas (van al final para no mover los ids `r0…`).

## v1.53.0 (28-nov) — Casilla "Marcar revisada" por rutina
- En cada rutina (arriba de la tabla semana a semana): casilla **"Marcar revisada · ajustes listos"** (o "· sin cambios" si no hay cambios para la semana destino). Marcada: verde "✓ Revisada · … para la semana N"; desmarcar la deja pendiente (`rRevOk` / `rRevUndo`; guarda `routine.review = {week, same}` y `reviewDone` marca la semana completa cuando están todas).
- Ahora **solo la marca explícita** cuenta como revisada: guardar cambios ya no la marca sola (se quitó en `saveRoutine`), y `reviewWindow` (campana) y `routineReview` ya no toman los cambios como revisión. Pestaña con cambios sin marcar: amarillo "con ajustes · sin marcar".

## v1.53.1 (28-nov)
- `routinesInOrder(c, routines)` en data.js: las rutinas se muestran en el orden en que tocan en la semana del cliente (días fijos desde el día en que parte su semana; rotación según `rotation.order`; las que no están en el calendario al final). Lo usan las pestañas del panel (② Ajustes; la primera que se abre sola es la primera de la semana) y "Todas tus rutinas" del cliente.

## v1.53.2 (28-nov)
- El audio del cliente ya no se corta al tocar otra cosa del panel: `render` (app.js) guarda los `audio/video[data-mid]` que se están reproduciendo y reinserta el mismo elemento en el HTML nuevo en la misma tarea. Los audios de las sesiones llevan `data-mid="aud-{sessionId}"`. Para otros reproductores que deban sobrevivir al re-dibujo, ponerles `data-mid` estable.

## v1.54.0 (28-nov) — Velocidad y transcripción de audios
- **Re-dibujo por diferencias**: `paint(html)` en app.js usa morphdom (js/vendor/morphdom.js, MIT) en vez de `innerHTML`: solo cambia lo que cambió; se mantienen scroll, el campo con foco, los audios/videos que suenan (misma `src`) y las imágenes cargadas. Llave de nodos: `id` o `data-mid`. (Reemplaza el truco de v1.53.2.)
- **Fotos y audios en base64 → URL de blob** una sola vez (`mediaUrl(key, data)` en util.js; clave + largo): el HTML ya no carga megabytes en cada re-dibujo. Imágenes con `loading="lazy"`, audios del panel con `preload="metadata"`.
- **Transcripción** (js/transcribe.js): Whisper **base** con transformers.js 3.8.1 desde jsDelivr, en un Web Worker (WebGPU si hay: encoder fp32 + decoder q4; si no, CPU q8). Descarga ~100 MB la primera vez (queda en la caché del navegador del coach). Audio → PCM mono 16 kHz con AudioContext. Panel → Entrenamiento: "📝 Transcribir audio" bajo cada audio; guarda `clients/{id}/transcripts/{sessionId}` = `{text, at, model}`; muestra la transcripción plegada con "frases a mirar" (`keyPhrases`: dolor, cansancio/estrés, le costó, técnica/máquina, preguntas, le fue bien). El **preanálisis** de la retro suma esas frases (dolor/cansancio/le costó → A trabajar; preguntas → Responder; bien → Destacar; técnica/máquina → Puedes omitir). Se probó whisper-small y pesaba ~400 MB: descartado.
- Pendiente: probar la transcripción completa en el PC de Joaquín (la prueba quedó a medio camino porque el computador se desconectó).

## v1.55.0 (28-nov) — Unilateral definido por el coach
- Tabla semana a semana (② Ajustes): bajo el nombre de cada ejercicio, casilla **"Unilateral (izq/der)"** (`exUni` → `exercise.uni = true/false`; se guarda solo). Sin definir, se adivina por el nombre (`isUniName`: "uni"/"unilateral"). `newSession` ya usaba `e.uni ?? isUniName(e.name)`; el cliente igual puede cambiarlo en la sesión con "Izq / Der". No cuenta como modificación para el cliente. `routineFor` copia `uni` de la versión actual a la versión anterior (es un dato fijo del ejercicio).

## v1.55.1 (28-nov)
- Modo claro con más contraste (al final de app.css): fondo gris más marcado (#e4e5e9), bordes y textos secundarios más oscuros, campos blancos con borde visible, sombra suave en tarjetas y colores de estado más oscuros para leerse sobre blanco (amarillo #a15c07, verde #15803d, azul #1d4ed8, rojo #c81e1e).

## v1.56.0 (28-nov) — Video del coach por ejercicio
- Tabla semana a semana, columna "Comentario del ejercicio": debajo, "🎥 Subir · Grabar · Link" (`exVidCell`). Subir = archivo del computador → hoja con vista previa y título → "Subir a mi Drive y dejarlo en el ejercicio" (con clic, por el permiso de Drive; `uploadToDrive`). Grabar = mismo grabador (pantalla + cámara). Link = pegar uno. Guarda `exercise.weekVideo = {url, name, at}` (se guarda solo; "Quitar" lo borra).
- Cliente: `newSession` copia `weekVideo`; en la sesión, dentro del recuadro "Joacoach:" del ejercicio, botón "🎥 Ver video de Joacoach" (se abre incrustado; Drive vía `embedUrl`). En "Ver rutina", insignia "🎥 Video de Joacoach". Igual que los comentarios, no cuenta como modificación y se ve desde su próxima sesión.

## v1.57.0 (28-nov) — Entrenamiento en otro gimnasio
- `session.otherGym = { name, keep: [exId…] }` + `exCounts(s, ex)` en data.js: los ejercicios de esa sesión **no sirven de "última vez"** (`lastEx`), **no cuentan para el progreso** (`sessionProgress`, preanálisis, `routineBlock` → tabla semana a semana, "vs 1ª vez" y Progreso por rutina toman la última sesión de esa semana donde el ejercicio sí cuenta), salvo los de `keep` (mismo equipo, ej. mancuernas).
- Panel → Entrenamiento, en cada sesión: "🏋️ Marcar como otro gimnasio" → recuadro con nombre del gimnasio (opcional), casillas "los que sí cuentan" y "Quitar" (`ogOn/ogOff/ogName/ogKeep`).
- Cliente: en el resumen de la sesión, casilla "🏋️ Entrené en otro gimnasio" (`ogCli`); esos ejercicios dicen "Otro gimnasio: no se compara" y no tienen veredicto.
- El panel en el celular se ve como escritorio (no es responsivo): se puede usar con zoom; "Subir" video desde el celular funciona con la galería.

## v1.58.0 (28-nov) — Panel del coach en el celular
- CSS `@media (max-width: 760px)` al final de app.css: barra superior fija (logo, campana, ☰ y clientes como tira deslizable); ☰ (`mMenu`, `body.mm-open`) muestra el resto del menú (`.side-more`: Mi registro, Nuevo cliente, Importar, Tema, Cerrar sesión). Cabecera del cliente envuelta, pendientes y pestañas deslizables de lado, todo a una columna, tablas comunes con scroll horizontal y la **tabla semana a semana como tarjetas por ejercicio** (cada celda lleva `data-l` con su etiqueta: semanas, vs 1ª vez, series, cada serie, comentario). Probado a 390 px: sin desborde horizontal en Entrenamiento, Datos, Timeline, Plan y Retro.

## v1.59.0 (28-nov) — Semana anterior, peso, fotos, alimentación y registro de ayer
- **Semana visible**: junto al navegador de semanas, etiqueta grande "Semana actual" (verde) / "Semana anterior" (amarillo) / "Hace N semanas", fechas completas y botón "Ir a la actual" / "Ver la anterior". Al abrir un cliente en los **primeros 3 días de su semana** se muestra la semana anterior (la que toca revisar y responder).
- **Peso** (`weightCard`): un punto por pesaje (sin línea que los una), línea del promedio de 7 días, leyenda y resumen (último, promedio 7 días, vs semana pasada, desde el inicio). La línea gris de antes unía los pesajes diarios. `lineChart` acepta `w`, `noLine`, `r`, `op`.
- **Fotos**: tocar una foto del comparador abre el visor a pantalla completa (`#pvov`, fuera de `#app`): dos fotos lado a lado al alto de la pantalla, pestañas Frente/Espalda/Perfil/Pose, semana A y B, ← → cambia de foto, tocar una foto la deja sola en grande, Esc cierra.
- **Alimentación (coach)**: se quitó "Cuánto comió de cada grupo" (no era confiable: muchos alimentos registrados no tienen grupo). Días cuyas kcal no calzan con 4·C+9·L+4·P (>15 %) llevan "⚠ kcal ≠ macros" y una fila con los alimentos culpables (`badItems`: kcal vs macros >20 %); en el detalle del día cada alimento muestra C/L/P y "⚠ kcal sin macros".
- **Cliente, Añadir rápido**: si las kcal no calzan con los macros (o solo puso kcal) pide confirmar y revisar la etiqueta.
- **Registro de ayer**: al abrir la app un día nuevo, antes del informe de ayer aparece "¿Anotaste todo lo de ayer?" con el total por comida; "Sí, está todo" guarda `day.foodOk` (y muestra el informe) y "Me faltó algo" lleva a la comida de ayer. Push (scripts/reminders.mjs, con recordatorios de comidas activos): 2–6 h después de despertar, si ayer registró comida y no confirmó.
- **Retro por entrenamiento** (pedido de Joaquín): ya no hay cuadro de texto; la retro del entrenamiento va por WhatsApp y lo demás en ② Ajustes. Cada sesión tiene la casilla "Marcar respondido (WhatsApp)" (`srToggle`, guarda `sretros/{id} = {skip:true}`); la campana dice "Responde por WhatsApp N entrenamientos…".

## v1.60.0 (28-nov) — Completar macros faltantes
- Causa de los días con kcal ≠ macros (caso real): alimentos de KFC anotados con "Añadir rápido" solo con calorías (C/L/P = 0).
- Panel → Alimentación → "🛠 Completar macros faltantes" (`fixOpen` / `fixGo` en coach.js): revisa 120 días, lista cada alimento con kcal y sin macros (`noMacros`: macros < 50 % de las kcal), lo empareja con el más parecido de `REAL_FOODS` (`bestFood`: palabras en común ≥ 0,4, sinónimos strip/tira, pop corn, twister→wrap, nuggets, alitas; si el nombre dice "kfc" busca solo entre KFC) y, **manteniendo las kcal anotadas**, le asigna los macros en la proporción de ese alimento (= gramos estimados por kcal). Vista previa con casillas antes de guardar; el ítem queda `per100:false` con `fixedFrom` y `fixedAt`.
- Base: se agregaron de kfc.cl (fuente `k2`) KFC Pop Corn, Strips, Alas y Nuggets (el PDF de España no los trae).

## v1.61.0 (28-nov) — El día de la app parte a las 6:00 (REVERTIDO en v1.65.1)
- `ymd()` sin argumento (util.js, `DAY_START_H = 6`): entre 00:00 y 05:59 devuelve el día anterior. Así lo que se anota de madrugada cuenta para el día que termina, y el "¿Anotaste todo lo de ayer?", el informe de ayer, los pasos de ayer y los pendientes del día nuevo recién aparecen desde las 6. Con fecha explícita (`ymd(date)`, `addDays`) no cambia nada. Aplica a toda la app (cliente y panel; una sesión empezada a la 1:00 queda con la fecha del día anterior). El reloj de avisos del servidor (reminders.mjs) sigue usando la fecha real.

## v1.62.0 (29-nov) — Mantención real según el peso y lo que come (pedido de Joaquín)
- Aparte de las fórmulas (Mifflin / Harris-Benedict / Katch = punto de partida), tarjeta **"Mantención real · según su peso y lo que come"** en **Etapas** (bajo "Cálculo de requerimientos") y en **Progreso** (bajo Peso; ahí también para clientes de solo entrenamiento, sin botón).
- `maintEstimate(c, days, nWeeks)` en data.js: ventana de 2/3/4/6/8 semanas (por defecto 4) **hasta ayer**, desde `appStart` si partió después. Mantención = kcal promedio de los días completos − pendiente del peso × 7.700 kcal/kg (`KCAL_KG`).
  - Peso: `weightCorr` + **regresión lineal de todos los pesajes** de la ventana; el error estándar de la pendiente da el rango "entre A y B".
  - Día completo = confirmó "Sí, está todo" (`foodOk`) o anotó ≥ 50 % de su meta (800 kcal sin meta). Los incompletos no cuentan y se avisa cuántos.
  - Mínimo para calcular: 4 pesajes repartidos en ≥ 7 días y 5 días completos. Confianza **alta** (≥ 20 días entre pesajes, ≥ 12 pesajes, ≥ 14 días completos y ≥ 70 % de la ventana) / **media** (≥ 13 días, ≥ 7 pesajes, ≥ 10 días) / **baja**.
  - Compara con `kcalMaint` configurada (±100 kcal = calza) y botón **"Usar X kcal como mantención"** (mismo `reqUse`: recalcula etapas), salvo confianza baja.
  - "Semana a semana" (plegado): días completos, kcal promedio, pesajes, peso promedio, cambio vs semana anterior y mantención de esa semana (orientativa; necesita ≥ 4 días completos y ≥ 3 pesajes).
  - Probado con datos sintéticos (gasto real 2.500, come 2.200, ruido diario): estimó 2.520 ± 60, confianza alta.
- Refleja lo que el cliente **anota** (si sub-registra, sale más baja), y eso igual sirve para fijar metas en la app.

## v1.63.0 (30-nov) — Ajustes de rutina dentro de cada ejercicio (pedido de Joaquín: la lista larga "no es agradable")
- Se quitó la tarjeta roja "Esta semana hubo modificaciones en tu rutina" (listaba todo, de todas las rutinas). Ahora en Entreno: una línea corta ("Tu coach ajustó algunas rutinas esta semana: lo ves en cada ejercicio al tocar Ver o Empezar") + insignia roja **"Ajustada"** en los días cuya rutina cambió.
- `exModMap(r, mods)` en data.js separa `routineMods(...).list` por ejercicio → `{ map: {exId: ["Serie 1: 8-10 → 6-8 reps", …]}, removed: [...] }` ("Reemplaza a X", "Ejercicio nuevo en tu rutina").
- "Ver rutina": recuadro **"Ajuste de esta semana"** bajo las series de cada ejercicio cambiado (+ "Se quitó de esta rutina: …" arriba). Sesión: el mismo recuadro arriba de "Lo que tienes que hacer hoy" (`newSession` guarda `exercise.chg`; sesiones creadas antes no lo tienen). Sigue la insignia "Modificado". CSS `.modline`, `.chgnote`.

## v1.64.0 (30-nov) — Racha, récords personales y aproximación
- **Racha de registro** (inicio del cliente, si tiene `home_kcal`): `streakOf(days)` en client.js = días seguidos con comida anotada hasta hoy (o hasta ayer si hoy aún no anota) + mejor racha. Tarjeta "🔥 N días seguidos registrando · faltan X para otra semana completa"; si hoy no ha anotado, en amarillo "¡Mantén tu racha! Anota lo de hoy"; sin racha y mejor ≥ 3: "Empieza una racha nueva". Cada 7 días (7, 14, 21…) celebración una sola vez con confeti (`streakParty`, guarda `ima-streak-{cid}-{semanas}` en localStorage; no en vista previa; texto en femenino si `sex == F`).
- **Récords personales** (`exHistory` + `prCheck` en data.js): "Nuevo peso" = más kg que nunca en ese ejercicio; "Rep extra" = más reps que nunca con ese peso o uno mayor. Sin mirar el RIR, la 1ª vez no es récord, otro gimnasio no cuenta, cuenta también lo hecho antes en la misma sesión. En la sesión "🏆 …" bajo la serie terminada; en el resumen chip 🏆 por serie y recuadro "🏆 N récords personales hoy".
- **Aproximación** (botón "Aproximación" junto a "+ Serie", no en extras): hoja con el peso de la 1ª serie (lo anotado hoy → peso sugerido → última vez; editable) y 50 % × 8 · 70 % × 5 · 85 % × 3 redondeado a `ex.inc` (2,5 por defecto), sin repetir ni pasar el peso de trabajo. No se anotan.
- Decisiones de Joaquín (30-nov) sobre la lista de ideas: **sí** a biserie solo como opción del coach (no superseries), series por grupo muscular a la semana en el panel, comidas guardadas, aviso a todos por servicio (1-1 / entrenamiento / nutrición) y resumen del negocio. **No**: calculadora de discos, proteína por comida, pasos automáticos (requiere Google Play, sin presupuesto). **Por ver**: hábitos (le preocupa recargar la app: "la idea era facilitar la vida"), plantillas de rutinas/planes (no entendió a qué se refería), ajuste de metas por mantención real (implicaría ajustar el plan seguido en déficit).

## v1.65.0 (30-nov) — Plantillas, biserie, series por músculo, Mis comidas, avisos y resumen del negocio
- **Plantillas de rutinas** (panel → Entrenamiento → ② botón "Plantillas"): de fábrica en js/templates.js — Torso/Pierna 4 días (Lun/Mar/Jue/Vie), Anterior/Posterior 4 días, Full body 3 días (Lun/Mié/Vie) y Split 5 días (Empuje, Tracción, Pierna, Tren superior, Tren inferior: Lun/Mar/Mié/Vie/Sáb); 2 series 6-8 RIR 1 (abdominales 8-12). Propias en `library/templates` ({items}). "Cargar" reemplaza las rutinas del cliente (mismo código que Importar: `loadRoutineSet(data, verb)`, asigna días y `order`; ejercicios nuevos entran a la biblioteca con `guessMuscle`). "⭐ Guardar las rutinas actuales de X como plantilla" (guarda días, rotación, series, notas, uni, pair, tempo, descanso). **Una propia con el mismo nombre que una de fábrica la reemplaza** (así Joaquín las ajusta: cargar → editar → guardar con el mismo nombre); borrarla vuelve la de fábrica.
- **Biserie** (opción del coach, Joaquín dice que probablemente no la use): casilla "Biserie con el siguiente" bajo "Unilateral" en la tabla semana a semana (`exercise.pair`; no cuenta como modificación; `routineFor` la copia de la versión actual; `newSession` copia `pair`). Cliente: insignia "Biserie con X" en Ver rutina y en la sesión + indicación "pasa directo a X, sin descanso / ahora sí descansa". Sin superseries.
- **Series por grupo muscular a la semana** (panel → ② arriba de la tabla, plegado, `muscleCard`): series de cada rutina × veces que toca (días del calendario; en rotación perWeek / n° de rutinas). Grupo = el de la Biblioteca (por `libId` o nombre) o `guessMuscle`; sin Cardio. Resumen en una línea + barras.
- **Mis comidas** (antes "Recetas"): pestaña "⭐ Mis comidas" 2ª en Agregar alimento, con lo que trae cada comida, kcal, ✕ para borrar y orden por uso (`used`). "⋯ → ⭐ Guardar esta comida". Atajos (chips, las 3 más usadas) solo en la **próxima comida vacía** de hoy/ayer (`nextEmpty`), para no llenar la pantalla. Preparaciones caseras quedan abajo en la misma pestaña.
- **Aviso a clientes** (panel → Clientes → "📣 Aviso a clientes"): `library/announcements` = {items: [{id, text, svc: [completa|entrenamiento|nutricion], from, until, push, at}]}. Al cliente le sale "📣 Mensaje de tu coach" arriba en el inicio entre esas fechas si su servicio está marcado; lo cierra con ✕ (localStorage `ima-ann-{id}`). Con push: `scripts/reminders.mjs` manda una notificación por cliente entre 9:00 y 21:00 (registro en `clients/{id}/settings/annlog`). Se borran solos de la lista los terminados hace más de 60 días.
- **Resumen del negocio** (panel → Clientes, plegado `bizCard`): activos por servicio (sin ejemplos ni los que ya terminaron `endDate`), usan la app, nuevos del mes y los que terminan en 14 días, **ingreso mensual estimado** (Σ `fee` × 30 / `payEvery`), cobrado este mes (`payLog` del mes), por cobrar este mes y vencidos, renovaron (≥ 2 pagos registrados). Campo nuevo en Datos: **"Valor de cada pago ($)"** (`client.fee`). "✓ Pagó" ahora agrega `{due, at, amount}` a `client.payLog` (solo hay historial desde v1.65).
- Sin probar en navegador (el entorno de esta sesión no dejó levantar la app de prueba): revisado el código y la sintaxis.

## v1.65.1 (30-nov) — "Hoy" vuelve a ser el día real (corrección de Joaquín)
- Se revirtió v1.61: a la 1:07 del lunes la app decía "Estás registrando el lunes 30 (futuro) · Volver a hoy" porque contaba el día desde las 6:00. Joaquín: ya es lunes; la espera hasta las 6 era **solo para el mensaje sobre el día anterior**.
- `ymd()` = fecha real otra vez. `dayStarted()` en util.js (hora ≥ `DAY_START_H` = 6): `askYesterdaySteps` (pasos de ayer → "¿Anotaste todo lo de ayer?" → informe de ayer) no se abre antes de las 6:00 y no marca la clave del día, así sale al abrir la app después de las 6. Lo anotado de madrugada cuenta para el día real.

## v1.65.2 (30-nov) — "Última vez" de la misma rutina (pedido de Joaquín)
- `lastEx` (data.js) ahora busca primero la última sesión terminada de **la misma rutina** (`routineId`) en que se hizo el ejercicio — ej. en "Posterior A (LD)" del lunes muestra lo del lunes anterior, no lo del miércoles en otra rutina. Solo si el ejercicio nunca se hizo en esa rutina, usa la última vez en cualquier rutina (como v1.45). Aplica a la sesión, "Ver rutina", resumen, progreso y panel del coach (todos usan `prevFor`/`lastEx`). Reemplazos SOS: misma regla. Los récords personales siguen mirando todo el historial.
- Sin probar en navegador: revisado código y sintaxis.

## v1.66.0 (30-nov) — Check-in en una sola página (pedido de Joaquín para el 1er check-in de un cliente)
- **Pestaña "Check-in"** (antes "Check-ins", `checkinsView(c, w)`), con navegación por semana: todo lo de la semana en orden — ① tabla de la semana (`weekTable`, la misma del Timeline, ahora agrupada: Peso → Peso corregido → Pesaje · Alimentación · Pasos → Cardio · Agua · Sueño → Calidad sueño → Cafeína PM) ② macros del día a día (`macroTable`: se toca un día y se despliega lo que comió; marca el día más bajo y el % del promedio vs la meta) ③ peso (`weightCard`, "Último pesaje" ahora con su fecha) ④ entrenamiento breve (`ciTraining`: cada sesión con progresó/se mantuvo/bajó, ejercicios, dolor articular y estado de revisión de rutinas para la semana siguiente, link "Ajustar rutinas") ⑤ fotos (esta semana vs la última anterior con fotos; abre el comparador grande) ⑥ su check-in (`ciKey` en tarjetas + `ciAnswers`: secciones con color, escalas con TODAS las opciones y la elegida en verde/amarillo/rojo según `IDEAL`, la ideal punteada; tendencia de consumo con color por grupo (`FOOD_COL`), barra de 7 días y meta por grupo `FOOD_GOAL`) ⑦ preanálisis (solo coach). Botón "● Grabar retro" en la cabecera: al terminar lleva a Retroalimentación para subir.
- `.coach-only` (nota "Antes de responder…", botones, preanálisis) se oculta al grabar (`body.rec-on`).
- **Preanálisis rehecho**: mismo orden que la página (números → alimentación → peso → entrenamiento → fotos → su check-in → responder → foco), cada punto con su color (verde destacar, rojo trabajar, azul responder, gris normal). Ahora evalúa los 4 macros (CHO y grasas fuera de ±15 % = rojo) y día más bajo/alto.
- **Alimentación**: días clicables en "Macros del día a día" y se quitó la lista de días de abajo; "Lo más consumido" sin gramaje (solo frecuencia).
- **Entrenamiento**: en "Semana N · lo que va a hacer" se pinta en rojo lo que cambia respecto de lo indicado la semana anterior (nº de series, reps o RIR de cada serie; se actualiza al editar con `data-base`). `planStr` escribe "2×8-10 RIR 1/0" (nunca "@").
- **Calendario**: la excepción de una semana ahora es un desplegable "¿Una semana distinta? → Esta / La próxima · semana N (fechas)" (`wsAddSel`), y el bloque se titula "Excepción · semana N … después vuelve el calendario de siempre".
- **Grabación**: el comparador de fotos a pantalla completa (`#pvov`) queda dentro del escenario (no bajo los botones ni el guion). Videos webm sin duración: listener global en ui.js (`loadedmetadata` → salta al final y vuelve) para que se vea la duración total y se pueda elegir el minuto (panel y app del cliente).
- Probado en modo demo (Chrome headless): check-in, alimentación, entrenamiento y calendario sin errores.

## v1.66.1 (30-nov) — Check-in: correcciones de Joaquín
- **Comparaciones solo sesión vs sesión de la misma rutina** (`lastEx` en data.js): un ejercicio original ya NO cae a la última vez en otra rutina; la primera vez de una rutina no tiene comparación ("Primera vez de esta rutina…"). Solo los reemplazos SOS buscan en cualquier rutina. Aplica a sesión, resumen, panel y preanálisis.
- Sección 1 "La semana en números": fila **Entrenamiento · Rutina del día** (`weekTable(..., plan, extra)`): ✓ verde si la hizo el día que tocaba, amarillo "(tocaba X)" si la hizo otro día, "→ día" donde tocaba, ✗ rojo si no la hizo; 🏋️ = otro gimnasio; total y "N el día que tocaba" (también en el Timeline). El **gráfico de peso** pasó a un desplegable dentro de la sección 1 (`CI_W`); ya no hay sección de Peso aparte (secciones: 1 números, 2 alimentación, 3 entrenamiento, 4 fotos, 5 check-in, 6 preanálisis).
- Entrenamiento del check-in: las sesiones en otro gimnasio dicen "🏋️ Hecho en otro gimnasio · no se compara" (si se marcó en la pestaña Entrenamiento); **Ajustes para la semana N** plegados por rutina con la lista de `routineMods` (orden, ejercicios, series, reps, RIR).
- **Tendencia de consumo sin colores inventados**: se quitó el texto de abajo y la meta fija por grupo; el color sale solo si Joaquín define lo ideal para ESE cliente (botón "⚙ Definir lo ideal": por grupo "al menos / como mucho" N×/sem → `client.freqGoals` = {grupo: [">"|"<", n]}). Motivo: ej. jamón de pavo (embutido) y azúcar pueden estar en el plan de un cliente.
- Preanálisis: peso justo después de los números; agrega entrenos hechos en otro día y los de otro gimnasio.

## v1.66.2 (30-nov) — Escalas del check-in revisadas con Joaquín
- "Fuerza y rendimiento" usa la escala de la disposición: Muy baja · Baja · Normal · Alta · Muy alta (ideal Normal–Muy alta; pide "¿a qué lo asocias?" en Muy baja/Baja). Las respuestas antiguas (Muy malos…Muy buenos) se traducen al mostrarlas.
- Confirmado por Joaquín: DOMS sin dolor/molestias leves = verde, adolorido = amarillo, muy adolorido e incapacitante = rojo; dolor articular nada = verde, leve = amarillo (precaución); energía en las sesiones OK. "Sueño vs la semana anterior" queda NEUTRO (depende de cómo fue la anterior). El resto de `IDEAL` sigue siendo propuesta de Claude: revisar con él si pide cambios.

## v1.66.3 (30-nov) — Cada dato en un solo lugar (pedido de Joaquín: "falta que la app converse más consigo misma")
- **Cardio**: una sola fuente = Entrenamiento → Configuración (`c.cardio`: perWeek, minutes, days, type, desc). La fila de cardio de la tabla semanal (Timeline y Check-in) ahora usa eso: minutos por día, día sugerido sin cardio = "✗ sugerido" (rojo) o "sugerido" (futuro), total "N× · M min" vs objetivo "N× M min". Se quitó la columna Cardio de Etapas (`stage.cardio` ya no se edita).
- "vs sem. ant." con diferencia 0 sale gris "=" (antes "0" en rojo).
- **Datos y objetivos**: si el cliente tiene planes por etapa (`hasPlans`), ya no muestra calorías, macros ni la pauta por porciones (viven solo en Plan alimentación) ni el selector de etapa si hay etapas; quedan pasos, agua y sueño. `saveData` solo toca `pauta` si los campos existen.
- **Descanso entre series por defecto** (`c.rest`) se movió de Datos a Entrenamiento → Configuración (`restSet`).
- **Progreso**: se quitó el resumen por rutina repetido (está en Entrenamiento).

## v1.67.0 (30-nov) — Menos pestañas: Retroalimentación dentro de Check-in (decisiones de Joaquín)
- **Se eliminó la pestaña Retroalimentación**: todo quedó como sección 7 "Tu retro" del Check-in (`fbBlock`: videos enviados, respuesta del cliente, video recién grabado para subir, publicar al cliente). La ruta `#coach/c/{id}/feedback` y los avisos de alerts.js llevan a Check-in. Se graba con "● Grabar retro" de la cabecera; al terminar baja solo a "Tu retro" (`#fbsec`). Toda la sección 7 es `.coach-only` (no sale en el video).
- **Timeline semanal** = semana a semana (calendario, tendencia, tabla por semanas); la tabla día a día quedó solo en Check-in.
- **PDF del plan e indicaciones** pasaron a Plan alimentación (`planDocCard`, `planDoc` guarda `c.plan.pdfUrl/notes`). En Datos solo quedan las indicaciones para clientes de solo entrenamiento (su calculadora).
- **Pasos** se editan en Etapas: "Pasos diarios por defecto" (`c.steps`, `stStepsDef`) + columna por etapa. En Datos solo para clientes de solo entrenamiento (no tienen Etapas).

## v1.67.1 (30-nov) — Grabador: reiniciar, descartar y cuenta regresiva de 5 s
- Barra de grabación: **↺ Reiniciar** (confirma, borra lo grabado, capítulos y transcripción y parte de nuevo con la misma pantalla y cámara, sin volver a pedir permisos: nuevo `MediaRecorder` sobre `R.out`) y **🗑 Descartar** (confirma, corta todo y no guarda nada). Las confirmaciones salen encima del grabador (`body.rec-on .sheet-bg` z-index 500).
- Cuenta regresiva de **5 segundos** (1 s cada número; antes 3 × 0,8 s).
- Sin probar grabando (el entorno no tiene pantalla/cámara): revisado código y sintaxis.

## v1.67.2 (30-nov) — Acomodar la burbuja antes de grabar
- Después de elegir qué compartir, la grabación ya NO parte sola: la barra muestra "Acomoda tu cámara…" con Espejo, Cámara, 🗑 Cancelar y **● Empezar** (`waitStart` / `recGo`). Recién al tocar Empezar corre la cuenta regresiva de 5 s. Lo mismo al ↺ Reiniciar.

## v1.67.3 (30-nov) — Arreglo: la app no cargaba
- En v1.67.1–1.67.2 un comentario en `countdown()` (recorder.js) se tragó el cierre `});` → error de sintaxis y la app quedaba en "Cargando…". OJO: `node --check` NO detectó el error; verificar siempre cargando la app en Chrome headless (modo demo) antes de publicar.

## v1.67.4 (30-nov) — Retro más simple tras grabar
- Se quitó "Pasar a puntos clave" (a Joaquín le daba pega extra). La transcripción quedó plegada ("Transcripción automática… puede tener errores"): es el reconocimiento de voz de Chrome, se usa para los subtítulos y no es precisa. Subtítulos buenos y gratis: subir el video a YouTube como no listado (subtítulos automáticos de YouTube).
- El link que deja "Subir a mi Drive" se guarda en `LASTREC.link` y se vuelve a poner en "Link del video" aunque la página se refresque (antes se perdía). Flujo: grabar → Subir a mi Drive → Publicar al cliente.

## v1.67.5 (30-nov) — La grabación no se pierde al recargar
- La última grabación de retro se guarda en IndexedDB del navegador (`ima-rec`, clave `last`: cid, week, blob, secs, transcript, cues, marks, link) apenas termina (`recSave`), y se recupera al abrir el Check-in (`recRestore`). Se borra al publicar o al descartar. Probado en modo demo (recargar → vuelve el video y el link).
- Mientras grabas (recorder.js) o con una grabación libre sin mandar (`FREEREC`), Chrome pregunta antes de recargar/cerrar la pestaña.
- Subtítulos: los videos de Drive se ven en el reproductor propio (con `driveKey`), así que al publicar con la grabación recién hecha van los subtítulos de la transcripción de Chrome Calidad limitada. v1.67.6: parten APAGADOS; el cliente los prende con "CC" (se recuerda en LS `fbCC`="1").

## v1.67.7 (30-nov) — Duración escrita en el video grabado
- Chrome graba webm sin duración: el truco de v1.66 (saltar al final al cargar) en un video remoto grande de Drive (una retro de 310 MB) no terminaba en 15 s y podía trabar el inicio. Ahora `stopRecording` escribe la duración en el archivo con `js/vendor/fix-webm-duration.js` (MIT, `window.ysFixWebmDuration`) antes de guardarlo/subirlo (probado en Chrome headless: Infinity → 3 s). El truco de ui.js quedó solo para videos `blob:` locales.
- Las retros grabadas ANTES de esta versión siguen sin duración en el reproductor del cliente: se reproducen, pero la barra se va completando mientras avanza.
- Peso: a 3 Mbps son ≈ 22 MB por minuto (una retro larga pesó 310 MB): ojo con los 15 GB gratis de Drive.

## v1.67.8 (30-nov) — Ajustes del check-in de la semana correcta
- `ciTraining`: "Ajustes para la semana N" usa la semana siguiente a la del check-in que se mira (`weekInfo(c, w.last + 1)`), no `targetWeek` de hoy.

## v1.67.9 (30-nov) — Historial de ajustes, videos más livianos y borrado a las 4 semanas (decisiones de Joaquín)
- **Historial de ajustes por semana**: `saveRoutine` guarda `routine.changesHist = { S02: [lista], S03: [...] }` (lista ya filtrada con `routineMods`; antes de pisar los de otra semana los respalda). El check-in muestra los de la semana siguiente: si es la semana de `r.changes` usa `routineMods`, si no `changesHist`. Los ajustes hechos antes de v1.67.9 solo existen en `r.changes` (se respaldan al guardar la próxima vez).
- **Grabación a 2 Mbps** (antes 3): ≈ 15 MB por minuto; una retro de 15 min ≈ 225 MB.
- **Borrar retros de más de 4 semanas**: en Clientes sale un aviso amarillo "🗑 N videos de retro con más de 4 semanas" (`oldVidsCard`, usa `x.feedbacks` de loadCtx: `videoUrl` de Drive y `at` > 28 días) → "Borrar de Drive" (`vidPurge`, `deleteFromDrive` en recorder.js con permiso drive.file: solo archivos que subió la app). La retro queda en la app del cliente sin video (`videoUrl: ""`, `videoDeleted`). No es automático: necesita que él toque el botón (el permiso de Drive es desde su navegador).
- Joaquín: sus retros suelen durar ~15 min; quiere acortarlas guiándose con el preanálisis.

## v1.68.0 (1-dic) — Retro de un cliente semana 3: colores con RIR, alertas, kg por semana, video que sigue donde quedó
- **Tabla semana a semana, colores por serie contando el RIR** (`blockSetK` en data.js, usa `perfText`): 16×9 RIR 0 vs 16×8 RIR 1 = neutro (antes rojo). Unilaterales miran los dos lados (`rir2` nuevo en `routineBlock`; si el RIR de cada lado difiere se muestran ambos). "vs 1ª vez" también cuenta el RIR (`repsDelta`; el fallo no suma ni resta).
- **Regla confirmada por Joaquín:** si la serie 1 se mantiene y la 2 progresa (sin que ninguna baje) el ejercicio **progresó** (ya estaba así en `exProgress`, que usan resumen, check-in y preanálisis).
- **Alertas solo para el coach** (`setFlags` en data.js): círculo amarillo "?" junto a la serie (tocar = explicación en un aviso, `flagInfo`): (1) unilateral con el mismo peso y **3+ reps de diferencia** entre lados contando el RIR (ej. elevaciones laterales 6,8×10 | 6,8×13); (2) una serie con **más peso y más reps** (reps o reps+RIR) que la serie anterior (ej. 55×8 RIR 1 → 57,5×10): falta de foco, técnica distinta o sin calentar. 55×8 RIR 1 → 57,5×8 RIR 0 NO es alerta. El cliente no ve nada de esto.
- **Kg sugerido por semana** (`routine.wWeek`): al escribir un kg se guarda la semana destino (`RE.T`). Cuando la semana destino pasa a la siguiente y esa semana ya se usó (hizo la rutina esa semana o la semana ya pasó), `wWeekCheck` (coach.js) borra todos los kg sugeridos de la rutina y guarda (se puede deshacer). Rutinas antiguas sin `wWeek`: se asume la semana que se ajusta ahora. En la app del cliente, `newSession` ignora los kg si `wWeek` no es su semana.
- **Un "305" que apareció en un Jalón**: casi seguro era el kg de la **Pantorrilla en Prensa** (ejercicio n° 4 de la otra rutina). El campo con foco no se re-dibujaba (morphdom lo saltaba) y conservaba `data-k` de la otra rutina al cambiar de pestaña, así que al salir del campo se escribía en la rutina abierta. Arreglo: inputs de la tabla con `data-rid` + `wrongR(el)` en `setF/exF/gSets/exUni/exPair` (si es de otra rutina no se guarda y avisa); `paint` (app.js) ya no protege un campo con foco si ahora corresponde a otro dato (lo saca de foco).
- **"Tiene una duda sobre tu retro" falso** (`emptyAnswer` en util.js): si todas las palabras son del tipo "ninguna duda / todo bien / no / nada / gracias", no cuenta como duda (ni como "faltó algo"); "no entendí lo del jalón" o cualquier "?" sí cuenta. Si no queda nada, sale en gris "Vio tu retro: sin dudas".
- **Video de retro sigue donde quedó** (player.js `resumeSetup`): guarda el minuto en el celular (LS `fbPos-{cid}-{semana}`, cada 2 s, al pausar, al salir de la app/ocultar) y en `fbreplies/{semana}.pos` (cada 30 s y al salir, por si cambia de celular). Al volver a abrir: salta a ese minuto con "Sigues desde 3:12, donde quedaste · ↺ Ver desde el inicio". Al terminar vuelve a 0. Solo en el reproductor propio (archivos/Drive con `driveKey`), no en iframes de YouTube. Probado en modo demo.

## v1.68.1 (1-dic) — Encuesta de la retro con Sí / No (pedido de Joaquín)
- "¿Tienes alguna duda o consulta?" y "¿Sientes que me faltó mencionar algo?" ahora son **Sí / No** (obligatorias); el cuadro de texto aparece solo con "Sí" ("Escríbeme tu duda aquí" / "Cuéntame qué faltó") y si marca Sí tiene que escribir. Se guarda `dudaYN` / `faltoYN` ("si"/"no") en `fbreplies/{semana}`.
- Campana: `dudaYN`/`faltoYN` = "no" nunca avisa. Para respuestas antiguas sigue `emptyAnswer` (se le sumaron palabras tipo "estuvo muy completo", "todo bien explicado"). Tarjeta del coach: "Sin dudas" / "No sintió que faltara nada".

## v1.69.0 (1-dic) — Ideas de tracked.gg aprobadas por Joaquín (revisó todo su sitio y docs.tracked.gg)
- **Lesiones y limitaciones** (`client.limits` = [{id, title, notes, kind "ex"|"mus", target, mode "evitar"|"precaucion", status "activa"|"recuperacion"|"resuelta"}]; `limitsFor`, `exGroup` en data.js; `MUSCLES`/`GUESS`/`guessMuscle` se movieron a data.js). Panel → Entrenamiento: tarjeta "🩹 Lesiones y limitaciones" (antes de ② Ajustes) con dónde aparece cada una; en la tabla semana a semana etiqueta 🩹 en el ejercicio. Cliente: aviso bajo el ejercicio en la sesión (rojo evitar / amarillo precaución, con botón a reemplazos), insignia en "Ver rutina", Reemplazos SOS oculta los que caen en "evitar". Botón **"🩹 Me molestó"** en la sesión → `clients/{id}/pains/{id}` {exName, date, level leve/moderada/fuerte, note, seen}: campana (rojo si fuerte) y lista en la tarjeta con "Crear limitación" (prellenada) / "Visto".
- **Bloques sin duración fija** (`client.blocks` = [{from, to, at}]): tarjeta "Bloque N · desde la semana X" en Entrenamiento con "Ver resumen hasta hoy" y "Terminar bloque" (si esta semana aún no entrena, termina en la pasada). Resumen (`blockSummary`/`blockVerdict` en data.js): por rutina y ejercicio, primera semana del bloque con datos vs la última, contando el RIR, manda la serie 1. No cambia nada para el cliente.
- **¿Dónde entrenas hoy?** al tocar Empezar (`gymAsk` en train.js): "En otro lugar" → `session.otherGym = {name, keep: [], by: "cliente"}` desde el inicio.
- **Ritmo del peso por etapa** (`PHASE_RATE`, `stageRate`, `weightPace`, `paceTxt` en data.js): % del peso por semana esperado (de fábrica: déficit leve −0,5, moderado −0,75, agresivo/mini cut −1, mantención/recomposición/break 0, reversa +0,1, superávit +0,25), editable por etapa (columna "Ritmo del peso" en Etapas, `stage.rate`). Compara el promedio de 7 días (peso corregido) con los 7 anteriores; banda ±0,25 %. Se ve en Check-in (sección 1) y en Timeline (Peso promedio). No para solo entrenamiento.
- **Comparador de fotos con datos** (`photoData`): peso promedio de cada semana y lo que comió en promedio entre ambas (Progreso, Check-in y visor grande).
- **Nutrición**: en "Mi plan" del agregador, **"✓ Comí todo esto"** por comida (`planMealAll`: busca cada alimento en la base real; extras con sus macros; si no, aporte del grupo de intercambio marcado "(≈ del plan)"). **"Copiar todo lo que comí ayer"** en un día sin comida (`dayCopy`). **Suplementos** (`client.supps` [{id,name,dose,when}], editor en Plan alimentación; tarjeta con checks en el inicio → `day.supps`; en Check-in "Creatina 5/7 días").
- **Guías por servicio o cliente** (`library/guides[].who` "" | servicio | "clientes" + `ids`, `at` al poner el link): el cliente solo ve las suyas (`guideFor`), con "Nueva" y tarjeta en el inicio (LS `ima-guides-seen-{cid}`).
- **Testimonio a las 8 semanas** (una vez; "Ahora no" = 3 semanas): `settings/testimonial` {text, publish nombre/anonimo/no}. El coach lo ve arriba en Datos con "Copiar".
- **Registro del ciclo** (solo clientas `sex === "F"`, apagado por defecto, en Peso): `settings/cycle` {on, share, periods [{start, end}]}. Si comparte, el coach ve las fechas en Check-in (junto al ritmo del peso) y en Progreso. Sin predicciones.
- **Alerta de recuperación** (`recoveryFlags` en alerts.js, amarillo): <6 h en 3 de las últimas 4 noches, o 1 h menos que su promedio de las 4 semanas anteriores, o energía 1–2 en sus 3 últimos entrenamientos (de los últimos 10 días). `loadCtx` trae `days28` y `pains`.
- Arreglo: "¡Bienvenidoa" → "¡Bienvenida" en la bienvenida.
- Descartado por Joaquín: respuestas guardadas (punto 10), "ausente hasta" (12).
- **Pendiente de esta tanda**: Joacoach como cliente en la lista del panel con sus estadísticas, micronutrientes (USDA, solo coach), manual paso a paso con pantallazos (estilo docs.tracked.gg), rediseño visual (inspirado en Tracked: negro profundo, anillos, gráficos con degradado, cápsulas de cambio) y la lista de ideas 1–14 enviada el 1-dic (esperando su elección).

## v1.69.1 (1-dic) — Joacoach en la lista y micronutrientes (solo coach)
- **"Joacoach"** en la barra lateral del panel (grupo "Yo"): su propio registro (`clients/{uid}`) se abre como un cliente más (Timeline, Entrenamiento, Alimentación, Progreso…), título "Joacoach · tu registro". Sigue fuera de la tabla de clientes y de la campana.
- **Micronutrientes** (js/micros.js, USDA SR28, dominio público; npm `fda-nutrient-database` trae ABBREV.txt): 466 de los 661 alimentos de `REAL_FOODS` emparejados por nombre con su equivalente USDA, aceptados solo si los macros por 100 g se parecen (distancia ≤ 0,6) + correcciones a mano (scripts en /tmp, no en el repo: q.py con la traducción, match.py, over.py). KFC y preparaciones sin datos. `MICROS[nombre] = [fib, sug, sat, na, k, ca, fe, mg, zn, vc, vd, b12, fol, va, descUSDA]` por 100 g.
- Panel → Alimentación: "🧪 Micronutrientes · promedio por día" (plegado; `microCard`): promedio de los días con registro vs referencias de adulto según sexo (IOM/NIH; sodio máx. 2.000 mg OMS; grasa saturada como % de las kcal, máx. 10 %), con % de cobertura (kcal con datos). El cliente NO lo ve (decisión de Joaquín: por ahora solo él).
- Pendiente: si quiere micros para envasados, Open Food Facts trae sodio/azúcares/saturada/fibra en la etiqueta (habría que regenerar offchile.js con esas columnas).

## v1.70.0 (1-dic) — Más bonita (inspirada en tracked.gg) y manual paso a paso
- **Piel nueva** (bloque "v1.70 · Piel nueva" al final de app.css): fondo negro más profundo (#050506), tarjetas con leve degradado, borde translúcido y sombra, radio 18 px, cifras grandes más marcadas, botón principal con degradado y brillo, barra inferior tipo vidrio, sidebar del panel más oscura con resaltado rojo del cliente abierto.
- **Anillos** (`ring(p, inner, {size, stroke, color, over})` en ui.js; `--ring-track`): Calorías (al centro "te quedan" / "sobre la meta"), Agua (azul) y Pasos (verde) en el inicio; en Alimentación, anillo de calorías + barras de CHO/Lípidos/Proteína con "te quedan X g". Amarillo si se pasa >5 % de las kcal.
- **Gráficos con degradado**: `lineChart` acepta `area: true` (relleno con degradado bajo la serie). Peso del cliente (Progreso y Peso) y del coach (`weightCard`).
- `dpill(v, unit, {good, dec})` en ui.js: cápsula ▲/▼ verde/roja (para usar en tarjetas de cambio).
- **Panel**: avatar con iniciales y color estable (`avatar(c)`) en la tabla de clientes y en el encabezado de la ficha; tarjetas resumen con franja de color (`.kpi`).
- **Manual paso a paso** (js/manual.js, estilo docs.tracked.gg): `GUIDES` por sección (inicio, comida, plan, entreno, sesión, peso, agua, sueño, progreso, check-in) con pantallazo (icons/manual/*.webp, 585×1140), intro, pasos numerados y tips. Botón "?" en el encabezado de cada pantalla (`helpBtn` dentro de `head()`, en el inicio junto a la campana y en la sesión) y en Más → "Cómo usar IMA". Pantallazos: `scripts/manual-shots.py` (modo demo en localhost:8765).
- "Lo que tienes que hacer hoy" y el detalle de series del panel ya no usan "@": "8 reps · RIR 2" / "al fallo".
- Pendiente visual (si Joaquín aprueba de la lista del 1-dic): pantalla "Hoy" del coach, pestaña "Resumen" con tarjetas por cliente, comparador de fotos con cortina, calendario de constancia.

## v1.72.0 (1-dic) — Segunda tanda de tracked.gg (Joaquín aprobó 1–14 salvo lo indicado)
**Panel del coach**
- **Hoy** (ruta `#coach`, nueva portada; la tabla de clientes pasó a `#coach/clientes` y el botón de clientes de ejemplo está ahí): saludo, todos los pendientes rojos/amarillos de todos los clientes agrupados por cliente (`hoyItems`/`hoyView`), "Empezar por lo primero". Al tocar uno se abre donde se resuelve con barra fija **"Hoy N/M · Listo · siguiente →"** (`HOYQ`, `hoyBar`, `hoyNext`, `hoyExit`). Contador en la barra lateral.
- **Ayer** (punto 9, dentro de Hoy, `ayerCard`): una línea por cliente con acceso: kcal vs meta (color ±5/10 %), entrenamiento, pasos, sueño y peso del día anterior. No crea pendientes.
- **Pestaña "Resumen"** (primera; `summaryView`). OJO: la ruta `resumen` ahora es este Resumen y el Timeline pasó a `timeline`. Tarjetas: Peso (promedio 7 días, cápsula vs semana anterior, mini gráfico 6 semanas con degradado, ritmo de la etapa) · Semana N hasta hoy (entrenos, días con comida, kcal y proteína promedio vs meta, pasos, sueño) · Último check-in (respondido o no, foco, barreras) · Entrenamiento (bloque, limitaciones, molestias, alertas de recuperación) · Etapa (metas) · Tus notas (`c.notes`, se guarda al salir del campo) + Próximo pago.
- **Pausar asesoría** (`c.paused = {since, note}`; botón en Resumen): la campana solo muestra "En pausa" (gris), no aparece en Hoy, al cliente no se le pide check-in (app y push en reminders.mjs) y ve una tarjeta "Asesoría en pausa". "Retomar" lo quita.
- **Pliegues cutáneos y % de grasa** (Progreso, `skinCard`): Jackson-Pollock 7 o 3 pliegues (3: hombre pecho/abdominal/muslo, mujer tríceps/suprailíaco/muslo) + Siri; necesita `birth` y `sex`. `clients/{id}/skinfolds/{fecha}` {method, sites, sum, bd, bf, weight}. Tabla con suma, % grasa (cápsulas vs anterior), masa grasa y magra; botón "Usar X % en el cálculo de requerimientos" (`c.bodyFat`, fórmula Katch). Solo el coach.
- **Comparador con cortina** en el visor grande de fotos (`PV.mode = "wipe"`, `wipeHtml`): foto A encima de B, se desliza.
- **Progreso de un ejercicio** (punto 7, opción A aprobada): 1RM estimado con **Brzycki + RIR** (`e1rmB`: kg × 36 / (37 − (reps + RIR)); fallo/sin RIR = 0; se descartan series con reps + RIR > 12 y las de otro gimnasio), mejor serie de cada sesión de la MISMA rutina (`exTrend`). Gráfico `exTrendHtml` (ui.js): 1RM de hoy, cambio desde la 1ª vez, mejor (línea punteada), últimas sesiones. Botón 📈 en la sesión del cliente y junto a cada ejercicio de la tabla semana a semana del coach. (`e1rm` de util.js es Epley y se sigue usando en otros lados.)
**App del cliente**
- **Copiar una comida a hoy** (menú ⋯ de la comida mirando otro día) y **alimentos recurrentes** ("🔁 Lo como todos los días" al tocar un alimento): `settings/recurring.items` [{id, meal, it, from}]; desde el día siguiente aparece sugerido en esa comida con "Comí" / "Hoy no" (`day.recDone[id]`) y ✕ para dejar de sugerirlo. No suma hasta confirmar.
- **Botones de agua propios** (`settings/water.btns`, 1–4 cantidades, "✎ Mis envases" en Agua; se usan en inicio, Comida y Agua).
- **Recordatorio de pesaje a su hora habitual**: al pesarse hoy se guarda `day.weightT`; con 4+ pesajes en 21 días la hora del recordatorio pasa a la mediana (redondeada a 5 min) salvo que la haya puesto a mano (`reminders.weight.manual`); Ajustes dice "A tu hora habitual de pesaje".
- **Calendario del mes** en Entreno (`monthTrainCard`): días entrenados (rojo), otro gimnasio (claro), navegación por meses.
- **Sesión que se cierra sola** a las 4 h si tiene series anotadas (`autoClose` en train.js; al abrir Entreno o el inicio): `status: "fin", autoClosed: true`, aviso al cliente.
- **Check-in con borrador** en el celular (LS `ima-ci-draft-{cid}-{semana}`, se borra al enviar) y **push extra** el día siguiente al fin de la semana si falta el check-in (`chk2-` en reminders.mjs).
- **Fotos cada semana (en el check-in) y medidas cada 4 semanas**: pendiente "Toca medirte" la última semana de cada bloque de 4 — solo cuando se active `MEASURES_SOON = false` (las medidas siguen en "Próximamente" hasta que Joaquín grabe los videos).

## v1.72.1 (1-dic) — Cortina con fotos del mismo tamaño (pedido de Joaquín)
- En "Cortina" las dos fotos llenan el mismo marco (`object-fit: cover`), centradas, y el marco toma la proporción de la foto de la izquierda (semana A), así no se corta.
- **Ajustar semana N**: muestra esa foto transparente encima de la otra; se arrastra para moverla y se agranda/achica con el control "Tamaño" o la rueda del mouse (50–200 %). El ajuste queda guardado en la foto (`photos/{id}.adj = {s, x, y}`, x/y en % del marco) y se aplica cada vez que se compara en cortina. "Restablecer" lo quita. (`wipeHtml`, `wipeBind`, `pvAdj*` en coach.js.)

## v1.72.2 (1-dic) — Arreglo: tema claro
- La piel de v1.70 definía los colores oscuros con `:root, [data-theme="dark"]` al final de app.css: como `:root` y `[data-theme="light"]` pesan lo mismo, ganaba el oscuro y el tema claro quedaba con fondo negro y textos negros. Ahora es `:root:not([data-theme="light"]), [data-theme="dark"]`. OJO al agregar variables de color: definirlas también para `[data-theme="light"]`.

## v1.72.3 (1-dic) — Tarjeta de racha rediseñada (pedido de Joaquín: "no es estética")
- `streakCard` (client.js) → `.streakc`: cuadro naranjo-rojo con el número de días y 🔥, título "Racha de N días", 7 barritas de la semana en curso (llenas = días hechos; punteada amarilla = hoy sin registrar), texto "X días para otra semana completa" / "Anota lo de hoy para no cortarla", "mejor: N" o "¡tu mejor racha!". Toca → Comida. El estado sin racha sigue como antes (`.streak.off`).

## v1.72.4 (1-dic) — Inicio mejor repartido (pedido de Joaquín)
- Anillos de Calorías, Agua y Pasos del mismo tamaño (96 px) y centrados; Agua dice "3.4 litros" al centro y "meta 2.8 L" debajo; Pasos "14.192 pasos" al centro y "meta 10.000 · 142 %" debajo.
- Macros (`.mactile`/`.mst`): tres filas que llenan la tarjeta (CHO, Lípidos, Proteína con "336/300 g" y ✓) y barras más gruesas.
- Racha con colores más suaves (menos saturación y brillo).
- Fecha bajo la tira de días ("Martes 1 de dic · Semana 3") en blanco y seminegrita.

## v1.72.5 (1-dic) — Inicio más compacto y racha con cualquier registro
- Anillos de Calorías, Agua y Pasos a 86 px con un ícono arriba del número (llama, gota, pasos); Agua y Pasos quedan a la misma altura: los dos tienen fila de botones abajo (Pasos: "＋ Anotar pasos" / "✎ 142 % de tu meta", abre el mismo registro de pasos). Macros más chicos y centrados.
- **Racha** (`streakOf(days, today, trained)` + `anyLog`): ahora cuenta un día si tiene CUALQUIER registro: comida, peso, agua, pasos, sueño, cardio, digestión (deposiciones) o un entrenamiento terminado. Antes solo contaba días con comida anotada (por eso a Joaquín le marcaba 9 si un día solo anotó otra cosa). Sigue contando desde `appStart` del cliente.

## v1.73.0 (2-dic) — Siluetas de guía en Fotos (pedido de Joaquín)
- En Progreso → Fotos, cada casilla vacía muestra la silueta de la toma (Frente, Espalda, Perfil, Pose = doble bíceps) con un ＋ rojo; "Extra" dice "📷 Libre". Con foto subida, la casilla muestra la foto y un ＋ chico para agregar otra.
- Siluetas en js/silhouettes.js (SVG con `currentColor`, detalles con `--surf`); la clienta (`sex === "F"`) ve una figura de mujer (pelo, cintura, cadera).
- Botón "📐 Cómo tomar tus fotos" (`photoGuide`): las 4 siluetas grandes con su indicación (`PHOTO_TIPS`) + consejos para comparar (mismo lugar/luz/hora, cámara a la altura del ombligo a ~2 m, temporizador, ropa parecida, sin meter la guata).
- Idea a futuro (no hecha): cámara dentro de la app con la silueta encima para encuadrar igual cada semana (getUserMedia).

## v1.73.3 (2-dic) — iPhone "todo gigante" en el entrenamiento y última vez de ejercicios repetidos (reporte de un cliente)
- **iPhone**: un cliente con iPhone decía que durante el entrenamiento (al terminar la rutina, cambiar de ejercicio…) "las letras se ponían muy grandes" y no podía seguir, y tenía que entrar desde el navegador. Causa: Safari de iPhone hace **zoom automático al tocar un campo con letra menor a 16 px** (casi todos los cuadros de texto de la app son de 14 px: nota de la serie, comentario de la sesión, "Me molestó", comentario de la encuesta al terminar…) y en la app instalada el zoom queda pegado. Arreglo: en index.html, solo en iPhone/iPad, el viewport suma `maximum-scale=1` (en iPhone el zoom con los dedos sigue funcionando) y clase `ios` en `<html>`; además `text-size-adjust: 100%` (que no agrande las letras al girar el celular). Sin probar en un iPhone real (aquí no hay Safari): confirmar con un cliente que use iPhone.
- **Última vez de un ejercicio repetido en la misma rutina**: `lastEx` comparaba por id O por nombre, así que si un ejercicio estaba dos veces en la rutina (ej. Press banca pesado y Press banca liviano) los dos mostraban la serie del primero. Ahora busca primero por id y por nombre solo si ese ejercicio anterior no corresponde a otro ejercicio de la sesión de hoy (probado con datos de prueba). "Ver rutina" pasa los ejercicios de la rutina para lo mismo.
- Lo de "pesos de otros días" que reportó un cliente antes del 30-nov era el comportamiento antiguo (la última vez en cualquier rutina), corregido en v1.65.2/v1.66.1. Si sigue pasando, revisar en el panel la versión de su app (📱 en la ficha, pasando el mouse): un iPhone puede quedar con una versión vieja si no cierra la app.

## v1.73.2 (2-dic) — Siluetas solo con contorno punteado (pedido de Joaquín)
- Las de v1.73.1 le parecieron peores (relleno gris, desproporcionadas, poses poco claras). Ahora: **sin relleno, solo el borde en línea punteada**, y proporciones antropométricas (cabeza 1/7,5 de la altura, entrepierna al 47 % desde el suelo, rodilla al 28 %, codo al 63 %, muñeca al 48 %; hombros ≈ 26 % de la altura en hombre); brazos y piernas separados para que el contorno se lea.
- Las figuras se arman rellenas en scripts/siluetas/figuras.mjs y trazar.py saca su contorno como una sola línea suave (js/sil-paths.js, ~37 KB, en el caché del sw). En "Abdominales y muslo" se dibuja aparte el contorno de la cabeza (los brazos la tapan). Las de espalda llevan columna y omóplatos punteados más tenues.
- Para ajustar una figura: editar los puntos/medidas en figuras.mjs (objeto `P` por sexo, `POSES`) y volver a generar.

## v1.73.1 (2-dic) — Pose libre con varias fotos y siluetas rehechas (pedido de Joaquín)
- A Joaquín no le gustaron las siluetas de v1.73.0 ("medias cuadradas" y desproporcionadas): se rehicieron con curvas (músculos con bulto, cintura y cadera) y proporciones reales (piernas = mitad del cuerpo, codo en el ombligo, muñeca en la entrepierna).
- **"Pose" y "Extra" se juntaron en "Pose libre"** (`PHOTO_TYPES` ahora tiene 4). Se pueden subir varias fotos a la vez (`photoUp` acepta `multiple`); la casilla muestra la última con el número de fotos y debajo sale la fila "Pose libre · N fotos" con ＋. `progPhotos(lista)` en data.js filtra las fotos de progreso y lee las antiguas `kind: "extra"` como `pose` (se usa en client.js y coach.js).
- En la guía "Cómo tomar tus fotos", la Pose libre trae 4 ideas con dibujo: doble bíceps de frente, dorsales de frente, doble bíceps de espalda, abdominales y muslo.
- En el comparador (cliente y coach) la Pose libre muestra la última foto de cada semana.

## v1.78.4 (4-dic) — Protección de datos de los clientes
- Joaquín pidió asegurar que lo del 4-dic no le pase a ningún cliente. Las reglas de Firestore ya impiden que un cliente escriba su ficha (`clients/{cid}` solo la escribe el coach), así que el riesgo es del lado del coach y de los documentos que se leen y se vuelven a escribir.
- **Bloqueo en db.js** (`fire.failed`, `guarded`, `risky`, `blocked`): si un documento no se pudo leer (ni servidor ni copia local), queda marcado; mientras tanto se bloquean las escrituras que reemplazan (merge=false o con listas) en `clients/{id}` (la ficha), `clients/{id}/routines|settings`, `library/*`, `access/*` y `users/*`. Toast: "Sin conexión: este cambio no se guardó para no borrar datos" (evento `ima-blocked`, en app.js). Días, sesiones, fotos, etc. siguen guardándose sin señal (la app es offline-first).
- `db.exists` / `db.getServer` / `db.listServer`: lecturas solo del servidor (lanzan error sin conexión).
- **Respaldo** (backup.js): botón "🛟 Respaldo" en la barra del panel y aviso en Hoy cada 7 días. Descarga `IMA-respaldo-AAAA-MM-DD.json` con library, access, users y cada cliente (ficha + subcolecciones: routines, settings, days, sessions, checkins, feedbacks, fbreplies, sretros, pains, photos, measures, skinfolds, exnotes, prenotes, foods, transcripts, videos, audios). Recuperar: elegir archivo → cliente → "su ficha como estaba" y/o "los registros que ya no están" → escribir su nombre. Probado en demo (respaldo, daño simulado y recuperación).
- Firestore gratis no guarda historial: el respaldo semanal descargado es la única copia externa.

## v1.78.3 (4-dic) — Error grave: la ficha propia de Joaquín se sobrescribía + reparación
- Causa real de "Semana 1 desde el vie 4-dic", todos los días en DESCANSO y la racha corta: `enterClient` (el coach entra a su registro como cliente) hacía `db.get("clients/{uid}")` y, si daba `null`, creaba una ficha nueva con `db.set` (merge): `startDate` = hoy, `schedule: {}`, metas por defecto, y además se volvían a escribir el plan de ejemplo (`menus`, `pauta`, `pautaLeg`) y las metas del 16-nov. Pero `db.get` también devuelve `null` cuando NO PUEDE LEER (sin señal / sesión recién iniciada sin caché, como pasó el 4-dic al tener que volver a entrar). Probablemente ese mismo borrado de datos del celular explica la sesión cerrada.
- Arreglo: `db.exists(path)` (`getDocFromServer`; sin conexión lanza error) — la ficha solo se crea si el servidor confirma que no existe; si no puede leer, avisa "No se pudo abrir tu registro" y no escribe nada.
- Reparación única (`fix1204`, en `enterClient`) si `startDate === "2026-12-04"` y `schedule` vacío: `schedule` según qué rutina hizo cada día de la semana en las sesiones de los últimos 21 días; `startDate` = lunes de la semana de su primera sesión; `weekKey` recalculado para las sesiones desde el 30-nov. NO se pudo recuperar: su etapa (`phase`), agua/sueño/pasos meta y su plan de alimentación propio si lo había editado (quedó el plan de ejemplo). Firestore (plan gratis) no guarda historial.

## v1.78.2 (4-dic) — La racha ya no se corta al cambiar la fecha de inicio
- Joaquín vio su racha en 5 (mejor 6) con "Semana 1" el viernes 4-dic: `streakCard` leía los días solo desde `appStart` (inicio del servicio / empieza a usar la app), pero los entrenos de toda la historia; al mover su inicio, los registros anteriores dejaron de contar y solo quedaban los días con entreno (lun–jue + hoy = 5; la semana anterior lun–sáb = 6).
- Ahora la racha lee los últimos 400 días sin importar la fecha de inicio (lo registrado es real; "Empezar de cero" igual borra los días).

## v1.78.1 (4-dic) — La sesión ya no se cierra sola en la app instalada
- Joaquín: en el celular, con la app instalada, le pedía correo y clave a cada rato. Causa probable: la casilla "Mantener sesión iniciada" desmarcada usaba `browserSessionPersistence` (sesión guardada solo mientras la app está abierta; el celular cierra las apps instaladas seguido), y como la app recordaba la casilla desmarcada (`LS keep = "0"`), quedaba así en cada login.
- Se quitó la casilla: `db.signIn(email, pass)` ya no llama a `setPersistence`, así que se usa siempre lo de `initializeAuth` (IndexedDB y, de respaldo, localStorage). En `onAuth`, si el celular tenía `keep = "0"`, pasa la sesión actual a `indexedDBLocalPersistence` y deja `keep = "1"` (quien está dentro no tiene que volver a entrar para que se arregle).
- Si vuelve a pasar con la casilla ya eliminada, revisar: si es iPhone (iOS puede borrar los datos de apps web), si abre IMA desde un enlace (abre el navegador, que tiene otra sesión) o si toca "Cerrar sesión" sin querer.

## v1.78.0 (4-dic) — Pesos por gimnasio, audios con duración en WhatsApp y premio de la racha (pedidos de Joaquín)
- **Gimnasios** (entrena en Príncipe de Gales, Los Dominicos, Melipilla…): al tocar Empezar, "¿Dónde entrenas hoy?" (`gymAsk(sessions)` en train.js) muestra "En mi gimnasio de siempre" (con nombre opcional: `clients/{id}/settings/gyms.home`, se edita ahí mismo con ✎; la sesión guarda `s.gym`), la lista de **otros gimnasios donde ha entrenado** (`gymList` en data.js: nombre, última vez y n° de entrenamientos, del más reciente) y "＋ En otro gimnasio" (pide gimnasio y sede; si escribe uno que ya existe sin tildes/mayúsculas iguales usa la escritura anterior; si escribe el de siempre, cuenta como el de siempre).
- **Última vez por gimnasio** (`lastEx`, `gymKey` en data.js): en una sesión de otro gimnasio con nombre, la referencia es lo que hizo en ESE gimnasio: primero la misma rutina ahí, si no el mismo ejercicio ahí en otra rutina ("Última vez en Melipilla (3 sep, otra rutina)"). Si nunca entrenó ahí, sigue como antes (la última vez en el de siempre). `prevFor` lleva `gym` y `otherR`. En el resumen, esos ejercicios se comparan con la vez anterior en ese gimnasio ("🏋️ vs 3 sep en Melipilla"); si es la primera vez ahí: "Primera vez en X: no se compara". Para el coach nada cambia: otro gimnasio sigue sin contar para el progreso, récords ni preanálisis (`exCounts`).
- **Audios a WhatsApp**: MediaRecorder graba m4a fragmentado / webm sin duración en el archivo → en WhatsApp salía "de 1 segundo" y no se podía adelantar. Ahora al detener la grabación se pasa a **MP3** (`toMp3`, ~4 s para 3 min en escritorio; el botón dice "Preparando el audio…"), se guarda así en el panel (`mp3: true`) y se comparte como .mp3 (`audio/mpeg`). Los audios antiguos se convierten al tocar Enviar; si el celular pierde el permiso de compartir por la espera, avisa "Audio listo ✓ Toca … otra vez". Probado en Chrome headless (grabación m4a → MP3 con duración correcta). La velocidad 1,5x/2x de WhatsApp es solo para sus notas de voz propias: con archivos no se puede.
- **Premio de la racha**: al tocar la tarjeta de racha (antes iba a Comida) se abre "Tu racha" (`streakInfo` en client.js): días, mejor racha, qué cuenta como registro y "🎁 Premio a la constancia: 90 días seguidos registrando = evaluación antropométrica gratis con Joacoach" con barra de avance y botón "Anotar lo de hoy". El mensaje no está siempre a la vista (pedido de Joaquín). Cada 90 días seguidos (90, 180…; `PRIZE_N`) se anota en `clients/{id}/settings/prize90 = { wins: [{ id: inicioRacha-bloque, date, n, done }] }` y sale una celebración con confeti (`prizeParty`). Coach: pendiente amarillo "🎁 Llegó a 90 días de racha…: coordina su evaluación" (alerts.js, `loadCtx` lee `prize`) y tarjeta "🎁 Premio de la racha" en Datos con "Marcar entregada" (`przDone`). OJO: quien vive fuera de Chile no puede recibir la evaluación a domicilio.

## v1.77.0 (4-dic) — Calendarios de hábitos, metas plegables, decimales con coma y "Ver como cliente" en Hoy
- **Calendario del mes de hábitos** (`habitCal(key, cell, legend)` en client.js, con ‹ › por mes en `HCAL`), para todos los servicios: **Pasos** (vista nueva `#pasos`: anotar, promedios 7/30 días, días en meta y calendario con los pasos de cada día), **Agua** (calendario al final de `#agua`, con los litros) y **Digestión** (vista nueva `#digestion`: deposiciones del día, molestias, resumen de la semana y calendario con 💩 de tamaño según 1 / 2 / 3+ veces; punto rojo = molestias). Color por desviación de la meta (`devCol`): verde ±5 %, azul sobre +5 %, amarillo −5 a −15 %, rojo bajo −15 %. En el inicio la tarjeta de Pasos abre `#pasos` (el botón sigue anotando) y "Digestión · ver ›" abre `#digestion`.
- Metas de la semana en el inicio: desplegable "🎯 Haz clic para ver aquí tus metas de la semana N" (`details.goalsc`).
- **Decimales con coma (iPhone)**: un cliente no podía poner decimales en el entrenamiento: en iPhone en español el teclado decimal trae "," y un `type="number"` la rechaza (queda vacío). Todos los campos `inputmode="decimal"` del cliente pasaron a `type="text"`; ui.js cambia la coma por punto en captura antes de cualquier acción y `num()` también acepta coma.
- **Hoy (coach)**: fila "👁 Ver como cliente:" con un botón por cliente activo, y 👁 en cada tarjeta de pendientes.

## v1.76.3 (4-dic) — Metas redactadas como metas
- Cada meta semanal tiene la **pregunta** del check-in (`q`) y la **meta redactada** como la ve el cliente (`obj`, ej. "Desayunar antes de empezar a trabajar 3 de 7 días de la semana"). El inicio del cliente muestra solo la meta redactada; en el check-in sale "Tu meta: …" bajo la pregunta. `goalTarget` lee el número desde la meta (acepta "3 de 7", "4 de los 7", "5 días", "4 noches", "diarios" y números en palabras: "una vez", "un día").

## v1.76.2 (4-dic) — Tu guion en el preanálisis
- En el preanálisis de cada semana, arriba: "📝 Tu guion" (`clients/{id}/prenotes/{SNN}.text`, acciones `scrEdit`/`scrSave`): texto propio de Joaquín para decir en la retro. Como está dentro de `.pre`, sale en el guion a la derecha al grabar (no en el video).

## v1.76.0 (3-dic) — Check-in de solo nutrición = formulario de Google de Joaquín, con metas semanales editables (pedido de Joaquín)
- Joaquín eligió: los clientes de **solo nutrición** (`service === "nutricion"`, `isNutCi`) usan como check-in su formulario de Google → `CHECKIN_NUT` en data.js (`ciFormFor(c)` elige el formulario). Los de 1 a 1 y solo entrenamiento siguen con `CHECKIN`.
- Secciones: Tus metas de la semana (metas + energía 1–5 + qué meta costó más) · Peso y medidas (peso promedio automático desde los pesajes de la app, o la pregunta si no hay; cintura) · Alimentación (adherencia 1–10, comidas fuera del plan, hambre y saciedad 1–10, antojos, distribución, ajustes, porcionar, fácil, difícil; días registrados automático) · Tendencia de consumo (sus 14 grupos, días 0–7) · Hidratación (color de orina 1–8 con colores) · Actividad física · Sueño, bienestar y digestión (+ resumen automático del sueño) · Ciclo menstrual (solo `sex === "F"`) · Síntomas (lista completa del formulario) · Cierre. Claves con prefijo `n…`; el check-in guarda `form: "nut"`, `metasDef` (copia de las metas de esa semana) y `pesoApp`.
- Tipos nuevos de pregunta: `{ sc: n, lo, hi }` (escala 1..n con etiquetas), `{ d8 }` (0–7), `{ urine }` (1–8). En el panel se muestran con la escala completa y verde/amarillo/rojo según `IDEAL` (claves `n…`).
- **Metas semanales**: `client.ciGoals = { S03: [{ id, q, obj, type }] }`, type `dias` (0–7) / `veces` (0–3 o más) / `num` / `texto`. Se editan en el panel → Check-in → tarjeta "🎯 Metas semanales" (solo coach), con pestañas semana que se revisa / semana siguiente, ▲▼, ✕, "Copiar las de la semana anterior"; se guardan solas (se escribe el mapa completo de `ciGoals`, porque el modo demo no mezcla mapas anidados). `goalTarget` saca el número del objetivo ("4 días", "5 de 7", "al menos 1 vez", "diarios") para pintar el resultado (`goalColor`); si no lo encuentra, avisa en el editor.
- El cliente ve sus metas en el inicio ("🎯 Tus metas de la semana N") y en el check-in (con "Objetivo: …"). Panel: bloque "Metas de la semana" con lo que respondió vs objetivo, `ciKey` propio (meta que más costó, difícil, fácil, orgullo, mejorar, dudas, necesita) y preanálisis con las metas, adherencia, conformidad, estrés, sueño y síntomas.
- Probado en modo demo (cliente de nutrición llenando el check-in y coach revisándolo y editando metas) sin errores.

## v1.74.0 (3-dic) — Solo nutrición: rutinas propias rehechas, Mis alimentos y racha nueva (pedidos de Joaquín)
- **Racha**: el estado sin racha ya no usa la tarjeta antigua (`.streak.off`): sale la tarjeta nueva `.streakc` con 0 ("Empieza tu racha" / "Empieza una racha nueva", mejor racha). La racha ya no depende de `home_kcal`: sale en los 3 servicios.
- **Comida**: se quitó la pestaña "🎤 Por voz" (voice.js sigue, solo se usa `medidaInfo`); se quitó la tarjeta de agua (está en el inicio); "📋 Ver mi plan de alimentación" pasó arriba, bajo los macros (`.planbtn`, solo si el servicio tiene plan o guía de macros).
- **Crear → "Mis alimentos"** (`FS.cmode = "mine"` / `"edit"`): lista los alimentos propios (creados, escaneados, suplementos y preparaciones caseras; `mineList`) para corregirlos (`editFoodHtml`, `mineSave`) o borrarlos (`mineDel`). Al guardar, si ese alimento ya está anotado en los últimos 30 días (`it.fid === id`), pregunta si corregir también esos registros. Si tiene código de barras, actualiza `barcodes/`. OJO: `confirmBox` cierra la hoja de Agregar alimento → después se reabre con `openFoodSheet()` (leer los campos ANTES del confirm).
- Lo de "Plan del 17/11 con progresión de hábitos 6 semanas…" que se ve en Mi plan es el texto de **indicaciones del plan** de la ficha (Plan alimentación → "PDF e indicaciones del plan"): se borra desde el panel, no es código.
- **Rutinas propias (solo nutrición)** → js/ownroutine.js (reemplaza el editor viejo de train.js): sin biblioteca ni tips del coach. Editor a pantalla completa: nombre, días, ejercicios con ▲▼ para ordenar. Cada ejercicio: grupo muscular (`e.cat`: pecho, espalda, hombro, biceps, triceps, cuadriceps, isquios, gluteo, aductores, pantorrilla, core, antebrazo — `MG`), nombre (chips con ejercicios típicos y variantes por grupo, `EX_SUGG`, guiados por el Menú de ejercicios de Joaquín; o escrito a mano), unilateral (`e.uni`, en la sesión anota Izq/Der) y alternado (`e.alt`, badge en la sesión), series, rango de reps (`sets[].reps` "6-8") y cercanía al fallo (`sets[].rir` 3/2/1/0/F), tips propios (`e.notes`) y foto de la máquina (va a `exnotes/{exId}.photos`, la misma "Configuración" que ve al entrenar).
- **Revisión de la semana** (`reviewWeek` + `reviewHtml`, en el editor y en "Mis rutinas"): verde/amarillo para días por semana, cada grupo 2–3×/semana (obligatorios: pecho, espalda, hombro, bíceps, tríceps, cuádriceps, isquios, glúteo; los demás solo si se usan), mismo grupo dos días seguidos, 2–4 series por grupo por rutina, reps entre 4 y 12, ejercicios sin grupo.
- **Guía "📘 Cómo diseñar tu entrenamiento"** (`guideHtml`, acción `ownGuide`): los puntos de Joaquín (días mínimos, 2–3×/semana, no dos días seguidos, prioridades primero, 2–4 series, 4–12 reps y rango acotado, estandarizar técnica/orden/tempo, cercanía al fallo y qué es el fallo, registrar pesos).
- Sesión con `train_self`: se ven los objetivos de cada serie (aunque `train_targets` esté apagado), sin botón Reemplazos SOS; si no hay tips: "agrégalos editando tu rutina".
- Idea de Joaquín a futuro (no hecha): **programas básicos** (foco glúteo, foco brazos…) para vender dentro de la app, más baratos para quienes tienen plan nutricional.
- Probado en modo demo (Chrome headless con rutas de Playwright, sin servidor): racha, comida, crear/editar alimento con corrección de registros, editor de rutina, revisión semanal, sesión unilateral y guía, sin errores.

## v1.75.0 (3-dic) — Huevo en su propio grupo y editor del plan con desplegable por grupo
- **Bug del huevo**: en la base de intercambio (`js/intercambio.js`) "Huevo entero" estaba en **Carnes magras**, así que el editor lo sumaba como carne magra (11 g P y 2 g L por porción) y no con el aporte del huevo. Los planes pasados desde PDF tenían "Huevos"/"Huevo" también como Carnes magras. Ahora "Huevo entero" va en el grupo **Huevo** (`GROUPS.Huevo` = 75 kcal · C 0,5 · L 5 · P 6 por unidad). Clara de huevo y huevo de codorniz siguen en carnes magras.
- Motivo: con los huevos como carne magra, cada opción de un plan daba unos 9 g más de proteína y 7 g menos de grasa que la meta. Con el huevo bien contado calza.
- **Aviso en el editor** si hay huevos contados como carne magra (`eggsAsMeat`, `EGG_RE`: huevo/huevos/huevo entero/duro/cocido/revuelto) con botón **"Pasar huevos al grupo Huevo"** (`meEggFix`): cambia el grupo de esos ítems y mueve en la pauta las porciones de Carnes magras → Huevo según lo más repetido entre las opciones de ese día (normal y legumbres por separado). Se guarda solo y tiene Deshacer. Al 3-dic también había huevos como carne magra en varios planes: no se tocaron (revisar con Joaquín: sus PDF pueden haber contado el huevo como carne magra a propósito).
- **Editor del plan (fila de alimento)**: ahora **Grupo primero** (incluye "— Extra (sin grupo)") y después **Alimento como desplegable** con los alimentos de ese grupo (`foodCell`, `groupFoods`; muestra gramos y medida de 1 porción) + "✎ Escribir otro alimento…" (texto libre, `FREE_ROW`). Si el nombre del plan no está en la base sale como "X (del plan)". **Porciones siempre editables** cuando hay grupo de intercambio (antes quedaban bloqueadas si el alimento no traía porción de la base, ej. al elegir el grupo a mano); si no hay gramos por porción, al escribir gramos y porciones se deduce `gp`. Al agregar alimento se enfoca el grupo.

## Ideas de tracked.gg por servicio (2-dic, esperando que Joaquín elija)
Propuestas en el chat del 1-2 dic. OJO: "récords personales" ya existe (v1.64) y hambre/energía ya están en el check-in semanal (preguntas `hambre`, `saciedad`, `enerSes`, `enerFuera`).
- **Solo entrenamiento:** (1) registro rápido de macros: solo el total del día (kcal y proteína) para quienes anotan en MyFitnessPal/FatSecret, y que igual alimente la mantención real; (2) chequeo antes de entrenar (sueño, energía, molestia) con aviso al coach y sugerencia de bajar carga; (4) sugerencia de descarga para el coach si varios ejercicios se estancan o el RIR baja con la misma carga.
- **Solo nutrición:** (1) progresión automática en sus propias rutinas (si completa todas las series en el tope de reps, sube la carga la próxima vez); (3) aviso de ajuste para el coach si el peso lleva 2 semanas fuera del ritmo esperado, con sugerencia de kcal (él decide).
- Recomendación dada: registro rápido de macros + progresión automática.

## Estado al 28-nov-2026
- **Hecho:** datos para transferir llenos en Biblioteca.
- "Cambios sin guardar" en las rutinas: resuelto en v1.39.0 (ya no existe el aviso; todo se guarda solo).

PENDIENTE:
00. (30-nov, revisar con Joaquín) **Mensaje de pasos poco motivante**: `stepsMsg(st, goal)` en client.js (sale al guardar pasos) solo mira lo que falta para la meta del día → a la 1:00 con 2.000 pasos dice "75 minutos caminando". Joaquín quiere algo más amigable: proponer otra caminata para llegar al menos a X %, y/o mirar la semana completa (si la semana va sobre la meta, no es terrible, pero igual sumar un poco). Propuesta conversada: considerar la hora (de noche no pedir caminar), promedio de la semana primero, caminatas de máx. 15–20 min con meta intermedia, y lo mismo en el push de pasos (reminders.mjs). Faltan sus definiciones: máximo de minutos, hora de corte, promedio vs total semanal.
0. ~~Llenar "Valor de cada pago ($)" en Datos de cada cliente~~ (hecho, Joaquín 27-dic). Ideas por decidir: hábitos asignados (Joaquín no está seguro: no quiere recargar la app) y aviso cuando el peso no va donde dice la etapa (sin cambiar el plan solo).
1. Verificar en el celular la primera semana de rotación: "Próximo" / "Sugerido" / "Opcional" y que el check-in del domingo 29 sea la semana 1.
2. Un cliente: revisar los avisos de su plan (porciones distintas a la pauta). Su día con legumbres queda descartado por ahora (Joaquín, 27-dic: "creo que no voy a crear su día con legumbres").

## Última vez que abrió la app (v1.43.0, 25-nov-2026)
- Al abrir la app (y cada vez que vuelve a ella, máx. 1 vez cada 3 min) el cliente guarda `clients/{id}/settings/presence` = `{ at, ver, ua }` (hora en ms, versión de la app, iPhone/Android). Solo clientes reales: no el coach, ni "Mi registro", ni "Ver como cliente". Sin señal queda en cola con la hora real. No requiere cambiar las reglas (`settings` ya es escribible por el cliente).
- `loadCtx` lo trae como `x.presence`. Panel: en la tabla de clientes, bajo "✓ con acceso", sale "📱 hoy 12:46 / ayer 20:10 / lun 23-nov 09:15 / 12-nov (hace 13 días)" en verde (hoy/ayer), amarillo (2–3 días) o rojo (4+). Pasando el mouse se ve celular y versión. También arriba de la ficha de cada cliente.
- Helpers `lastOpenTxt` / `lastOpenCls` en util.js. Solo hay datos desde que cada cliente actualiza a la v1.43.

## v1.79.0 (4-dic) — Base de alimentos ampliada
- **Envasados:** 5.076 → 8.392 productos de Open Food Facts (se suman los de código de barras chileno 780… aunque no estén marcados "Chile"). Cada fila trae además fibra, azúcares, grasa saturada y sodio de la etiqueta (columnas 8–11).
- **Naturales:** +397 alimentos del USDA traducidos (cortes de vacuno/cerdo/cordero cocidos, pollo y pescados cocidos, mariscos, legumbres cocidas y en conserva, frutos secos, quesos, lácteos, cereales y panes, frutas, verduras cocidas, condimentos, salsas, dulces y bebidas), con grupo de intercambio, porción y medida casera. Van al final de `REAL_FOODS` (los ids anteriores no cambian).
- **Micronutrientes (coach):** 466 → 895 alimentos con micros del USDA; además los envasados aportan fibra, azúcares, saturada y sodio (`OFFM` en `microCard`, por `fid` "cl-código").
- Proceso y scripts en `scripts/base-alimentos/LEEME.md` (sección 3). Jumbo no se raspó (no accesible y tablas como foto).


## v1.80.0 (5-dic) — Orden de los ejercicios, calendario con el detalle del día, preparación y fotos en grande (pedidos de Joaquín)
- Motivo: su press de pecho salió mucho peor haciendo remo antes (la semana anterior fue al revés) y no podía revisar lo que hizo la semana pasada.
- **Orden real**: cada ejercicio de la sesión guarda `at` (hora de la primera serie anotada; `stamp` en train.js; "Reiniciar" lo borra). `orderInfo(s)` → `{changed, seq, moved}`. Al terminar se guarda `session.orderChanged` y `survey.orden` automático (la pregunta "¿Pudiste seguir el orden?" solo sale si no se sabe el orden: sesiones viejas). Sesiones anteriores a v1.80 no tienen orden.
- **Sesión siguiente de la misma rutina**: tarjeta morada arriba "La última vez (fecha) cambiaste el orden: 1. … 2. …" (`lastOrderCard`, solo antes de empezar) y en cada ejercicio, si va en otro lugar que la última vez: "La última vez lo hiciste en 1° lugar, después de X · hoy va en 2°" (`orderNote`, usa `realPos`).
- **Calendario del mes (Entreno)**: tocar un día entrenado abre su resumen (`calDay`; si entrenó dos veces, elige cuál). El resumen ahora muestra todo lo anotado: Fuerza/Energía/DOMS/General, molestia, comentario de la sesión (arriba), orden si cambió, preparación y la **nota de cada serie** (`.snote`).
- **Encuesta al terminar**: bloque "Antes de entrenar" (3 toques): ¿comiste lo que te tocaba? (lo que tocaba / menos / más / no comí) · ¿cuánto antes? (<15 min, 15–30, 30 min–1 h, 1–2 h, 2–3 h, >3 h, en ayunas) · agua antes de entrenar ese día (<500 ml, 500 ml–1 L, 1–1,5 L, ≥1,5 L) → `survey.preComida/preHora/preAgua`.
- **Preparación para la sesión** (`readiness`): agua y pasos del día anterior vs sus metas (≥95 % verde, 80–95 amarillo, <80 rojo), sueño de esa noche vs `c.sleep` (≥ meta−0,5 h verde, ≥ meta−1,5 h amarillo) y las 3 respuestas. Lo ideal propuesto (Joaquín puede cambiarlo en `PRE_*` de sessinfo.js): comer 30 min–3 h antes = verde; <30 min o >3 h = amarillo; en ayunas = rojo; agua antes ≥500 ml = verde, <500 = amarillo. Nota en % (verde 1 · amarillo 0,5 · rojo 0, solo lo que tiene dato). Además muestra, solo como dato, lo anotado en la app antes de la hora de inicio (la hora `t` de los ítems es cuándo se anotó, no cuándo se comió). Lo ve el cliente en el resumen y el coach en Entrenamiento (pill "Preparación N %", respuestas como pills y detalle plegado). En Check-in → Entrenamiento sale "🔀 Cambió el orden: A → B".
- **Fotos en grande**: `zoomImg` en ui.js; toda `img[data-zoom]` abre a pantalla completa (toque = acercar 2,5x donde tocaste, ✕ o Esc cierra). Las fotos de configuración (Tips de ejecución) y las de la máquina (rutinas propias) ya no se borran al tocarlas: tienen su ✕. Las fotos nuevas se guardan a 1280 px (antes 700). Foto de progreso del cliente también ampliable.
- Probado en el demo (Playwright): orden cambiado, encuesta, resumen, aviso en la sesión siguiente, calendario → resumen, foto en grande y panel del coach, sin errores.

## v1.80.1 (5-dic) — Ajustes de Joaquín a la 1.80.0
- **"¿Qué tan preparado llegó?" (y su %) es SOLO para el coach** (Entrenamiento del panel). Se quitó del resumen del cliente. El cliente sigue respondiendo las 3 preguntas de antes de entrenar.
- **Orden: ya no se detecta solo** (se quitó `ex.at`/`stamp`). Vuelve la pregunta "¿Pudiste seguir el orden de la rutina tal cual?"; si responde **No**, aparece la lista en el orden planificado (solo los ejercicios con series anotadas) con ▲▼ para dejarla como la hizo de verdad → `survey.realOrder` = índices de `s.exercises` (`ordEditor`, `ordBase`, acción `ordMv` en train.js). `execOrder` (sessinfo.js) usa eso: Sí = planificado, No = `realOrder`, sin respuesta = null. Los avisos de la sesión siguiente (`lastOrderCard`, `orderNote`: "la última vez lo hiciste en 2° lugar… en tu rutina va 1°") y el "🔀 Cambió el orden" del resumen y del panel salen de esa respuesta.

## v1.80.2 (5-dic) — Preparación casera: ingredientes fáciles de elegir
- Joaquín (Android): el campo del ingrediente salía diminuto, el de gramos enorme, y no podía elegir el alimento (el `<datalist>` en Android aparece como sugerencias del teclado).
- Se quitó el `<datalist>`: buscador propio (`prepQ`) que muestra hasta 8 alimentos bajo el ingrediente (con kcal y macros por 100 g); al tocar uno (`prepPick`) queda elegido, sale "✓ kcal · C · L · P por 100 g" y el cursor salta a los gramos. Fila en grilla: ingrediente ancho · gramos 74 px · ✕ (`.prep-ing`, `.prep-row`, `.prep-sug` en app.css).

## v1.81.0 (5-dic) — Foto de la etiqueta y medida casera en preparaciones
- **Crear → Producto con etiqueta:** botón "📷 Sacar foto a la tabla nutricional". Lee la foto en el mismo celular (Tesseract.js, sin servidor ni costo; la 1ª vez descarga ~10 MB) y llena kcal, CHO, lípidos, proteína y porción. Si la etiqueta trae columna por porción y cuadra con la de 100 g, copia la de porción tal cual; si no, la de 100 g. Avisa si las kcal no cuadran con los macros. Los campos llenados quedan marcados en amarillo y el cliente revisa antes de crear.
- **Crear → Preparación casera:** cada ingrediente tiene selector de unidad: gramos, su medida casera (de la base) o su porción (productos creados/escaneados), igual que al registrar. Muestra "= X g" y guarda en `ings` los gramos reales más `u`/`q`.


## v1.81.1 (5-dic) — Criterios del % de preparación (panel del coach)
- En Entrenamiento del panel, la pill "Preparación N % ▾" es un botón (`readyOpen` en coach.js): abre el detalle de la sesión y el desplegable "¿Cómo se calcula el %?" (`critHtml` en sessinfo.js). Muestra: cuánto vale cada punto (verde 1 · amarillo 0,5 · rojo 0, solo los que tienen dato), el cálculo de esa sesión (ej. "2 al punto, 0 a medias, 1 lejos, 3 sin dato → 2 de 3 = 67 %"), los cortes del color del % (verde ≥85, amarillo 60–84, rojo <60) y los criterios de cada factor, armados desde PRE_FOOD/PRE_MEAL/PRE_WATER (si se cambian ahí, el desplegable se actualiza solo).

## v1.81.2 (5-dic) — Check-ins que "no llegaron"
- Revisado en la base (5-dic, desde el Chrome de Joaquín): un check-in SÍ estaba enviado, pero su semana nueva parte el sábado y el panel lo muestra como "semana 2 sin responder". Otros clientes no tenían NINGÚN check-in en el servidor, aunque sus días y sesiones sí sincronizan.
- Arreglos (client.js): (1) **envío confirmado**: `ciSave` guarda un respaldo `ima-ci-out-<cid>-<semana>` en el celular, escribe y espera `db.whenSynced()` (máx. 12 s); solo con confirmación dice "Check-in enviado ✓" y borra el borrador; sin señal avisa que se enviará solo. `ciOutbox()` (al abrir la app, una vez) reenvía los respaldos que no están en el servidor (`db.exists`, solo servidor). (2) **Check-in atrasado**: ruta `#checkin/S01` (`weekByKey`, `CIW` = semana elegida); `ciMissing` busca hasta 3 semanas anteriores sin check-in (desde que parte en la app) y las muestra como tarjeta "Te faltó el check-in de la semana N · Llenarlo ›" en el check-in (también en el de solo nutrición) y como pendiente amarillo en el inicio (solo la más reciente; no para clientes con formulario de Google). Si hay borrador de esa semana en el celular, se carga y la tarjeta dice "lo tienes a medio llenar".

## v1.81.3 (5-dic) — Check-in a medias (en vez de pedir semanas atrasadas)
- Joaquín ya no quiere pedir check-ins de semanas anteriores: se quitaron la tarjeta "Te faltó el check-in de la semana N" y su pendiente (`ciMissing` queda sin uso; la ruta `#checkin/Sxx` sigue existiendo pero nada la enlaza).
- Nuevo: si el cliente empezó el check-in de la semana y no lo envió (borrador con al menos una respuesta, `ciDraftHas`), en el inicio sale el pendiente rojo "Dejaste tu check-in a medias: termínalo y envíalo" (aunque ya no esté en su ventana de días), una notificación única "Tu check-in quedó a medias", y al abrirlo un aviso "Lo dejaste a medias…" con lo que alcanzó a responder. Se mantiene el envío confirmado y el reenvío automático de v1.81.2.

## v1.81.4 (5-dic) — El check-in no enviado sigue pendiente hasta que se abre el siguiente
- `ciTarget(c)` (client.js): si hay check-in abierto → ese; si no, el último cuya ventana ya pasó (para semanas desde que parte en la app). Si no lo mandó, el inicio muestra "Tienes pendiente el check-in de la semana N" (rojo, va a `#checkin/Sxx` o `#checkin`) durante toda la semana siguiente; cuando se abre el nuevo, solo aparece el nuevo ("Completa tu check-in semanal"). "A medias" usa la misma semana. La notificación única de "Completa…" solo sale para el abierto; la de "a medias" para cualquiera.

## v1.81.5 (5-dic) — Clientes archivados visibles
- Antes los archivados no aparecían en ningún lado. Ahora el menú lateral del panel tiene al final (antes de Biblioteca) un grupo plegado "Archivados (N)" con cada uno (punto vacío); su ficha muestra arriba "Cliente archivado… · Reactivar", y en Datos el botón cambia a "Reactivar cliente". Reactivar (`unarchive`) pone `archived:false` y, si tiene correo, `access/<correo>` = { ok:true, cid } (recupera el acceso). Siguen fuera de Hoy, Clientes y alertas.

## v1.82.0 (5-dic) — "Antes de enviar: revisa tu semana" (check-in) y datos que no cuentan
- Motivo: días con muy pocas kcal porque se olvidó anotar, agua registrada a medias y sueño sin registrar.
- **Cliente (client.js `ciRevItems`/`ciRevHtml`)**: arriba del check-in (si aún no lo envía), por cada día de la semana ya pasado (desde que parte en la app): comida sin registro o < 60 % de su meta de kcal · agua sin registro o < 50 % de la meta · sin pasos · sin sueño · día de cardio sugerido sin cardio. Botones: completar (comida → registro de ese día; sueño → Sueño de ese día; agua/pasos/cardio → se pregunta la cantidad y se guarda ahí mismo), "está bien así" (comida, agua con algo anotado; cardio = "No lo hice") y "No me acuerdo". Respuestas en `day.rev = {food, water, steps, sleep, cardio}` con "ok"/"no" (+ `foodOk:true` si confirma la comida); "Cambiar" las borra. Al enviar con datos sin revisar pide confirmación. El borrador del check-in se guarda antes de salir a completar.
- **Coach**: `revNo/revOk/foodCounts/REV_GROUP` en data.js. Lo marcado "no" sale tachado con "no cuenta" y se excluye de los promedios: tabla "La semana en números" (Check-in y Timeline), macros del día a día (badge "no cuenta en el promedio"; "confirmado" si dijo que comió eso), resumen del cliente, gráficos del Timeline (`dayVal`), comparación de semanas y mantención real (`maintEstimate`). Lo confirmado "ok" lleva un ✓ pequeño.

## v1.83.0 (5-dic) — Sueño no registrado: el check-in explica y pregunta
- Criterio: noches con sueño registrado en lo que va de la semana (desde que parte en la app) < la mitad (`sleepReg`, `sleepLow` en client.js). Entonces, en la sección del sueño del check-in (completa y solo nutrición) sale un recuadro morado "Esta semana no registraste tu sueño" / "…solo N de M noches", por qué importa (energía, rendimiento, recuperación, hambre y antojos, peso) y cómo registrarlo (<30 s al despertar), y las preguntas `SLEEP_Q` (data.js): horas por noche, calidad, hora aproximada de dormir y de despertar, despertares nocturnos, sensación al despertar (en femenino si es mujer: cansada/descansada) y qué lo afectó. En ese caso la revisión de la semana no pregunta el sueño día por día. Se guarda `slReg` = "n/de".
- Coach (ciAnswers): bloque "Sueño de la semana (lo contó en el check-in · registró n/de noches en la app)" con las respuestas.

## v1.84.0 (5-dic) — "¡Buenos días! ¿Cómo dormiste?"
- `askSleep()` (client.js): la primera vez que el cliente abre el inicio en el día, entre las 6:00 y las 15:00, si no ha registrado el sueño de hoy (y tiene el módulo de sueño, ya hizo el onboarding y ya partió en la app): pantalla casi completa (`.gm-ov`) con "¡Buenos días, <nombre>!" (o "¡Hola" desde las 12), "Antes que nada, ¿cómo dormiste?", botón "😴 Registrar mi sueño" (lleva a Sueño de hoy) y "Más tarde". Una vez al día (`gmsleep:<cid>:<fecha>`). Va antes de los pasos/resumen de ayer: con "Más tarde" sigue con eso; si va a registrar, eso sale al volver al inicio.

## v1.85.0 (5-dic) — Editar un entrenamiento ya terminado
- En el resumen de la sesión (cliente, no en la vista previa del coach): botón "✏️ Editar entrenamiento" (`sessEdit`, train.js). Reabre la misma sesión en la pantalla de registro (`EDIT` = id) sin cambiar su fecha ni su estado "fin": cabecera con "Editando · <fecha>" y "Guardar cambios" (`editDone`) en vez del reloj y "Terminar"; la flecha atrás también guarda. Al guardar: `editedAt`, vuelve al resumen; si la sesión no tenía encuesta (ej. se cerró sola por batería) lleva a la encuesta. Coach: badge "✏️ Editado <fecha>" en la tarjeta de la sesión (Entrenamiento).

## 5-dic (datos, sin versión nueva) — Paso de rotación a días fijos con rutinas SOS
- Receta usada: rutinas nuevas con días fijos, las anteriores renombradas "… (SOS)" al final del orden, `rotation.on:false`, `schedule` nuevo y la semana en curso congelada con `weekSched.S0N`.
- Ojo: una sesión SOS hecha en un día fijo no marca ese día como hecho (weekPlan cuenta por rutina; solo en semanas especiales cuenta por fecha). Cambió en v1.86.0.

## v1.86.0 (5-dic) — Las rutinas SOS cuentan como entrenado
- `weekPlan` (data.js): una rutina es SOS si su nombre dice "SOS" (o `r.sos`). Una sesión SOS terminada ocupa un día del calendario de esa semana (el mismo día; si no, el último pendiente anterior; si no, el primero pendiente) y queda "hecho" con su nombre y badge "SOS". Si la semana usó SOS, la meta pasa a ser 2 (o lo hecho, si fueron 3+, máx. los días del plan); los días que ya no hacen falta quedan `libre` ("No hace falta (SOS)", atenuados, no cuentan como atrasados pero se pueden hacer). Vale para todos los clientes con rutinas SOS.

## v1.87.0 (5-dic) — Primer día en la app = el día que entra por primera vez
- Cliente con `appFromFirstOpen: true` (se pone a mano): `appStart` = `firstOpen` y, mientras no entre, "9999-12-31" (nada cuenta como no llenado; el panel muestra "Aún no entra a la app: su primer día en la app será el día que entre"). Al abrir la app, `markOpen` (app.js) guarda una sola vez `settings/presence.first` (y LS `firstOpen:<cid>`); la app del cliente usa ese día al tiro. Cuando el coach carga sus avisos (`loadCtx`, alerts.js), pasa `presence.first` a `appFrom`/`firstOpen` del cliente y apaga `appFromFirstOpen`. Las semanas siguen numeradas desde `startDate`.

## v1.88.0 (6-dic) — Biblioteca ordenada por grupo muscular y reemplazos elegidos por el coach
- Datos (6-dic, desde el Chrome de Joaquín): respaldo en `library/exercises_backup_2026-12-06`. A los 114 ejercicios se les asignó grupo muscular (no tenían) y la lista quedó ordenada por grupo (orden de `MUSCLES`) y nombre. **Tempo no es un ejercicio aparte** (Joaquín): "Pantorrilla Tempo 330 Prensa TG" → "Pantorrilla Prensa TG", "…Tempo 330 Parado" → "Pantorrilla Parado", "Pantorrilla Prensa Horizontal Tempo 330" se unió a "Pantorrilla Prensa Horizontal" y otra → "Pantorrilla"; en esas rutinas quedó `tempo: "3-3-0"`. Se agregaron a la biblioteca 5 ejercicios de rutinas que no estaban y se enlazó `libId` en 85 ejercicios de rutinas que no lo tenían. Los nombres los corrige Joaquín a mano (aún hay repetidos con otro nombre).
- Biblioteca (coach.js): columna "Reemplazos" → hoja con todos los ejercicios del mismo grupo muscular para marcar cuáles sirven (`subs` = [ids] en el ítem; opción "marcar también al revés", activada por defecto). Renombrar un ejercicio en la biblioteca corrige el nombre en las rutinas de todos los clientes (`libRename`, por `libId` o nombre anterior). Cambiar el grupo refresca la tabla.
- Cliente (train.js `sosOptions`): "Reemplazo SOS" muestra solo los reemplazos de la biblioteca (`subs` del ejercicio, por `libId` —ahora la sesión copia `libId`— o por nombre) más los de su rutina (`alts`), con "Última vez" si ya lo usó. Se quitaron "Otro ejercicio" (texto libre) y "Reemplazos que ya usaste". Sin opciones: aviso de que el coach aún no dejó reemplazos.

## v1.88.1 (6-dic) — Puré instantáneo y néctar Andina en la base de intercambio
- `js/intercambio.js`: + "Puré de papas instantáneo (polvo)" (Cereales, 40 g de polvo = 1 porción; ½ caja chica de 93 g) y "Néctar Andina del Valle damasco" (Azúcar, 104 ml = 1 porción = ½ vaso). La etiqueta del néctar (Jumbo): 20 kcal · 4,8 g CHO · 4,7 g azúcares por 100 ml (lleva azúcar + sucralosa: NO es "sin azúcar añadida"). El "Néctar promedio" de la base asume el doble (50 ml = 1 porción).
- Para registrar, el puré Maggi ya está en `offchile.js` (8445291263673: 340 kcal · C 75 · L 1,1 · P 7,6 por 100 g de polvo).

## Plan de alimentación con día de entrenamiento y día de descanso (6-dic, datos, sin versión)
- Estructura usada: `plans["<etapa>"].menus` (y `menus` general) con 3 opciones: día de entrenamiento, día de descanso (`noTime`) y día con legumbres (`leg`), más una comida libre "Durante el día" (`free`). Las notas de ingreso y las preferencias van en `notes` de la ficha, no aquí.

## v1.89.0 (6-dic) — Colores por grupo muscular en la biblioteca
- `MUSCLE_COLORS` (data.js). En Biblioteca → Base de ejercicios cada grupo tiene su encabezado en su color (fondo suave, línea y punto) y cada fila una franja de ese color a la izquierda; el selector de grupo toma el borde del color. Ojo: la clase de la fila es `libmr` (la clase `mgr` ya existía para otra grilla y desarmaba la tabla).

## v1.89.1 (6-dic) — Metas de la etapa como UNA fórmula a la vista (pedido de Joaquín: "son muchos números y no está claro")
- Plan alimentación → "Metas de <etapa>" (`targetsCard`, `tgState`, acción `meTg` en menus.js) reemplaza las tarjetas balanceadas + la calculadora + el aviso `pautaWarn`. Son 5 pasos en fila: **1 Mantención** (kcal; por defecto `c.kcalMaint`, se puede cambiar solo para la etapa → `calc.maint`) → **2 % de la etapa** ↔ **kcal** (se sincronizan; `calc.pct`) → **3 Proteína** g/kg ↔ g → **4 Grasa** g/kg ↔ g → **5 Carbohidratos = lo que queda** ((kcal − P×4 − G×9) ÷ 4, solo lectura). Cada fila muestra su cuenta. Lo escrito ES la meta (`targets`, se guarda solo). Se quitaron el "compensador", "Usar el cálculo" y "Usar los macros de la pauta".
- Debajo: tabla **Metas vs pauta día normal / pauta día con legumbres** (verde/rojo con la diferencia; kcal ±5 %, macros ±10 %) y un solo aviso: "La pauta no calza: ajusta las porciones de la pauta. Las metas no cambian". Regla de Joaquín: **la pauta se ajusta a las metas, no al revés.**
- Planes viejos sin `calc.pct`: el % se deduce de metas ÷ mantención (ej. 2400 / 2530 = −5,1 %).

## v1.90.0 (7-dic) — Las grabaciones ya no se pierden (Joaquín perdió 2 retros, la última de una semana 2)
- **Descarga automática**: al tocar ■ Terminar, recorder.js (`stopRecording` → `saveFile`) descarga el .webm al computador (carpeta Descargas) con nombre legible: "Retro {cliente} semana N AAAA-MM-DD HH.MM", "Video {cliente} …" o "Video {ejercicio} …" (`startRecording({ name })`, puesto desde coach.js en recStart, recFree y exVidRec). Sigue igual el flujo de subir a Drive / publicar.
- **Respaldo en vivo**: mientras graba, cada trozo de 1 s se guarda en IndexedDB `ima-rec-live` (store `c`, claves `{sid}|000001`… y `{sid}|meta` {name, at, beat}); latido cada 10 s (también en pausa). Se borra al terminar, reiniciar o descartar. Al abrir la app (`checkLostRecordings`, 4 s después de cargar) si hay una grabación sin latido hace > 30 s (pestaña recargada, app actualizada, Chrome cerrado, PC apagado) pregunta "Encontré una grabación que no alcanzó a guardarse… ¿La descargo?" → descarga "(recuperada)"; si no, ofrece borrarla o la vuelve a ofrecer la próxima vez. El archivo recuperado no trae la duración escrita (se reproduce igual).
- **No se actualiza la app mientras graba** (app.js `registerSW`): con `body.rec-on` el aviso "Nueva versión disponible" espera, el botón Actualizar avisa "Termina la grabación primero" y `controllerchange` no recarga.
- Sin probar grabando de verdad (el entorno no tiene pantalla/cámara): revisado código y sintaxis.

## v1.90.1 (7-dic) — Publicar la retro sin subir el video ya no borra la grabación
- Causa de la pérdida de la última retro: tocó "Publicar al cliente" sin "Subir a mi Drive"; `fbSave` publicó sin video y borró la copia guardada (`recPut(null)`). Ahora, si hay grabación de esa semana y el link está vacío, pregunta antes ("Publicar sin video" / Cancelar), y la copia del navegador solo se borra si se publicó CON link. Además desde v1.90.0 el video ya se descarga solo al terminar.

## v1.90.2 (7-dic) — La sesión se volvió a cerrar sola en el Android de Joaquín
- Pista: la pantalla de login sí tenía su correo recordado (localStorage `lastEmail` intacto), pero la sesión de Firebase no estaba. La sesión vivía primero en IndexedDB; si IndexedDB no abre a tiempo al iniciar la app, Firebase pasa a la siguiente persistencia (vacía) y muestra el login.
- Cambio (db.js `init`): `initializeAuth` con `[browserLocalPersistence, indexedDBLocalPersistence]` (localStorage primero). Firebase migra sola la sesión existente desde IndexedDB: nadie tiene que volver a entrar. El arreglo de `keep = "0"` ahora pasa a `browserLocalPersistence`.
- Diagnóstico: `onAuth` guarda LS `authUid`; si llega `null` sin haber tocado "Cerrar sesión" (`signOut` borra `authUid` antes), anota LS `lostSess` {at, ver, standalone, ua}. Al volver a entrar el coach, `onUser` lo guarda en `users/{uid}.lostSessions.{timestamp}` (los clientes no tienen permiso de escribir `users`, así que en ellos queda solo en el celular). Si vuelve a pasar, mirar ese campo en Firestore.
- Otras causas posibles a descartar con él: cambiar la contraseña ("Olvidé mi contraseña" cierra la sesión en todos los aparatos) o borrar datos/caché de Chrome en el celular.

## v1.91.0 (7-dic) — Hoy con última conexión y check-in, biblioteca por grupo y etapas por fecha (pedidos de Joaquín)
- **Hoy (coach)**: cada cliente muestra a la derecha `cMeta(c, x)` (coach.js): "📱 hoy 12:46" (última vez que abrió la app, `presence.at`, con `lastOpenTxt`/`lastOpenCls`: verde hoy/ayer, amarillo 2–3 días, rojo 4+) y "📋 <día de check-in>". Va en cada fila de "Ayer" y en cada tarjeta de pendientes. Cuando hoy es su día de check-in (`ciIsToday`: `checkinDay` = día de la semana de hoy) el día se pinta amarillo ("📋 Check-in HOY") y arriba de Hoy sale la franja "Hoy es día de check-in de: …" (`ciTodayCard`, chips que llevan a su pestaña Check-in; sin pausados ni ejemplos). En la tabla de Clientes la columna Check-in también se pinta ese día.
- **Biblioteca**: se agrega un ejercicio desde el encabezado de su grupo muscular ("＋ Agregar a Pecho"…): pide el nombre (`promptBox`), avisa si ya existe uno con el mismo nombre (sin tildes ni mayúsculas) y lo crea con ese grupo. Ahora se ven todos los grupos de `MUSCLES`, aunque tengan 0. Se quitó el botón "＋ Ejercicio" del final.
- **Etapas por fecha**: tarjeta "Nueva etapa" (`stNewCard`, estado `STN`) con etapa + Desde + Hasta; muestra antes cómo quedará (fechas, semanas, si se ajustó a semanas completas y qué etapas reemplaza). En la tabla, la columna "Desde · hasta" tiene las dos fechas editables (`stDate`) y ✕ para quitar la etapa (`stDel`). Todo pasa por `stSetRange(phase, nf, nt, drop)`, que pisa esas semanas y conserva pasos, ritmo y nota de la etapa. **El dato sigue guardado en semanas** (`from`/`to`): una fecha cae en la semana del cliente que la contiene (`wkOf`), así que la etapa abarca semanas completas que parten el día de su `startDate`. El calendario quedó solo para ver (`stPaint`/`stBrush` quedan sin uso). Sin `startDate` pide definirla primero.
- Probado en la copia demo (/tmp/demoapp): agregar etapa, cambiar fechas (la nota se conserva), agregar ejercicio en Pecho, franja de check-in de hoy; sin errores en consola.

## v1.91.1 (7-dic)
- Biblioteca: el botón del encabezado de cada grupo dice solo "＋ Agregar" (el grupo ya se entiende por el encabezado; queda en el `title`).

## v1.91.2 (7-dic)
- Biblioteca: se quitó la columna "Grupo muscular" (el grupo ya lo dice el encabezado). Solo los ejercicios de "Sin grupo" muestran, bajo el nombre, un selector "Asignar grupo…".

## v1.91.3 (7-dic)
- Biblioteca: se quitó la columna "Link del video" (Joaquín subirá videos que se verán directo en la app; el campo `video` de cada ejercicio se conserva y la columna Video ✓ sigue). La columna Ejercicio quedó más ancha (mín. 320 px) para leer el nombre completo.

## v1.92.0 (7-dic) — Deshacer para CUALQUIER acción del panel
- Joaquín borró un ejercicio sin querer y no pudo volver atrás: el ↶ Deshacer solo existía en los editores de rutina y plan. Ahora hay un **historial general** (undo.js): `ui.js` tiene `beforeActs` (corre antes de cada acción) además de `afterActs`. Durante una acción en `#coach` (rol coach), `db.set`/`db.del` quedan envueltos: antes de escribir un documento se guarda su "foto" (`raw.get`), una vez por documento y por acción. Al terminar la acción, si tocó algo, se apila en `HIST` (máx. 60).
- ↶ Deshacer (botón flotante y Ctrl+Z) deshace lo **más reciente** entre el editor abierto (entradas `UNDO` con `at`) y el historial general: vuelve a escribir cada documento como estaba (`set` con merge=false) o lo borra si no existía; ↷ Rehacer igual al revés (`HREDO`). Muestra un aviso "Deshecho: eliminar ejercicio" (`LBL`, por defecto "último cambio") y redibuja.
- Mientras se toma la foto, la escritura espera un momento: `db.get`/`db.list` de ese documento (o su colección) esperan a que quede escrito (`PW`), para que la pantalla no muestre datos viejos.
- No graba el guardado automático de los editores (no es una acción) ni nada de la app del cliente. Ojo: deshacer una acción vieja reescribe esos documentos tal como estaban; si el cliente los cambió entremedio, eso se pierde.
- Probado en demo: borrar ejercicio → deshacer/rehacer/Ctrl+Z; quitar etapa → deshacer.

## v1.93.0 (8-dic) — Revisar cambios de nombre en las rutinas
- Renombrar en la Biblioteca corrige el nombre en las rutinas de TODOS los clientes (`libRename`, por `libId` o por el nombre anterior), y Joaquín cambió ejercicios de clientes sin darse cuenta. Nuevo botón en Biblioteca **"🔍 Revisar cambios de nombre en rutinas"** (`renRev` → `renScan`/`renShow`): para cada ejercicio de cada rutina busca la última sesión de ESA rutina que lo tenga (`exId`, sin extras; si fue reemplazo SOS usa `replacedFrom`) y, si el nombre de entonces no calza con el actual, lo lista por cliente: rutina · antes (fecha en que se entrenó) → ahora.
- **↩ Volver a "…"** (`renBack`) deja ese ejercicio de esa rutina con el nombre anterior y le quita el `libId` (vuelve a tomar los datos del ejercicio de la biblioteca con ese nombre, si existe). Se puede deshacer con ↶.
- Límite: si el ejercicio nunca se ha entrenado en esa rutina, no hay cómo saber cómo se llamaba antes y no aparece.

## v1.94.0 (8-dic) — La biblioteca se arma desde las rutinas, filtro "En uso" y posibles repetidos
Pedido de Joaquín: no armar una base enorme de variantes, sino nombrar los ejercicios al diseñar la rutina de cada cliente (y sus reemplazos), que entren solos a la biblioteca, detectar nombres casi iguales ("Press de pecho en máquina" / "Press de pecho máquina") y ver cuáles están en uso para grabarles video y tips primero.
- **Al guardar una rutina** (`saveRoutine` → `libSyncRoutine`): cada ejercicio y cada reemplazo (`alts`) que no esté en la biblioteca (mismo nombre sin tildes ni mayúsculas, `nkEx`) se agrega con su grupo (los reemplazos toman el del ejercicio principal; si no, `guessMuscle`). El ejercicio queda enlazado (`libId`) al de la biblioteca con su nombre. Si la biblioteca no se pudo leer, no escribe nada. Toast "N ejercicios nuevos en la biblioteca".
- **Biblioteca → filtros**: "Todos" / **"En uso por clientes"** (`LIBF`, `libUsage`: rutinas de clientes activos no archivados ni de ejemplo, sin solo nutrición ni rutinas propias; cuenta ejercicios de la rutina, sus reemplazos y los reemplazos SOS de la biblioteca —`subs`— de los ejercicios en rutina) con resumen "sin video / sin tips". Nueva columna **Uso** (n° de clientes + nombres; al tocar, lista cliente · rutina · si es reemplazo).
- **"＋ N de las rutinas sin agregar"** (`missSheet`): ejercicios de rutinas anteriores a este cambio que no están en la biblioteca, con dónde aparecen; si se parece a uno existente (`sameEx`) ofrece **"Usar X"** (corrige el nombre en las rutinas); "Agregar los N" los suma.
- **"🔁 Posibles repetidos"** (`dupSheet`, `dupGroups` en js/exnames.js): mismas palabras en otro orden, palabras de relleno (de, en, con…), tildes, plurales, pegadas ("Hipthrust") o una letra distinta en una palabra de 4+ letras. NO junta "inclinado/declinado" (2 letras) ni "Curl femoral" con "Curl femoral sentado" (palabra extra con contenido). Por grupo: radio con uso, video y tips (viene marcado el más usado/completo) → **"Juntar en el marcado"** (`libMerge`): el que queda hereda video, tips, grupo, reemplazos (`subs` de otros ejercicios se redirigen) y se borran los otros; `routinesUse` cambia nombre y `libId` en las rutinas de TODOS los clientes, en sus reemplazos, en `changes.base` y en la rutina abierta (`RE.orig`), así **no aparece como modificación** para el cliente. **"No son el mismo"** guarda `notDup` y ese grupo no vuelve a salir.
- Probado en demo: agregar desde rutinas, filtro En uso, juntar (los dos sentidos, base y subs), sin errores de consola.

## v1.95.0 (8-dic) — Rutina que el cliente ve por primera vez: sin "ajustes" y tips plegados (pedido de Joaquín)
- **Sin rojo la primera vez** (data.js `firstTimeRoutine` + `clientMods`): si el cliente nunca ha terminado una sesión de esa rutina, no se le muestran ajustes: ni la franja "Tu coach ajustó…", ni la etiqueta **Ajustada**, ni "modificada" en Todas tus rutinas, ni **Modificado** / "Ajuste de esta semana" en Ver ni en la sesión (`newSession` también usa `clientMods`). Vale para un cliente nuevo y para una rutina nueva de un cliente antiguo. El panel del coach sigue usando `routineMods` tal cual (historial y revisión semanal).
- `exModMap`: ya no muestra "Reemplaza a " vacío cuando el nombre anterior está en blanco.
- **Ver rutina**: los tips de ejecución van en un desplegable "Tips de ejecución ▸" (`details.rvtips`, cerrado por defecto) en vez de la lista completa; el **tempo** queda a la vista junto a las series ("Tempo 3-3-0", con `title` bajada-pausa-subida). `tempoTxt` limpia el tempo guardado por el editor ("3-3-0-" → "3-3-0"; tramo vacío al medio = 0); la sesión también lo usa.
- Sin probar en el navegador (cambio simple); revisar con la vista previa de un cliente.

## v1.96.0 (8-dic) — Foco por tema, agua en el Timeline, fechas solo para el coach y check-in de la semana 1 (pedidos de Joaquín)
- **Foco de la semana por tema** (data.js `GOAL_THEMES`, `themeIcon`, `goalGroups`, `goalLines`, `goalItems`, `goalItemTxt`): se sigue guardando en `client.weeklyGoals` como líneas, ahora "Tema:" y debajo "- meta". `goalGroups` también entiende lo escrito a mano (título con o sin ":" seguido de líneas con guion; líneas sueltas = metas sin tema).
  - Panel (Check-in → Publicar tu retro): editor por bloques (`GE`, `geHtml`, acciones `geT`/`geI`/`geAdd`/`geDel`): tema con sugerencias (datalist) + ícono, metas una por línea, ＋ Tema / ✕. Escribe en el `#fbG` oculto que lee `fbSave`.
  - Cliente (Progreso): `focusHtml` → ícono + tema en negrita y sus metas en viñetas (antes salía todo como viñetas con "- " al lado).
  - Check-in: "Tu foco de esta semana" pregunta **cada meta** (Lo logré / A medias / No lo logré, claves `fr_i`) + "¿Qué te ayudó o qué te lo impidió?". Al enviar guarda `focoRes` [{t, it, r}] y `accion` resumen (todas logradas / ninguna / a medias); `accionFoco` = metas unidas. Si el check-in ya tenía `focoRes`, se reabre con esas metas. Panel: `ciKey` y preanálisis muestran meta por meta (verde lograda, rojo no/a medias, gris sin responder).
- **Timeline**: nueva columna **Agua** en Métricas diarias (promedio de los días con agua anotada, color contra la meta `t.water`), en el cliente y en el panel (misma `weeksTable`).
- **Fechas de interés**: ya no las ve el cliente (se quitó la tarjeta del Timeline). En el panel salen al final del Timeline ("solo tú las ves", las pasadas en gris) y en Datos dice que el cliente no las ve.
- **Check-in de la semana 1** (`CHECKIN_W1`, se usa cuando `w.n === 1`; al enviar guarda `ci.w1 = true` y el panel usa `ciFormFor(c, ci)`): aviso "Este es tu primer check-in…"; sección abierta "Tu primera semana" (más fácil de lo que esperaba / qué le costó o le generó dudas / orgulloso de esta primera semana); sin Top 3, "el que más te costó" ni fuerza y rendimiento; textos de partida (primeros entrenamientos, ejercicios cómodos vs inseguros, empezar con el plan, sueño vs antes de empezar); nuevas: `noPudo` (ejercicio que no pudo hacer / no encontró en su gimnasio), `planClaro` (si entendió cómo usar el plan), `expInicio` (cómo se sintió la primera semana) y `expClaro` (claridad de la reunión de inicio y la app) en vez de progreso y retroalimentación. Mismas claves que el normal donde el sentido es igual. En el preanálisis las respuestas de partida que piden explicar algo van a "Responder". `gtxt` agrega perdido/cómodo en femenino.
- Check-in normal: "¿Qué tan útil te fue mi retroalimentación durante esta semana?".
- Probado en demo (cliente en semana 1 con foco por tema): Progreso, Timeline, check-in semana 1 enviado y leído en el panel (resumen y preanálisis), editor de temas; sin errores de consola. También revisada la v1.95 (Ver rutina) sin errores.

## v1.96.1 (8-dic)
- Check-in de la semana 1: vuelven el **Top 3 de la semana**, **"el ejercicio o la serie que más te costó"** y **fuerza y rendimiento** (Joaquín: sirven como punto de comparación para las semanas siguientes). `W1_DROP` queda vacío.

## v1.97.0 (8-dic) — Subir PDF de guías y del plan desde el panel (Joaquín: "no me deja agregar PDFs")
- Antes solo había un campo de link. Ahora **⬆ Subir PDF** en cada guía (Biblioteca → Guías para clientes, `libGFile`) y **⬆ Subir PDF del plan** (Plan alimentación → PDF e indicaciones, `planPdfFile`). `docUpload` sube el archivo (PDF o imagen, máx. 50 MB) a su Google Drive con el mismo acceso que las retros (`uploadToDrive`, permiso drive.file, visible para quien tenga el link), en la carpeta **"IMA · Documentos"** (`folderId(name)`, id guardado en LS `driveFolder:<nombre>`; la de retros sigue en `driveFolder`), y deja el link puesto. En la guía, si no tiene título usa el nombre del archivo y marca `at` (aviso de guía nueva al cliente).
- Fila de guía ordenada: título · link · Subir PDF · descripción · ✕.
- Probado en demo que se ve y sin errores; la subida real a Drive no se puede probar en demo.

## v1.98.0 (8-dic) — Primer check-in recién en su día de check-in + foco en el inicio
- Caso: un cliente con semanas mié→mar (startDate 2-dic), check-in los lunes y que entró a la app el 8-dic. La app le pedía "Completa tu check-in semanal" de la semana 1 (abierta lun 7 y mar 8) con 1 día en la app.
- **Regla** (data.js `CI_MIN_DAYS = 4`, `ciSkip(c, w)`): una semana en la que estuvo menos de 4 días en la app (desde `appStart`) no tiene check-in: `ciWeek` la deja cerrada, `ciTarget` y `ciMissing` la saltan (no sale como atrasada) y en el panel `alerts` no avisa "No ha enviado el check-in" (`ciOverdue` + `!ciSkip`). El primero se le pide en su día de check-in de la semana siguiente (en el caso: lun 14).
- `ciFirst(c, w)`: el primer check-in real (todas las semanas anteriores saltadas) usa las preguntas de partida `CHECKIN_W1` y guarda `w1` (antes era `w.n === 1`).
- **Foco en el inicio** (`focusCard`): tarjeta "🎯 Tu foco de esta semana · N metas", por tema. Cuando el coach lo cambia aparece abierta, con borde rojo y "Nuevo"; ya vista queda plegada (se abre tocándola). Lo visto se recuerda en el celular (LS `ima-focus-seen-<cid>` = las metas).
- Probado en demo con ese caso (ya no sale el check-in; tarjeta nueva abierta y después plegada) y simulado día a día del 8 al 21-dic: con inicio 2-dic el primero se pide lun 14 y mar 15 (semana 2) con las preguntas de partida; con inicio 7-dic, dom 13 y lun 14 (semana 1).

## v1.98.1 (8-dic) — Manual "?" con pantallazos actuales
- Pantallazos de `icons/manual/*.webp` regenerados desde la versión actual (modo demo, `scripts/manual-shots.py`; si `/usr/bin/google-chrome` no existe, quitar `executable_path`). Imagen con `?v=2` para que no quede la vieja en caché.
- Demo: el foco del cliente demo ahora va por tema (para que el pantallazo muestre el formato nuevo).
- Textos del manual al día: inicio (racha, foco de la semana, macros), entreno (Ver con tempo y tips plegados, ajustes del coach en rojo), progreso (Ver y calificar, timeline), check-in (aparece el día de su check-in, marcar cada meta del foco, borrador guardado).

## v1.98.2 (8-dic) — Audio del cliente que se escuchaba menos de 1 min y después silencio
- Causa: en Android, cuando la pantalla se apaga/bloquea (tiempo de espera típico 30 s–1 min) o el cliente cambia de app mientras graba el audio de retro, el sistema deja **mudo el micrófono** de la web pero MediaRecorder sigue grabando → el archivo dura lo que marcó el contador, pero después del apagado es silencio. No era el MP3 ni el guardado en partes.
- Arreglo (js/train.js, `audioRec`): `keepAwake(true)` (Wake Lock de pantalla) mientras graba y se suelta al terminar (salvo que haya descanso activo). Si igual la app queda oculta (`visibilitychange`) o la pista del micrófono se silencia (`onmute`), la grabación se **detiene ahí mismo** y se guarda hasta ese punto, con aviso: "La grabación se detuvo porque se apagó la pantalla o saliste de la app…".
- Los audios ya grabados con silencio no se pueden recuperar (el micrófono no captó nada). Decirle al cliente que no bloquee el celular ni cambie de app mientras graba.

## v1.99.0 (8-dic) — Check-in sin preguntas redundantes + pedir llamada (decisiones de Joaquín)
- **Ya no se preguntan** (la app las registra): `entGeneral`, `fuerza`, `doms`, `articular` (encuesta de cada sesión), `enerSes` (energía de la encuesta de sesión), `suenoVs` (sueño diario), `depos` (contador diario) y `comDig` (molestias diarias en Digestión). Siguen en `CHECKIN_OLD` para mostrar check-ins antiguos.
- En su lugar el cliente ve **"según lo que registraste"** (client.js): `ciEntReg` (cada sesión terminada de la semana: intensidad, fuerza, energía, DOMS, general /5 y molestia articular; "Sin encuesta" si no la llenó), `ciDigReg` (cada día: deposiciones o "Sin registro" + molestias del día) y `ciSleepCmp` (horas promedio vs semana anterior; no en la semana 1). Debajo, un campo para acotar por si se le pasó anotar algo: `entAcotar`, `digAcotar`, `recAcotar` → salen en "Responder" del preanálisis.
- Se mantienen: otro deporte, escala de deposiciones (`bristol`), digestión en general, toda la Sintomatología y la encuesta de tendencia de consumo **manual** (no se puede deducir 100 % del registro: 288 de 1058 alimentos de la base no tienen grupo de intercambio, los productos de Open Food Facts y los propios tampoco, y los grupos no separan pescado de carne, embutidos, frutos secos de semillas, ultraprocesados ni alcohol).
- `fueraPlan` ahora pregunta solo el contexto (las comidas fuera de plan ya las ve el coach en Alimentación).
- **Llamada**: en Experiencia con la asesoría, `llamada` (No/Sí → "¿Sobre qué?" en `llamadaDet`). Si pide llamada: tarjeta roja "📞 Pide una llamada" arriba en el check-in del panel, punto rojo en "Responder" del preanálisis y pendiente rojo en la campana mientras el check-in esté sin responder.
- Panel → tabla de la semana (Timeline y Check-in): nueva sección **Digestión** con deposiciones y molestias de cada día, para cruzarlas con lo que comió.

## v1.99.1 (8-dic) — Check-in atrasado: hasta 3 días después de su día de check-in
- Joaquín no podía responder un check-in atrasado desde la vista cliente: "Más → Check-in semanal" abría la semana EN CURSO (y lo que respondiera se habría guardado en la semana equivocada).
- `CI_LATE_DAYS = 3`, `ciDue(c, w)` (día de check-in de esa semana: si es al inicio de la semana, cae en la siguiente; con día a mitad de semana, ese día; sin día, el último de la semana) y `ciDeadline` en data.js. `ciTarget` (client.js) ya no deja el atrasado abierto hasta que se abra el siguiente: solo hasta `ciDeadline`.
- `checkinView` sin semana: si hay uno atrasado sin enviar y dentro del plazo, abre ese. El aviso "Check-in atrasado" dice hasta qué día tiene plazo.
- Probado en modo demo: lunes con semanas lun–dom (cubre la anterior) → plazo jueves; sábado → plazo martes.

## v1.99.2 (8-dic) — Digestión del check-in en horizontal
- `ciDigReg` (client.js) ahora es una tabla `.ci-dig`: fila de días de la semana, abajo deposiciones y abajo Molestias Sí (rojo) / No / "—" sin registro; días futuros atenuados. Debajo, la lista de molestias con su día ("lun 30 nov: …").


## v1.99.3 (9-dic) — El buscador de alimentos quedaba en blanco con señal lenta (reporte de un cliente con video)
- Un cliente buscaba "Aceite de canola", "pollo cocido" o "arroz" y no salía nada (solo lo de Open Food Facts al tocar "¿No aparece?"), aunque esos alimentos sí estaban en la base: los encontraba en Frecuentes. Reiniciar la app no lo arreglaba.
- Causa: `showResults` esperaba TODO antes de mostrar algo: la base, los escaneados compartidos (`db.list("barcodes")`, que va al servidor) y los 8.392 envasados chilenos (`js/offchile.js`, 872 KB), que el service worker pedía de nuevo a internet en cada apertura (red primero). Con 4G lento eso no terminaba y la lista quedaba vacía. Reproducido en modo demo retrasando offchile.js.
- Ahora `showResults` (client.js) dibuja **al instante** lo que está en el celular (base INTA/USDA + alimentos propios) con el aviso "Buscando también en productos envasados…", y después suma escaneados y envasados (`within()`: plazo de 8 s y 20 s; si no llegan, se queda con lo local). `SR_SEQ` evita que una búsqueda vieja que termina tarde pise a la nueva o a los resultados de Open Food Facts.
- `getFoodBase` (data.js): si `library/foods` no llega en 4 s, entrega la base sola sin guardarla en caché (reintenta en la próxima búsqueda).
- `sw.js`: `js/offchile.js` y `js/realfoods.js` salen de lo guardado (caché primero). Solo cambian con una versión nueva, que las vuelve a bajar al instalarse.

## v1.99.4 (9-dic) — La app se quedaba cargando con señal mala (clientes: "se pone lento", "no le carga")
- **Causa 1 (sw.js):** la app pedía a internet sus ~45 archivos en cada apertura ("red primero") aunque los tuviera guardados; con señal que no responde (ni falla) la página ni siquiera empezaba a cargar. Reproducido en modo demo: con la versión anterior la página no abría en 30 s; con la nueva abre en 0,1 s, igual que sin conexión.
- **Causa 2:** `js/manual.js` (lo importa client.js al iniciar) y `js/micros.js` NO estaban en `SHELL`: después de una actualización, sin señal la app podía no iniciar. Agregados.
- **Causa 3 (index.html):** la hoja de la fuente Inter de Google frenaba toda la página hasta que Google respondiera. Ahora carga sin bloquear (`media="print" onload`); mientras, se ve la fuente del sistema.
- `sw.js` nuevo: lo de SHELL y las navegaciones salen del caché (la versión nueva vuelve a bajar todo al instalarse y aparece "Nueva versión disponible", porque el navegador revisa sw.js aparte); el resto de lo propio, red con plazo de 4 s y si no, lo guardado; Firebase (gstatic, versión fija) y las fuentes, del caché si ya están.
- `db.js` → `read`: si el servidor no responde en 6 s y el celular tiene copia, muestra la copia y actualiza la pantalla cuando llegue la respuesta (`stale`). Sin copia, sigue esperando al servidor (nunca muestra vacío algo que existe; la protección `failed` se mantiene igual).
- Ojo: quien tiene la versión anterior igual necesita UNA apertura con señal para recibir esta (la anterior sigue siendo "red primero").

## v1.100.0 (9-dic) — Cada meta semanal comparada con la semana anterior (pedido de Joaquín)
- Donde aparece una meta semanal (solo nutrición) se ve: **Semana N−1 (meta en corto) → Hizo/Hiciste (lo que respondió, en verde/amarillo/rojo) → Semana N (meta en corto)** + etiqueta ↑ Sube / = Se mantiene / ↓ Se ajusta / ≠ Cambia, o "🆕 Meta nueva esta semana".
- Lugares: inicio del cliente (lista "🎯 tus metas"), check-in del cliente (bajo "Tu meta"), panel → Check-in → "Metas de la semana" (respuestas) y editor "🎯 Metas semanales", y el preanálisis (sufijo "semana N: meta…, hizo…").
- data.js: `wkPrev`, `goalPrev(g, prevGoals)` (por `g.from` = id de la meta de la semana anterior, o por la misma pregunta normalizada), `goalShort` ("4 de 7 días", "1 vez", "todos los días", "7.000 pasos"), `goalValTxt`, `goalTrend`, `goalCmpHtml(g, n, prevGoals, prevCi, who)`. Las metas de la semana anterior salen del `metasDef` de su check-in (o de `ciGoals`).
- "Copiar las de la semana anterior" ahora guarda `from` en cada meta copiada. El panel carga los check-ins del cliente en `CW.cis` (solo nutrición). CSS `.gcmp`, `.gtr`.

- v1.100.1: metas de tipo días redactadas en "veces" (ej. "Entrenar al menos 2 veces") se muestran como "2 veces", no "2 de 7 días".

## v1.101.0 (9-dic) — Metas semanales: se establecen en Progreso y en Check-in queda una tabla de 4 columnas (pedido de Joaquín)
- **Panel → Progreso** (solo nutrición): editor completo "🎯 Metas semanales" (`mgHtml`) arriba de todo, con flechas ‹ › para moverse a cualquier semana (por defecto la próxima). Cada meta tiene ahora un **nombre corto opcional** (`g.label`) para la tabla, además de la pregunta, la meta redactada y el tipo.
- **Panel → Check-in**: en vez del editor y del bloque "Metas de la semana" de las respuestas, una tabla (`mtHtml`, `#mgtab`): **Meta** (`goalLabel`: la meta sin su número, o `label`) · **Semana N / objetivo** (`goalShort`) · **Logrado** (respuesta, verde/amarillo/rojo) · **Semana N+1 / ajuste** (número editable que reescribe la meta con `goalWithTarget`; texto editable si es de tipo texto; etiqueta ↑/=/↓). Si la meta aún no existe en N+1: "＋ Definir"; si no hay ninguna: "Pasar todas a la semana N+1". Las metas nuevas de N+1 aparecen al final con "—". Se guarda solo (`mgSave`), y `mgRedraw` refresca editor o tabla.
- data.js: `goalLabel`, `goalWithTarget` (números en palabras → dígitos, "1 vez"/"2 veces", "diarios" → "N de los 7 días de la semana").

- v1.101.1: el editor de Progreso abre en la semana en curso; "1 vez" en singular en la tabla.

## v1.102.0 (9-dic) — La tabla de metas aparece en la retro grabada
- Joaquín grabando una retro: la tabla de metas (Check-in) era `coach-only` y desaparecía al grabar. Ahora `#mgtab` se ve también grabando (es información de la clienta); solo el link a Progreso, la ayuda y "Pasar todas…" siguen siendo coach-only. Grabando, los casilleros de ajuste se ven como texto (sin borde ni flechas), pero se pueden seguir editando fuera de la grabación.
- Recordatorio: la app NO se actualiza mientras se graba (v1.90.0), así que el cambio se ve recién en la próxima grabación.
- v1.102.1: el guion al grabar (`recGuideHtml`) trae arriba la tabla de metas y debajo el preanálisis; "🎥 Grabar video" (recFree) también lleva guion si se graba desde Check-in (antes iba sin guion: eso le pasó a Joaquín grabando una retro). Ojo: para que la retro quede lista para publicar en Check-in hay que usar "● Grabar retro" (la tarjeta de arriba del check-in); "🎥 Grabar video" la deja como video suelto para mandar.

## v1.102.2 (9-dic) — Buscador: un cliente seguía sin ver "Choclo" (video del 9-dic, ya con v1.101.1)
- Causa (falla de v1.99.3): `getFoodBase` esperaba hasta 4 s la lista del coach (`library/foods`) y, si no llegaba, NO guardaba nada → en CADA letra otra espera de 4 s y cada letra nueva cancelaba la anterior (`SR_SEQ`): escribiendo normal, la lista nunca aparecía. Además `renderFoodTab` esperaba `db.list(P()+"/foods")` sin plazo antes de dibujar el buscador, y "¿No aparece? Buscar en internet" BORRABA los resultados de la base y con mala señal dejaba solo "No se pudo buscar".
- `getFoodBase` (data.js): pide `library/foods` UNA vez (`libP`), espera máximo 1,5 s solo la primera vez; si no llega usa la base sola (`baseOnly`) al tiro y, cuando llega, queda en `foodCache`. `resetFoodCache` limpia las tres.
- `openFoodSheet` precarga la base al abrir "Agregar alimento". `renderFoodTab` dibuja el buscador sin esperar a Firebase; `showResults` muestra "Buscando…" mientras, alimentos propios con plazo 1,5 s y redibuja al final con la base completa si llegó.
- `offSearch`: suma los de Open Food Facts DEBAJO de los de la base (sin repetir código), plazo 15 s; si falla: "No se pudo buscar en internet (revisa tu señal). Los de arriba son de tu base."
- Probado en demo con `library/foods` retrasado 10 s, offchile.js 25 s e internet caído: "Choclo" de la base aparece mientras escribe.
- v1.102.3 (Joaquín): la comparación de metas semana a semana es SOLO para el panel del coach (tabla del Check-in, que muestra en la retro). En la app del cliente se quitó la lista "🎯 metas de la semana N" del inicio y la comparación bajo "Tu meta" en su check-in; en el inicio queda solo "Tu foco de esta semana" (`weeklyGoals`).

## v1.102.4 (9-dic) — La causa real del buscador en blanco: un alimento propio SIN NOMBRE
- Con v1.102.2 instalada, al cliente le seguía igual. Causa: `norm(f.name)` dentro de `score` (showResults) caía con un alimento sin `name` en `clients/{id}/foods` → excepción en cada letra → la lista nunca se dibujaba (en v1.101.1 quedaba en blanco; en v1.102.2, pegada en "Buscando…"). Solo le pasaba a él (sus datos); Frecuentes y Open Food Facts no usan `score`, por eso funcionaban. Reproducido en demo creando `clients/{cid}/foods/zz` sin nombre.
- `norm` ahora acepta cualquier valor (`String(s ?? "")`) y `showResults` ignora alimentos sin nombre (`named`). Un escaneado compartido sin nombre (`barcodes`) también tiraba errores; mismo arreglo.
- Pendiente de saber: de dónde salió el alimento sin nombre (no se pudo ver Firestore desde aquí). Si vuelve a pasar con otro cliente, revisar cómo se creó.

## v1.103.0 (11-dic) — Videos de ejecución alojados en la propia app (pedido de Joaquín)
- Joaquín manda los videos de ejecución; se comprimen y se suben al repo en `videos/` (GitHub Pages los sirve gratis, sin Drive ni Storage).
- **Formato** (`scripts/videos/comprimir.sh ORIGINAL nombre [seg-portada] [inicio] [fin]`): MP4 H.264 high, 540 px en el lado corto, 30 fps, CRF 28, `+faststart`; audio AAC mono 64 kbps solo si el original tiene voz (si no, sin pista); portada `.jpg` de 360 px. Ronda ~100–200 KB por cada 10 s. Nombres de archivo en minúsculas sin tildes (`press-pecho-maquina.mp4`).
- **js/exvideos.js**: lista `EX_VIDEOS` [{name, file, poster, secs, also?}] y `exVideoUrl(nombre, link)` (el video propio gana sobre el link del ejercicio). Se enlazan por NOMBRE con `sameEx` (tildes, orden, plurales y errores de una letra no importan): no hay que tocar la biblioteca ni las rutinas en Firestore. `videoTag` = `<video preload="none" poster controls playsinline loop>`: no se baja nada hasta tocar ▶.
- **Dónde se ve**: sesión → "Tips de ejecución" (video arriba y los tips que ya tiene el ejercicio debajo), "Ver rutina" (desplegable "Tips de ejecución · 🎥 Video") y reemplazos SOS. Respeta `has("train_videos")` (solo nutrición no los ve). Biblioteca del panel: "✓ 🎥" y el conteo "con video" incluyen los videos de la app.
- **sw.js**: las rutas `/videos/` van directo a la red (sin caché del service worker: las respuestas parciales 206 no se pueden guardar y no llenan el celular). `js/exvideos.js` está en SHELL.
- Para agregar más videos: comprimir, agregar la línea en `EX_VIDEOS` con el nombre tal como está en la biblioteca, subir versión.

## v1.103.1 (11-dic) — Primeros 9 videos de ejecución
- Joaquín mandó 9 videos (1080×1920, ~720 MB en total) → comprimidos a **6 MB en total** (200 KB–1 MB cada uno, 22–47 s), **sin audio** (`SIN_AUDIO=1`: grabados desde el suelo, solo se oía el gimnasio), con portadas de ~20 KB.
- Identificados mirando cada video (no venían con nombre): Jalón a Pecho Agarre Amplio · Leg Extension · Abductores · Hip Thrust en Máquina · Leg Curl Sentado · Jalón Unilateral Arrodillado en Polea · Extensión de Tríceps Uni Polea (sobre la cabeza) · Pantorrilla Sentado · Remo T con Apoyo de Pecho. Cada uno con `also` = nombres que usa Joaquín en sus rutinas/plantillas (ej. "Remo T Espalda Completa", "Remo Foco Dorsal Uni PL", "Pantorrilla", "Curl femoral sentado"). NO se enlazan "Hip Thrust BB" (barra), "Remo T Trapecio y DP" ni "Extensión de Tríceps DB" (otros ejercicios).
- Los tips que se muestran son los que ya tiene cada ejercicio en la app (biblioteca/rutina), debajo del video. No se encontró en Drive un Excel con tips por ejercicio.
- Si un ejercicio de un cliente tiene un nombre que no calza: en la rutina (panel) el campo "Link del video" ahora ofrece la lista de videos de la app (`datalist#appvids`, valor `videos/xxx.mp4`), y muestra "🎥 Ya tiene tu video de la app" cuando el nombre ya calza.
- No se pudo revisar la rutina del cliente en Firestore desde aquí (sin acceso): verificar en "Ver como cliente" que cada ejercicio de su día 1 muestre el video; si alguno no, elegirlo en "Link del video" o agregar su nombre a `also`.

## v1.103.2 (11-dic) — Correcciones de Joaquín con una rutina "Posterior" a la vista
- El video de tríceps era **Extensión Katana (unilateral) en Polea**, no "Extensión de Tríceps Uni Polea": renombrado (`videos/extension-katana-polea.mp4`). El arrodillado unilateral quedó como **Remo Unilateral en Polea Arrodillado** (su nombre), con los de jalón como `also`. Se quitó el alias genérico "Pantorrilla" del de pantorrilla sentado (Pantorrilla en Prensa Horizontal es otro ejercicio).

## v1.103.3 (11-dic) — Videos recortados a posición de inicio + 3 repeticiones (criterio de Joaquín)
- **Regla para todos los videos de ejecución**: posición de inicio y las primeras 3 repeticiones, terminando de vuelta en la posición de inicio. Se pasa inicio y fin a `comprimir.sh` (4º y 5º argumento, en segundos).
- Cómo se encontraron los cortes: señal de movimiento por video (componente principal de los cuadros a 10 fps, con recorte a la persona si el fondo se mueve) + hojas de cuadros con el tiempo escrito para confirmar mirando. Cortes usados (segundos del original): Jalón 0–10,7 · Leg Extension 0–14,8 · Abductores 6–21,5 · Hip Thrust 0–12,5 · Leg Curl Sentado 0–24,5 (reps lentas) · Remo Uni Arrodillado 2–19,5 · Tríceps Uni Polea 1,5–17 · Katana 0,5–19 · Pantorrilla Sentado 0–9,3 · Remo T 0–15.
- Nuevo: **Extensión de Tríceps Unilateral en Polea** (`videos/extension-triceps-unilateral-polea.mp4`, también calza "Extensión de Tríceps Uni Polea").
- 10 videos = **3,2 MB en total** (70–490 KB c/u, 9–25 s). Antes de recortar: 6 MB.

## v1.103.4 (12-dic) — Pantorrilla/Leg Curl estaban cruzados + tips de una rutina Posterior
- Joaquín avisó que un video era de Pantorrilla en Prensa Horizontal. Revisando de cerca: el original VID_20261104 (pies apoyados en una plataforma vertical, piernas estiradas, reps lentas de ~7 s = tempo 3-3-0-1) es **Pantorrilla en Prensa Horizontal** (`videos/pantorrilla-prensa-horizontal.mp4`, 25 s), y VID_20261201 (sentado en la máquina "Piernas 04", almohadilla sobre los muslos, inclinado hacia adelante) es **Leg Curl Sentado** (`videos/leg-curl-sentado.mp4`, 9 s). Estaban al revés.
- `sameEx` ya NO junta "Abductores" con "Aductores" (lista `OPUESTOS` en exnames.js); antes el video de abductores calzaba con "Aductores en Máquina" y "Posibles repetidos" los podía juntar.
- Leg Extension también calza con "Leg Extension Bilateral" (nombre usado en rutinas).
- **Tips escritos en Firestore desde el navegador de Joaquín** (sesión de coach, `db.set`), solo donde estaban vacíos en una rutina Posterior: Jalón a Pecho Agarre Amplio (copiado de la biblioteca), Extensión de Tríceps Unilateral en Polea (copiado de "Extensión de Tríceps Unilateral Polea" de la biblioteca), y nuevos para Remo Unilateral en Polea Arrodillado (también en la biblioteca, `mwpss8de5web`), Extensión Katana en Polea y Peso Muerto Piernas Rígidas con Mancuernas (adaptado de sus tips de RDL). Los tips que ya existían no se tocaron. Los comentarios/tips no cuentan como modificación para el cliente.
- Pendiente de Joaquín (diferencias entre tips y video): Leg Curl Sentado dice "mantente erguido" y "pausa arriba" (copiado del Leg Extension), pero en el video se inclina hacia adelante; Jalón dice "evita estirarte completamente en la excéntrica" y en el video estira completo arriba.
- (12-dic, criterio de Joaquín) Tips corregidos en la biblioteca y en las rutinas de un cliente: Leg Curl Sentado "mantén el torso neutro" (en vez de "mantente erguido"); Jalón a Pecho Agarre Amplio "en la excéntrica estira completo arriba sin que se eleven los hombros" (en vez de "evita estirarte completamente"). Las rutinas de otros clientes conservan su copia anterior de esos tips (no se tocaron).

## v1.103.5 (12-dic) — Sesión vacía que quedaba "en curso" para siempre (Joaquín: "dice que sigue en curso pero llené hasta el cuestionario")
- En su semana 4 aparecía "Sesión en curso · desde el vie 11 dic · Posterior B (PG)" y a la vez Posterior B HECHO: eran DOS documentos de sesión, el terminado (con encuesta) y uno vacío (probablemente "Empezar" registrado dos veces). `autoClose` (v1.72) solo cierra sesiones con series anotadas, así que la vacía nunca se cerraba.
- `autoClose` ahora además BORRA una sesión "curso" sin nada anotado (ni series, ni encuesta, ni comentario) con más de 4 h abierta si hay otra sesión terminada de la misma rutina dentro de ±12 h, o si ya lleva más de 12 h abierta. La quita también del arreglo para que no se dibuje en ese render.
- `startRoutine` con candado (`starting`): un doble toque ya no crea dos sesiones.
- Sin probar en demo (cambio chico). No se pudo ver Firestore desde aquí para confirmar que la de Joaquín estaba vacía: si al abrir Entreno no desaparece, es porque tiene algo anotado → usar "Continuar" y terminarla, o "Descartar".

## v1.104.0 (12-dic) — Semana fuera de plan: se sigue el ORDEN de las rutinas, no el día fijo (pedido de Joaquín)
- Antes, si se atrasaba (ej. lun PA ✓, mar AA ✓, mié PB ✓, jue AB y vie PC sin hacer), el sábado decía "Hoy: Anterior C" (el del día fijo). Ahora dice **Hoy: Anterior B** (la siguiente pendiente en orden).
- `weekPlan` (días fijos, no rotación), después de asignar lo hecho y lo SOS:
  1. Un entreno hecho se muestra en el día en que se hizo si ese día tenía entreno pendiente (la rutina de ese día se pasa al día del que venía). Cada slot lleva `ord` (su posición original en la semana) que viaja con la rutina.
  2. `shift()`: si hay algo atrasado, las rutinas pendientes (ordenadas por `ord`) se reparten primero en hoy y los días que vienen, y las que no alcanzan quedan en los días pasados con `status: "atrasado"` + `queued: true` (en Entreno el badge dice **"Pendiente"**; en la campana del cliente "Entrenamiento pendiente: X" sin fecha). Conteos, adherencia y avisos del coach no cambian (siguen contando atrasados).
- Probado con node (semana de Joaquín: PB el mié o el vie, AB hecho hoy, semana al día).
- Decisión de Joaquín (12-dic): la semana nueva parte de cero. Si quiere que un cliente arrastre lo pendiente, lo ajusta él por cliente con la excepción "¿Una semana distinta?" del panel (`weekSched`, esta semana o la próxima). Nada automático.

## v1.104.1 (12-dic) — El orden es un ciclo desde el último entreno hecho
- Caso: calendario mié Fullbody · sáb Posterior · dom Anterior, semana mié–mar, `appFrom` 8-dic. No hizo el Fullbody del mié 9 (recién partía) e hizo Posterior el sáb 12. Con v1.104.0 el Fullbody (primero de la semana) se corría al domingo. Joaquín: "hoy tenía posterior, mañana anterior, el miércoles fullbody".
- `shift()` ahora ordena las pendientes por distancia CÍCLICA desde el `ord` del último entreno hecho de la semana (por fecha de la sesión; los SOS no cuentan); sin nada hecho, desde el inicio de la semana. Resultado: dom Anterior, y el Fullbody del mié 9 queda "Pendiente" (el mié 16 parte la semana nueva con Fullbody). La semana de Joaquín da lo mismo que antes (hoy Anterior B).
- Datos leídos desde el navegador de Joaquín (sesión de coach) para diagnosticar; no se escribió nada.

## v1.104.2 (12-dic) — Rutina Anterior + corrección Aductores/Leg Extension
- Error mío corregido: el original VID_20260827 NO era Leg Extension sino **Aductores en Máquina** (`videos/aductores.mp4`), y VID_20261023 (que había llamado "Abductores") era un **Leg Extension** en otro gimnasio. Se borró `abductores.mp4` (ya no hay video de Abductores) y el Leg Extension usa el video nuevo VID_20261201_092219086 (`videos/leg-extension-bilateral.mp4`; nombre nuevo para que el celular no muestre el video viejo desde su caché).
- Videos nuevos de la rutina Anterior (recortados a inicio + 3 reps, sin audio): PecFly · Crunch Abdominal en Polea · Curl de Bíceps con Mancuernas Bilateral Sentado (banco inclinado) · Curl Martillo con Mancuernas Bilateral Sentado · Aductores en Máquina · Leg Extension Bilateral. Falta Press Militar con Mancuernas (Joaquín no tiene video) y Prensa 45° Bilateral Foco Cuádriceps (no mandado). 16 videos = 4,8 MB.
- Tips escritos donde estaban vacíos en una rutina Anterior: Curl de Bíceps (de "Curl de Bíceps Bilateral Sentado" + respaldo inclinado, como en el video), Press Militar con Mancuernas (sus tips de press militar en máquina: plano frontal, codo bajo la muñeca, recorrido completo hasta la altura de los hombros, sin bloquear — pedido explícito de Joaquín), Curl Martillo (de "Curl Martillo con Mancuernas", sentado), Prensa 45° (copiado de "Prensa Foco Cuádriceps") y Crunch en Polea (copiado de "Crunch Abdominal Polea").
- Ojo: en la biblioteca "Curl Martillo Bilateral Sentado" tiene los tips de un press de pecho (copiados por error); no se tocó.
- (1.104.3, 12-dic) Joaquín confirmó que VID_20261023 SÍ era **Abductores en Máquina** (máquina con las piernas elevadas, por eso lo confundí con un Leg Extension): vuelve `videos/abductores.mp4` (6–21,5 s). Biblioteca: "Curl Martillo Bilateral Sentado" ahora tiene tips de curl martillo (antes tenía los de un press de pecho).
- (1.104.4, 12-dic) Video **Prensa 45° Bilateral Foco Cuádriceps** (VID_20261103, 3,5–19,5 s; también calza "Prensa Foco Cuádriceps", no la HS ni la unilateral de glúteo). VID_20261203_181055935 era el mismo archivo que el curl de bíceps inclinado (1000230967), no se usó dos veces.
- (1.104.5, 12-dic) Curl de bíceps y curl martillo estaban al revés: VID_20261110 (sentado, respaldo más vertical) es **Curl de Bíceps** → `videos/curl-biceps-sentado.mp4`; 1000230967 (banco inclinado, agarre neutro) es **Curl Martillo** → `videos/curl-martillo-inclinado.mp4` (nombres nuevos para no chocar con el caché). Tips de la rutina y de la biblioteca ("Curl Martillo Bilateral Sentado") ajustados a eso. Crunch en Polea (rutina + biblioteca `mwpss8dem363`): "deja que el cuello acompañe el movimiento pasando de extendido a neutro a flexionado" en vez de "mantén el cuello neutro".

## v1.104.6 (13-dic) — Celda de video del panel rota (choque de clase CSS)
- En Entrenamiento del panel (columna "Comentario del ejercicio"), la celda "🎥 Subir · Grabar · Link" se veía como una caja negra grande con el ícono partido. Causa: en v1.103 el reproductor de videos de ejecución (`exvideos.js`) usó la clase `.exvid`, que ya existía para esa celda del panel (`exVidCell` en coach.js, v1.56); la regla nueva (fondo negro, ancho 100 %, alto hasta 70vh) se aplicaba a las dos.
- Arreglo: el `<video>` de exvideos.js ahora usa la clase **`.exvideo`** (css/app.css, también `.rvtips .exvideo`). `.exvid` queda solo para la celda del panel. **Regla: antes de crear una clase CSS nueva, buscar con grep que no exista.**

## v1.105.0 (13-dic) — Pendientes y "última vez" en vivo, aviso de racha y mensaje por inactividad
Pedido de Joaquín: los pendientes del panel se demoraban (a veces había que recargar), la hora de última vez de los clientes casi no se movía, y quería avisos de racha y de inactividad.
- **Pendientes (coach.js, `AL`)**: `resetAlerts(cid)` marca solo a ese cliente (`AL.ids`; sin cid y dentro de una ficha usa el cliente abierto; fuera de una ficha = todos). `allAlerts` recalcula solo los marcados, al tiro; el recálculo completo por detrás pasó de 1 a 10 min. Se arregló una carrera: un cálculo viejo que terminaba después dejaba `dirty=false` y volvía a mostrar lo ya resuelto (ahora hay `AL.gen` y solo se limpian las marcas si nada cambió mientras calculaba).
- Se marcan solos: todo lo que el coach guarda en `clients/{id}/…` (`db.onWrite` en app.js → evento `ima-alerts` con el id), y lo que el servidor trae nuevo de un cliente (`db.onStale(keys)` ahora recibe las claves que cambiaron).
- **Redibujo en vivo** (`liveRender`): espera 1,5 s y no redibuja si hay una ventana abierta, un campo con foco, grabación o vista cliente; reintenta cuando terminas. En Hoy y Clientes redibuja cada minuto para que "hace X min" avance (sin leer nada nuevo).
- **"Listo · siguiente"**: vuelve a calcular los pendientes de ese cliente antes de pasar; lo resuelto ya no sale y lo nuevo se suma al final. La barra dice "quedan N más" (en vivo) y muestra "✓" si el pendiente actual ya se resolvió.
- **Última vez (app.js `markOpen`)**: además de al abrir/volver, cuenta cada registro que guarda el cliente (máx. 1 vez por minuto) y tener la app en pantalla (cada 3 min). El panel escucha `clients/{id}/settings/presence` de cada cliente con `db.watch` (`watchPresence`, 1 lectura por cambio) → actualiza la hora y recalcula sus pendientes.
- Celda "🎥 Subir · Grabar · Link": "Subir" quedaba en otra línea (los `label` son block) → `.exvid label.lnk { display: inline }`.
- **Avisos nuevos (scripts/reminders.mjs, requieren recordatorios activados)**:
  - **Racha en peligro**: entre ~3 h antes de su hora de dormir (mín. 19:00, máx. 21:30) y las 23:30, si hoy no anotó nada y ayer sí, y la racha es de 2+ días: "🔥 Tu racha de N días está en juego" (desde 75 días: "¡Vas camino a los 90 días!"). Una vez al día. `anyLog` + `streakUpTo` copian el criterio de la app (cualquier registro o entreno terminado).
  - **2 días sin entrar** (`presence.at` ≥ 48 h, y sin registros hoy ni ayer): UN mensaje amistoso entre 11:00 y 20:00 (3 textos que rotan, con su nombre). No se repite hasta que vuelva a entrar (`settings/nudges.inactAt`). Excluye pausados, archivados y con asesoría terminada.
  - Ajustes del cliente: interruptores nuevos "Tu racha 🔥" y "Si te alejas de la app" (`streak.on`, `nudge.on`; por defecto activados).
- Probado: modo demo con Playwright (pendiente nuevo aparece sin recargar, se resuelve al tiro, barra "es el último · ✓") y reminders.mjs con un firebase-admin simulado (racha de 3 días; mensaje de inactividad; no sale si anotó ayer).

## v1.105.1 (13-dic) — Resumen de cada sesión dentro del Check-in
- Pedido de Joaquín: en ③ Entrenamiento del Check-in, cada entrenamiento muestra además el resumen de la sesión igual que en Entrenamiento ① Lo que hizo: fecha, duración, Intensidad / Fuerza / Energía / DOMS / General, molestia articular, cambio de orden, "Preparación N %" con su desplegable y las respuestas de antes de entrenar. SIN "Respondido por WhatsApp", audio, "Marcar como otro gimnasio" ni detalle por serie. Se mantiene lo que ya tenía: cuántos ejercicios progresaron / bajaron (con nombres) y los ajustes para la semana siguiente.
- Código: `sesPills(s, RD)`, `sesReady(c, s, RD)`, `sesMin(s)` y `readyDays(c, list)` en coach.js, compartidos por `sessionsView` y `ciTraining`. CSS `.cipills` y tarjetas `.cits` de mínimo 330 px.

## v1.105.2 (13-dic) — Retro y foco solo durante la semana para la que son
- Pedido de Joaquín (un cliente en semana 4 seguía viendo "Tu coach respondió tu check-in · Semana 2" con su video y el foco de la semana pasada).
- Regla: la retro del check-in de la semana N es PARA la semana N+1. `freshFb(c)` (client.js) la muestra solo si la semana actual es N+1 (o N, si se publica antes de que termine la semana) y le agrega `forN`; ya no "9 días desde que se publicó". Terminada esa semana desaparece hasta que el coach publique la siguiente.
- Textos: inicio "Tu coach te envió tu retroalimentación para la semana N+1"; Progreso "Tu retroalimentación para la semana N+1".
- Foco: `liveGoals(c)` con el nuevo campo `client.goalsWeek` (= semana del check-in, se guarda al publicar la retro en `fbSave`; si falta usa `feedback.week`). Se ve solo en la semana N+1 ("Tu foco de esta semana") o, si se publicó antes, como "Tu foco para la semana N+1". Terminada esa semana se oculta hasta que publique el nuevo, aunque sea igual. El aviso "Nuevo" del foco cambia también si se republica el mismo foco para otra semana.
- El check-in del cliente sigue preguntando por `weeklyGoals` (las metas de la semana que está reportando).

## v1.105.3 (13-dic) — Los desplegables ya no se cierran solos
- Joaquín: "Preparación" (y cualquier `<details>`) se cerraba a los segundos de abrirlo. Causa: desde v1.105 el panel se redibuja solo (pendientes en vivo, cada minuto y al cambiar algo) y morphdom copiaba el HTML nuevo, que no trae `open`.
- Arreglo en `paint()` (app.js): un `<details>` conserva el estado abierto/cerrado que tiene en pantalla al redibujar.

## v1.105.4 (13-dic) — Preparación: carbohidratos del día anterior
- Pedido de Joaquín: "¿Qué tan preparado llegó?" (solo coach) suma el punto **Carbohidratos del día anterior**: lo registrado ese día vs su meta de CHO de ese día (`applyStage(c, día anterior).cho`, o sea la de su etapa; en solo entrenamiento, su calculadora). Al punto ≥ 90 %, a medias 75–89 %, lejos < 75 %; sin comidas anotadas = sin dato (no cuenta en el %). Se muestra "220 de 300 g (73 %)".
- sessinfo.js ahora importa `applyStage` de data.js. Criterio agregado en "¿Cómo se calcula el %?".

## v1.106.0 (13-dic) — Tabla semana a semana más legible + preparación visible para el cliente
Pedido de Joaquín: "me cuesta leer el progreso… necesito saber cómo fue la sesión vs la última vez, la carga sugerida, la que hizo, lo que llame la atención, y que los comentarios resalten y se vean al pasar el mouse sin esperar". También: el nivel de preparación visible para los clientes.
- **Tabla (coach.js `wkCell`, `dChip`, `sugChip`, `cellVerdict`)**: cada semana muestra arriba lo indicado (rojo si cambió) y la fecha; por serie "S1 45 × 8 RIR 1", el kg sugerido 🎯 (verde si lo alcanzó, amarillo si hizo menos), el cambio vs la semana anterior en una píldora (+2,5 kg / −1 rep / =, reps contando el RIR) y "!" ámbar si hay alerta (lados distintos, más peso y más reps que la serie anterior). Abajo un veredicto del ejercicio vs la semana anterior (▲ Progresó, = Se mantuvo, ▼ Bajó, ↕ Mixto, ⚠ Técnica peor; manda la 1ª serie), "técnica ↑" si la marcó mejor, "⇄ reemplazo". Los comentarios del cliente van en un recuadro amarillo visible (3 líneas, el resto al pasar el mouse). Se muestran las últimas 4 semanas (antes 5); la última va resaltada. La comparación de cada semana es con la semana anterior que tenga datos de esa rutina. Leyenda arriba de la tabla en vez del párrafo largo.
- **Globo de ayuda instantáneo** (ui.js): todo elemento con `data-tip` muestra su texto al pasar el mouse, sin la espera del `title` del navegador, y no lo corta el scroll de la tabla. Usarlo de aquí en adelante en lugar de `title` para lo importante.
- **Preparación para el cliente** (train.js `summaryView`): el resumen de cada sesión muestra "¿Qué tan preparado/a llegaste?" con su %, los puntos y "¿Cómo se calcula el %?" (`readyHtml(R, { client: true })`, sin la nota interna para el coach). Solo aparece si hay algún dato.
- Pendiente conversado: Joaquín no está convencido del gris de fondo en general y quiere una estética más "aesthetic" en toda la app; por ahora solo se rehízo esta tabla.

## v1.106.1 (13-dic) — Videos que faltaban + tanda nueva de 12 videos en revisión
- Joaquín mandó 12 videos (13-dic). Se sacaron 17 clips (inicio/setup + 3 repeticiones; los videos con varios ejercicios se separaron: 1000232387 = curl martillo sentado + curl de bíceps sentado + press militar con mancuernas; 1000232511 = curl martillo de pie + curl alternado con supinación + curl de bíceps de pie + peso muerto piernas rígidas).
- Subidos ya (los que faltaban): **Press Militar con Mancuernas** (`videos/press-militar-mancuernas.mp4`, toma frontal 1000232510, 0–13,6 s) y **Peso Muerto Piernas Rígidas con Mancuernas** (`videos/peso-muerto-piernas-rigidas-mancuernas.mp4`, 1000232511 77,6–106 s, incluye tomar las mancuernas; reps lentas).
- Los otros 15 clips quedaron en una página de revisión (artifact "Revisión videos IMA 13-dic") para que Joaquín confirme nombres; aún NO están en `videos/` ni en `EX_VIDEOS`. Nombres tentativos: Extensión de Tríceps Unilateral en Polea (otra toma; ya existe uno), Curl de Bíceps en Polea Baja con Barra, Curl de Bíceps Unilateral en Polea (de frente a la polea), Press Militar con Mancuernas (toma lateral), Curl Martillo / Curl de Bíceps con Mancuernas Sentado (otras tomas), Press de Pecho en Máquina (1000232417, muy oscuro: se aclaró con `eq`; nombre dudoso), Curl Martillo de Pie, Curl Alternado con Supinación de Pie, Curl de Bíceps con Mancuernas de Pie, Press Militar en Máquina de Discos (2 tomas: 512 y 513), Curl Predicador Unilateral en Máquina, Leg Extension Unilateral (2 tomas, gimnasios distintos: 515 y 516).
- Cortes (segundos del original) en el scratch de esa sesión: 507 0–14,6 · 508 0,5–18,6 · 509 0,5–19,9 · 387 56,5–81,8 / 21–34,8 / 37–55 · 417 12–25 · 511 0,8–13,4 / 25,5–44 / 53–70,3 · 512 0–9,8 · 513 0–14,8 · 514 0–15,8 · 515 0–16,3 · 516 0–15,1.
## v1.106.2 (13-dic) — Semana a semana en bloques verticales · Promedio/Objetivo aparte · ⚠ datos fuera de lo habitual
- **Semana a semana (Entrenamiento ②)**: Joaquín: "ocupa mucho espacio e igual me pierdo… prefiero que quede más largo para abajo que para los lados". Ya no es una tabla ancha: un **bloque por ejercicio** (`.bx`): arriba nombre + veredicto de la última sesión + técnica ↑/reemplazo + Unilateral/Biserie; a la izquierda la **última sesión** por serie (kg × reps · RIR, 🎯 sugerido, cambio vs la anterior, "!" alertas, comentarios en amarillo); a la derecha **la semana que viene** (series, reps · RIR · kg por serie, comentario y video); abajo las 3 semanas anteriores en una línea cada una (fecha, indicado, kg×reps, veredicto, 💬 al pasar el mouse) y "vs 1ª vez". En pantallas angostas las dos columnas se apilan. Se usan todas las semanas de la rutina para comparar (antes solo las 4/5 visibles).
- Kg sugerido escrito como texto (ej. "Up") se muestra tal cual, sin juzgar verde/amarillo. vs 1ª vez ignora series sin peso anotado (antes salía "+77 kg" si la 1ª vez no tenía peso).
- **La semana en números** (`weekTable`): Promedio / 🎯 Objetivo / vs sem. ant. forman un bloque aparte (borde a la izquierda, fondo azulado, encabezado distinto, objetivo en azul).
- **⚠ fuera de lo habitual**: aparte de los colores vs la meta, un día con un valor muy lejos de lo usual DEL CLIENTE se marca con ⚠ y borde ámbar; al pasar el mouse dice el valor vs su habitual (×N). Lo habitual = mediana de sus otros días con dato de esa semana y la anterior (mín. 4 datos). Umbrales (fracción de la mediana): calorías 0,5–1,5; CHO 0,45–1,6; lípidos 0,45–1,7; proteína 0,5–1,6; pasos 0,35–2; agua 0,4–2; sueño 0,6–1,4; peso ±1,5 kg. El promedio también lleva ⚠ con "sin ese día el promedio sería X".

## v1.106.3 (13-dic) — Correcciones de Joaquín a la tanda de videos + un Fullbody
- **Press Militar con Mancuernas**: 1000232510 (frente) y 1000232387 (perfil) son el mismo ejercicio → un solo clip con las dos tomas seguidas (`videos/press-militar-mancuernas-frente-perfil.mp4`, 33 s: frente 0–13,6 + perfil 62–81,8). Se borró `press-militar-mancuernas.mp4` (nombre nuevo por el caché).
- Subidos: **Press de Pecho en Máquina Sentado** (1000232417 12–25 s, aclarado con `eq`) y **Curl de Bíceps Bilateral en Polea de Espaldas** (1000232508 0,5–18,6 s, barra en polea baja). Fullbody queda sin video en: Tríceps con Espalda Apoyada, Elevaciones Laterales en Polea y Remo (no venían en la tanda o no se reconocieron).
- Joaquín: 1000232516 es **Leg Extension Unilateral** y 1000232515 es **Leg Extension Unilateral Alternado** (clip completo 0–29,5 s, 3 por pierna). Curl alternado con supinación: pidió 3 por brazo, pero la serie grabada tiene 2 por brazo → clip con la serie completa (25,5–47,8 s).
- 1000232512/513 (máquina de discos amarilla) NO son press militar según Joaquín: nombre pendiente.

## v1.106.4 (13-dic) — Tanda de videos del 13-dic con los nombres de Joaquín (30 videos en total)
- Nombres confirmados por Joaquín en la página de revisión. Nuevos en `EX_VIDEOS`: Extensión de Tríceps Bilateral en Polea · Curl de Bíceps Bilateral en Polea de Frente · Curl Martillo Bilateral con Mancuernas Parado · Curl Alternado con Supinación Parado · Curl de Bíceps Bilateral con Mancuernas Parado · Press de Pecho Sentado en Máquina con Discos (1000232512) · Press Clavicular Sentado en Máquina con Discos (1000232513) · Curl Predicador Unilateral en Máquina · Leg Extension Unilateral (1000232516) · Leg Extension Unilateral Alternado (1000232515).
- El primero se llama ahora **Press de Pecho Sentado en Máquina con Peso Integrado** (con "Press de Pecho en Máquina Sentado" en `also`, el nombre usado en rutinas).
- Curl Martillo Bilateral con Mancuernas Sentado y Curl de Bíceps Bilateral con Mancuernas Sentado: Joaquín les puso el mismo nombre que los videos que ya existían → se REEMPLAZARON por las tomas nuevas (`curl-martillo-sentado-2.mp4`, `curl-biceps-sentado-2.mp4`; se borraron `curl-martillo-inclinado` y `curl-biceps-sentado`).
- Revisado con node que cada nombre calza con un solo video (`sameEx`).

## v1.106.5 (13-dic) — Líneas entre Promedio / Objetivo / vs sem. ant.
- Pedido de Joaquín: en "La semana en números" las 3 columnas del final llevan una línea entre ellas y un tono distinto cada una (Promedio azul más marcado, Objetivo azul suave, vs sem. ant. violeta suave). Solo CSS (`.tl .sumc/.goalc/.vsc`).

## v1.106.6 (13-dic) — ⚠ de pasos bajos solo bajo 1.000
- Joaquín: dar 1.000–3.000 pasos no es raro (un día en la casa), así que los pasos BAJOS ya no se marcan como fuera de lo habitual; solo menos de 1.000 ("¿se le olvidó anotarlos o no llevó el celular?"). Los pasos altos siguen marcándose desde el doble de lo habitual.

## v1.106.7 (13-dic) — Últimos 3 videos del Fullbody (33 videos en total)
- **Extensión de Tríceps Bilateral en Polea con Espalda Apoyada** (archivo "Extensión_Bilateral_Agarre_V", agarre en V, espalda contra la columna; 0–11,8 s con el setup de tomar el agarre arriba).
- **Elevación Lateral Unilateral en Polea** (VID_20260914, 0–14,5 s, recortado a la persona porque se veía chica; `also` "Elevaciones Laterales en Polea", otro nombre usado en rutinas).
- **Remo T con Apoyo de Pecho Agarre Neutro** (VID_20261205, máquina amarilla, 0–15,6 s; `also` "Remo" = nombre usado en rutinas). Nombre puesto por Claude: confirmar con Joaquín.
- Pendiente pedido por Joaquín (13-dic, "quizá mañana"): lista de todos los videos por grupo muscular, dejarlos como ejercicios de la biblioteca con su nombre, y ajustar los nombres en las rutinas de los clientes para que cada ejercicio tenga su video y sus tips.

## v1.106.8 (13-dic) — Peso: promedio de la semana anterior y cuánto cambió
- Joaquín: en "La semana en números", la columna "vs sem. ant." del peso (y del peso corregido) muestra el promedio de la semana anterior ("sem. ant. 73,8") y la diferencia: en gramos si es menos de 1 kg (redondeado a 10 g, ej. "−590 g") y en kg si es más ("+1,2 kg"). Antes quedaba vacío si faltaba algo. Si la semana anterior no tuvo pesajes, usa la última semana con pesajes de hasta 5 semanas atrás y lo indica ("hace 3 sem."). `wVs()` dentro de `weekTable`, que ahora recibe `hist` (los 120 días que ya carga el check-in).

## v1.106.9 (13-dic) — Aviso de periodo arriba en el Check-in
- Joaquín: una clienta marcó en su check-in que está con su periodo y no se veía arriba. Ahora, justo bajo el encabezado del Check-in del coach, sale un aviso rosado "🩸 Está con su periodo esta semana (lo marcó en el check-in)" si la respuesta `ci.ciclo` (check-in 1-1, pregunta "¿Estás en tu ciclo menstrual?") o `ci.nMenst` (solo nutrición) es "Sí", o si registró un periodo en "Mi ciclo" y lo comparte (fechas incluidas). Recuerda que puede explicar retención, hambre/antojos, menos energía o digestión, y agrega lo que notó (`nCiclo`) si respondió.

## v1.106.10 (13-dic) — Republicación por falla de GitHub Pages
- Tras publicar la v1.106.9, GitHub Pages sirvió `sw.js` y `js/config.js` VACÍOS (0 bytes; en el repo estaban bien) y la app no cargaba. Se republicó con otro número para forzar un despliegue nuevo. Si vuelve a pasar: revisar con fetch('/coach-app/sw.js?q='+Math.random()) el tamaño servido y republicar.

## v1.107.0 (14-dic) — Piel "Carbón" + pedidos de Joaquín sobre la propuesta visual + panel que borraba lo escrito
Joaquín eligió en el lienzo de propuestas (artifact "IMA · 3 propuestas visuales", página "Carbón v2") la estética **Carbón**: negro neutro + Plus Jakarta Sans, rojo solo para la acción principal y "hoy"; tema claro con fondo arena cálido (#e9e7e3) y tarjetas blancas (más contraste que el gris anterior).
- **CSS**: bloque "v1.107.0 · Piel Carbón" al final de app.css (pisa tokens y componentes; no se borró nada anterior). Tokens nuevos: `--fire` (racha), `--mc/--ml/--mp` (CHO lila, lípidos celeste, proteína rosa: ya no chocan con pendiente/hecho), `--i-*` (colores de los íconos), `--acc-t`. index.html carga Plus Jakarta Sans (antes Inter). `overscroll-behavior: none` en html/body: sin "tirar para recargar" ni gesto de atrás por accidente.
- **js/duo.js** (nuevo, en SHELL): íconos de color rellenos `duo(name, size)` (agua, kcal, macros, pasos, sueno, peso, cardio, digestion, foco, retro, comida, pesa, habito, estres), `themeDuo(tema)` para el foco por tema y `flame()` para la racha.
- **Inicio**: arriba logo + "INTELIGENCIA MUSCULAR APLICADA" en una línea; abajo el saludo ("Buenos días/tardes/noches, Nombre") con ? y campana a la misma altura. Retro nueva arriba (`fbNewCard`) con barra de cuánto del video vio (`fbreplies/{sem}.viewed`) y como pendiente rojo hasta verla ≥ 90 % (`fbViewed`); vista, baja al final. Si el video no se puede medir (YouTube/link) abrirlo cuenta como visto (player.js). Foco de la semana al final con ícono por tema y punteo. Racha: término medio (llama animada chica, color `--fire`, sin degradado). Calorías/agua/pasos: anillo "llevas X / de Y"; macros "X de Y g" con su color.
- **Sueño**: el coach define hora ideal de acostarse/despertar en Datos y objetivos (`client.sleepBed`, `client.sleepWake`); el cliente la ve en Sueño y se prellena. El inicio muestra "23:40 → 07:10".
- **Peso**: "¿A qué hora te pesaste?" opcional (`day.weightTm`). Si la pone, también va a `weightT` (recordatorio de pesaje); si no, `weightT` sigue siendo la hora en que anotó.
- **Cardio**: tipo en botones (Caminata, Trote, Bicicleta, Elíptica, Remo, Natación, Escaladora, Clase, Otro + cuál), minutos, intensidad Suave/Moderada/Intensa, nota; arriba "Lo que te programó tu coach". Se guarda en `day.cardio[]` {type, min, int, note, t} (igual que antes + note).
- **Digestión** (hoja `gutNote`): deposiciones, Bristol del día (`day.bristol`, con "Consultar escala de Bristol" que muestra los 7 tipos dibujados), molestias marcadas (`day.gutSx` {list, int, when, note}); si marca "Ninguna" no pregunta intensidad ni cuándo. `day.gut` se sigue llenando con el resumen en texto (lo leen el check-in y el panel de antes).
- **Comida**: anillo "llevas", "Carbohidratos/Lípidos/Proteína X de Y g", total de cada comida con kcal + C/L/P de colores (los macros por alimento ya existían). Los nombres siguen siendo Comida 1…N (pendiente confirmar con Joaquín si quiere Desayuno/Colación/Almuerzo/Once/Cena).
- **Sesión (train.js)**: "Video y tips de ejecución" en un desplegable (`vtipsHtml`: video arriba, tips del coach abajo); "Tu setup" grande (`setupHtml`, usa `exnotes/{exId}`, se edita con `setupEdit`); comentario del coach como globo "JR"; "🎯 Sugerido por tu coach: X kg" (kg por serie o `wSug`), si no hay, "Sugerido por IMA" (`nextHint`). Aviso de rango (`rangeWarn`): serie bajo el rango del plan → rojo "baja el peso"; pero si la serie anterior se hizo con menos reserva que la pedida (RIR 0/fallo vs RIR 1) → ámbar "guarda esa rep en la serie anterior". Técnica: peor rojo suave, igual neutro, mejor verde suave. "¿Sentiste dolor o molestia?" No/Sí en cada ejercicio (`ex.painAns`); Sí despliega cuánto/dónde y manda a `pains` como antes (se quitó el botón "Me molestó").
- **Panel · Resumen**: tarjetas nuevas Sueño (hora promedio de acostarse y despertar de los últimos 7 días, horas, detalle por día con las trasnochadas en amarillo vs su hora ideal), Cardio (cada sesión de la semana con tipo, minutos, intensidad y lo programado) y Digestión (deposiciones/día, Bristol más frecuente, cada molestia con intensidad, día y cuándo). Solo salen si hay datos: las semanas ya empezadas sin estos registros no muestran nada faltante y el check-in no pide nada nuevo.
- **Bug del panel (Joaquín: "anoté el foco por tema y se me borró"; "deslizaba y me llevaba a otro lado mientras grababa")**: (1) el editor de la retro (link, resumen, capítulos, mensaje y foco por tema) guarda un **borrador en el navegador** (`ima-fbdraft-{cid}-{sem}`) mientras escribes; al volver, recargar o redibujar se recupera, con aviso "Tienes un borrador sin publicar · Descartar". Se borra al publicar. Antes cada redibujo/volver a la pestaña recargaba el foco desde lo publicado. (2) `paint()`: en el panel, un campo editado y aún no guardado no se pisa al redibujar si lo del servidor no cambió. (3) Mientras grabas no se redibuja por datos nuevos y no se puede salir de la ficha del cliente (sí moverse entre sus pestañas): el gesto de atrás queda anulado con aviso. (4) overscroll desactivado (trackpad/gesto de atrás y "tirar para recargar").
- Probado en modo demo con Chromium emulando iPhone 13 y Pixel 7 (inicio, comida, entreno, sesión, progreso, más, sueño, peso, digestión, check-in, hojas de cardio y digestión, tema claro) sin errores de consola; panel: borrador que sobrevive a redibujos y a recargar. WebKit real no se pudo instalar en el entorno (descarga bloqueada): en iPhone se revisaron a mano los puntos de Safari (fallbacks de color-mix, -webkit-backdrop-filter, marcador de details, campos de hora vacíos).

## v1.108.0 (14-dic) — Retros de semanas anteriores en el Timeline + porciones del manual en la base de alimentos (pedidos de Joaquín)
- **Mi retroalimentación (Timeline del cliente)**: un cliente empezó su semana nueva sin ver el video de la anterior y la retro ya no salía en el inicio (regla v1.105.2). Ahora el Timeline tiene la tarjeta "Mi retroalimentación" (`fbHistoryCard`/`fbHistory` en client.js; solo con `has("feedback")`): todas las retros publicadas (`clients/{id}/feedbacks/*` con `at`), de la más nueva a la más vieja, "Para esta semana" / "Semana N" (N = semana para la que es), fecha y estado (✓ Vista / Llevas el X % / Sin ver, con barrita y badge "Nuevo"/"A medias"; "El video ya no está disponible" si se borró de Drive a las 4 semanas). Al tocar abre el mismo reproductor (`openFeedback` con `data-w`) y guarda el % visto en `fbreplies/{semana}`. El título del reproductor dice la semana. El inicio no cambia (sigue mostrando solo la de la semana en curso).
- **Porciones del manual en la base** (`scripts/base-alimentos/porciones.py`): manual = `js/intercambio.js` (su Base NT, la misma de los planes) + 13 alimentos que solo están en su guía PDF "Porciones de Intercambio" (Drive, oct-2026: pan de molde blanco 2 reb. 60 g, pan rallado, crutones, fideos de arroz cocidos, pan pita, granola ⅓ taza 30 g, yuca, berros, repollo morado, rúcula, porotos verdes crudos, arándanos ¾ taza 115 g, mango ½ taza 100 g). **505 alimentos de REAL_FOODS** quedaron con el **grupo, los g de 1 porción y la medida casera del manual** (ej. todas las leches semidescremadas, incluidas sin lactosa y 1–2 %: Lácteos medios, 1 taza = 200 g). La medida casera anterior, si era otra, queda como 2ª medida (columnas 10–11, `medida2`/`medida2G`; ej. "1 pechuga 300 g"). Aceites que el manual no nombra (coco, palta, sésamo, ghee…) = 4 cdtas 20 g. Lo que el manual no trae (mozzarella, cottage, kéfir, cajú, pollo crudo, hígado, KFC…) quedó igual (porción calculada por macros). Script idempotente: reescribe solo esas filas.
  - Cambios de grupo por seguir el manual: quesos maduros (chanco, gouda, cheddar, parmesano…) pasan de Carnes grasas a **Lácteos altos**; leche entera → Lácteos altos; leche descremada → bajos; leches con sabor → medios (½ taza 100 g); tofu → Lácteos medios; acelga/espinaca crudas → libre consumo, acelga cocida → generales; kétchup → Verduras generales; tocino → Aceites y grasas; trutros de pollo → Carnes grasas; carne molida 10 % o más → corriente (grasas), 5 % → tártaro (magra); huevo de codorniz y clara → Carnes magras.
  - Diferencias entre intercambio.js y el PDF (se usó intercambio.js; avisarle): quínoa cocida 120 g vs 110 g en el PDF; quesillo light 80 g vs 90 g.
- **Envasados**: `js/offporc.js` (ver tabla de archivos). `getOffCL` (data.js) les pone `cat`, `portion`, `icPor: true` y la medida del manual (si la etiqueta trae porción, la del manual queda como 2ª medida). `ownPor` ya no muestra "Porción" para `icPor` (decisión del 20-nov: el cliente no ve porciones de intercambio).
- **Registro**: `medidaInfo` (voice.js) ahora entiende "¾ taza", "1 ½ taza", "2 ½ cdas", "3/4 de unidad", usa la 1ª alternativa de "3 cdas o ¼ taza" y pone la unidad en singular (`parseMedida`). `medidaInfo2` = 2ª medida, solo si no casi coincide con la del manual (±25 %). En "¿Cómo lo vas a registrar?" salen Gramos + medida del manual (+ 2ª medida). La voz también reconoce la 2ª medida ("1 pechuga").
- **Panel · Alimentación**: vuelve a mostrarse "Porciones por grupo · según tu manual de intercambio" (la tabla `grpT` estaba calculada pero no se dibujaba). Usa la porción VIGENTE del manual por nombre del alimento (`basePor`) o por código del envasado (`OFF_POR`), no la guardada en el registro, así las semanas pasadas también cuentan con 200 ml = 1 porción de leche.
- Probado en modo demo (Pixel 7): Timeline con 2 retros (abre la de la semana 3 con su título), registro de leche semidescremada ("taza (200 g)"), pechuga cocida, avena ("cda (7 g)"), queso chanco ("tajada laminada (40 g)"), lenteja cocida; panel Alimentación con la tabla por grupo; sin errores de consola.

## v1.108.1 (14-dic) — Aviso de la retro anterior sin ver (pedido de Joaquín)
- Si el cliente no vio (≥ 90 %) el video de la retro de la **semana inmediatamente anterior** (ya salió del inicio por la regla v1.105.2), ahora le aparece en el inicio la tarjeta "No alcanzaste a ver tu retroalimentación · La de la semana N · llevas el X %" (con barrita; abre ese video con `openFeedback` + `data-w`) y el pendiente rojo "Ver tu retroalimentación de la semana N" (lleva a `#timeline`). `prevUnseenFb()` en client.js usa `fbHistory()`; solo la semana N−1 y solo si tiene video, para no acumular avisos de semanas viejas. Desaparece al verla completa. Probado en demo (Pixel 7) sin errores.

## v1.109.0 (14-dic) — Sesión con el diseño de la propuesta Carbón + hojas de RIR/técnica que se iban hacia abajo
- **Bug** (Joaquín, captura en Android: "se me va para abajo lo de RIR y técnica"): la regla `.sug` de la insignia "🎯 kg sugerido" del panel (v1.10x) tenía `white-space: nowrap` y pisaba la sugerencia de la sesión: el texto largo (p. ej. "Serie 1 derecha: mismo peso que la izquierda…") se salía por la derecha, la página quedaba más ancha que la pantalla y las hojas (RIR, técnica) se abrían corridas hacia abajo/derecha. La del panel ahora es `.sugk`. Además `html { overflow-x: hidden }` + `overflow-x: clip` como respaldo: nada puede ensanchar la página. Revisado a 360 px de ancho en todas las pantallas del cliente: ninguna se sale.
- **Sesión** (Joaquín: "me había gustado el diseño que me propusiste en entrenamiento"): encabezado con "Ejercicio X de N"; los ejercicios terminados quedan arriba en una línea (✓, series hechas, 🏆 si hubo récord, se tocan para volver); la tarjeta lleva el nombre grande, el plan en etiquetas (series, reps, RIR, tempo, descanso) y las herramientas (📈 Progreso, Reemplazos SOS, Izq/Der) abajo; el recuadro rojo "Lo que tienes que hacer hoy" pasó a una tabla **"Hoy toca · La última vez"** por serie (con ambos lados si es unilateral) donde va el peso sugerido (🎯 tu coach, o IMA si no dejaste); las series en cuadros de 48 px; abajo "Lo que sigue" con el resto de ejercicios (💬 si tienen comentario tuyo). Se mantienen la técnica y el RIR por serie, las notas, aproximación, lados, SOS, dolor y la barra de descanso. La "última vez" ya no se repite bajo cada serie (está en la tabla); bajo la serie queda "Hoy: …", la nota de la última vez y los avisos de rango.


## v1.117.0 · Panel del coach con la vista Carbón
- Menú lateral con íconos (Hoy con contador rojo, Clientes con total, Biblioteca), logo + "IMA · Panel coach".
- Arriba solo "Con pendientes" (clientes con pendientes tuyos, rojos primero, con su número); el resto plegado en "Al día", agrupado por servicio. El cliente abierto siempre queda visible.
- Hoy en dos columnas en PC: pendientes por cliente (avatar, servicio, semana; filas planas clicables) a la izquierda y "Ayer en resumen" a la derecha. En celular, una columna.
- Ficha: encabezado más grande, "Ver como cliente" destacado, pestañas con subrayado rojo. Clientes: KPIs y tabla en tarjetas planas.
- Ícono nuevo `I.users`.

## v1.110.0 (14-dic) — Descartar pendientes (pedido de Joaquín: a una clienta le salía el check-in de la semana 2 pendiente estando ya en la 4)
- **✕ junto a cada pendiente** del panel (Hoy, chips de la ficha, lista plegada de Clientes) y botón **"Descartar"** en la barra "Listo · siguiente" (descarta y pasa al próximo). Se guarda en el doc del cliente: `dismissed: [{t, at}]` (lista, para que el merge la reemplace entera). `alertsFor` filtra con `hideDismissed` por el texto exacto del pendiente y deja los escondidos en `A.hidden`. Si el texto cambia (otra semana, otro número de atrasados) vuelve a salir solo. Se limpian a los 60 días.
- En la ficha, botón punteado **"N descartados"** → hoja con cada uno y **Restaurar**.
- **Lógica del check-in no enviado** (alerts.js): ya no se pide si el cliente mandó el check-in de una semana posterior, ni pasado el plazo de 3 días (`ciDeadline`), igual que en la app del cliente.
- Probado en modo demo (descartar, contador, restaurar; sin errores).

## v1.111.0 (14-dic) — Kg sugerido = lo que hizo en su última sesión (pedido de Joaquín)
- En Entrenamiento → semana a semana (retro de la rutina), en "Semana N · lo que va a hacer" de cada ejercicio: botón **"⤵ kg de la última"**, que copia a cada serie el kg que hizo en su última sesión de ESA rutina (unilateral: el lado izquierdo; si ahora tiene más series, repite el de la última). Arriba de la rutina, botón para hacerlo en **todos los ejercicios**. Después ajusta a mano lo que quiera. Se guarda solo (Deshacer funciona) y sigue la regla del kg sugerido por semana (`wWeek`).
- `lastWs(cell)` y `putLastW(k, ws)` en coach.js. Probado en modo demo.

## v1.111.1 (14-dic) — El video de "Leg Curl Sentado" era de abductores
- Joaquín vio en una rutina que el video del Leg Curl Sentado muestra abductores. `videos/leg-curl-sentado.mp4` (original VID_20261201, máquina "Piernas 04", inclinado hacia adelante) es en realidad **abductores**: en v1.103.4 se identificó mal como Leg Curl. Se quitó de `EX_VIDEOS` (el archivo queda en el repo sin uso). **Falta el video real de Leg Curl Sentado.**
- Ojo: el tip "mantén el torso neutro" del Leg Curl (12-dic) se cambió porque en ese video "se inclinaba hacia adelante"; ese criterio venía del video equivocado.

## v1.111.2 (14-dic) — Los videos de la app entran solos a la biblioteca (pedido de Joaquín)
- Los videos (EX_VIDEOS) se enlazan por nombre, pero sus nombres no estaban en `library/exercises`, así que no aparecían para elegirlos al editar rutinas (caso: tiene Press de Pecho Sentado en Máquina **con Discos** y le salía el video de **Peso Integrado**, porque su nombre genérico "Press de Pecho en Máquina Sentado" es alias del de peso integrado).
- `libAddVideos()`: al abrir Biblioteca, cada video sin un ejercicio que calce (`ownVideo`) se agrega con su nombre exacto y grupo adivinado (`guessMuscle`); avisa cuántos agregó. No toca nada si no pudo leer la biblioteca.
- El autocompletado de nombres en las rutinas (`#exlib`) incluye además todos los nombres de video, marcados "🎥 con video".

## v1.111.3 (14-dic) — Video real de Leg Curl Sentado
- Joaquín mandó VID_20261104_122748319_2 (leg curl sentado, máquina de piernas elevadas, mismo gimnasio de luces moradas). Clip 0–19,6 s (posición de inicio con piernas estiradas + 3 reps, termina estirado), recortado al 62 % izquierdo para que la persona se vea más grande, sin audio: `videos/leg-curl-sentado-2.mp4` (152 KB). Vuelve "Leg Curl Sentado" a `EX_VIDEOS` con sus `also`.
- El clip anterior de abductores inclinado quedó como `videos/abductores-inclinado-sin-uso.mp4` (sin enlazar; preguntar a Joaquín si lo quiere como ejercicio propio).

## v1.111.4 (14-dic) — Nombre, video y tips del ejercicio se actualizan al tiro para el cliente
- Joaquín cambió en una rutina "Press de Pecho…" por "Press Clavicular Sentado en Máquina con Discos" y en la vista cliente seguía el video de peso integrado: `routineFor` le mostraba la versión de la semana (`changes.base`) porque el cliente ya había entrenado esa semana y los cambios esperan a la siguiente.
- Ahora `routineFor` toma siempre de la versión actual lo FIJO del ejercicio: `name, libId, video, notes (tips), tempo, rest, alts` (además de `uni` y `pair`). Solo series/reps/RIR/kg sugerido y el comentario de la semana esperan a la semana siguiente. El aviso de "modificaciones" sigue saliendo la semana siguiente como antes.

## v1.111.5 (14-dic) — Abductores tenía un video de leg curl
- Joaquín: "Abductores en Máquina sigue teniendo el video de leg curl". `abductores.mp4` (VID_20261023, piernas elevadas hacia adelante, luces moradas) es otra toma de **Leg Curl Sentado** → queda sin enlazar como `videos/leg-curl-sentado-otra-toma-sin-uso.mp4` (el Leg Curl usa `leg-curl-sentado-2.mp4`, que mandó hoy).
- **Abductores en Máquina** ahora usa el clip de la máquina "Piernas 04" con el torso inclinado hacia adelante (VID_20261201, 9 s): `videos/abductores-maquina-2.mp4`. Este es el que Joaquín reconoció hoy como abductores.
- Historial de confusiones con estos tres videos (v1.103.4, v1.104.2–3, v1.111.1): ante la duda, preguntarle a Joaquín qué ejercicio es antes de enlazarlo.

## v1.112.0 (14-dic) — Criterios de "¿Qué tan preparado llegó?" ajustados por Joaquín (sessinfo.js)
- **Comida antes de entrenar**: "Comí más" pasa a verde (pudo comer algo que le ayudó a rendir; depende de qué y de cuánto antes).
- **Cuánto antes comió** (`mealSt`): 30 min–2 h verde · **menos de 30 min verde solo si respondió "Sí, lo que tocaba"** (preentreno rápido o lo primero al despertar, si eso le indicó Joaquín), si no amarillo · 2–3 h amarillo (antes verde) · más de 3 h amarillo · en ayunas rojo. Se descartó preguntar gramos de carbohidratos ("es mucho preguntar").
- **Agua antes de entrenar**: opciones nuevas "Menos de 600 ml" (amarillo) · "600 ml a 1 L" · "1 a 1,5 L" · "1,5 L o más" (verdes). Las respuestas antiguas (lt500 / 500_1) se siguen leyendo.
- **Pasos del día anterior**: verde desde 90 % (antes 95 %), amarillo 80–89 %, rojo < 80 %.
- Agua y carbohidratos del día anterior y sueño: sin cambios. Pendiente de confirmar con Joaquín: menos de 600 ml quedó en amarillo (¿rojo?); 2–3 h quedó en amarillo completo (él dudó entre 2 h o 2,5 h).

## v1.112.1 (14-dic) — Ajuste de Joaquín a los criterios de preparación
- "Comí más" vuelve a **amarillo** (pudo rendirle, o dejarlo hinchado/con distensión y no poder esforzarse).
- Cuánto antes comió: opciones "2 a 2,5 h" (verde) y "2,5 a 3 h" (amarillo) en vez de "2 a 3 h" → **verde de 30 min a 2,5 h, amarillo desde 2,5 h**. Respuestas antiguas "2 a 3 h" se leen como amarillo. Menos de 30 min: verde solo con "Sí, lo que tocaba" (Joaquín lo aprobó, con el ojo de que el preentreno calculado puede ser mucho para digerir en < 30 min según el cliente).

## v1.113.0 (14-dic) — Check-in: horas de dormir/despertar promedio y ⚠ de alimentación que lleva al día
- "La semana en números" (weekTable), en Hidratación y descanso: filas **Hora de dormir** y **Hora de despertar** con la hora de cada día, el **promedio** (la de dormir cruza medianoche: 23:30 y 0:30 → 0:00), su horario ideal (`sleepBed`/`sleepWake`) en Objetivo y el promedio de la semana anterior en "vs sem. ant.".
- En Alimentación (kcal, CHO, lípidos, proteína), el ⚠ de día fuera de lo habitual es clickeable (`goFoodDay`): baja a "2 · Alimentación · macros del día a día", abre ese día con lo que comió y lo destaca un momento (`tr.dayrow[data-d]`, clase `flash`).
- Probado en demo.
- Consulta de Joaquín sobre micronutrientes (calcio 448 mg/día con ~4 lácteos): los valores por 100 g (USDA) están bien, pero solo cuentan alimentos con nombre exacto en `MICROS`; los envasados de Open Food Facts traen solo fibra, azúcares, grasa saturada y sodio (calcio = 0) y los alimentos creados por el cliente/preparaciones no tienen micros → el calcio queda subestimado. Además la "cobertura" se calcula por kcal y cuenta los envasados como cubiertos aunque les falte el calcio. Mejora propuesta (pendiente de aprobación): cobertura por nutriente y completar micros de envasados con su equivalente genérico.

## v1.114.0 (14-dic) — Micronutrientes: equivalente genérico para envasados y cobertura por nutriente (aprobado por Joaquín)
- Alimentos sin micros propios (envasados de Open Food Facts, productos sin nombre exacto en `MICROS`) toman los micros de su **equivalente genérico** de `REAL_FOODS` con micros: mismo grupo de intercambio (`it.cat`) o misma primera palabra (yoghurt/yogur → yogurt), con macros por 100 g parecidos (kcal ±35 %, proteína y lípidos ±6 g, CHO ±10 g), el más cercano. Lo que trae la etiqueta (fibra, azúcares, saturada, sodio) manda sobre el genérico. Probado sobre los lácteos de offchile.js: 661 de 1.325 encuentran equivalente (leches descremadas/semidescremadas → leche, kéfir → kéfir…).
- Tabla de micros: columna **"dato en X %"** por nutriente (kcal de lo comido que tiene ese dato); bajo 70 % el valor sale con badge "bajo-estimado" y sin color de juicio. Desplegable con la lista "alimento → equivalente usado".

## v1.115.0 (14-dic) — Tendencia de consumo del check-in: comparar con la semana anterior (o con el formulario de ingreso)
- En "Su check-in" → Encuesta de tendencia de consumo: botón **"⇄ vs semana anterior"** que superpone (sin recargar, con transición) una 2ª barra rayada con lo que respondió la semana anterior, debajo de la barra de esta semana, más el cambio (▲/▼ n, "antes N×") y una leyenda. Estado `CI_FCMP` (queda activo al cambiar de semana).
- Si no hay check-in de la semana anterior (ej. primera semana de un cliente), compara con su **formulario de ingreso**: `c.freqIntake` ({clave f_…: "0".."6" | "Todos los días"}), que Joaquín carga una vez con "＋ Cargar formulario de ingreso" (hoja con cada alimento de la encuesta y un selector); después el botón dice "⇄ vs formulario de ingreso" y el cambio "al ingresar N×". Editable con "✎ Ingreso".
- La pantalla de check-in ahora carga siempre todos los check-ins del cliente (`CW.cis`), no solo para los de solo nutrición.
- Ojo: la clase CSS es `.freq.fcmp` (`.cmp` ya existía para el comparador de fotos y rompía el diseño). Probado en demo con ambos casos.

## v1.116.0 (14-dic) — Pendientes: lo que hace el coach vs lo que le toca al cliente (pedido de Joaquín)
- "Yo no puedo pagar ni enviar el check-in por ellos: eso no es un pendiente mío". `alertsFor` ahora separa con `splitWho`: lo del cliente (`CLIENT_TASK` en alerts.js: bienvenida/entrar a la app, armar rutinas o calcular macros él mismo, pagos, check-in no enviado / hoy le toca, entrenamientos atrasados o que faltan, registro de comida, pesajes, "empieza el…") queda en `A.cli`. `A` (lo que usan Hoy, la campana, los chips, los conteos y los descartables) queda solo con trabajo del coach.
- **Puntito partido** (`lvDuo`, CSS `.lv2`): mitad izquierda = nivel de lo tuyo, mitad derecha = nivel de lo del cliente, mismo código de colores (rojo/amarillo/verde). En la barra lateral y en la tabla de Clientes (con leyenda).
- En la ficha, debajo de los pendientes, línea **"Le toca a {nombre}:"** con lo del cliente (sin ✕, porque no es trabajo tuyo).
- Si aparece algo mal clasificado, se ajusta en `CLIENT_TASK` (regex sobre el texto del pendiente). Probado en demo.

## v1.116.1 (14-dic) — Pantalla que se movía sola + descartar grises
- **Scroll que saltaba** (Joaquín: "mientras me deslizo se mueve sola la pantalla, no tengo control"): `render()` (app.js) guardaba `scrollY` ANTES de cargar la vista (async) y al pintar volvía a esa posición aunque ya te hubieras movido. Ahora se toma justo antes de `paint` y solo se corrige si el redibujo la cambió. Además los redibujos automáticos (`db.onStale` → `renderWhenStill`, y `liveRender` del panel) esperan a que pase 1,5 s sin deslizar (`window.imaMoving()`, escucha scroll/wheel/touch).
- **Descartar grises** (Joaquín: "tuve que hacer 1000 clics, decía 5 descartados y volvía a aparecer"): en demo el ✕ funciona; lo que pasaba es que los avisos de "porciones distintas a la pauta" salían UNO POR OPCIÓN del plan, con textos casi iguales: al descartar uno aparecía el siguiente. Ahora es un solo aviso por plan ("Plan de X: 3 opciones tienen porciones distintas a la pauta (…)"). Y en la ficha, si hay 2+ grises, botón **"✕ todos los grises"** (`pendXinfo`).

## v1.116.2 (15-dic) — GRAVE: la ficha de un cliente quedó pisada con los datos de otro (corregido + reparado)
- **Causa**: "Datos y objetivos" se guardaba 0,3 s después de cambiar un campo usando `CW.cid` (el cliente abierto EN ESE MOMENTO) y leyendo `#dataF` del DOM. Al cambiar los pagos de A y tocar a B en la barra lateral, `CW.cid` ya era B y el formulario seguía siendo el de A: se guardó TODO el formulario de A en la ficha de B. Como el correo "cambió", además borró el acceso de B y dejó el de A apuntando a la ficha de B.
- **Arreglo**: el formulario lleva `data-cid`; `dataSnap()` lee los datos AL CAMBIAR el campo y `saveData(redraw, snap)` guarda en ese cid; si sales de la ficha antes de los 0,3 s se guarda al tiro (hashchange). Cambiar el correo a uno que ya es de OTRO cliente ya no hace nada (antes le quitaba el acceso). Probado en demo: cambiar campo y saltar al instante a otro cliente → el otro no se toca.
- **Reparación única** al abrir el panel (ya cumplió; código quitado en v1.125.1): volvió los campos al respaldo del 4-dic y devolvió los accesos. Los registros (días, entrenos, check-ins, fotos, rutinas, plan) NUNCA se tocaron: están en sus subcolecciones. Deshacer NO servía: el guardado ocurría fuera de la acción, así que no quedó en el historial.

## v1.116.3 (15-dic) — CAUSA RAÍZ de las fichas mezcladas (varios clientes con los mismos pendientes)
- Joaquín actualizó los pagos de varios clientes seguidos y los datos se mezclaron (los pendientes escritos a mano de uno aparecieron en otros).
- **Causa real (app.js `paint`/morphdom, error de v1.107.0)**: al pasar de un cliente a otro, el redibujo REUTILIZA los campos del formulario. (1) La protección "no pisar lo que estás escribiendo" (v1.107.0) conservaba un campo editado si su valor original era igual en el otro cliente (ej. pendientes vacíos o pago vacío en ambos). (2) El atajo `isEqualNode` (si el HTML es igual, no tocar) saltaba campos y formularios enteros que se veían iguales, dejando lo escrito. Resultado: el formulario de B mostraba lo escrito en A y, al cambiar cualquier campo de B, se guardaba TODO en B.
- **Arreglo**: `PAINT_SAME` (misma ruta = mismo cliente y pestaña). La protección de campos y el foco solo aplican con PAINT_SAME; el atajo `isEqualNode` ya no se usa para campos (ni para elementos que los contengan) al cambiar de pantalla. Además (ui.js) `ACTS_PENDING` + `actsSettled()`: `render()` espera a que terminen las acciones que siguen guardando antes de cambiar de cliente (65 lugares guardan en `CW.cid` después de una lectura).
- Probado en demo: escribir pendiente + pago en A, saltar a B y cambiar su ciudad → el formulario de B aparece limpio y cada dato queda en su ficha; la protección de v1.107 (no borrar lo que escribes si la pantalla se actualiza sola en el mismo cliente) sigue funcionando.

## v1.117.1 (15-dic) — publicar de verdad los arreglos 1.116.2–1.116.3
- En paralelo se publicó v1.117.0 (panel con la vista Carbón) que dejó `sw.js` VERSION = v11700; mis sed de versión (v11620/v11630) no aplicaron, así que el service worker no cambió y los celulares/PC seguían con el código viejo. Subido a v11710 / 1.117.1. Regla: antes de subir versión, leer la ACTUAL de config.js y sw.js (no asumir la anterior).

## v1.117.2 (15-dic) — Accesos cruzados se revisan siempre
- Reparación de una sola vez (ya cumplió; código quitado en v1.125.1).

## v1.117.3 (15-dic) — Limpieza de pendientes copiados a otras fichas
- Reparación de una sola vez (ya cumplió; código quitado en v1.125.1).

## v1.117.4 (15-dic) — Corrección de los datos cruzados (comparado con el respaldo del 13-dic)
- Se comparó campo por campo un respaldo actual con el del 13-dic y cada campo volvió a su valor SOLO si aún tenía el valor copiado. Reparación de una sola vez (código quitado en v1.125.1).
- Lección: un comentario `//` mal puesto dejaba sin efecto una de las limpiezas en v1.117.3.

## v1.118.0 (15-dic) — Nombres de ejercicios unificados: Pecho, Espalda y Hombros (revisados por Joaquín)
- Joaquín revisó en la página "Ejercicios de clientes vs videos IMA" (artifact fb7c5ed6-9b52-44e1-9359-b76224185a61: nombres de las rutinas por grupo muscular → video, ejercicios nuevos, "cambia según el cliente", nombre nuevo y video de ejemplo). Se aplicó SOLO lo revisado (Pecho, Espalda, Hombros); Bíceps en adelante queda pendiente (la página guarda su avance en su navegador, pero tiene los nombres de ANTES de este cambio: regenerarla antes de seguir).
- **Videos renombrados** (exvideos.js; el nombre viejo queda en `also`): PecFly → **PecFly Sentado** · Remo Unilateral en Polea Arrodillado → **Remo Unilateral Alto en Polea Arrodillado** (se quitó el alias "Remo Foco Dorsal Uni PL": el de Joaquín es otra máquina) · Remo T con Apoyo de Pecho → **Remo T Agarre Neutro** · Press Militar con Mancuernas → **Press Militar con Mancuernas Recorrido Completo**. El otro video de Remo T (`remo-t-agarre-neutro.mp4`) quedó sin enlazar: dos videos del mismo ejercicio; preguntar a Joaquín cuál prefiere.
- **Rutinas (53 cambios en 23 rutinas, escritos desde el panel de Joaquín)**: nombre + `libId` del ejercicio y también en `changes.base`, para que el renombre no salga como modificación en rojo. Historial/última vez intactos (van por `exId`). Tips de cada rutina sin tocar. Ejercicios nuevos: PecFly Acostado, Press de Pecho Acostado en Máquina con Agarre Neutro, Press de Pecho HS Sentado en Máquina con Discos, Remo Unilateral Alto en Máquina con Discos Agarre Supino, Remo Unilateral Alto en Polea Sentado, Remo Gironda Bilateral con Agarre Neutro 45° de Abducción de Codo, Remo con Apoyo en Pecho en Máquina Agarre Neutro, Press Militar 90° en Máquina con Discos / con Peso Integrado, Press Militar Recorrido Completo en Smith, Pull Ups Asistidas en Máquina, Elevaciones Laterales con Mancuernas. "Press de Pecho"/"Press de Pecho en Máquina Sentado" cambia según el cliente: Press Clavicular Sentado en Máquina con Discos o Peso Integrado. Joaquín juntó Remo T Espalda Completa y Remo T Trapecio y DP en Remo T Agarre Neutro.
- **Biblioteca**: 145 → 136 (se renombraron los ítems viejos y se borraron 9 que ya nadie usa). Tips vacíos completados desde los ítems viejos; "Remo Unilateral Alto en Polea Arrodillado" lleva los tips del video arrodillado.
- Respaldo previo (biblioteca + todas las rutinas) en localStorage del navegador integrado: `ima-bk-nombres-1512`.
- templates.js: nombres de plantillas actualizados igual.
- Pendiente: "video de ejemplo (máquina parecida)" con aviso al cliente — Joaquín no lo usó en esta tanda; hacerlo cuando lo elija para algún ejercicio.

## v1.118.1 (15-dic) — Blindaje contra datos cruzados, pisados o borrados (revisión completa pedida por Joaquín)
Tras el incidente del 14/15-dic Joaquín pidió revisar qué otros errores de ese tipo podían pasar. Se cerraron estas familias:
1. **Escribir en el cliente equivocado** (ya en v1.116.2–3): formularios con `data-cid`; `actsSettled()` en `render()`; los campos no se arrastran al cambiar de cliente. NUEVO: `window.IMA_VIEW_KEY` (coach: `cid|semana`; cliente: `cid|día`) → cambiar de **semana** (Check-in, Timeline) o de **día** (app del cliente) cuenta como otra pantalla: los campos de una semana/día no pasan a la otra.
2. **Formulario viejo que pisa datos nuevos** (otro dispositivo, pestaña abierta desde antes): "Datos y objetivos" guarda SOLO los campos que cambiaste (`isDirty` contra `defaultValue`/`defaultSelected`; después de guardar, lo guardado pasa a ser el valor original). Probado: otro dispositivo cambia las notas, aquí cambio la ciudad → las notas nuevas se mantienen.
3. **Rutina editada en dos dispositivos**: `saveRoutine` compara con el servidor (`db.getServer`); si otro dispositivo la guardó después de que la abriste aquí (`r.updatedAt` o `RE.at`), pregunta "¿Reemplazarla con lo que tienes en esta pantalla?" — Cancelar carga la versión del otro dispositivo. La app del cliente no escribe `updatedAt` en rutinas (sin falsos avisos).
4. **Plan de alimentación**: `savePlan` escribía `plans` con TODAS las etapas de la copia en pantalla (podía pisar con datos viejos otra etapa); ahora solo `plans.{etapa editada}`.
5. **Deshacer que borraba de más**: el historial del panel restauraba el documento ENTERO como estaba antes (borrando lo que el cliente u otra acción cambiaron entretanto en el mismo documento). Ahora `undo.js` anota qué campos tocó cada acción (`g.keys`) y Deshacer devuelve solo esos (reemplazo completo solo si la acción reemplazó o borró el documento). Probado: Pagó → el cliente escribe otro campo → Deshacer revierte el pago y conserva lo del cliente.
- Lo que sigue protegido desde antes: escrituras bloqueadas si no se pudo leer el documento (v1.78.4), respaldo descargable, confirmación al borrar.
- Riesgos que quedan (bajos): dos dispositivos del MISMO cliente registrando el mismo día sin señal (gana el último al sincronizar); mapas anidados al deshacer (subcampos agregados después pueden quedar). Recomendación: respaldo semanal (aviso en Hoy si pasan 7 días).

## (15-dic, datos) Biblioteca pisada por un panel abierto con la versión vieja — rehecho
- Después de v1.118.0, el panel de Joaquín (abierto desde antes) guardó la biblioteca vieja encima (158 ítems) y, como renombrar en la biblioteca corrige las rutinas por `libId` (`libRename`), 4 rutinas de 2 clientes volvieron a "ChestPress". Corregido: esas 4 vuelven a "Press de Pecho Sentado en Máquina con Peso Integrado".
- Limpieza rehecha sobre la biblioteca ACTUAL del servidor (conserva lo que Joaquín agregó entretanto): nombres viejos renombrados a los definitivos o borrados si nadie los usa; "Elevaciones Laterales Polea" de un cliente archivado también pasó a Elevación Lateral Unilateral en Polea. Biblioteca: 150 ejercicios. Respaldo de la biblioteca antes de rehacer: localStorage `ima-bk-lib-1512b` (navegador integrado).
- **Ojo**: el panel guarda la lista ENTERA de la biblioteca (`libSave`), así que un panel abierto desde antes de un cambio de datos hecho desde otro lado puede pisarlo. Tras escribir datos desde el navegador integrado, pedirle a Joaquín que recargue el panel antes de tocar la Biblioteca.

## v1.119.0 (15-dic) — Todo el panel del coach con Carbón v2 (no solo menú, Hoy y encabezado)
- Joaquín: "estábamos mejorando el diseño y se ve casi igual; la idea era que TODO el panel fuera más aesthetic" (referencia: lienzo "IMA · 3 propuestas visuales", página "Carbón v2", artboards Coach · Hoy / Ficha / Clientes). v1.117.0 solo había cambiado menú, Hoy y encabezado; las pestañas de adentro seguían con el estilo antiguo. Se acordó que el diseño del panel sigue en ESTA conversación (no en la otra) para no pisarse.
- CSS: bloque "v1.119.0 · Panel del coach completo con Carbón v2" al final de app.css, todo bajo `.coach` y con variables (sirve al tema claro): tarjetas planas radio 18 y borde fino; títulos de tarjeta en mayúscula chica gris; secciones numeradas (`.tsec`, `.cisec`) sin barra de color a la izquierda (la sección del check-in lleva un punto de su color); cifras de los recuadros (`.sstat`) en blanco con un punto de color junto a la etiqueta (en vez de colorear el número); `.big2` (etapa) en blanco; avatar gris; etapa del encabezado en gris; botones planos (radio 12; primario rojo; ghost con borde fino); "Marcar respondido" neutro hasta marcarlo (verde); campos radio 12 con fondo `--surf2`; insignias redondas 11 px; tablas con cabecera chica gris y filas con línea fina; notas planas; pestañas con subrayado rojo; plan de alimentación: etapas como pestañas planas con un punto de su color y título del plan en blanco (sin bordes gruesos de color); tabla de Clientes compacta.
- `decorateCoach(html)` (coach.js, se aplica en app.js antes de pintar): los títulos de tarjeta que empiezan con emoji (⚖️ 🎯 💬 🎥 🏋️ 📝 …) muestran el ícono de color `duo(…, "sm")` en su lugar (`EMO_ICON`).
- Arreglo: `.coach .cpanel { min-width: 0 }` — el Timeline empujaba la página más allá del ancho de la pantalla (los botones del encabezado quedaban cortados).
- Revisado con capturas en demo (oscuro y claro): Resumen, Datos, Timeline, Etapas, Entrenamiento, Alimentación, Plan, Progreso, Check-in, Biblioteca, Clientes, Hoy.

## v1.119.1 (15-dic) — El panel del coach toma el estilo "B1 · Carbón + Inter" (reemplaza lo de v1.119.0)
- Joaquín vio v1.119.0 (cifras en blanco, avatar gris, etapa gris, íconos de color en títulos) y dijo que no se parecía: quiere el panel como la propuesta **B1 · Carbón + Inter** (lienzo "IMA · 3 propuestas visuales", página b1, artboards B1-c-hoy / B1-c-clientes / B1-c-ficha). El bloque CSS de v1.119.0 se REEMPLAZÓ por "v1.119.1 · Panel del coach con el estilo B1".
- B1: **Inter** en textos y **Barlow Semi Condensed** en cifras (solo en el panel; index.html carga ambas; la app del cliente sigue con Plus Jakarta); tarjetas radio 16 con borde fino; títulos en mayúscula chica gris con **ícono de línea gris** (`decorateCoach` ahora usa `OL(OLI[…])`, íconos de trazo, en vez de `duo`); **cifras con su color** según la meta (como antes); **avatar de color**; **etapa en su color**; insignias en mayúscula 10 px; badge de Hoy naranjo (#FF6A3D); "IMA" en Barlow sin subtítulo.
- Menú lateral: **todos los clientes a la vista, agrupados por servicio** ("Coaching 1 a 1", "Solo entrenamiento", "Solo nutrición") con su punto de estado (antes: "Con pendientes" arriba y "Al día" plegado). Abajo, Biblioteca / Mi registro / Nuevo cliente como filas simples y "Tema claro · Cerrar sesión" en texto.
- Se mantienen: `.coach .cpanel { min-width: 0 }` (Timeline no se sale de la pantalla), "Marcar respondido" neutro hasta marcarlo.

## v1.119.2 (15-dic) — B1 también en el Check-in ("la semana en números") y tablas
- Joaquín: la tabla de la semana en números seguía con el estilo antiguo (columnas azules/moradas). Bloque CSS "v1.119.2": `.tl` sin fondos azules; promedio / objetivo / vs sem. ant. con fondo gris suave (`--surf2`) y línea; objetivo en blanco (antes azul); cifras en Barlow; filas de sección (ENTRENAMIENTO, PESO…) como títulos chicos sin fondo; días que cumplen o no la meta (`okc`/`lowc`/`hic`) con tinte suave y la cifra en su color (verde/amarillo/rojo, como las cifras de B1); número de cada sección del check-in en gris. Mismos tintes suaves en `.xl` y `.side-mac`.

- **v1.120.0 · Todo el panel del coach con el estilo "Final 1 · Grafito"** (Joaquín: "que todo tenga ese estilo"; referencia: lienzo de propuestas, F1-osc-c-hoy / c-clientes / c-ficha). Bloque CSS "v1.120.0" al final de app.css: paleta grafito solo en tema oscuro dentro de `#app.coach` (--bg #0C0E13, --surf #151922, --surf2 #1F2430, --line #232938, --muted #9CA4B4, --acc #DC3A42, --r #FF7A4D, --y #F5B544, --g #34D399), menú #0A0C11, tarjetas r18, cifras BLANCAS en Barlow (los colores solo marcan pendientes/estado), avatares grises, insignias en tinte suave, pestañas con subrayado rojo, calendarios con tinte suave del color de la etapa, celdas okc/lowc/hic al 8 %. Gráficos de peso (Resumen y Progreso): línea blanca + puntos grises, sin área roja. Hoy: "Empezar: listo y siguiente", aviso de respaldo punteado con escudo (backup.js `.bkn`), tarjeta nueva "Ayer en resumen" (`ayerCard`, `.aygrid`: nombre + conexión · check-in, y 3 casillas comida/entreno/pesaje con ✓ o ···; el detalle en el tooltip). Etapa del Resumen en blanco con punto de color (`.phdot`).
- **v1.119.3 · Clientes como la propuesta "Final 1 · Clientes"**: lista en una sola tarjeta con filas (avatar, nombre + servicio corto y última apertura, "Semana N · etapa", día de check-in o "Hoy" en rojo, entrenos/comida/pesajes como cifras sin calificar, columna Estado con badge "N urgentes / N pendientes / Al día" que se despliega con los pendientes). Buscador (act `ovSearch`, filtra `.ovrow` por `data-name`). KPIs con punto de color (`.kd`). Resumen del negocio y videos antiguos bajan bajo la tabla. Menú lateral: "Con pendientes" + plegable "+ N clientes al día" (`.side-ok`). En celular solo cliente + estado.

## v1.120.1 (15-dic) — Check-ins sin enviar visibles otra vez
- Joaquín: "no me aparece que mis clientes tengan pendiente enviar sus check-in, tiene que aparecer". Con datos reales: dos clientes SÍ tenían "No ha enviado el check-in de la semana 3", pero desde v1.116 eso va en `A.cli` (lo del cliente) y el rediseño de v1.119.3/v1.120 lo escondía (Clientes decía "Al día", menú los plegaba en "al día"). Otro (check-in lunes) no lo había enviado y no salía porque `ciOverdue` esperaba a que pasara el día de check-in + 1.
- `ciDueNow` (data.js, reemplaza a `ciOverdue` en alerts.js): la semana cuyo check-in ya tocaba desde el MISMO día de check-in; ese día el aviso dice "Hoy le toca enviar el check-in de la semana N (aún no lo envía)" y después "No ha enviado el check-in de la semana N" (ambos en `CLIENT_TASK`). Plazo de 3 días igual.
- Dónde se ve lo del cliente (no suma a tus pendientes): **Hoy** → tarjeta "Le toca a tus clientes" (`waitCard`, arriba de Ayer en resumen, check-ins primero y conteo de check-ins sin enviar); **Clientes** → 2ª insignia "Cliente: N" en Estado y la lista "Le toca al cliente" al desplegar; **menú** → grupo "Le toca al cliente" entre "Con pendientes" y "al día".

## v1.121.0 (16-dic) — Preparación casera: escanear y "añadir rápido" ingredientes (pedido de Joaquín)
- Joaquín: "en crear una preparación casera, que se pueda escanear el código (dijo QR; es el de barras del envase) y poner la opción de agregar rápido".
- **Crear → Preparación casera**, bajo los ingredientes: `＋ Ingrediente` · `Escanear` (mismo act `scan` con `data-prep="1"`) · `⚡ Añadir rápido` (act `prepQuick`, abre `prepQuickHtml()` en `#prepQ`).
- Un ingrediente puede traer **su propio alimento** `it.f` (por 100 g); `ingFood(it) = it.f || prepFood(it.name)` reemplaza a `prepFood` en `ingG`, `prepCalc`, `drawPrep`. Al escribir sobre su nombre solo lo renombra (si lo borra entero vuelve a ser ingrediente de la base); elegir uno de la lista quita `it.f`.
- **Escanear** → `prepCode(code)`: busca igual que el escáner normal (tus alimentos → base compartida `barcodes` → envasados chilenos → Open Food Facts) y agrega el ingrediente con el cursor en la cantidad (`prepPush`, reemplaza la última fila si está vacía; ofrece "Porción" si el producto la trae). Lo encontrado se guarda en la base compartida (`saveBarcode`). Si no está o no hay señal, abre ⚡ Añadir rápido con el nombre si se conoce. El act `scan` ahora llama `lookupCodeFood` (antes `lookupCode`) en el modo normal.
- Escribir el código a mano (iPhone sin `BarcodeDetector`, o "Escribir el código") abre `promptBox`, que cierra la hoja de alimentos: `prepCode` la vuelve a abrir en Crear → Preparación casera con todo lo anotado (también si cancela).
- **⚡ Añadir rápido**: nombre, gramos usados, kcal/CHO/lípidos/proteína **de esos gramos** (no por 100 g); se pasa a por 100 g (`quick: true`) para que cambiar los gramos escale. Mismo aviso que "Añadir rápido" si las kcal no calzan con los macros (±20 %).
- Al guardar, `ings` anota `code` de los escaneados y `quick` + macros por 100 g de los rápidos. La fila muestra "✓ Escaneado · …" o "✓ Añadido rápido · …".
- CSS: bloque "v1.121.0" al final de app.css (`.prep-acts`, `.prep-quick`). Probado en demo (rápido + código de envasado chileno escrito a mano + guardar).

## v1.122.0 (17-dic) — Ver y editar los ingredientes de una preparación casera (pedido de Joaquín)
- Joaquín hizo una "ensalada primavera con carne molida" (500 g de cada uno) y la app le daba ~6 g de proteína por 100 g; quería ver qué había anotado. Antes, Crear → Mis alimentos → una preparación solo mostraba el aporte por 100 g.
- **Ficha de una preparación** (`editFoodHtml` → `prepSummary(f)`): tarjeta "Ingredientes que anotaste" (nombre, cantidad en medida/porción si la usó, gramos), el peso total de la preparación lista y el botón **"✎ Editar ingredientes y peso"** (act `prepEdit`). Debajo sigue la corrección directa del aporte por 100 g.
- `prepEdit` carga la preparación en el editor (`FS.prep.editId`, ingredientes con su unidad; los rápidos con su `f` por 100 g; los escaneados con `code`, que `ingFood` también reconoce por código en `PREP_POOL`). `prepHtml` en modo edición muestra "Editar preparación" + "‹ Mis alimentos" (act `prepCancel`) sin la guía; `prepBody(p)` es el formulario común. Al guardar se reescribe el MISMO documento (`{...f0, ...food}`) y se ofrece corregir lo ya anotado en los últimos 30 días (`fixLogged`, sacado de `mineSave`, que ahora también lo usa). Cambiar de modo (`cMode`) sale de la edición.
- Cada ingrediente muestra cuánto **aporta** (kcal · C · L · **P g**) bajo su "✓ … por 100 g" (`prepOk`), para encontrar el que no calza.
- **Arreglo**: un ingrediente escrito pero no elegido de la lista (o sin cantidad) quedaba fuera del cálculo sin avisar. Ahora `prepSave` lo detecta y pregunta "Estos ingredientes NO se están contando: … ¿Guardar igual sin ellos?" (si cancela, vuelve al editor con todo; `confirmBox` cierra la hoja y se reabre con `openFoodSheet`).
- Ojo para el caso de Joaquín: 500 g de lechuga + 500 g de carne molida 10 % cruda ≈ 107 g de proteína; con ~1.000 g de preparación lista son ~11 g/100 g. ~6 g/100 g calza con haber pesado la preparación con la olla (~1.700 g) o con un ingrediente que no se contó. No se revisaron sus datos reales (no hay acceso desde este entorno).
- CSS: bloque "v1.122.0" al final de app.css (`.prep-sum`). Probado en demo (crear con ingrediente no elegido → aviso; ver ingredientes; editar la carne a 600 g → actualiza el mismo alimento).

## v1.123.0 (21-dic) — Lector de etiquetas más robusto y escáner que no acepta lecturas malas
- **Foto de la tabla nutricional** (label-ocr.js; Joaquín: "le subí una foto súper clara y no la lee"). Probado en node con tesseract.js + `@tesseract.js-data/spa` y fotos sintéticas (sombra, giro, ruido): la versión anterior (modo de página por defecto) se saltaba la tabla entera o filas sueltas. Ahora `readWith(worker, img, makeCanvas, toInput, onProgress)`: (1) endereza la foto (`skewOf`, −12°…12°), (2) blanco y negro con umbral LOCAL (`binarize`, Bradley; invierte si es letra clara sobre fondo oscuro) o gris con contraste por percentiles (`stretch`), (3) lee en PSM 6, 6 con `stretch`, PSM 4 y PSM 11 e interpreta TODOS los textos juntos (cada intento se salta filas distintas); para al tener los 4 datos con calorías que cuadran (mínimo 2 pasadas), (4) si no, prueba la foto girada 90°/270°. `parseLabel`: filas aunque el lector se coma el comienzo ("ere total" = grasa total, "FW de C. disp." = HdC), "100 9" como encabezado, porción "30 9", par de números que cuadra con la porción si hay basura al lado, y corrige un valor ×10 si se perdió la coma. Pendiente: probar con la foto real de Joaquín.
- **Escáner** (client.js `scan`): solo EAN-13/EAN-8/UPC-A/UPC-E (sin code_128), dígito verificador correcto (`codeOk`) y el mismo código leído 2 veces seguidas. Búsqueda (`findSaved`, usada por `lookupCodeFood` y `prepCode`) con variantes UPC-A ↔ EAN-13 con 0 adelante (`codeAlts`).
- Rutinas (consulta, sin cambio de código): los ajustes de "Anterior A (LD)" del 21-dic quedaron para la **semana 7** (`changes.week = S07`) porque ese día ya había entrenado (Posterior A, S06): regla v1.51 de `targetWeek` (si ya entrenó esa semana, los cambios esperan a la siguiente). Ojo: `changesWeek` (regla 27-nov) mira si hizo ESA rutina, pero `saveRoutine` usa `targetWeek` (cualquier entreno). Pendiente que Joaquín decida si una rutina que aún no hace esa semana debe tomar los cambios al tiro.

## v1.124.0 (22-dic) — Ajustes por rutina al tiro, tu semana, colores por rutina, series saltadas y arreglos
- **Ajustes de rutina** (regla nueva de Joaquín, reemplaza la de v1.51): "ajusto con la última sesión de referencia: es para la próxima vez que haga ESA sesión". `targetWeek(c, sessions, today, rid)` con `rid` mira solo esa rutina: si aún no la hace esta semana, los cambios son para esta semana. Lo usan `saveRoutine` y `blockGrid` (`TR`: "Semana N · lo que va a hacer" y el kg sugerido `wWeek`); la revisión semanal (`routineReview`, `reviewWindow`, "Marcar revisada") sigue con la semana global. Ajustes guardados antes para una semana posterior en rutinas que aún no hace se pasan solos a esta semana al abrir Entrenamiento (`routinesView`) o al guardar. Caso real: "Anterior A (LD)" de Joaquín tenía `changes.week = S07`.
- **Pasos**: al anotar los de un día que ya pasó no sale "te faltan X / camina N min" (solo se celebra si cumplió).
- **Recurrentes** (Comida 2 "¿lo comiste hoy?"): la ✕ no hacía nada porque `act("recStop")` lo pisaba la grabadora (recorder.js). Ahora `recurX` abre: "Quitar solo de hoy" o "Dejar de sugerirlo" (`recurStop`). `act()` (ui.js) avisa en consola si una acción se registra dos veces; se arreglaron otros choques: `tlMonth` (cliente → `tlMonthC`), `meDel` (ownroutine → `mrExDel`) y un segundo `act("meTg")` en menus.js que pisaba la calculadora de metas del plan.
- **Copiar comida**: "⧉ Copiar de otro día…" muestra el día anterior completo (‹ › para ir más atrás) y se elige qué comida copiar a la comida actual (`mealCopySheet`, `mealCopyFrom`).
- **Color por rutina**: `RCOLORS` + `routineColor(ordenadas, rid)` (data.js; `r.color` lo elige el coach en Entrenamiento → "Ejercicios de…" → Color, o automático por orden). Se ve en la semana del cliente (borde y punto), Todas tus rutinas, el calendario mensual (día pintado del color de la rutina hecha; dos rutinas = diagonal) con leyenda, y las pestañas de rutinas del panel.
- **Series saltadas**: `skippedList(s)` (data.js). Resumen del cliente: recuadro "⏭ Quedó pendiente" + filas "Serie saltada"; panel del coach: línea en la tarjeta de cada sesión.
- **Inicio**: Calorías → nueva pantalla `#semana` ("Tu semana": cada día con kcal/CHO/lip/prot coloreados vs la meta, promedio y meta, ‹ › semanas anteriores, tocar un día abre su comida, botón al Timeline). Macros → `#comida` (registro de comidas; v1.124.1, Joaquín no lo quiere al plan).

## v1.124.2 (23-dic) — Orden de la semana cuando hoy es descanso
- Caso (semana sáb–vie; plan lun Anterior A, mar Posterior A, jue Anterior B, vie Posterior B): hizo Anterior A el lunes, no hizo el martes y el miércoles (descanso) la app mostraba Posterior B como pendiente y el jueves Posterior A. `weekPlan` → `shift()`: si hoy NO hay entreno en el plan, lo siguiente en el orden queda en el primer día atrasado como pendiente (para hacerlo ya) y los días que vienen siguen el orden (`[P[0], ...F, ...P.slice(1)]`); si hoy hay entreno, igual que antes (`[...F, ...P]`). Probado con node: ese caso → mar Posterior A (pendiente), jue Anterior B, vie Posterior B.


## v1.125.0 (23-dic) — Agregar pendientes desde Clientes (pedido de Joaquín)
- Cada fila de `#coach/clientes` tiene un botón **＋** (act `todoOpen`) que abre "Pendientes de X": escribir + Enter o Agregar (queda abierta para anotar varios), casilla "Es urgente" y la lista de los anotados a mano con **✓ Listo** (los borra). Ya no hay que entrar a Datos y objetivos, aunque ese campo sigue funcionando.
- Usa el mismo `client.todo` ("!" = urgente), así que salen también en Hoy, la campana y la ficha. `editTodo(cid, fn)` lee la ficha y guarda en fila (dos toques rápidos no se pisan). Agregar un texto que estaba descartado con ✕ lo saca de `dismissed`, para que se vea.
- CSS: bloque "v1.125.0" al final de app.css (`.ovadd`, `.tdrow`); la columna Estado pasó de 130 a 172 px.

## v1.125.1 (27-dic) — Datos de clientes fuera del repo
- Este archivo quedó sin nombres, correos, ids de fichas, metas ni notas de clientes. En el código se quitaron los nombres de los comentarios y el cliente de prueba pasó a "Cliente Demo".
- coach.js: se borraron las reparaciones de una sola vez del 15-dic (v1.116.2 a v1.117.4), que llevaban datos reales de fichas y ya habían cumplido.
- El historial de git se limpió el mismo día (ver v1.126.1).

## v1.126.0 (27-dic) — Lector de etiquetas: arreglado con una foto real
- Foto real de Joaquín (caja roja, letra roja, tabla en un tercio de la foto): copiaba 8 kcal en vez de 471 por 100 g. **Causa principal**: `skewOf` devolvía el ángulo con el signo cambiado y la foto quedaba el doble de chueca (pasaba desde v1.123.0). Además se leía la foto completa achicada, y el texto corrido perdía comas y mezclaba columnas.
- Ahora: ubica la tabla (`tableBox`), la recorta de la foto original y la endereza de nuevo, la lee hasta 6 veces (PSM 11 es el que mejor lee los números sueltos; `darkest` da contraste a letras de color), arma filas y columnas con la posición de cada palabra (`rowsOfWords`, `readRows`) y `solve` elige la combinación que cuadra. Entiende "(17,9g)" leído "(17,99)" y comas perdidas, solo si la cuenta lo confirma.
- **No se llena lo que no se puede confirmar** (antes copiaba igual y avisaba). Si un número es dudoso pero cuadra, avisa cuál mirar. Una foto nueva borra lo que copió la anterior (`.filled`). Los valores se copian con 2 decimales (0,75 quedaba en 0,8).
- Probado con la foto real y variantes (chica, borrosa, oscura, girada ±7° y 90°/270°, recortada, casillas tapadas) y 11 etiquetas sintéticas (kJ/kcal, ml, porción primero, solo 100 g, solo porción, letra blanca sobre negro, polialcoholes, aceite). Límite: si la foto está muy borrosa no copia nada.

## v1.126.1 (27-dic) — Historial de git sin datos de clientes
- Joaquín aprobó reescribir el historial: los 328 cambios siguen, con otros identificadores, sin nombres, correos ni datos de clientes; CONTEXTO-IMA.md solo existe en el historial desde v1.125.1.
- **Un clon anterior al 27-dic no sirve**: clonar de nuevo. No hacer merge ni push desde uno viejo, porque volvería a subir lo borrado.
- También se quitaron 6 nombres que quedaban en comentarios del código. Ojo: `grep` con tildes puede no encontrarlos según el idioma del sistema; buscar con Python.

## v1.132.2 (28-dic)
- Criterio de Joaco: los abductores son Glúteos (se quitó el grupo Abductores); los aductores siguen como grupo aparte, con las planchas Copenhagen.

## v1.132.1 (28-dic)
- Criterio de Joaco: los RDL (y "rumano") son Glúteos; los SLDL y piernas rígidas, Isquiotibiales (`GUESS` en data.js y biblioteca).

## v1.132.0 (28-dic) — Reemplazos como grupos de equivalentes
- Joaco: al marcar reemplazos en un ejercicio, todos quedan como reemplazos entre sí (`subGroup` en coach.js). Marcar uno que ya tiene grupo junta los dos grupos; desmarcar lo saca del grupo. Se quitó la casilla "Marcar también al revés". Lo ya marcado se completó desde el panel.

## v1.131.0 (28-dic) — Nombres de Bíceps a Abdomen, biblioteca sin repetidos, femenino y videos pendientes
Joaquín revisó los nombres de Bíceps en adelante (página "Ejercicios de clientes vs videos IMA"). Regla de nombres: descriptivos y completos; la pausa es un comentario en los tips, no parte del nombre; "Sentado/Parado" en masculino.
- **Videos** (exvideos.js): los nombres viejos quedan en `also`. RDL con Mancuernas NO usa el video de Peso Muerto Piernas Rígidas. Hip Thrust: "con Peso Integrado" (tiene video) y "con Discos" (sin video) según la máquina de cada cliente. Abductores: el video es la versión **con cadera flexionada**; la de torso neutro es otro ejercicio (por grabar).
- **Femenino** (`exg` en data.js): si el cliente es mujer ve "Leg Curl Sentada", "mantente erguida". Solo cambia lo que se muestra: en rutinas y biblioteca hay un solo nombre.
- **Videos pendientes**: checklist en Hoy (`private/_videos`, solo coach). Se marca sola cuando la app ya tiene el video.
- Rutinas, borradores y biblioteca se renombraron desde el panel. Respaldo previo en los archivos privados del proyecto.
- v1.131.1: "Hip Thrust con Barra" ya no toma el video de la máquina (en exnames "BB" = barra). Tras publicar, la PWA del panel puede seguir con módulos viejos (caché HTTP de 10 min): antes de escribir datos, confirmar `CONFIG.appVersion` en la página; una versión vieja re-agrega a la biblioteca los nombres antiguos de los videos (`libAddVideos`).

## v1.130.0 (27-dic) — Escanear código de barras en iPhone
- Safari no trae `BarcodeDetector`: `js/barcode.js` lo reemplaza con ZXing (`js/vendor/zxing`, wasm de ~1 MB guardado en el repo, sin CDN). Se carga recién al tocar Escanear y solo si el navegador no lee EAN-13 por sí mismo (`nativeScan`); Android sigue con el suyo.
- Se pide cámara de 1280 px. Lee la imagen entera y, si no hay nada, el centro ampliado al doble. Siguen las reglas de v1.123.0 (dígito verificador + 2 lecturas iguales).
- Sin cámara, sin permiso o sin señal para bajar el lector: explica qué pasó y deja escribir el código.
- Probado en WebKit (20 códigos de prueba: normales, lejos, girados, oscuros, movidos) y con cámara simulada en Chrome. No probado con la cámara de un iPhone real.

## v1.129.0 (27-dic) — Informe del bloque, automático y descargable
Pedido de Joaquín: que el informe del bloque se genere solo desde la app, con progreso por grupo muscular y ejercicio en el mismo gimnasio, técnica, preparación, peso, fotos y hábitos.
- **Dónde**: Entrenamiento → tarjeta del bloque → "Informe del bloque" (en curso), "Informe" (bloques anteriores) y botón en el resumen del bloque.
- **PDF**: impresión del navegador ("Guardar como PDF"), sin librerías ni costo. Las hojas A4 se arman midiendo el alto real de cada pieza (`paginate`); una pieza no se corta entre hojas. El nombre del archivo sale de `document.title`.
- **Gimnasios**: dos nombres distintos son gimnasios distintos, aunque los dos hayan sido "el de siempre" (`session.gym`). Se compara la primera y la última vez dentro del mismo gimnasio (el que tenga más sesiones del ejercicio). Se juntan: mancuernas, `otherGym.keep`, y lo que el coach marca como "Es la misma máquina en ambos gimnasios" (por ejercicio, o todas con el botón de arriba). Sesiones sin `gym` (antiguas) se asumen en el primer gimnasio con nombre, y el informe lo dice.
- **Veredicto** (v1.129.1): ±2,5 % de fuerza estimada en la serie 1; con el mismo peso, 1 rep menos es "se mantuvo". Agrega "Reinicio de carga" (bajó 15 % o más de una vez y volvió a subir). NO usa `blockVerdict` (ahí subir 1 kg perdiendo 2 reps es "Progresó"), así que puede diferir del resumen del bloque, que además no separa gimnasios de siempre. Los reemplazos y extras no entran.
- **Por qué no avanzó**: junta técnica "peor", saltos de peso con pérdida de reps y notas de series; si no hay nada, lo dice. El coach escribe su explicación en el mismo informe (recuadros punteados) y quita con ✕ las notas del cliente que no quiera mostrar.
- `client.blockNotes[S01] = { gen, ex: {rutina_ejercicio: texto}, same: {rutina_ejercicio: true}, hide: {nota: true} }`, en `PRIV` (solo coach). La clave es la semana en que parte el bloque.
- **Preparación** solo en entrenamientos con las preguntas de antes de entrenar. **Fotos**: primera y última del bloque de cada ángulo, con el ajuste guardado (`adj`). Cada sección sale solo si hay datos.

## v1.128.1 (27-dic) — Revisión en el motor de Safari (iPhone)
- Probado con WebKitGTK 2.52 (mismo motor que Safari), user agent de iPhone, sin las funciones que el iPhone no tiene (vibrar, `BarcodeDetector`, `Notification` sin instalar). Paquete apt `gir1.2-webkit2-4.1` + python3.12.
- `--sat` / `--sab`: espacio de la hora/cámara y de la barra de abajo. **Todo elemento nuevo `sticky; top: 0` o `fixed; bottom: …` tiene que sumarlas** (en Android y PC valen 0). En tema claro la franja de la hora va oscura.
- Fecha/hora en Safari (`.ios input[type=date]`), mensaje de avisos para iPhone (hay que instalar la app), botón "Ver y calificar" negro en tema claro (`--card2` no existía).
- Código de barras en iPhone: ver v1.130.0.

## v1.128.0 (27-dic) — Todas las rutinas en una pantalla y bloque nuevo como borrador
Pedido de Joaquín: diseñar ocupaba mucho espacio y había que saltar de un lado a otro; al terminar un bloque quería pasar directo a diseñar el siguiente, con un kg sugerido en vez del último peso usado.
- **Tablero (js/board.js)**: Entrenamiento → "Ver y editar todas sus rutinas juntas". Una tarjeta por rutina (días L–D ahí mismo) y una fila por ejercicio: series · reps · RIR · kg. Un valor para todas las series o uno por serie ("8 / 6"); Enter baja; fila final para agregar; "⋯" abre comentario, descanso, tempo, video, tips, unilateral, biserie, mover, pasar a otra rutina y quitar. Arriba, series por grupo muscular en vivo. Los cambios guardan con `saveRoutine` (mismas reglas de ajustes por semana). La revisión semana a semana sigue igual.
- **Bloque siguiente**: "Diseñar bloque N" (tarjeta del bloque, y al final del resumen de "Terminar bloque") abre un **borrador** en `client.nextBlock` (en `PRIV`: solo coach). Parte de las rutinas actuales; "Partir de…" permite en blanco o plantilla. El cliente no ve nada hasta **Publicar bloque**.
- **Publicar** (`bdPub`): cierra el bloque si tiene entrenamientos, guarda las rutinas anteriores en `settings/blk-N`, crea rutinas con **id nuevo** (los ejercicios conservan su id: setup y récords siguen), arma calendario o rotación y borra las anteriores. `blocks[]` guarda `sched` y `names` para que las semanas viejas se lean con su calendario (`schedFor`). La semana en curso queda como excepción (`weekSched`) para que lo ya entrenado siga contando. Se puede deshacer con ↶.
- `blocks[].wait`: se terminó el bloque pero aún no se publica el siguiente; lo que entrene en las 2 semanas siguientes se suma al bloque cerrado (`blockNow`).
- **Kg sugerido** (`sugKg`, `sugFor`, `lastDone` en data.js): última vez del ejercicio en cualquier rutina de su gimnasio de siempre, llevada al rango y RIR nuevos con Epley (apunta al medio del rango). Redondea hacia abajo al subir, saltos de 2,5 kg (1 kg bajo 12 kg, o `e.inc`) desde el peso real, no sube con técnica peor. En el borrador se recalcula al cambiar reps/RIR salvo que lo escribas (`e.wm`).
- **Cliente**: en un bloque nuevo ve "primera vez en este bloque" y el kg sugerido (del coach, o de IMA si el coach no puso), no el último peso. Desde la segunda vez vuelve "La última vez". El kg sugerido de una rutina que nunca ha hecho no caduca al cambiar la semana.
- El resumen de un bloque sale de sus entrenamientos (`blockRoutines`), no de las rutinas vigentes: antes se vaciaba al cambiarlas.
- OJO: en una acción `async` no hacer `await refresh()` ni `return refresh()`: `render()` espera a que terminen las acciones (`actsSettled`) y se queda pegado 4 s.
- Probado en modo demo: días fijos y rotación, deshacer la publicación, vista del cliente, celular y tema claro. No probado con el Firestore real.

## v1.127.1 (27-dic) — Detalles visuales
- `color-scheme` según el tema (barras de desplazamiento blancas en el PC con tema oscuro) y logo de carga centrado en el panel.
- **Reloj de avisos:** GitHub corría el `schedule` cada 3-7 h. Desde el 27-dic cron-job.org (cuenta de Joaquín, job "Avisos IMA") llama cada 15 min a `workflow_dispatch` de `reminders.yml` (comprobado 20:00). Usa un token de GitHub solo de este repo (Actions: escritura) que **vence el 27-12-2027**: hay que renovarlo antes. Manda correo tras 4 fallos seguidos. `concurrency: avisos` evita dos corridas a la vez.
- Las reglas nuevas de Firestore YA están publicadas en la consola (27-dic) y los datos privados ya se movieron a `private/`.

## v1.127.0 (27-dic) — Revisión a fondo: pérdida de datos, avisos, privacidad, velocidad y rediseño
**Reglas de Firestore (firestore.rules): publicadas el 27-dic.** La app funciona con las viejas y con las nuevas.
- `private/{cid}`: `notes`, `todo`, `dismissed`, `dates`, `payLog` (lista `PRIV` en db.js) salen de la ficha, que el cliente puede leer. Transparente: `db.get/list/getServer/listServer` de `clients` los juntan y `db.set` los separa. Se activa solo si `private/_ok` se puede leer (`db.startCoach()`, LS `privOk`); `movePriv()` copia, espera confirmación y recién borra de la ficha. `joinPriv` suma si los dos lados tienen algo (panel con versión vieja).
- `library` y `barcodes`: solo clientes con acceso activo (`isMember`), no cualquier cuenta. `prenotes`: solo coach.

**Pérdida de datos (cliente y coach)**
- `setDay` guarda solo las comidas/notas/suplementos que cambiaron (dos dispositivos ya no se pisan). Si el día no se pudo leer, `db.addTo` SUMA con arrayUnion en vez de reemplazar (`db.partial` hasta que responda el servidor).
- Acciones del día en fila (`SERIAL`, ui.js): dos toques rápidos de +200 anotaban uno.
- Panel: `clients`, `library` y `private` en vivo (`keepLive`): ya no se guarda encima de una copia vieja.
- Lo que se está escribiendo se guarda al ocultar o cerrar la app (`saveTyping`, app.js). Encuesta de la sesión: cada respuesta al tiro. Tocar fuera de una ventana con texto no la cierra. Un redibujo automático no borra campos sin guardar en la app del cliente (`BG`). El guardado automático que falla se reintenta (undo.js).
- Cambio de día (`dayTick`): al volver a la app pasa al día nuevo; si la estás usando a medianoche, avisa arriba.

**Avisos (scripts/reminders.mjs)** usa el código de la app (js/data.js): check-in (la clave era la fecha y no "S05", por eso se avisaba siempre), rutina real (orden y rotación), archivados no reciben nada. `js/package.json` ("type": "module") existe para que Node lo pueda importar: no borrarlo.

**Velocidad**: `days`, `sessions` y `photos` (`HEAVY`) se bajan completas cada 24 h (6 h en el panel) y entremedio solo los últimos 10 días; `db.query(col, [[campo, op, valor]])` para pedir solo lo necesario. Con 6 meses de datos, reabrir Inicio pasó de ~376 lecturas a ~34. El panel (coach.js) se carga solo para el coach.

**Otros**: `setVerdict` con plan al fallo (llegar al fallo es cumplir). La barra del descanso no quedaba fija abajo (animación `enter` con `both`). La sesión cerrada sola respeta la hora de término.

**Diseño** (lienzo "IMA · vista previa del rediseño", bloque CSS v1.127.0): tarjetas sin borde; entreno de hoy arriba (`.train-hero`); calorías y macros juntas (`.kcard`; el aro va a #semana y los macros a #comida); Comida con barra; Mi plan sin contornos de color; calendarios con tinte (`--dc`, `--rc`, `--pc`); Pasos con últimos 7 días; Timeline con etapa y semanas en filas (`weeksList`), la tabla completa plegada. Panel: menú con todos los clientes por servicio y Resumen (`.sg2`) con los entrenamientos de la semana.

Pruebas: Firestore simulado en memoria con reglas viejas y nuevas. No probado en iPhone ni con el Firestore real.

## v1.132.3 (28-dic)
- "La semana en números": el ⚠ de sueño sale solo bajo 4 h o sobre 10 h (posible error am/pm).
- "Macros del día a día" usa los mismos colores que la semana en números (`judge`).
- "🎥 Grabar video" tocado desde Check-in graba la **retro de la semana** (`recordRetro`), no un video suelto.

## v1.133.0 (28-dic) — Check-in y retroalimentación
- **Metas del foco** (`js/goalcheck.js`, `checkGoal`): interpreta cada meta (CHO, proteína, grasa, kcal, pasos, agua, sueño/hora de dormir, cardio, pesajes, registro, entrenamientos) y la evalúa con lo registrado. Si no la entiende con seguridad devuelve null → "marcar a mano" (no adivinar, sin IA pagada). Corrección del coach en `prenotes/{semana}.goals`.
- **Bloque en el check-in** (`ciNewBlock`): bloque terminado + rutina nueva (publicada o borrador `nextBlock`), ejercicios nuevos en morado (compara id, libId y `sameEx`).
- **Foco antes de grabar**: botón "🎯 Foco próxima semana"; sale al final del guion y al grabar "🎯 Foco" lo muestra en pantalla.
- **Preguntas del video**: botón "❓ Pregunta" al grabar → campo "Preguntas para tu cliente" (`feedback.questions`) → el cliente responde bajo el video (`fbreplies.answers`) → tarjeta y aviso en el panel.
- **Barra de subida** global (`upBar` en recorder.js) para toda subida a Drive; avisa antes de cerrar la pestaña.
- Grabador: 3 Mbps / audio 128 kbps. La transcripción sigue siendo la de Chrome (idea pendiente: repasarla con Whisper local de `transcribe.js`).
- Probado en modo demo (grabación con cámara falsa incluida). No probado con datos reales ni subida real a Drive.


## v1.134.0 (28-dic) — App del cliente: volver donde estaba, plan → registro, pesa/cama y permiso de Drive
- **Volver donde estaba**: al reabrir en frío vuelve al entrenamiento (hasta 4 h; `lastRoute` en el celular) y al **mismo ejercicio** (`sessPos`); a Comida hasta 15 min.
- **Gesto "atrás"** con una ventana abierta solo la cierra (marca `imaSheet` en el historial, ui.js; solo vista cliente). Antes sacaba al inicio al registrar alimentos.
- **Plan → registro**: en "Mi plan de alimentación" tocar un alimento lo anota en su comida (índice del plan → "Comida N"), ✓ / tocar de nuevo lo quita; "✓ Comí todo"; reemplazos con ⇄ y tocar uno lo anota. Quedan con `plan: true` y `pk` (también los de la pestaña "Mi plan" del agregador). En el panel: etiqueta "del plan" y "Marcados desde su plan: N de M" (`dayFoods`). Lo registrado antes de esta versión casi no trae la marca.
- **Encabezado**: pesa (entrenamiento; tenue = sugerido en rotación) o cama azul (descanso) en vez de la rutina abreviada.
- **Drive**: el pase de 1 h queda guardado en el computador (`driveTok`), la pantalla de permiso solo se pide la primera vez (`driveOk`) y se recuerda la cuenta (`driveHint`). Sin servidor no hay permiso permanente: tras 1 h Google puede abrir un instante su ventana.
- Idea pendiente de Joaquín (no hacer sin que la pida): en Comida, que cada "Comida N" parta eligiendo una alternativa del plan.
- Probado en modo demo (Chromium, tamaño celular). No probado: Drive real, gesto atrás en un Android real.

## v1.134.1 (28-dic) — Registrar un alimento sin demora
- `render()` espera las acciones pendientes (`actsSettled`, hasta 4 s): la búsqueda devolvía su promesa y "Añadir" esperaba a los productos envasados. **Una acción que solo lee no debe devolver su promesa.**
- `db.read`: una lista vacía ya confirmada por el servidor desde que se abrió la app se entrega al instante (antes cada redibujo de Comida sin fotos esperaba al servidor).
- La ventana se cierra al tocar "Añadir" y las lecturas de Comida van en paralelo. Medido en demo con productos compartidos lentos: 4,0 s → 0,07 s. Falta verlo en su celular.

## v1.135.0 (28-dic) — Pérdida de grasa (panel del coach)
- Pedido de Joaquín: usar como referencia todo el manual de pérdida de grasa que mandó (es un PDF comercial: no va en el repo) y verlo en el panel. Pestaña nueva **Pérdida de grasa** (no aparece en solo entrenamiento).
- `client.cut = {start, bfStart, bfGoal, speed, def, prot, fatPct, maintFirst}`. Peso meta = masa libre de grasa / (1 − % objetivo); mínimo 8 % hombres, 18 % mujeres. Ritmo semanal por tramo de % de grasa (`rateBand`, mujeres +10 puntos); con "como los ejemplos" reproduce 110 kg 15→10 % (8 sem) y 20→10 % (14 sem).
- Partida: déficit 20 % (tope 30), proteína 2,2 g/kg, grasa 25 % con mínimo 0,5/0,55 g/kg, fibra 14 g/1.000 kcal (también es la referencia de fibra en micronutrientes), pasos ≥ 7.000 y 2 × 15 min de cardio suave si promedia < 10.000.
- Nada cambia solo: botones para poner el ritmo en la etapa actual y la meta de pasos. Las metas del plan se siguen fijando en Plan alimentación (esta pestaña las muestra al lado).
- El manual gratis NO trae reglas para estancamientos (eso está en su versión pagada): no se inventó un semáforo.
- Probado en modo demo (escritorio).


## v1.135.1 (28-dic) — Sueño y agua que se borraban
- Reporte: lo anotado de sueño (mañana) y agua (tarde) desapareció y le llegó el aviso "llevas 0 L" (ese aviso lee el servidor). **Causa no encontrada**: ningún cambio de v1.134–1.135 escribe o borra esos campos.
- Red de seguridad (`js/journal.js`): `setDay` guarda copia local (3 días) y `recoverDays` (al abrir, volver, recuperar señal y cada 5 min) la compara con el servidor y repone lo que falte. Aviso si en 20 s no sube. Efecto conocido: algo borrado desde otro dispositivo podría volver.
- Si se repite: pedir si salió un aviso rojo "No se pudo guardar" o el de "todavía no se sube", y revisar el día en el panel. Lo perdido antes de esta versión no se recupera solo.
- Probado en modo demo (borrando el día y reabriendo). No probado contra Firebase real.

## v1.135.2 (28-dic)
- Él confirmó mala señal ese día (datos móviles, wifi irregular). Hipótesis sin probar: la caché persistente de Firestore no abrió en su Android (ya pasó con la sesión, v1.90.2) y lo pendiente de subir se perdió al cerrar la app. La copia local ahora se guarda **antes** de leer el día.

## v1.136.2 (29-dic)
- Ejercicios ya grabados y sin subir: lista `GRAB` en coach.js (se ven en "Grabado, falta subir"; al tener video quedan tachados).

## v1.136.1 (29-dic)
- Videos pendientes (panel, Hoy): un ítem con `rec: true` en `private/_videos` aparece en "Grabado, falta subir" hasta que tenga video o se marque.

## v1.136.0 (28-dic) — Detectar el cambio de ejercicio
- Reporte: tras cambiar ejercicios en una rutina, la tabla semana a semana y la referencia de pesos seguían usando el ejercicio anterior. Causa: el nombre se cambiaba sin cambiar el `id` del ejercicio, y todo lo que compara iba por `exId`.
- `data.js` `sameLift(entrenado, actual)`: el mismo `exId` solo cuenta si además es el mismo ejercicio. Mismo nombre (o casi), `aka`, lista `RENAMED` (renombres anteriores) o mismo video → sí; si ambos tienen `libId` → manda el `libId`; sin `libId` → sí cuando un nombre solo precisa al otro. Lo usan `lastEx`/`prevFor`, récords, `routineBlock`, `blockRoutines`, `lastDone` (kg sugerido), `exTrend` e informe del bloque.
- Al editar (tablero y "Ejercicios de…"): `renameLift`. Otro ejercicio = `id` nuevo y sin el kg, video ni tips del anterior; mismo ejercicio = guarda el nombre anterior en `e.aka` (también al renombrar o unir en la Biblioteca). **Todo código nuevo que compare historial debe usar `sameLift`, no solo `exId`.**
- Reemplazo SOS en la tabla semana a semana: ya no se compara con el ejercicio original ni se usa su kg como "última sesión"; tampoco entra al resumen del bloque.
- Las fotos/nota de setup (`exnotes/{exId}`) de cambios antiguos siguen asociadas al casillero.


## v1.136.3 (29-dic) — Tarjeta de agua cortada en el inicio
- Con 3 o 4 envases en "Mis envases" los botones no cabían en la tarjeta y el tercero salía cortado. Ahora bajan a otra fila (`.wfoot`). Probado a 320, 360 y 393 px. Al agregar botones en tarjetas de media pantalla, probar con el máximo de elementos y 320 px.

## v1.137.0 (30-dic) — Días que no cuentan (lo decide el coach)
- En "La semana en números" se toca un número (comida, pasos, agua, sueño) y ese día queda tachado y fuera del promedio; otro toque lo devuelve. En "Macros del día a día" hay botón "No contar / Contar". Funciona también mientras se graba (el guion se actualiza, `syncRecGuide`).
- Se guarda en `days/{fecha}.revC = {food|water|steps|sleep: "no"|"si"}` y manda sobre `rev` del cliente (`revNo`), así que aplica a todos los promedios.
- La etiqueta "confirmado" pasó a "confirmó que comió eso" (anotó poco y en la revisión dijo que fue todo).


## v1.137.1 (30-dic) — Entreno hecho en día de descanso
- Caso: hizo el lunes (descanso) el entreno que debía del domingo anterior y `weekPlan` lo marcaba en el domingo que viene (futuro tachado).
- Ahora un entreno hecho en día de descanso queda en ese día. Si era deuda de la semana pasada (le tocaba en los 3 días previos y no la hizo), el día de esta semana sigue pendiente (sesión extra, ej. 1/4); si no, ese día queda libre.
- La tira de días usa el mismo `weekPlan` (antes el ícono salía del calendario fijo). Probado con casos en Node; no con los datos reales del cliente.

## v1.138.0 (30-dic) — Repetir metas
- Check-in: "↻ Repetir las metas de la semana anterior" (en "Su foco de esta semana" y en "Foco de la semana por tema") copia las metas por tema al foco nuevo sin borrar lo escrito (`geRepeat`).

## v1.139.0 (30-dic) — Videos de ejecución y retro semanal sin internet
- `js/offline.js`: caché **`ima-media`**, aparte del de la app (sw.js no lo borra al actualizar).
- **Ejecución**: al abrir el inicio con señal se bajan solos los videos (y portadas) de los ejercicios de SUS rutinas, si tiene `train_videos` y no hay "ahorro de datos". sw.js los entrega desde el celular, también por partes (206). **Si se cambia un video hay que usar otro nombre de archivo**: el guardado no se vuelve a bajar.
- **Retro semanal** (Drive con `driveKey`): botón "⬇ Guardar para ver sin internet (N MB)" en el reproductor; se conservan las 2 últimas; "Quitar" la borra. Es manual porque pesa ≈22 MB por minuto. Los videos de YouTube no se pueden guardar. Los "videos de tu coach" sueltos tampoco se guardan todavía.
- Probado en modo demo (Chromium tamaño celular, Drive simulado, sin conexión). No probado: iPhone real, descarga real desde Drive.

## v1.139.1 (30-dic) — Kg sugerido que era de otro ejercicio
- Reporte: la tabla semana a semana mostraba un 🎯 muy bajo en un ejercicio. Era el kg del ejercicio que ocupaba antes ese casillero (cambio hecho antes de v1.136, que arrastraba el kg). El orden no influye.
- `routineBlock`: en la primera sesión tras un cambio de ejercicio con el mismo `exId`, no se muestra el kg sugerido guardado (la sesión no se modifica).
- Tabla semana a semana: si el último entreno de la rutina fue en otro gimnasio (sus pesos no entran), ahora lo dice; antes parecía que la semana anterior era la última.

## v1.140.0 (31-dic) — Sueño: aviso de horas absurdas e ir a la mejor noche
- Al guardar, si la noche da **más de 12 h o menos de 3 h** (`sleepOdd`), pregunta antes de guardar ("Corregir" / "Sí, está bien"). Los registros antiguos no se tocan.
- El día registrado muestra "Quedó registrado: X de sueño" (con ⚠ si está fuera de rango).
- "Mejor noche" y "Peor noche" muestran la fecha y al tocarlas van a ese día.
- `confirmBox(msg, ok, no)` acepta el texto del botón de cancelar.
- Probado en modo demo (Chromium tamaño celular).

## v1.141.0 (31-dic) — Escáner, foto de la etiqueta y alerta de "datos raros"
Pedido de Joaquín: códigos que no detecta, números mal leídos en las fotos, carga lenta y falsa alerta con la avena.
- **Alerta:** `foodCheck` ya no avisa por "mucha proteína para el grupo" (la avena es un cereal con más proteína). Quedan: todo en 0, kcal que no cuadran con los macros y macros que suman más de 100 g.
- **Escáner:** pide 1920×1080 y enfoque continuo, botón 🔦 si el teléfono lo permite, a los 2,5 s se turna el lector del teléfono con ZXing, y "📷 ¿No lo lee? Sácale una foto" lee el código desde una foto. La consulta a Open Food Facts tiene plazo de 8 s.
- **Foto de la tabla:** el lector (Tesseract) queda abierto entre fotos, empieza a abrirse al tocar el botón (`warmLabel`) y deja de releer a los 25 s. La precisión no cambia: para mejorarla de verdad habría que usar un lector con IA (decisión pendiente de Joaquín).

## v1.142.0 (31-dic) — Lector de etiquetas con IA (pedido de Joaquín)
- `js/label-ai.js`: la foto de la tabla se lee con Gemini (Firebase AI Logic, API de Gemini para desarrolladores, plan gratis; modelo en `CONFIG.ai.model`). Sin señal, pasado el tope, con error o a los 15 s se usa el lector local (`label-ocr.js`). La foto va a Google y en el nivel gratis puede usarse para mejorar sus productos (el formulario lo avisa).
- Consola: AI Logic activado en `jr-coach` (sin AI Monitoring); App Check registrado para la app web con reCAPTCHA Enterprise (clave "IMA web (App Check)", dominio nutrijrcoaching.github.io; es pública, va en `CONFIG.ai.siteKey`). App Check exigido solo en AI Logic. Al usar la clave, la IA no funciona en localhost ni en modo demo.

## v1.143.0 (31-dic) — Revisión de entrenamiento más clara
- Reemplazos: caja "Tocaba → Hizo" en ① Lo que hizo (`swapBox`) y en ② semana a semana; ahí no se muestra el 🎯 kg objetivo del original.
- ② muestra el orden de la última sesión (`ordTop` arriba y "Hecho N° · iba M°" por ejercicio); solo si la sesión tiene la respuesta de orden.
- ② con borde y veredicto de color por resultado, letras más grandes, panel de la semana que viene en azul.

## v1.143.1 (31-dic)
- El comentario general (y campos del editor) se veía copiado en otra rutina: morphdom reutilizaba el campo al cambiar de pestaña. Las tarjetas y campos que cambian con la rutina llevan `id` con el id de la rutina (mantenerlo en campos nuevos).
- "Repetir kg de la última" queda solo por ejercicio (se quitó el botón para toda la rutina).

## v1.143.2 (31-dic)
- El aviso "Responde por WhatsApp…" abre Entrenamiento en la semana del entrenamiento (`#coach/c/{cid}/entrenos/{fecha}`); cada entrenamiento nombrado es un enlace propio (`links` en alerts.js, `goToSession`).


## v1.144.0 (31-dic) — Pérdida de grasa con los datos reales
- Pedido de Joaquín: usar la planilla de definición como referencia para diseñar planes, sumando lo real (requerimiento estimado, lo consumido, cardio, cuestionarios). La planilla no va en el repo.
- Ritmo igualado a la planilla (≥ 25 % grasa: 1,25 %/sem; 10 % incluido en el tramo de 0,7), grasa redondeada hacia arriba, aviso si es menor de 18.
- Tarjeta nueva "Lo que dicen sus datos" (4 semanas): mantención real vs fórmula, lo que come, peso, pasos, cardio, entrenamientos, sueño y último check-in. Las señales (`signals` en fatloss.js) son criterio propuesto, no de la planilla.
- `cut.maintSrc` (real si la confianza no es baja → ficha → fórmula) y `cut.phase`. Botón **Poner estas metas en ese plan**: escribe `plans[etapa].targets/calc` con confirmación; no toca las comidas (si no había plan, copia el vigente).
- Probado en modo demo (escritorio).

## v1.144.1

Al grabar un video no se ve ningún pendiente del coach: la barra «Hoy · quedan N más», los chips y filas de pendientes se ocultan con `body.rec-on` (css/app.css). Lo que se agregue como pendiente del coach debe sumarse a esa regla.
