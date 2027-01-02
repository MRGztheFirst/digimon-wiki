import "server-only";
import { cache } from "react";
import type { Locale } from "@/i18n/config";
import { getLocale } from "@/i18n/server";
import { db } from "./db";

type Pair = [pt: string, ja: string];

const LABELS: Record<string, Pair> = {
  "Care mistakes": ["Erros de cuidado", "お世話ミス"],
  Training: ["Treinos", "トレーニング"],
  Battles: ["Batalhas", "バトル"],
  "Tag battles": ["Batalhas em dupla", "タッグバトル"],
  "Win ratio": ["Vitórias", "勝率"],
  Overfeed: ["Comida a mais", "食べすぎ"],
  "Sleep disturbances": ["Sono interrompido", "睡眠妨害"],
  Effort: ["Esforço", "努力"],
  Level: ["Nível", "レベル"],
  Connection: ["Conexão", "通信"],
  Unconnected: ["Sem conexão", "未通信"],
  Reliability: ["Confiança", "信頼度"],
  Penalties: ["Penalidades", "ペナルティ"],
  "Event Communication": ["Comunicação de evento", "イベント通信"],
  "Winning the Battle": ["Batalhas vencidas", "バトル勝利"],
  "Battles won": ["Batalhas vencidas", "バトル勝利"],
  "Total wins": ["Vitórias no total", "通算勝利"],
  Losses: ["Derrotas", "敗北"],
  "Digimon in the notes": ["Digimon nas anotações", "ノートの登録デジモン"],
  Bombs: ["Bombas", "爆弾"],
  Beast: ["Fera", "獣"],
  Holy: ["Sagrado", "聖"],
  Dark: ["Trevas", "闇"],
  Dragon: ["Dragão", "竜"],
  Water: ["Água", "水"],
  Bird: ["Ave", "鳥"],
  "Insect/Plants": ["Inseto/Planta", "虫・植物"],
  "Insect/Plant": ["Inseto/Planta", "虫・植物"],
  Insect: ["Inseto", "虫"],
  Plant: ["Planta", "植物"],
  Plants: ["Planta", "植物"],
  "Machine/Mutant": ["Máquina/Mutante", "機械・突然変異"],
  Machine: ["Máquina", "機械"],
  Mutant: ["Mutante", "突然変異"],
  DigiSoul: ["DigiSoul", "デジソウル"],
};

