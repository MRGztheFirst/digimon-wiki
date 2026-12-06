type Lang = "pt" | "en" | "ja";
type Stat = "hp" | "mp" | "offense" | "defense" | "speed" | "brains";
type Bound = ["min" | "max", number];
type Natural = {
  stats?: Partial<Record<Stat, number>>;
  care?: Bound;
  weight?: [number, number];
  happiness?: number;
  discipline?: number;
  battles?: Bound;
  techniques?: number;
  digimon?: string;
  from: string[];
};
type Special = { to: string; from: (name: string) => boolean; text: Record<Lang, string> };
type Texts = Record<Lang, string>;

export const DW1_MEDIA = "digimon-world";

export const DW1_SOURCE = {
  title: "Digimon World — Evolution Guide (SydMontague)",
  url: "https://phoenix-staffel.de/digimon/DigimonWorld/evolution.html",
  publisher: "SydMontague",
  kind: "community",
  notes: "Requisitos de evolução do Digimon World (PlayStation), extraídos dos dados do próprio jogo.",
};

export const DW1_NOT_IN_GAME: [string, string][] = [
  ["Penmon", "Bakemon"],
  ["Piyomon", "Monochromon"],
  ["Panjyamon", "Vademon"],
  ["Tsunomon", "Gabumon"],
  ["Greymon", "MetalGreymon"],
];

export const DW1_MISSING: [string, string][] = [["Betamon", "Bakemon"]];

export const DW1_STORY_PAIRS: [string, string][] = [
  ["Muchomon", "Mugendramon"],
  ["Soulmon", "Mugendramon"],
  ["Yuki Agumon", "Mugendramon"],
];

export const DW1_STORY: Record<"pt" | "en" | "ja", string> = {
  pt: "Evento da história: no enredo, este Digimon é transformado em Mugendramon. Não é uma evolução do parceiro.",
  en: "Story event: in the plot, this Digimon is transformed into Mugendramon. It is not a partner evolution.",
  ja: "ストーリー上のイベント：物語の中でこのDigimonはMugendramonに変えられる。パートナーの進化ではない。",
};

export const DW1_RULES = [
  "Na hora de evoluir, o jogo confere quatro grupos e basta cumprir 3 deles:",
  "- Atributos — todos os pedidos precisam ser atingidos.",
  "- Peso — até 5 g de diferença do alvo.",
  "- Erros de cuidado — mínimo ou máximo, contados só na forma atual.",
  "- Bônus — basta um: disciplina, felicidade, vitórias, técnicas ou vir de um Digimon específico.",
  "Tempo mínimo: 6 h até Em-Treinamento II, 24 h até Novato, 72 h até Campeão e 144 h até Perfeito. Se mais de uma evolução estiver liberada, o jogo escolhe por uma pontuação baseada nos atributos exigidos.",
].join("\n");

