// Manual de uso para el cliente (v1.70, inspirado en docs.tracked.gg): una guía corta por sección, con pasos y un pantallazo.
// Se abre con el "?" de cada pantalla y desde Más → "Cómo usar IMA". Los pantallazos están en icons/manual/{img}.webp
// (se generan en modo demo con scripts/manual-shots.py; volver a correrlo si cambia mucho una pantalla).
import { act, sheet } from "./ui.js";
import { esc } from "./util.js";

export const GUIDES = {
  inicio: {
    t: "Tu inicio", img: "inicio",
    intro: "Es tu resumen del día: lo que llevas y lo que te falta. Todo se toca para ir directo a registrar.",
    steps: [
      ["Mira tus pendientes", "Arriba aparece lo que te falta hoy (pesarte, anotar comidas, tu check-in…). Toca uno y te lleva directo."],
      ["Cuida tu racha", "Cada día que anotas algo suma a tu racha. Tócala para ver tus semanas completas y tu premio."],
      ["Revisa tu foco de la semana", "Son las metas que te dejó tu coach, ordenadas por tema. Cuando hay un foco nuevo aparece abierto; después tócalo para verlo."],
      ["Revisa tus anillos", "Calorías, macros, agua y pasos se llenan a medida que registras. Al centro ves cuánto te queda."],
      ["Cambia de día", "Con la tira de días de arriba puedes ver o corregir un día anterior (por si se te olvidó anotar algo)."],
      ["Empieza tu entrenamiento", "Abajo está la rutina que te toca hoy: toca Empezar."]
    ]
  },
  comida: {
    t: "Registrar lo que comes", img: "comida",
    intro: "Anota cada comida apenas la termines: así no se te olvida y tu coach ve cómo vas de verdad.",
    steps: [
      ["Toca el + de la comida", "Comida 1, 2, 3… no tienen hora fija: usa una por cada vez que comes."],
      ["Busca o elige el alimento", "Escribe el nombre, escanea el código de barras o usa la pestaña Mi plan para elegir lo de tu plan con un toque."],
      ["Indica la cantidad", "En gramos o en medida casera (1 taza, 1 unidad). Mira abajo cómo cambian las calorías y macros."],
      ["¿Comiste igual que ayer?", "En un día vacío aparece Copiar todo lo que comí ayer. Después corriges lo que cambió."]
    ],
    tips: ["Pesa los alimentos como los vas a comer (cocidos si están cocidos).", "Los ⋯ de cada comida sirven para copiar desde ayer, guardar una comida que repites o agregar una foto."]
  },
  plan: {
    t: "Tu plan de alimentación", img: "plan",
    intro: "Es tu guía de qué comer en cada comida, con opciones intercambiables.",
    steps: [
      ["Elige una opción", "Arriba están tus opciones del día (ej. día de entrenamiento, día con legumbres). Puedes usar la que te acomode."],
      ["Toca un alimento para cambiarlo", "Te muestra todos los alimentos del mismo grupo y cuánto equivale de cada uno."],
      ["Regístralo rápido", "Al agregar comida, en la pestaña Mi plan toca ✓ Comí todo esto y queda anotada la comida completa."]
    ]
  },
  entreno: {
    t: "Tu semana de entrenamiento", img: "entreno",
    intro: "Aquí ves qué rutina toca cada día y cuáles ya hiciste.",
    steps: [
      ["Mira tu semana", "Verde = hecho, rojo = te toca hoy. Si un día no pudiste, puedes hacerla otro día."],
      ["Toca Ver", "Revisa la rutina antes de ir: ejercicios, series, tempo y lo que hiciste la última vez. Los tips de ejecución se abren tocando Tips de ejecución."],
      ["Ajustes de tu coach", "Si tu coach cambió algo de una rutina, la verás marcada en rojo y el cambio aparece dentro de cada ejercicio."],
      ["Toca Empezar", "Te pregunta si entrenas en tu gimnasio de siempre (si es otro, esa sesión no se compara) y parte la sesión."]
    ]
  },
  sesion: {
    t: "Durante el entrenamiento", img: "sesion",
    intro: "Anota cada serie al terminarla: el peso, las repeticiones y cuántas te quedaban en reserva (RIR).",
    steps: [
      ["Lee lo que toca hoy", "Arriba de cada ejercicio están las series, reps y RIR de tu plan, y los comentarios de tu coach."],
      ["Anota peso, reps y RIR", "Abajo de cada serie ves lo que hiciste la vez anterior en esta misma rutina, para intentar superarlo."],
      ["Usa el descanso", "Toca Descanso: suena y vibra cuando termina."],
      ["¿Máquina ocupada?", "Reemplazos SOS: eliges otro ejercicio solo por hoy. ¿Te molestó algo? Toca 🩹 Me molestó y le avisas a tu coach."],
      ["Termina", "Toca Terminar, responde las preguntas cortas y ve tu resumen."]
    ],
    tips: ["RIR = repeticiones que te quedaban antes de no poder más. RIR 0 = no podías hacer ni una más; Fallo = intentaste y no salió."]
  },
  peso: {
    t: "Pesarte", img: "peso",
    intro: "Pésate en las mismas condiciones para que los números se puedan comparar.",
    steps: [
      ["Pésate en la mañana", "Idealmente en ayunas y después de ir al baño, con poca ropa."],
      ["Anota y responde", "Escribe tu peso y responde las dos preguntas (ayunas y baño)."],
      ["Mira la tendencia", "La línea roja suaviza las subidas y bajadas del día a día: es lo que importa, no un día aislado."]
    ]
  },
  progreso: {
    t: "Tu progreso", img: "progreso",
    intro: "Aquí está tu retroalimentación, tu foco de la semana, tu peso, el timeline, fotos, sueño y tu check-in semanal.",
    steps: [
      ["Ve tu retro", "Cuando tu coach responde tu check-in aparece arriba (toca Ver y calificar). Si sales del video a la mitad, al volver sigue donde quedaste."],
      ["Mira tu timeline", "Un resumen semana a semana de tus métricas, comparadas con tus metas."],
      ["Sube tus fotos", "En Fotos, con la misma luz y posición cada vez, para comparar semana a semana."],
      ["Haz tu check-in", "El día que te toca: unas preguntas para conversar cómo te fue."]
    ]
  },
  checkin: {
    t: "Tu check-in semanal", img: "checkin",
    intro: "Es la conversación de la semana: cuéntale a tu coach cómo te fue para ajustar lo que haga falta.",
    steps: [
      ["Ábrelo el día que te toca", "Aparece en tus pendientes el día de tu check-in (también en Más → Check-in semanal)."],
      ["Cuenta cómo te fue con tu foco", "Arriba están las metas de tu semana: marca en cada una si lo lograste, a medias o no."],
      ["Responde con detalle", "No hay respuestas buenas o malas: lo importante es contar qué se hizo fácil, qué costó y qué viene la próxima semana."],
      ["Propón tu foco", "Una sola cosa concreta para la próxima semana. Si lo dejas a medias, te queda guardado para terminarlo."]
    ]
  },
  agua: {
    t: "Agua", img: "agua",
    intro: "Registra cada vaso o botella que tomas durante el día.",
    steps: [["Toca +200 o +500", "O escribe otra cantidad. Tu meta la fija tu coach."], ["Revisa el anillo", "Se llena hasta cumplir la meta del día."]]
  },
  sueno: {
    t: "Sueño", img: "sueno",
    intro: "Anota a qué hora te acostaste y te levantaste.",
    steps: [["Registra al despertar", "Hora de acostarte, de levantarte y cómo dormiste."], ["Mira tu promedio", "Tu coach lo usa para entender tu energía y tu rendimiento."]]
  }
};
const ORDER = ["inicio", "comida", "plan", "entreno", "sesion", "peso", "agua", "sueno", "progreso", "checkin"];