const PHRASES: Record<string, Pair> = {
  "Without Jogress": ["Sem Jogress", "ジョグレスなし"],
  "Without a partner": ["Sem parceiro", "パートナーなし"],
  "Exercise goals of the Dim Card": ["Metas de exercício do Dim Card", "ディムカードの運動目標"],
  "Connect to the Digimon Analyzer": ["Conectar ao Digimon Analyzer", "デジモンアナライザーと通信"],
  "Win enough battles": ["Vencer batalhas suficientes", "バトルに一定数勝つ"],
  "Lose 2 battles after unlocking Omegamon": ["Perder 2 batalhas depois de liberar Omegamon", "オメガモン解放後にバトルで2回負ける"],
  "Agumon and Gabumon with 55 total wins each": ["Agumon e Gabumon com 55 vitórias cada", "アグモンとガブモンが各55勝"],
  "Beat Ofanimon: Falldown Mode with Omegamon": ["Vencer Ofanimon: Falldown Mode com Omegamon", "オメガモンでオファニモン：フォールダウンモードに勝つ"],
  "Beat Eosmon (Perfect) with Omegamon": ["Vencer Eosmon (Perfect) com Omegamon", "オメガモンでエオスモン（完全体）に勝つ"],
  "Every partner at maximum wins": ["Todos os parceiros com o máximo de vitórias", "全パートナーの勝利数が最大"],
  "Beat Millenniumon 10 times": ["Vencer Millenniumon 10 vezes", "ミレニアモンに10回勝つ"],
  "Lose to Dark Knightmon in Area 9 (Level 4)": ["Perder para Dark Knightmon na Área 9 (nível 4)", "エリア9（レベル4）でダークナイトモンに負ける"],
  "Feed an Evoluter": ["Dar um Evoluter", "エヴォリューターを与える"],
  "Evolves overnight after enough training": ["Evolui durante a noite depois de treinar bastante", "十分にトレーニングすると夜の間に進化"],
  "Fill the 5 Bond bars by winning battles": ["Encher as 5 barras de laço vencendo batalhas", "バトルに勝って絆ゲージを5つためる"],
  "Better chance with a higher win ratio": ["Chance maior com mais vitórias", "勝率が高いほど確率アップ"],
  "Maximum level": ["Nível máximo", "レベル最大"],
  "Digimon and Evolution Data asked by the evolution": ["Digimon e Evolution Data que a evolução pede", "進化に必要なデジモンと進化データ"],
  Bits: ["Bits", "ビット"],
  "Evolution Synthesis with the required cards": ["Evolution Synthesis com as cartas pedidas", "必要なカードで進化合成"],
  "Evolution Energy": ["Evolution Energy", "進化エネルギー"],
  "Full energy in battle": ["Energia cheia na batalha", "バトル中にエネルギー満タン"],
  "Energy meter with 2 full bars": ["Medidor de energia com 2 barras cheias", "エネルギーゲージ2本が満タン"],
  "Full evolution gauge": ["Barra de evolução cheia", "進化ゲージ満タン"],
  "Enough Jogress Points": ["Pontos de Jogress suficientes", "必要なジョグレスポイント"],
  "Talk to it and play the mini games": ["Conversar com ele e jogar os minigames", "話しかけてミニゲームで遊ぶ"],
  "Trade it at the Penmon Trading House": ["Trocar na Penmon Trading House", "ペンモントレーディングハウスで交換"],
  "Omega Blade": ["Omega Blade", "オメガブレード"],
  "Human Spirit of Fire": ["Espírito Humano do Fogo", "炎のヒューマンスピリット"],
  "Data of the Seven Great Demon Lords (X-Antibody)": ["Dados dos Sete Grandes Lordes Demônios (X-Antibody)", "七大魔王（X抗体）のデータ"],
  "X-Antibody": ["X-Antibody", "X抗体"],
  Connected: ["Conectado a outro aparelho", "通信あり"],
  Unconnected: ["Sem conectar a outro aparelho", "通信なし"],
  "When no other requirement is met": ["Quando nenhum outro requisito é cumprido", "ほかの条件を満たさないとき"],
  "No conditions": ["Sem condições", "条件なし"],
  "Artificial type": ["Tipo artificial", "人工タイプ"],
  "Full Burst Evolution": ["Evolução Burst completa", "フルバースト進化"],
  "Any Burst Evolution": ["Qualquer Evolução Burst", "いずれかのバースト進化"],
  "Blast Evolution when XAI is orange": ["Evolução Blast com o XAI laranja", "XAIがオレンジのときのブラスト進化"],
  "Blast Evolution when XAI is green": ["Evolução Blast com o XAI verde", "XAIが緑のときのブラスト進化"],
  "Clear the Final Stage of Quest Mode": ["Vencer a última fase do Modo Missão", "クエストモードの最終ステージをクリア"],
  "Perfect-level condition": ["Condição do nível Perfeito", "完全体の条件"],
  "Master Condition": ["Condição de mestre", "マスター条件"],
  "Train in the morning": ["Treinar de manhã", "朝にトレーニング"],
  "Train at noon": ["Treinar ao meio-dia", "昼にトレーニング"],
  "Train in the afternoon": ["Treinar à tarde", "午後にトレーニング"],
  "Train at night": ["Treinar à noite", "夜にトレーニング"],
  "Feed a Master Tag": ["Dar uma Master Tag", "Master Tagを与える"],
  "Change in battle": ["Muda durante a batalha", "バトル中に変化"],
  "Mode Change in battle": ["Muda de modo durante a batalha", "バトル中にモードチェンジ"],
  "2nd or 3rd Generation": ["2ª ou 3ª geração", "2世代目か3世代目"],
  "Being a Third generation Digimon": ["Ser da 3ª geração", "3世代目"],
  "Better chance from the 2nd generation": ["Chance maior a partir da 2ª geração", "2世代目以降は確率アップ"],
  "Must have been born from special event egg": ["Ter nascido do ovo de evento especial", "特別イベントのデジタマから誕生"],
};