const NATURAL: Record<string, Natural> = {
  Koromon: { from: ["Botamon"] },
  Tokomon: { from: ["Poyomon"] },
  Tsunomon: { from: ["Punimon"] },
  Tanemon: { from: ["Yuramon"] },
  Agumon: { stats: { hp: 10, mp: 10, offense: 1 }, care: ["min", 0], weight: [10, 20], digimon: "Koromon", from: ["Koromon"] },
  Gabumon: { stats: { defense: 1, speed: 1, brains: 1 }, care: ["min", 0], weight: [10, 20], techniques: 0, digimon: "Koromon", from: ["Koromon"] },
  Patamon: { stats: { hp: 10, offense: 1, brains: 1 }, care: ["min", 0], weight: [10, 20], techniques: 0, digimon: "Tokomon", from: ["Tokomon"] },
  Elecmon: { stats: { hp: 10, offense: 1, speed: 1 }, care: ["min", 0], weight: [10, 20], techniques: 0, digimon: "Tsunomon", from: ["Tsunomon"] },
  Piyomon: { stats: { mp: 10, defense: 1, speed: 1 }, care: ["min", 0], weight: [10, 20], techniques: 0, digimon: "Tokomon", from: ["Tokomon"] },
  Palmon: { stats: { mp: 10, speed: 1, brains: 1 }, care: ["min", 0], weight: [10, 20], techniques: 0, digimon: "Tanemon", from: ["Tanemon"] },
  Betamon: { stats: { hp: 10, mp: 10, defense: 1 }, care: ["min", 0], weight: [10, 20], techniques: 0, digimon: "Tanemon", from: ["Tanemon"] },
  Penmon: { stats: { mp: 10, defense: 1, brains: 1 }, care: ["min", 0], weight: [10, 20], techniques: 0, digimon: "Tsunomon", from: ["Tsunomon"] },
  Greymon: { stats: { offense: 100, defense: 100, speed: 100, brains: 100 }, care: ["max", 1], weight: [25, 35], discipline: 90, techniques: 35, from: ["Agumon"] },
  Meramon: { stats: { offense: 100 }, care: ["min", 5], weight: [15, 25], battles: ["min", 10], techniques: 28, from: ["Agumon"] },
  Birdramon: { stats: { speed: 100 }, care: ["min", 3], weight: [15, 25], techniques: 35, digimon: "Piyomon", from: ["Agumon", "Piyomon"] },
  Centalmon: { stats: { brains: 100 }, care: ["max", 3], weight: [25, 35], discipline: 60, techniques: 28, from: ["Agumon", "Gabumon"] },
  Monochromon: { stats: { hp: 1000, defense: 100, brains: 100 }, care: ["max", 3], weight: [35, 45], battles: ["max", 5], techniques: 35, from: ["Agumon", "Gabumon"] },
  Drimogemon: { stats: { offense: 100 }, care: ["min", 3], weight: [35, 45], happiness: 50, techniques: 28, from: ["Gabumon", "Patamon"] },
  Tyranomon: { stats: { hp: 1000, defense: 100 }, care: ["max", 5], weight: [25, 35], battles: ["max", 5], techniques: 28, from: ["Agumon", "Gabumon", "Patamon"] },
  Ogremon: { stats: { hp: 1000, offense: 100 }, care: ["min", 5], weight: [25, 35], battles: ["min", 15], techniques: 35, from: ["Gabumon", "Patamon"] },
  Leomon: { stats: { offense: 100, speed: 100, brains: 100 }, care: ["max", 1], weight: [15, 25], battles: ["min", 10], techniques: 35, from: ["Patamon", "Elecmon"] },
  Angemon: { stats: { mp: 1000, brains: 100 }, care: ["max", 0], weight: [15, 25], techniques: 35, digimon: "Patamon", from: ["Patamon", "Elecmon"] },
  Bakemon: { stats: { mp: 1000 }, care: ["min", 3], weight: [15, 25], happiness: 50, techniques: 28, from: ["Elecmon", "Kunemon"] },
  Airdramon: { stats: { mp: 1000, speed: 100, brains: 100 }, care: ["max", 1], weight: [25, 35], discipline: 90, techniques: 35, from: ["Piyomon"] },
  Cockatrimon: { stats: { hp: 1000 }, care: ["min", 3], weight: [25, 35], techniques: 28, digimon: "Piyomon", from: ["Elecmon", "Piyomon"] },
  Unimon: { stats: { hp: 1000, speed: 100 }, care: ["max", 3], weight: [25, 35], battles: ["min", 10], techniques: 35, from: ["Patamon", "Piyomon"] },
  Kabuterimon: { stats: { hp: 1000, mp: 1000, offense: 100, speed: 100 }, care: ["max", 1], weight: [25, 35], techniques: 35, digimon: "Kunemon", from: ["Piyomon", "Kunemon"] },
  Kuwagamon: { stats: { hp: 1000, mp: 1000, offense: 100, speed: 100 }, care: ["min", 5], weight: [25, 35], techniques: 28, digimon: "Kunemon", from: ["Kunemon", "Palmon"] },
  Vegimon: { stats: { mp: 1000 }, care: ["min", 5], weight: [5, 15], happiness: 50, techniques: 21, from: ["Kunemon", "Palmon"] },
  Igamon: { stats: { mp: 1000, offense: 100, speed: 100 }, care: ["max", 1], weight: [5, 15], battles: ["min", 15], techniques: 35, from: ["Palmon"] },
  Seadramon: { stats: { hp: 1000, mp: 1000 }, care: ["min", 3], weight: [25, 35], battles: ["max", 5], techniques: 28, from: ["Betamon"] },
  Whamon: { stats: { hp: 1000, brains: 100 }, care: ["max", 5], weight: [35, 45], discipline: 60, techniques: 28, from: ["Palmon", "Betamon", "Penmon"] },
  Shellmon: { stats: { hp: 1000, defense: 100 }, care: ["min", 5], weight: [35, 45], techniques: 35, digimon: "Betamon", from: ["Betamon", "Penmon"] },
  Coelamon: { stats: { defense: 100 }, care: ["min", 3], weight: [25, 35], battles: ["max", 5], techniques: 35, from: ["Palmon", "Betamon"] },
  Garurumon: { stats: { mp: 1000, speed: 100 }, care: ["max", 1], weight: [25, 35], discipline: 90, techniques: 28, from: ["Gabumon", "Penmon"] },
  Yukidarumon: { stats: { mp: 1000, brains: 100 }, care: ["max", 5], weight: [25, 35], happiness: 50, techniques: 28, from: ["Penmon"] },
  Mojyamon: { stats: { hp: 1000 }, care: ["min", 5], weight: [15, 25], battles: ["max", 5], techniques: 28, from: ["Penmon"] },
  "Metal Greymon (Virus)": { stats: { hp: 4000, mp: 3000, offense: 500, defense: 500, speed: 300, brains: 300 }, care: ["max", 10], weight: [60, 70], discipline: 95, battles: ["min", 30], techniques: 30, from: ["Greymon", "Meramon", "Monochromon", "Drimogemon", "Tyranomon"] },
  Andromon: { stats: { hp: 2000, mp: 4000, offense: 200, defense: 400, speed: 200, brains: 400 }, care: ["max", 5], weight: [35, 45], discipline: 95, battles: ["min", 30], techniques: 30, from: ["Meramon", "Centalmon", "Ogremon", "Leomon", "Angemon"] },
  SkullGreymon: { stats: { hp: 4000, mp: 6000, offense: 400, defense: 400, speed: 200, brains: 500 }, care: ["min", 10], weight: [25, 35], battles: ["min", 40], techniques: 45, from: ["Greymon", "Devimon", "Bakemon", "Garurumon", "Mojyamon"] },
  Megadramon: { stats: { hp: 3000, mp: 5000, offense: 500, defense: 300, speed: 400, brains: 400 }, care: ["max", 10], weight: [50, 60], battles: ["min", 30], techniques: 30, from: ["Tyranomon", "Devimon", "Airdramon", "Seadramon"] },
  Giromon: { stats: { offense: 400, speed: 300, brains: 400 }, care: ["min", 15], weight: [0, 10], happiness: 95, battles: ["min", 100], techniques: 35, from: ["Centalmon", "Ogremon", "Bakemon", "Unimon"] },
  Hououmon: { stats: { hp: 4000, mp: 4000, speed: 400, brains: 600 }, care: ["max", 3], weight: [25, 35], discipline: 100, battles: ["max", 0], techniques: 40, from: ["Birdramon", "Angemon", "Airdramon", "Cockatrimon", "Unimon"] },
  HerakleKabuterimon: { stats: { hp: 7000, offense: 400, defense: 600, speed: 400 }, care: ["max", 5], weight: [50, 60], battles: ["max", 0], techniques: 40, from: ["Kabuterimon", "Kuwagamon", "Shellmon"] },
  Piccolomon: { stats: { offense: 300, defense: 300, speed: 400, brains: 400 }, care: ["min", 15], weight: [0, 10], happiness: 95, techniques: 25, from: ["Cockatrimon", "Kuwagamon", "Vegimon", "Igamon"] },
  "Metal Mamemon": { stats: { offense: 500, defense: 400, speed: 400, brains: 400 }, care: ["max", 15], weight: [5, 15], happiness: 95, techniques: 30, from: ["Monochromon", "Kabuterimon", "Igamon", "Yukidarumon"] },
  Mamemon: { stats: { offense: 400, defense: 300, speed: 300, brains: 400 }, care: ["min", 15], weight: [0, 10], happiness: 90, techniques: 25, from: ["Leomon", "Igamon", "Whamon", "Yukidarumon", "Mojyamon"] },
  "Mega Seadramon": { stats: { mp: 4000, offense: 500, defense: 400, brains: 400 }, care: ["max", 5], weight: [25, 35], battles: ["max", 0], techniques: 40, from: ["Seadramon", "Whamon", "Shellmon", "Coelamon", "Garurumon"] },
  Monzaemon: { stats: { hp: 3000, mp: 3000, offense: 300, defense: 300, speed: 300, brains: 300 }, care: ["max", 0], weight: [35, 45], battles: ["min", 50], techniques: 49, from: ["Numemon"] },
  Digitamamon: { stats: { hp: 3000, mp: 3000, offense: 400, defense: 400, speed: 400, brains: 300 }, care: ["max", 0], weight: [5, 15], battles: ["min", 100], techniques: 49, from: ["Nanimon"] },
  Etemon: { stats: { hp: 2000, mp: 3000, offense: 400, defense: 200, speed: 400, brains: 300 }, care: ["max", 0], weight: [10, 20], battles: ["min", 50], techniques: 49, from: ["Sukamon"] },
};

