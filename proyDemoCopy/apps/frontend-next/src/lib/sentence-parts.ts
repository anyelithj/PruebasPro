// [sentenceParts · 2026-11-25 · Cartilla «Fórmula del ejemplo»]: parte una oración en piezas con su FUNCIÓN (sujeto, auxiliar, not, verbo, adverbio,
//   palabra interrogativa, complemento) → la tabla de la regla pinta la fórmula con los colores de la Cartilla y el texto grande subraya donde se aplica
// Datos = las oraciones guardadas en la BD (nada inventado); la función solo las CLASIFICA | [Patrón]: Pure Function + Lookup Table | [Principio]: SRP
// [Paradigma]: Funcional (sin estado; misma entrada → misma salida) | ponytail: heurística léxica por listas cerradas (en, de, fr, es, pt;
//   [2026-11-30] antes solo inglés); ru/zh → `null` (sin columna de color). Escala: etiquetado POS (spaCy en FastAPI) si se necesita precisión.

export type PartRole = "subject" | "aux" | "neg" | "verb" | "adverb" | "wh" | "other" | "punct";
export interface SentencePart {
  readonly text: string;
  readonly role: PartRole;
}

const AUX = new Set(["am", "is", "are", "was", "were", "be", "been", "being", "have", "has", "had", "do", "does", "did", "will", "would", "shall", "should", "can", "could", "may", "might", "must", "ca", "wo", "'m", "'s", "'re", "'ve", "'d", "'ll"]);
const SUBJECT = new Set(["i", "you", "he", "she", "it", "we", "they", "there"]);
const WH = new Set(["what", "where", "when", "why", "who", "whom", "whose", "which", "how"]);
const ADVERB = new Set(["already", "just", "ever", "never", "yet", "still", "recently", "lately", "always", "usually", "often", "sometimes", "really", "here", "now", "today", "since", "for", "ago", "soon", "again", "also", "very", "well", "hard", "all", "day", "long"]);
const FUNCTION_WORD = new Set(["the", "a", "an", "my", "your", "his", "her", "its", "our", "their", "this", "that", "these", "those", "to", "in", "on", "at", "of", "with", "from", "by", "about", "and", "or", "but", "because", "me", "him", "us", "them"]);