const ITEMS = "(?:STR-MAX|CHO-Energy|Forest Leaf|Metal Rise|Aqua Orb|Sky Wing)";
const ITEM_LIST = new RegExp(`^(?:Feed )?(?:(three|\\d+)( or more)? of each of )?(${ITEMS}(?:(?:, and |, | and |/)${ITEMS})*)(?: (\\d+)(\\+| times)?(?: each)?)?$`);

const KINDS: Record<string, Pair> = { Vaccine: ["Vacina", "ワクチン種"], Data: ["Data", "データ種"], Virus: ["Vírus", "ウィルス種"], Free: ["Livre", "フリー種"] };
const STAGES: Record<string, Pair> = { Child: ["Novato", "成長期"], Adult: ["Campeão", "成熟期"], Perfect: ["Perfeito", "完全体"], Ultimate: ["Mega", "究極体"] };
const WITH: Record<string, Pair> = { "Jogress with": ["Jogress com", "とジョグレス"], "DigiXros with": ["DigiXros com", "とデジクロス"], With: ["Com", "と一緒に"] };
const CRESTS: Record<string, Pair> = {
  Courage: ["da Coragem", "勇気"], Friendship: ["da Amizade", "友情"], Love: ["do Amor", "愛情"], Purity: ["da Pureza", "純真"], Knowledge: ["do Conhecimento", "知識"], Sincerity: ["da Sinceridade", "誠実"],
  Hope: ["da Esperança", "希望"], Light: ["da Luz", "光"], Kindness: ["da Bondade", "優しさ"], Miracles: ["dos Milagres", "奇跡"], Fate: ["do Destino", "運命"],
};

const norm = (s: string) => s.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g, "");

const japaneseNames = cache(async () => {
  const rows = await db.digimon.findMany({ where: { nameJp: { not: null } }, select: { name: true, nameJp: true } });
  return new Map(rows.map((d) => [norm(d.name), d.nameJp!]));
});