const IN_TRAINING = ["Koromon", "Tokomon", "Tsunomon", "Tanemon"];
const ROOKIES = ["Agumon", "Gabumon", "Patamon", "Elecmon", "Piyomon", "Kunemon", "Palmon", "Betamon", "Penmon"];
const CHAMPIONS = [
  "Greymon", "Meramon", "Birdramon", "Centalmon", "Monochromon", "Drimogemon", "Tyranomon", "Devimon", "Ogremon", "Leomon",
  "Angemon", "Bakemon", "Airdramon", "Cockatrimon", "Unimon", "Kabuterimon", "Kuwagamon", "Vegimon", "Igamon", "Seadramon",
  "Whamon", "Shellmon", "Coelamon", "Garurumon", "Yukidarumon", "Mojyamon", "Numemon", "Sukamon", "Nanimon",
];
const NAMES = [...new Set(["Botamon", "Poyomon", "Punimon", "Yuramon", ...IN_TRAINING, ...ROOKIES, ...CHAMPIONS, ...Object.keys(NATURAL), "Vademon"])];

const hoursTo = (name: string) => (IN_TRAINING.includes(name) ? 6 : ROOKIES.includes(name) ? 24 : CHAMPIONS.includes(name) ? 72 : 144);

const LOSE_LIFE: Texts = { pt: "Perder uma vida; 10% de chance", en: "Lose a life; 10% chance", ja: "命を1つ失う。確率10%" };
const REMODEL = (chance: string): Texts => ({
  pt: `Falar com o Guardromon sozinho na sala mais ao norte de Factorial Town e pagar a “reforma”; chance de ${chance}`,
  en: `Talk to the lone Guardromon in the northernmost room of Factorial Town and pay for the “remodel”; ${chance} chance`,
  ja: `Factorial Townの一番北の部屋にいるGuardromonに話しかけ、「改造」の代金を払う。確率${chance}`,
});
const among = (...names: string[]) => (n: string) => names.includes(n);

