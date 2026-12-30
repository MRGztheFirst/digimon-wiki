import type { i18nFor } from "@/i18n/server";

type I18n = ReturnType<typeof i18nFor>;
type Named = { name: string; nameJp: string | null };

const official = { status: { not: "community" } };
const named = { select: { name: true, nameJp: true } } as const;

export const evolutionNames = {
  evolutionsTo: { where: official, select: { kind: true, from: named } },
  evolutionsFrom: { where: official, select: { kind: true, to: named } },
} as const;

type WithEvolutions = {
  evolutionsTo: { kind: string; from: Named }[];
  evolutionsFrom: { kind: string; to: Named }[];
};

export function evolutionSentences({ t, dn, locale }: I18n, d: WithEvolutions, max: number) {
  const list = (evos: { kind: string; mon: Named }[]) => {
    const unique = [...new Set([...evos].sort((a, b) => Number(b.kind === "normal") - Number(a.kind === "normal")).map((e) => dn(e.mon)))];
    const shown = unique.slice(0, max).join(locale === "ja" ? "、" : ", ");
    return unique.length > max ? t("{list} e mais {n}", { list: shown, n: unique.length - max }) : shown;
  };
  const from = d.evolutionsTo.map((e) => ({ kind: e.kind, mon: e.from }));
  const to = d.evolutionsFrom.map((e) => ({ kind: e.kind, mon: e.to }));
  return [
    from.length ? t("Evolui de {list}.", { list: list(from) }) : null,
    to.length ? t("Evolui para {list}.", { list: list(to) }) : null,
  ];
}

export const joinSentences = (parts: (string | null | undefined)[], locale: I18n["locale"]) =>
  parts.filter(Boolean).join(locale === "ja" ? "" : " ");