// [Lexicon · 2026-11-30 · «en las tablas no está pintando las fórmulas» (regla en alemán) y «falta La regla en contexto»]: la heurística solo tenía inglés
//   → misma técnica (listas cerradas) para alemán, francés, español y portugués | [Patrón]: Lookup Table + Strategy por idioma | [Principio]: OCP (idioma nuevo = una entrada)
//   `proDrop`: el idioma omite el sujeto («Como pan») → la 1.ª palabra léxica puede ser el verbo
interface Lexicon {
  aux: ReadonlySet<string>;
  subject: ReadonlySet<string>;
  neg: ReadonlySet<string>;
  wh: ReadonlySet<string>;
  adverb: ReadonlySet<string>;
  func: ReadonlySet<string>;
  proDrop?: boolean;
}
const words = (list: string): ReadonlySet<string> => new Set(list.split(" ")); // `split` (ES5): lista escrita como texto → Set
const LEXICON: Readonly<Record<string, Lexicon>> = {
  en: { aux: AUX, subject: SUBJECT, neg: words("not n't"), wh: WH, adverb: ADVERB, func: FUNCTION_WORD },
  de: {
    aux: words("bin bist ist sind seid war warst waren habe hast hat haben habt hatte hatten werde wirst wird werden kann kannst können muss musst müssen soll sollst sollen will willst wollen darf darfst dürfen möchte möchtest möchten mag"),
    subject: words("ich du er sie es wir ihr man"),
    neg: words("nicht kein keine keinen keinem keiner nie"),
    wh: words("was wo wann warum wer wen wem wie welche welcher welches woher wohin"),
    adverb: words("schon immer oft heute jetzt morgen gestern gern sehr auch noch hier dort bald manchmal"),
    func: words("der die das den dem des ein eine einen einem einer mein meine dein deine sein seine unser euer zu in im am an auf mit von für und oder aber mich dich ihn uns euch"),
  },
  fr: {
    aux: words("suis es est sommes êtes sont ai as a avons avez ont vais vas va allons allez vont peux peut pouvons pouvez peuvent dois doit devons devez doivent veux veut voulons voulez veulent"),
    subject: words("je j' tu il elle on nous vous ils elles"),
    neg: words("ne n' pas jamais rien plus"),
    wh: words("que qu' quoi où quand pourquoi qui comment quel quelle quels quelles combien"),
    adverb: words("déjà toujours souvent maintenant demain hier très aussi encore ici bien"),
    func: words("le la les l' un une des du de d' à au aux en dans sur avec pour et ou mais mon ma mes ton ta tes son sa ses notre votre leur me m' te t' se s'"),
  },
  es: {
    aux: words("he has ha hemos habéis han soy eres es somos sois son estoy estás está estamos estáis están voy vas va vamos vais van puedo puedes puede podemos pueden debo debes debe debemos deben quiero quieres quiere queremos quieren tengo tienes tiene tenemos tienen"),
    subject: words("yo tú él ella usted nosotros nosotras vosotros vosotras ellos ellas ustedes"),
    neg: words("no nunca"),
    wh: words("qué dónde cuándo cómo quién quiénes cuál cuáles cuánto cuánta cuántos cuántas"),
    adverb: words("ya siempre hoy ahora mañana ayer muy también todavía aquí bien mucho"),
    func: words("el la los las un una unos unas de del al a en con por para y o pero mi mis tu tus su sus me te se lo le nos que"),
    proDrop: true,
  },
  pt: {
    aux: words("sou és é somos são estou estás está estamos estão tenho tens tem temos têm vou vais vai vamos vão posso podes pode podemos podem devo deve devemos devem quero quer queremos querem"),
    subject: words("eu tu ele ela você nós vós eles elas vocês"),
    neg: words("não nunca"),
    wh: words("que quê onde quando porque como quem qual quais quanto quanta quantos"),
    adverb: words("já sempre hoje agora amanhã ontem muito também ainda aqui bem"),
    func: words("o a os as um uma uns umas de do da dos das em no na nos nas com por para e ou mas meu minha seu sua me te se"),
    proDrop: true,
  },
};

