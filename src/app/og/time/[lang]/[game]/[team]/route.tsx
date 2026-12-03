import { db } from "@/lib/db";
import { DEFAULT_LOCALE, isLocale } from "@/i18n/config";
import { i18nFor } from "@/i18n/server";
import { TEAM_GAMES, gameByCode } from "@/lib/game-stats";
import { decodeTeam } from "@/lib/team-code";
import { OgAvatar, ogArt, ogImage } from "@/lib/og";

const CARD = 160;

export async function GET(_req: Request, { params }: { params: Promise<{ lang: string; game: string; team: string }> }) {
  const p = await params;
  const locale = isLocale(p.lang) ? p.lang : DEFAULT_LOCALE;
  const { t } = i18nFor(locale);
  const game = gameByCode(TEAM_GAMES, p.game) ?? TEAM_GAMES[0];
  const numbers = decodeTeam(p.team.replace(/\.png$/, ""));

  const found = numbers.length ? await db.digimon.findMany({ where: { number: { in: numbers } }, select: { number: true, name: true, imageUrl: true, stage: { select: { color: true } } } }) : [];
  const team = numbers.map((n) => found.find((d) => d.number === n)).filter((d): d is NonNullable<typeof d> => !!d);
  const arts = await Promise.all(team.map((d) => ogArt(d.imageUrl)));

  return ogImage(
    locale,
    (c) => (
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 40 }}>
          <div style={{ display: "flex", fontSize: 54, fontWeight: 600, letterSpacing: -1 }}>{t("Time em {game}", { game: game.short })}</div>
          <div style={{ display: "flex", fontSize: 26, color: c.muted, marginTop: 6 }}>{t("{n} de 6 Digimon", { n: team.length })}</div>
        </div>
        <div style={{ display: "flex", gap: 25, marginTop: 44 }}>
          {Array.from({ length: 6 }, (_, i) => team[i]).map((d, i) =>
            d ? (
              <div key={i} style={{ display: "flex", flexDirection: "column", width: CARD }}>
                <OgAvatar src={arts[i]} name={d.name} size={CARD} c={c} color={d.stage?.color} />
                <div style={{ display: "block", marginTop: 12, fontSize: 22, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{d.name}</div>
              </div>
            ) : (
              <div key={i} style={{ display: "flex", width: CARD, height: CARD, borderRadius: 10, border: `2px dashed ${c.line}` }} />
            ),
          )}
        </div>
      </div>
    ),
    t("Montar time"),
  );
}