export const helpBtn = (k) => (GUIDES[k] ? `<button class="icon-btn helpb" data-a="helpOpen" data-k="${k}" title="¿Cómo funciona?" aria-label="Ayuda">?</button>` : "");
export function guideHtml(k) {
  const g = GUIDES[k]; if (!g) return "";
  return `<div class="guide">${g.img ? `<img class="gshot" loading="lazy" src="icons/manual/${g.img}.webp?v=2" alt="Pantalla de ${esc(g.t)}">` : ""}
  <p class="gintro">${esc(g.intro)}</p><ol class="gsteps">${g.steps.map(([t, d]) => `<li><b>${esc(t)}</b><span>${esc(d)}</span></li>`).join("")}</ol>
  ${g.tips?.length ? `<div class="gtips">${g.tips.map((t) => `<p>💡 ${esc(t)}</p>`).join("")}</div>` : ""}</div>`;
}
act("helpOpen", (el) => sheet(GUIDES[el.dataset.k]?.t || "Ayuda", guideHtml(el.dataset.k) + `<button class="btn ghost block" data-a="helpAll">Ver todas las guías</button>`));
act("helpAll", () => sheet("Cómo usar IMA", manualList()));
export const manualList = () => `<div class="list">${ORDER.filter((k) => GUIDES[k]).map((k) => `<a data-a="helpOpen" data-k="${k}"><span>${esc(GUIDES[k].t)}<small>${esc(GUIDES[k].intro)}</small></span>›</a>`).join("")}</div>`;
