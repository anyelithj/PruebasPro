// [ipa-articulation · 2026-11-22]: símbolo IPA → cómo colocar boca, lengua y labios, si vibran las cuerdas vocales, por dónde sale el aire y cuánto dura
// Lo pinta la sección «Mecánica articulatoria» de la ficha de fonema (/resources/fonema y Gestión) junto a la explicación del docente
// [Por qué derivado y no escrito a mano]: los rasgos del Alfabeto Fonético Internacional (altura, anterioridad, redondeo · punto, modo y sonoridad) son
// universales → UNA tabla sirve para los siete idiomas del aula y nunca se contradice con el símbolo
// [Patrón]: Lookup Table + Pure Function | [Principio]: SSOT (rasgos del AFI) + OCP (un símbolo nuevo = una entrada) | [Paradigma]: Funcional (sin estado → testeado con Jest)

export interface ArticulationRow {
  readonly part: "Boca" | "Lengua" | "Labios" | "Cuerdas vocales" | "Salida del aire" | "Duración" | "Movimiento";
  readonly text: string;
}
export interface Articulation {
  readonly kind: "vocal" | "diptongo" | "consonante";
  readonly label: string; // Nombre técnico corto, p. ej. «Vocal media abierta anterior no redondeada»
  readonly rows: readonly ArticulationRow[];
}

// ─── Vocales: [altura 1 cerrada … 7 abierta, posición de la lengua, redondeada] ───
type Height = 1 | 2 | 3 | 4 | 5 | 6 | 7;
type Back = "anterior" | "central" | "posterior";
const VOWELS: Readonly<Record<string, readonly [Height, Back, boolean]>> = {
  i: [1, "anterior", false], y: [1, "anterior", true], ɨ: [1, "central", false], ʉ: [1, "central", true], ɯ: [1, "posterior", false], u: [1, "posterior", true],
  ɪ: [2, "anterior", false], ʏ: [2, "anterior", true], ʊ: [2, "posterior", true],
  e: [3, "anterior", false], ø: [3, "anterior", true], ɘ: [3, "central", false], ɵ: [3, "central", true], ɤ: [3, "posterior", false], o: [3, "posterior", true],
  ə: [4, "central", false],
  ɛ: [5, "anterior", false], œ: [5, "anterior", true], ɜ: [5, "central", false], ɞ: [5, "central", true], ʌ: [5, "posterior", false], ɔ: [5, "posterior", true],
  æ: [6, "anterior", false], ɐ: [6, "central", false],
  a: [7, "anterior", false], ɶ: [7, "anterior", true], ä: [7, "central", false], ɑ: [7, "posterior", false], ɒ: [7, "posterior", true],
};
const MOUTH: Readonly<Record<Height, string>> = {
  1: "Casi cerrada: los dientes quedan muy juntos.",
  2: "Poco abierta y relajada, un punto más que para la «i» española.",
  3: "Medio cerrada, como para la «e» o la «o» españolas.",
  4: "Entreabierta y totalmente relajada, sin ninguna tensión (posición de reposo).",
  5: "Medio abierta: baja la mandíbula un poco más que para la «e»/«o» españolas.",
  6: "Bastante abierta: la mandíbula baja casi del todo.",
  7: "Muy abierta: la mandíbula baja del todo, como para la «a» española.",
};
const TONGUE_HEIGHT: Readonly<Record<Height, string>> = { 1: "alta, cerca del paladar", 2: "alta pero relajada", 3: "a media altura", 4: "en el centro de la boca, en reposo", 5: "a media altura, algo baja", 6: "baja", 7: "muy baja, apoyada en el suelo de la boca" };
const TONGUE_BACK: Readonly<Record<Back, string>> = { anterior: "Adelantada (la punta toca los dientes de abajo)", central: "En el centro de la boca, ni adelante ni atrás", posterior: "Retraída hacia el fondo de la boca" };