// [tokens]: separa contracciones («hasn't» → has + n't · «I'm» → I + 'm) y signos | `match` con regex global (ES) → lista de piezas
//   [2026-11-30]: otros idiomas → la elisión francesa queda pegada a la palabra corta («j'aime» → j' + aime)
function tokens(text: string, lang: string): string[] {
  if (lang !== "en") return text.replace(/’/g, "'").match(/[\p{L}\d]+'|[\p{L}\d]+|[^\s\p{L}\d]/giu) ?? [];
  const split = text.replace(/(\w)n['’]t\b/gi, "$1 n't").replace(/(\w)['’](m|s|re|ve|d|ll)\b/gi, "$1 '$2");
  return split.match(/n't|'[a-z]+|[\p{L}\d]+|[^\s\p{L}\d]/giu) ?? [];
}

export function sentenceParts(text: string, language?: string): SentencePart[] | null {
  const lang = language || "en";
  const lx = LEXICON[lang];
  if (!lx) return null; // ru, zh…: sin heurística (ver ponytail)
  const parts = tokens(text, lang);
  const lower = parts.map((w) => w.toLowerCase());
  const firstWord = lower.findIndex((w) => /[\p{L}\d]/u.test(w)); // Primera palabra (salta «¿»)
  const firstAux = lower.findIndex((w) => lx.aux.has(w));
  // Pregunta: empieza por wh- o por auxiliar, o termina en «?» ([2026-11-30]: «Du isst das Brot?»)
  const question = lx.wh.has(lower[firstWord] ?? "") || (firstAux >= 0 && firstAux === firstWord) || text.trim().endsWith("?");
  let verbSeen = false;
  let verbAt = -1; // Índice del verbo principal (para el sujeto invertido)
  return parts.map((w, i): SentencePart => {
    const l = lower[i];
    const prev = lower[i - 1] ?? "";
    if (/^[^\p{L}\d']+$/u.test(w)) return { text: w, role: "punct" };
    if (lx.wh.has(l) || (lang === "en" && prev === "how" && ["long", "much", "many", "often"].includes(l))) return { text: w, role: "wh" };
    if (lx.neg.has(l)) return { text: w, role: "neg" };
    if (lx.aux.has(l) && !verbSeen) return { text: w, role: "aux" };
    // Sujeto: antes del verbo, o justo DETRÁS del verbo en una pregunta invertida («Isst du…?») | [2026-11-30]
    if (lx.subject.has(l) && (!verbSeen || (question && verbAt === i - 1))) return { text: w, role: "subject" };
    // Grupo nominal antes del primer auxiliar en una afirmativa/negativa («The street is…») = sujeto
    if (!question && firstAux > 0 && i < firstAux && !lx.adverb.has(l)) return { text: w, role: "subject" };
    if (lx.adverb.has(l)) return { text: w, role: "adverb" };
    const afterKey = lx.aux.has(prev) || lx.subject.has(prev) || lx.neg.has(prev);
    // [2026-11-30]: pregunta sin auxiliar («Isst du…?») o idioma sin sujeto («Como pan») → la 1.ª palabra léxica es el verbo
    const leading = i === firstWord && (question || lx.proDrop === true) && !lx.func.has(l);
    if (!verbSeen && !lx.func.has(l) && (afterKey || leading || (lang === "en" && /(ing|ed)$/.test(l)))) {
      verbSeen = true;
      verbAt = i;
      return { text: w, role: "verb" };
    }
    return { text: w, role: "other" };
  });
}

// [ROLE_TONE]: color de cada función = tokens de la app (azul info, naranja aviso, rojo, verde, marca) — los mismos de las tarjetas de estructura
export const ROLE_TONE: Readonly<Record<PartRole, string>> = {
  subject: "text-tone-info",
  aux: "text-tone-warning",
  neg: "text-tone-danger",
  verb: "text-tone-success",
  adverb: "text-tone-brand",
  wh: "text-tone-brand",
  other: "text-muted-foreground",
  punct: "text-muted-foreground",
};

// [roleLabel]: nombre de la pieza en la fórmula (como la Cartilla: «Pronombre sujeto (I) + verbo auxiliar (have) + …»)
function roleLabel(role: PartRole, text: string): string {
  const l = text.toLowerCase();
  if (role === "subject") return SUBJECT.has(l) ? "Pronombre sujeto" : "Sujeto";
  if (role === "verb") return /ing$/.test(l) ? "verbo principal en -ing" : /ed$/.test(l) ? "verbo principal (participio)" : "verbo principal";
  return { aux: "verbo auxiliar", neg: "negación", adverb: "adverbio", wh: "palabra interrogativa", other: "complemento", punct: "" }[role];
}

export interface FormulaPiece {
  readonly role: PartRole;
  readonly label: string;
  readonly text: string;
}

// [formulaPieces]: une piezas seguidas del mismo papel (sujeto y complemento; los auxiliares van uno a uno) → «complemento (two hours)» | sin signos salvo «?»
export function formulaPieces(parts: readonly SentencePart[]): FormulaPiece[] {
  const out: FormulaPiece[] = [];
  for (const p of parts) {
    if (p.role === "punct" && p.text !== "?") continue;
    const last = out.at(-1); // `at(-1)` (ES2022)
    if (last && last.role === p.role && (p.role === "subject" || p.role === "other")) {
      out[out.length - 1] = { ...last, text: `${last.text} ${p.text}` }; // Inmutable: pieza nueva
      continue;
    }
    out.push({ role: p.role, label: p.role === "punct" ? "?" : roleLabel(p.role, p.text), text: p.role === "punct" ? "" : p.text });
  }
  return out;
}