const SPECIALS: Special[] = [
  { to: "Sukamon", from: () => true, text: { pt: "Barra de vírus cheia; perde 50% dos atributos (King Sukamon, no Mt. Trash, desfaz a evolução)", en: "Full virus bar; loses 50% of its stats (King Sukamon in Mt. Trash undoes it)", ja: "ウイルスゲージが満タンになる。能力が50%下がる（Mt. TrashのKing Sukamonで元に戻せる）" } },
  { to: "Kunemon", from: among(...IN_TRAINING), text: { pt: "Dormir na cama de Kunemon; 50% de chance", en: "Sleep in Kunemon's bed; 50% chance", ja: "Kunemonのベッドで寝る。確率50%" } },
  { to: "Numemon", from: among(...ROOKIES), text: { pt: "Após 96 h no estágio Novato; perde 20% dos atributos", en: "After 96 h at Rookie level; loses 20% of its stats", ja: "成長期のまま96時間経過する。能力が20%下がる" } },
  { to: "Nanimon", from: among(...ROOKIES), text: { pt: "Dar bronca com felicidade 0 e disciplina 0; não ganha atributos ao evoluir", en: "Scold it with 0 happiness and 0 discipline; no stat gains on evolving", ja: "機嫌0・しつけ0の状態で叱る。進化時の能力上昇なし" } },
  { to: "Bakemon", from: among(...ROOKIES.filter((n) => n !== "Penmon")), text: LOSE_LIFE },
  { to: "Devimon", from: among("Angemon"), text: { pt: "Perder uma vida com disciplina 50 ou menos; 50% de chance", en: "Lose a life with discipline 50 or lower; 50% chance", ja: "しつけ50以下で命を1つ失う。確率50%" } },
  { to: "Airdramon", from: among("Seadramon", "Birdramon"), text: { pt: "Acordar com disciplina 100, felicidade 100 e cansaço 0; 30% de chance", en: "Wake up with 100 discipline, 100 happiness and 0 tiredness; 30% chance", ja: "しつけ100・機嫌100・疲労0で目覚める。確率30%" } },
  { to: "Coelamon", from: among("Whamon", "Shellmon"), text: { pt: "Elogiar ou dar bronca com o contador de evolução em exatamente 200 h; 30% de chance. Em seguida evolui na hora para Mega Seadramon", en: "Praise or scold with the evolution timer at exactly 200 h; 30% chance. It then instantly evolves into Mega Seadramon", ja: "進化カウンターがちょうど200時間のときに褒めるか叱る。確率30%。その後すぐにMega Seadramonへ進化する" } },
  { to: "Igamon", from: among("Vegimon"), text: { pt: "Dormir com disciplina 100 e 50+ vitórias; 30% de chance", en: "Sleep with 100 discipline and 50+ battles won; 30% chance", ja: "しつけ100・勝利数50以上で寝る。確率30%" } },
  { to: "Monochromon", from: among("Drimogemon"), text: { pt: "Dormir com disciplina 100 e Defesa 500+; 30% de chance", en: "Sleep with 100 discipline and 500+ Defense; 30% chance", ja: "しつけ100・防御力500以上で寝る。確率30%" } },
  { to: "Vademon", from: among(...CHAMPIONS), text: { pt: "Elogiar ou dar bronca com o contador de evolução em 240 h ou mais; 50% de chance (garantido em exatamente 360 h)", en: "Praise or scold with the evolution timer at 240 h or more; 50% chance (guaranteed at exactly 360 h)", ja: "進化カウンターが240時間以上のときに褒めるか叱る。確率50%（ちょうど360時間で確定）" } },
  { to: "Hououmon", from: among("Cockatrimon"), text: LOSE_LIFE },
  { to: "Monzaemon", from: among("Numemon"), text: { pt: "Falar com a fantasia de Monzaemon em Toy Town; deixa de funcionar depois de vencer WaruMonzaemon", en: "Talk to the Monzaemon suit in Toy Town; stops working after beating WaruMonzaemon", ja: "Toy TownのMonzaemonの着ぐるみに話しかける。WaruMonzaemonを倒すと使えなくなる" } },
  { to: "SkullGreymon", from: among("Metal Greymon (Virus)", "Megadramon"), text: LOSE_LIFE },
  { to: "Metal Mamemon", from: among("Mamemon"), text: REMODEL("5/11") },
  { to: "Giromon", from: among("Mamemon"), text: REMODEL("1/11") },
];