// ─── Consonantes: [punto de articulación, modo, sonora] ───
type Place = "bilabial" | "labiodental" | "dental" | "alveolar" | "postalveolar" | "retrofleja" | "palatal" | "velar" | "labiovelar" | "uvular" | "faríngea" | "glotal";
type Manner = "oclusiva" | "nasal" | "vibrante" | "percusiva" | "fricativa" | "africada" | "aproximante" | "lateral";
const CONSONANTS: Readonly<Record<string, readonly [Place, Manner, boolean]>> = {
  p: ["bilabial", "oclusiva", false], b: ["bilabial", "oclusiva", true], m: ["bilabial", "nasal", true], ɸ: ["bilabial", "fricativa", false], β: ["bilabial", "fricativa", true], ʙ: ["bilabial", "vibrante", true],
  f: ["labiodental", "fricativa", false], v: ["labiodental", "fricativa", true], ɱ: ["labiodental", "nasal", true], ʋ: ["labiodental", "aproximante", true],
  θ: ["dental", "fricativa", false], ð: ["dental", "fricativa", true],
  t: ["alveolar", "oclusiva", false], d: ["alveolar", "oclusiva", true], n: ["alveolar", "nasal", true], s: ["alveolar", "fricativa", false], z: ["alveolar", "fricativa", true],
  r: ["alveolar", "vibrante", true], ɾ: ["alveolar", "percusiva", true], ɹ: ["alveolar", "aproximante", true], l: ["alveolar", "lateral", true], ɫ: ["alveolar", "lateral", true],
  ts: ["alveolar", "africada", false], dz: ["alveolar", "africada", true],
  ʃ: ["postalveolar", "fricativa", false], ʒ: ["postalveolar", "fricativa", true], tʃ: ["postalveolar", "africada", false], dʒ: ["postalveolar", "africada", true],
  ʈ: ["retrofleja", "oclusiva", false], ɖ: ["retrofleja", "oclusiva", true], ɳ: ["retrofleja", "nasal", true], ʂ: ["retrofleja", "fricativa", false], ʐ: ["retrofleja", "fricativa", true], ɻ: ["retrofleja", "aproximante", true], ɭ: ["retrofleja", "lateral", true], tʂ: ["retrofleja", "africada", false],
  ɕ: ["palatal", "fricativa", false], ʑ: ["palatal", "fricativa", true], tɕ: ["palatal", "africada", false],
  c: ["palatal", "oclusiva", false], ɟ: ["palatal", "oclusiva", true], ɲ: ["palatal", "nasal", true], ç: ["palatal", "fricativa", false], ʝ: ["palatal", "fricativa", true], j: ["palatal", "aproximante", true], ʎ: ["palatal", "lateral", true],
  k: ["velar", "oclusiva", false], ɡ: ["velar", "oclusiva", true], g: ["velar", "oclusiva", true], ŋ: ["velar", "nasal", true], x: ["velar", "fricativa", false], ɣ: ["velar", "fricativa", true], ɰ: ["velar", "aproximante", true], ʟ: ["velar", "lateral", true],
  w: ["labiovelar", "aproximante", true], ʍ: ["labiovelar", "fricativa", false], ɥ: ["labiovelar", "aproximante", true],
  q: ["uvular", "oclusiva", false], ɢ: ["uvular", "oclusiva", true], ɴ: ["uvular", "nasal", true], χ: ["uvular", "fricativa", false], ʁ: ["uvular", "fricativa", true], ʀ: ["uvular", "vibrante", true],
  ħ: ["faríngea", "fricativa", false], ʕ: ["faríngea", "fricativa", true],
  ʔ: ["glotal", "oclusiva", false], h: ["glotal", "fricativa", false], ɦ: ["glotal", "fricativa", true],
};
const PLACE_TEXT: Readonly<Record<Place, { part: ArticulationRow["part"]; text: string }>> = {
  bilabial: { part: "Labios", text: "Los dos labios se juntan (o casi) para formar el sonido." },
  labiodental: { part: "Labios", text: "El labio inferior toca suavemente los dientes de arriba." },
  dental: { part: "Lengua", text: "La punta de la lengua asoma entre los dientes o toca el borde de los dientes de arriba." },
  alveolar: { part: "Lengua", text: "La punta de la lengua toca (o se acerca a) la encía justo detrás de los dientes de arriba." },
  postalveolar: { part: "Lengua", text: "La lengua sube un poco más atrás de la encía; los labios se adelantan ligeramente, como para dar un beso." },
  retrofleja: { part: "Lengua", text: "La punta de la lengua se curva hacia atrás, hacia el paladar." },
  palatal: { part: "Lengua", text: "El centro (dorso) de la lengua sube hacia el paladar duro." },
  velar: { part: "Lengua", text: "La parte de atrás de la lengua sube y toca el velo del paladar (la zona blanda del fondo)." },
  labiovelar: { part: "Labios", text: "Los labios se redondean hacia delante mientras la parte de atrás de la lengua sube hacia el velo del paladar." },
  uvular: { part: "Lengua", text: "La parte más trasera de la lengua se acerca a la úvula (la «campanilla»)." },
  faríngea: { part: "Lengua", text: "La raíz de la lengua se echa hacia atrás y estrecha la garganta." },
  glotal: { part: "Cuerdas vocales", text: "El sonido se forma en la garganta: las cuerdas vocales se cierran o se acercan; lengua y labios quedan libres." },
};
const MANNER_TEXT: Readonly<Record<Manner, string>> = {
  oclusiva: "El aire se bloquea un instante y se suelta de golpe, como una pequeña explosión.",
  nasal: "La boca se cierra en ese punto y el aire sale por la nariz.",
  vibrante: "La punta de la lengua vibra varias veces seguidas, como la «rr» española.",
  percusiva: "La lengua da un solo toque rápido, como la «r» de «pero».",
  fricativa: "El aire pasa rozando por un canal estrecho y suena como un soplido continuo.",
  africada: "Empieza bloqueando el aire y lo suelta rozando: una oclusiva y una fricativa pegadas.",
  aproximante: "Los órganos se acercan sin tocarse; el aire sale libre y suave, casi como una vocal.",
  lateral: "La punta de la lengua toca arriba y el aire sale por los dos lados de la lengua.",
};