const ptList = (items: string[]) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} ou ${items.at(-1)}`);

function translate(text: string, i: 0 | 1, nameOf: (name: string) => string): string {
  const ja = i === 1;
  const or = ja ? "か" : " ou ";
  const mons = (list: string) => list.split(/,? and |, | or /).map((n) => nameOf(n.trim()));
  let m: RegExpMatchArray | null;
  if (PHRASES[text]) return PHRASES[text][i];
  if ((m = text.match(/^(.+?) ((?:≤ )?\d[\d-]*%?\+?|\?)$/)) && LABELS[m[1]]) return `${LABELS[m[1]][i]} ${m[2]}`;
  if ((m = text.match(/^(Jogress with|DigiXros with|With) an? ((?:(?:, | or )?(?:Vaccine|Data|Virus|Free))+) (Adult|Perfect|Ultimate)$/))) {
    const kinds = m[2].split(/, | or /).map((k) => KINDS[k][i]);
    return ja ? `${kinds.join("・")}の${STAGES[m[3]][1]}${WITH[m[1]][1]}` : `${WITH[m[1]][0]} um ${STAGES[m[3]][0]} ${ptList(kinds)}`;
  }
  if ((m = text.match(/^(Jogress(?: with|:)|DigiXros with|With) (.+)$/))) {
    const plus = m[2].includes(" + ");
    const list = m[2].split(/ \+ |, | or (?![^(]*\))/).map((n) => nameOf(n.trim()).replace(/ or (?=[^(（]*[)）])/g, or));
    if (m[1] === "Jogress:") return ja ? `ジョグレス：${list.join("か")}` : `Jogress: ${ptList(list)}`;
    return ja ? `${list.join(plus ? " + " : "、")}${WITH[m[1]][1]}` : `${WITH[m[1]][0]} ${plus ? list.join(" + ") : ptList(list)}`;
  }
  if ((m = text.match(/^Digimentals? of (.+)$/))) {
    const list = m[1].split(/, | and /).map((c) => CRESTS[c]?.[i]);
    if (list.every(Boolean)) return ja ? `${list.join("・")}のデジメンタル` : `${list.length > 1 ? "Digimentals" : "Digimental"} ${list.slice(0, -1).join(", ")}${list.length > 1 ? " e " : ""}${list.at(-1)}`;
  }
  if ((m = text.match(/^Clear Area (\d+)$/))) return ja ? `エリア${m[1]}をクリア` : `Vencer a Área ${m[1]}`;
  if ((m = text.match(/^SP (\d+) in battle$/))) return ja ? `バトル中にSP${m[1]}` : `SP ${m[1]} na batalha`;
  if ((m = text.match(/^Recruit (.+)$/))) return ja ? `${mons(m[1]).join("、")}を仲間にする` : `Recrutar ${m[1].replace(/,? and /, " e ")}`;
  if ((m = text.match(/^Mostly (.+) DigiSoul$/))) {
    const list = m[1].split(", ").map((x) => LABELS[x]?.[i] ?? x);
    return ja ? `${list.join("・")}のデジソウルが多い` : `Mais DigiSoul de ${list.join(", ")}`;
  }
  if ((m = text.match(/^Wait (\d+) (min|h)$/))) return ja ? `${m[1]}${m[2] === "h" ? "時間" : "分"}待つ` : `Esperar ${m[1]} ${m[2]}`;
  if ((m = text.match(/^Burst Evolution \(Level (\d)\)$/))) return ja ? `バースト進化（レベル${m[1]}）` : `Evolução Burst (nível ${m[1]})`;
  if ((m = text.match(/^Clear Stage (\d+) of Quest Mode$/))) return ja ? `クエストモードのステージ${m[1]}をクリア` : `Vencer a fase ${m[1]} do Modo Missão`;
  if ((m = text.match(ITEM_LIST)) && /,|\/| and /.test(m[3])) {
    const list = m[3].split(/, and |, | and |\//).join(ja ? "・" : ", ");
    const n = (m[1] === "three" ? "3" : m[1]) ?? m[4];
    const more = !!m[2] || m[5] === "+";
    return ja ? `${list}を各${n}回${more ? "以上" : ""}` : `${list} ${n}${more ? "+" : ""} de cada`;
  }
  if ((m = text.match(/^Win a Battle against (.+) from the (Pendulum X [\d./]+) and a Battle against (.+) from the (Pendulum X [\d./]+)$/)))
    return ja ? `${m[2]}の${nameOf(m[1])}と${m[4]}の${nameOf(m[3])}にバトルで勝つ` : `Vencer ${m[1]} do ${m[2]} e ${m[3]} do ${m[4]}`;
  if ((m = text.match(/^Battle (\w+) on the Pendulum X ([\d.]+) or ([\d.]+) and win$/)))
    return ja ? `Pendulum X ${m[2]}か${m[3]}の${nameOf(m[1])}にバトルで勝つ` : `Vencer ${m[1]} do Pendulum X ${m[2]} ou ${m[3]}`;
  if ((m = text.match(/^Battle(?: Evolution)? with (.+?)(?: and win)?$/))) return ja ? `${nameOf(m[1])}とバトルして勝つ` : `Vencer ${m[1]} em batalha`;
  if ((m = text.match(/^(\d+) consecutive hours of sleep$/))) return ja ? `${m[1]}時間続けて眠る` : `${m[1]} horas seguidas de sono`;
  return text;
}

// Os requisitos compilados do Wikimon são gravados em inglês, no nosso formato. Os outros jogos usam os termos da tela.
export const isVpetText = (c: { requirementsBasis?: string | null; media: { kind: string } }) => c.media.kind === "vpet" || c.requirementsBasis === "Wikimon";

export const vpetText = cache(async () => {
  const locale: Locale = await getLocale();
  if (locale === "en") return (req: string) => req;
  const names = locale === "ja" ? await japaneseNames() : null;
  const nameOf = (raw: string) => {
    if (!names) return raw;
    const whole = names.get(norm(raw));
    if (whole) return whole;
    const [, base, tail] = raw.match(/^(.+?) \(([^)]*)\)$/) ?? [];
    return base && names.has(norm(base)) ? `${names.get(norm(base))}（${tail}）` : raw;
  };
  const i = locale === "pt" ? 0 : 1;
  return (req: string) => req.split(" / ").map((alt) => alt.split(" · ").map((c) => translate(c, i, nameOf)).join(" · ")).join(" / ");
});