const STAT_NAMES: Record<Lang, Record<Stat, string>> = {
  pt: { hp: "HP", mp: "MP", offense: "Ataque", defense: "Defesa", speed: "Velocidade", brains: "Cérebro" },
  en: { hp: "HP", mp: "MP", offense: "Offense", defense: "Defense", speed: "Speed", brains: "Brains" },
  ja: { hp: "HP", mp: "MP", offense: "攻撃力", defense: "防御力", speed: "素早さ", brains: "賢さ" },
};

const WORDS = {
  pt: {
    alone: (h: number) => `Evolui sozinho após ${h} h`,
    head: (h: number) => `Após ${h} h, cumprir 3 de 4 — `,
    atLeast: (n: number) => `${n}+`,
    stats: "atributos",
    highest: " (um deles precisa ser o maior)",
    care: "erros de cuidado",
    careValue: ([k, n]: Bound) => (k === "min" ? (n ? `pelo menos ${n}` : "qualquer") : n ? `no máximo ${n}` : "nenhum"),
    weight: (a: number, b: number) => `peso: ${a}–${b} g`,
    happiness: (n: number) => `felicidade ${n}+`,
    discipline: (n: number) => `disciplina ${n < 100 ? `${n}+` : n}`,
    battles: ([k, n]: Bound) => (k === "min" ? `${n}+ vitórias` : n ? `no máximo ${n} vitórias` : "nenhuma vitória"),
    techniques: (n: number) => `${n}+ técnicas`,
    bonus: (items: string[]) => (items.length > 1 ? `bônus (basta um): ${items.join(" ou ")}` : `bônus: ${items[0]}`),
    always: "bônus: sempre cumprido",
    alwaysFrom: (d: string) => `bônus: sempre cumprido vindo de ${d}`,
    list: ", ",
    other: "Outra forma: ",
    group: (h: number) => `Após ${h} h · cumprir 3 de 4 grupos`,
    highestShort: "um deles precisa ser o maior",
    any: "qualquer",
    alwaysShort: "sempre cumprido",
    alwaysFromShort: (d: string) => `sempre cumprido vindo de ${d}`,
    labels: { stats: "Atributos", care: "Erros de cuidado", weight: "Peso", bonus: "Bônus (basta um)", other: "Outra forma" },
  },
  en: {
    alone: (h: number) => `Evolves on its own after ${h} h`,
    head: (h: number) => `After ${h} h, meet 3 of 4 — `,
    atLeast: (n: number) => `${n}+`,
    stats: "stats",
    highest: " (one of them must be your highest stat)",
    care: "care mistakes",
    careValue: ([k, n]: Bound) => (k === "min" ? (n ? `at least ${n}` : "any") : n ? `at most ${n}` : "none"),
    weight: (a: number, b: number) => `weight: ${a}–${b} g`,
    happiness: (n: number) => `happiness ${n}+`,
    discipline: (n: number) => `discipline ${n < 100 ? `${n}+` : n}`,
    battles: ([k, n]: Bound) => (k === "min" ? `${n}+ battles won` : n ? `at most ${n} battles won` : "no battles won"),
    techniques: (n: number) => `${n}+ techniques`,
    bonus: (items: string[]) => (items.length > 1 ? `bonus (any one): ${items.join(" or ")}` : `bonus: ${items[0]}`),
    always: "bonus: always met",
    alwaysFrom: (d: string) => `bonus: always met coming from ${d}`,
    list: ", ",
    other: "Alternatively: ",
    group: (h: number) => `After ${h} h · meet 3 of 4 groups`,
    highestShort: "one of them must be your highest stat",
    any: "any",
    alwaysShort: "always met",
    alwaysFromShort: (d: string) => `always met coming from ${d}`,
    labels: { stats: "Stats", care: "Care mistakes", weight: "Weight", bonus: "Bonus (any one)", other: "Alternatively" },
  },
  ja: {
    alone: (h: number) => `${h}時間後に自動で進化`,
    head: (h: number) => `${h}時間後、4つのうち3つを満たす — `,
    atLeast: (n: number) => `${n}以上`,
    stats: "能力",
    highest: "（いずれかが最も高い能力であること）",
    care: "世話ミス",
    careValue: ([k, n]: Bound) => (k === "min" ? (n ? `${n}回以上` : "不問") : n ? `${n}回以下` : "0回"),
    weight: (a: number, b: number) => `体重: ${a}～${b}g`,
    happiness: (n: number) => `機嫌 ${n}以上`,
    discipline: (n: number) => `しつけ ${n < 100 ? `${n}以上` : n}`,
    battles: ([k, n]: Bound) => (k === "min" ? `勝利数 ${n}以上` : n ? `勝利数 ${n}以下` : "勝利数 0"),
    techniques: (n: number) => `技 ${n}個以上`,
    bonus: (items: string[]) => (items.length > 1 ? `ボーナス（どれか1つ）: ${items.join("、")}` : `ボーナス: ${items[0]}`),
    always: "ボーナス: 常に達成",
    alwaysFrom: (d: string) => `ボーナス: ${d}からなら常に達成`,
    list: "、",
    other: "別の方法: ",
    group: (h: number) => `${h}時間後・4項目中3項目を満たす`,
    highestShort: "いずれかが最も高い能力であること",
    any: "不問",
    alwaysShort: "常に達成",
    alwaysFromShort: (d: string) => `${d}からなら常に達成`,
    labels: { stats: "能力", care: "世話ミス", weight: "体重", bonus: "ボーナス（どれか1つ）", other: "別の方法" },
  },
} satisfies Record<Lang, unknown>;