const LONG = "ː";
const NASAL = "̃"; // Tilde combinante (ɑ̃, ɛ̃…)

// [vowelOf]: rasgos de una vocal ignorando la marca de larga y la tilde nasal
const vowelOf = (s: string) => VOWELS[s.replace(LONG, "").replace(NASAL, "")];

// [articulation]: null si el símbolo no está en la tabla (la ficha solo muestra la explicación del docente)
export function articulation(symbol: string): Articulation | null {
  const clean = symbol.normalize("NFD").replace(/[ˈˌ]/g, ""); // `normalize("NFD")` (ES2015): separa la tilde nasal del símbolo base
  const long = clean.includes(LONG);
  const nasal = clean.includes(NASAL);
  const base = clean.replace(LONG, "").replace(NASAL, "");

  const v = VOWELS[base];
  if (v) {
    const [h, back, round] = v;
    return {
      kind: "vocal",
      label: `Vocal ${back}${round ? " redondeada" : ""}${nasal ? " nasal" : ""}${long ? " larga" : ""}`,
      rows: [
        { part: "Boca", text: MOUTH[h] },
        { part: "Lengua", text: `${TONGUE_BACK[back]} y ${TONGUE_HEIGHT[h]}.` },
        { part: "Labios", text: round ? "Redondeados y un poco adelantados, como para silbar." : back === "anterior" && h <= 3 ? "Estirados hacia los lados, como sonriendo." : "Relajados, sin redondear." },
        { part: "Cuerdas vocales", text: "Vibran (todas las vocales son sonoras): pon la mano en la garganta y lo notarás." },
        { part: "Salida del aire", text: nasal ? "Por la boca y también por la nariz (vocal nasal)." : "Solo por la boca, sin cortes." },
        { part: "Duración", text: long ? "Larga: mantén el sonido el doble que una vocal española." : "Corta: suéltalo rápido, sin alargarlo." },
      ],
    };
  }

  // Diptongo: dos vocales seguidas (eɪ, aɪ, əʊ…) → se describe el desplazamiento
  const chars = [...base]; // `[...str]` (ES2015): separa por puntos de código (no rompe símbolos IPA)
  if (chars.length === 2 && chars.every((c) => vowelOf(c))) {
    const [a, b] = chars.map((c) => vowelOf(c)!);
    return {
      kind: "diptongo",
      label: "Diptongo (dos vocales en una sola sílaba)",
      rows: [
        { part: "Movimiento", text: `Empieza en /${chars[0]}/ y se desliza sin cortes hacia /${chars[1]}/; el primer sonido es el fuerte, el segundo más suave.` },
        { part: "Boca", text: `Al empezar: ${MOUTH[a[0]].toLowerCase()} Al terminar: ${MOUTH[b[0]].toLowerCase()}` },
        { part: "Lengua", text: `Pasa de ${TONGUE_BACK[a[1]].toLowerCase()} a ${TONGUE_BACK[b[1]].toLowerCase()}.` },
        { part: "Labios", text: b[2] ? "Terminan redondeados, como para silbar." : a[2] ? "Empiezan redondeados y se relajan." : "Relajados o estirados, sin redondear." },
        { part: "Cuerdas vocales", text: "Vibran durante todo el diptongo." },
      ],
    };
  }

  const c = CONSONANTS[base];
  if (c) {
    const [place, manner, voiced] = c;
    const where = PLACE_TEXT[place];
    const rows: ArticulationRow[] = [
      { part: where.part, text: where.text },
      { part: "Salida del aire", text: MANNER_TEXT[manner] },
      { part: "Cuerdas vocales", text: voiced ? "Vibran (sonido sonoro): toca tu garganta y notarás la vibración." : "No vibran (sonido sordo): solo se oye el aire." },
    ];
    if (where.part !== "Labios" && place !== "labiovelar") rows.push({ part: "Labios", text: place === "postalveolar" ? "Ligeramente adelantados y redondeados." : "Relajados; no intervienen." });
    return { kind: "consonante", label: `Consonante ${manner} ${place} ${voiced ? "sonora" : "sorda"}`, rows };
  }
  return null;
}
