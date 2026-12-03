import { db } from "@/lib/db";
import { DEFAULT_LOCALE, isLocale } from "@/i18n/config";
import { i18nFor } from "@/i18n/server";
import { ROUTE_GAMES, findRoutes, loadRouteEdges } from "@/lib/evolution-route";
import { gameByCode } from "@/lib/game-stats";
import { OgAvatar, OG_SIZE, ogArt, ogImage } from "@/lib/og";

const W = OG_SIZE.width - 112;
const H = 250;
const NODE = 96;

export async function GET(_req: Request, { params }: { params: Promise<{ lang: string; game: string; from: string; to: string }> }) {
  const p = await params;
  const locale = isLocale(p.lang) ? p.lang : DEFAULT_LOCALE;
  const { t } = i18nFor(locale);
  const game = gameByCode(ROUTE_GAMES, p.game) ?? ROUTE_GAMES[0];
  const slugs = [p.from, p.to.replace(/\.png$/, "")].map((s) => decodeURIComponent(s).slice(0, 80));

  const ends = await db.digimon.findMany({ where: { slug: { in: slugs } }, select: { id: true, slug: true, name: true } });
  const [a, b] = slugs.map((s) => ends.find((d) => d.slug === s));
  const route = a && b ? findRoutes(await loadRouteEdges(game.media), a.id, b.id, 1)[0] : undefined;
  const ids = route ? [route[0].from, ...route.map((s) => s.to)] : [a?.id, b?.id].filter((x): x is number => !!x);
  const mons = await db.digimon.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, imageUrl: true, stage: { select: { color: true, order: true } } } });
  const nodes = ids.map((id) => mons.find((m) => m.id === id)!).filter(Boolean);
  const arts = await Promise.all(nodes.map((n) => ogArt(n.imageUrl)));

  const levelOf = nodes.reduce<number[]>((acc, n, i) => [...acc, n.stage?.order ?? acc[i - 1] ?? 30], []);
  const levels = [...new Set(levelOf)].sort((x, y) => y - x);
  const x = (i: number) => (nodes.length < 2 ? W / 2 : NODE / 2 + (i * (W - NODE)) / (nodes.length - 1));
  const y = (i: number) => (levels.length < 2 ? H / 2 : NODE / 2 + (levels.indexOf(levelOf[i]) * (H - NODE)) / (levels.length - 1));
  const title = a && b ? `${a.name} → ${b.name}` : t("Rota de evolução");
  const sub = route ? t("{n} passos em {game}", { n: route.length, game: game.short }) : game.short;

  return ogImage(
    locale,
    (c) => (
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 24 }}>
          <div style={{ display: "flex", fontSize: 54, fontWeight: 600, letterSpacing: -1 }}>{title}</div>
          <div style={{ display: "flex", fontSize: 26, color: c.muted, marginTop: 6 }}>{sub}</div>
        </div>
        <div style={{ display: "flex", position: "relative", width: W, height: H, marginTop: 22 }}>
          <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0 }}>
            {route?.map((s, i) => (
              <line key={i} x1={x(i)} y1={y(i)} x2={x(i + 1)} y2={y(i + 1)} stroke={s.dir === "up" ? c.primary : c.muted} strokeWidth={5} strokeLinecap="round" strokeDasharray={s.dir === "up" ? undefined : "10 12"} />
            ))}
          </svg>
          {nodes.map((n, i) => (
            <div key={i} style={{ display: "flex", position: "absolute", left: x(i) - NODE / 2, top: y(i) - NODE / 2 }}>
              <OgAvatar src={arts[i]} name={n.name} size={NODE} c={c} color={n.stage?.color} />
            </div>
          ))}
        </div>
      </div>
    ),
    t("Rota de evolução"),
  );
}