const LANGS: Lang[] = ["pt", "en", "ja"];
const SEP = " · ";

function natural(r: Natural, from: string, to: string, lang: Lang) {
  const w = WORDS[lang];
  const hours = hoursTo(to);
  const stats = Object.entries(r.stats ?? {}) as [Stat, number][];
  if (!stats.length) return w.alone(hours);
  const parts = [`${w.stats}: ${stats.map(([s, v]) => `${STAT_NAMES[lang][s]} ${w.atLeast(v)}`).join(w.list)}${hours === 24 ? w.highest : ""}`];
  if (r.care) parts.push(`${w.care}: ${w.careValue(r.care)}`);
  if (r.weight) parts.push(w.weight(...r.weight));
  if (r.techniques === 0) parts.push(w.always);
  else if (r.digimon === from) parts.push(w.alwaysFrom(from));
  else {
    const items = [
      r.happiness !== undefined && w.happiness(r.happiness),
      r.discipline !== undefined && w.discipline(r.discipline),
      r.battles && w.battles(r.battles),
      r.techniques !== undefined && w.techniques(r.techniques),
    ].filter((x): x is string => !!x);
    if (items.length) parts.push(w.bonus(items));
  }
  return w.head(hours) + parts.join(SEP);
}

const lowerFirst = (s: string, lang: Lang) => (lang === "ja" ? s : s.charAt(0).toLowerCase() + s.slice(1));

export const DW1_CONFIRMED = [
  "Greymon", "Meramon", "Birdramon", "Centalmon", "Monochromon", "Drimogemon", "Tyranomon", "Leomon", "Bakemon", "Airdramon", "Cockatrimon", "Unimon",
  "Kabuterimon", "Kuwagamon", "Vegimon", "Igamon", "Seadramon", "Shellmon", "Coelamon", "Garurumon", "Yukidarumon", "Andromon", "SkullGreymon", "Megadramon",
];

export function dw1Confirmed(from: string, to: string) {
  return DW1_CONFIRMED.includes(to) && !!NATURAL[to]?.from.includes(from) && !SPECIALS.some((s) => s.to === to && s.from(from));
}

export function dw1Requirement(from: string, to: string): Texts | null {
  const r = NATURAL[to];
  const base = r?.from.includes(from) ? r : null;
  const special = SPECIALS.find((s) => s.to === to && s.from(from));
  if (!base && !special) return null;
  const out = {} as Texts;
  for (const lang of LANGS) {
    const nat = base && natural(base, from, to, lang);
    out[lang] = nat && special ? `${nat}${SEP}${WORDS[lang].other}${lowerFirst(special.text[lang], lang)}` : nat || special!.text[lang];
  }
  return out;
}

export type Dw1Breakdown = {
  alone: string | null;
  head: string | null;
  stats: string[];
  highest: string | null;
  care: string | null;
  weight: string | null;
  bonus: string[];
  always: boolean;
  special: string | null;
  labels: { stats: string; care: string; weight: string; bonus: string; other: string };
};

export function dw1Breakdown(from: string, to: string, stored: string | null, locale: string): Dw1Breakdown | null {
  if (!stored || dw1Requirement(from, to)?.pt !== stored) return null;
  const lang: Lang = locale === "en" || locale === "ja" ? locale : "pt";
  const w = WORDS[lang];
  const r = NATURAL[to]?.from.includes(from) ? NATURAL[to] : null;
  const special = SPECIALS.find((s) => s.to === to && s.from(from));
  const stats = Object.entries(r?.stats ?? {}) as [Stat, number][];
  const hours = hoursTo(to);
  const full = r && stats.length ? r : null;
  let bonus: string[] = [];
  let always = false;
  if (full?.techniques === 0) [bonus, always] = [[w.alwaysShort], true];
  else if (full && full.digimon === from) [bonus, always] = [[w.alwaysFromShort(from)], true];
  else if (full)
    bonus = [
      full.happiness !== undefined && w.happiness(full.happiness),
      full.discipline !== undefined && w.discipline(full.discipline),
      full.battles && w.battles(full.battles),
      full.techniques !== undefined && w.techniques(full.techniques),
    ].filter((x): x is string => !!x);
  const care = full?.care;
  return {
    alone: r && !stats.length ? w.alone(hours) : null,
    head: full ? w.group(hours) : null,
    stats: stats.map(([s, v]) => `${STAT_NAMES[lang][s]} ${w.atLeast(v)}`),
    highest: full && hours === 24 ? w.highestShort : null,
    care: care ? (care[0] === "min" ? (care[1] ? `≥ ${care[1]}` : w.any) : care[1] ? `≤ ${care[1]}` : "0") : null,
    weight: full?.weight ? `${full.weight[0]}–${full.weight[1]} g` : null,
    bonus,
    always,
    special: special ? special.text[lang] : null,
    labels: w.labels,
  };
}

let index: Map<string, Texts> | null = null;

export function translateDw1(text: string, locale: string): string {
  if (locale !== "en" && locale !== "ja") return text;
  if (!index) {
    index = new Map([[DW1_STORY.pt, DW1_STORY]]);
    for (const to of [...Object.keys(NATURAL), ...SPECIALS.map((s) => s.to)])
      for (const from of NAMES) {
        const r = dw1Requirement(from, to);
        if (r) index.set(r.pt, r);
      }
  }
  return index.get(text)?.[locale] ?? text;
}
