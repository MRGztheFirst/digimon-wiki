import Link from "@/components/link";
import { ChevronDown, ChevronUp, Plus } from "lucide-react";
import { DigimonAvatar } from "@/components/digimon-avatar";
import { EvoKindBadge } from "@/components/badges";
import type { RouteEdge } from "@/lib/evolution-route";
import { cn } from "@/lib/utils";
import { getI18n } from "@/i18n/server";

type Mon = { id: number; slug: string; name: string; nameJp: string | null; imageUrl: string | null; stage: { name: string; color: string } | null };
type Group = { key: string; kind: string; req: string | null; fusion: boolean; mons: Mon[]; partners: Mon[] };

const PREVIEW = 8;
const MEASURE = /^(.+?) ([≥≤]? ?\d[\d.,]*%?)$/;

function groupSources(edges: RouteEdge[], mons: Map<number, Mon>, into: boolean) {
  const groups = new Map<string, Group>();
  for (const e of edges) {
    const fusion = !into && e.partners.length > 0;
    const team = into ? e.partners : fusion ? [e.from, ...e.partners] : [];
    const key = [e.kind, e.req ?? "", ...[...team].sort((a, b) => a - b)].join("|");
    const partners = into ? e.partners.map((id) => mons.get(id)).filter((m) => m !== undefined) : [];
    const group = groups.get(key) ?? { key, kind: e.kind, req: e.req, fusion, mons: [], partners };
    for (const id of into ? [e.to] : [e.from, ...e.partners]) {
      const m = mons.get(id);
      if (m && !group.mons.some((x) => x.id === id)) group.mons.push(m);
    }
    groups.set(key, group);
  }
  return [...groups.values()].filter((g) => g.mons.length).sort((a, b) => Number(a.fusion) - Number(b.fusion) || b.mons.length - a.mons.length);
}

function Requirement({ text }: { text: string }) {
  const [, label, value] = text.match(MEASURE) ?? [];
  if (!value) return <li className="flex min-h-[3.625rem] items-center rounded-[6px] border border-line bg-surface px-3 py-2 text-sm font-medium">{text}</li>;
  return (
    <li className="flex min-h-[3.625rem] min-w-[4.5rem] flex-col justify-center rounded-[6px] border border-line bg-surface px-3 py-2">
      <span className="text-xs text-muted">{label}</span>
      <span className="font-display text-lg font-semibold leading-tight tabular-nums">{value}</span>
    </li>
  );
}

// Com "into", mostra para quem o Digimon evolui em vez de quem evolui para ele.
export async function EvolutionSources({ edges, mons, into = false }: { edges: RouteEdge[]; mons: Mon[]; into?: boolean }) {
  const { t, dn } = await getI18n();
  const groups = groupSources(edges, new Map(mons.map((m) => [m.id, m])), into);
  return (
    <div className="space-y-4">
      {groups.map((g, i) => {
        const folds = g.mons.length > PREVIEW + 2;
        const id = `sources-${i}`;
        const alts = g.req?.split(" / ").map((alt) => alt.split(" · ").filter((r) => !(g.fusion && r.includes(" + ")))) ?? [];
        return (
          <article key={g.key} className={cn("card rise-in overflow-hidden", alts.length > 0 && "lg:grid lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]")} style={{ animationDelay: `${i * 70}ms` }}>
            <div className="group p-4 sm:p-5">
              <h3 className="mb-3 flex flex-wrap items-center gap-2 text-sm font-semibold">
                {g.fusion ? t("Todos estes juntos") : g.mons.length > 1 ? t("Qualquer um destes") : t("Este Digimon")}
                {g.kind !== "normal" && <EvoKindBadge kind={g.kind} />}
                {!alts.length && <span className="w-full text-xs font-normal text-muted sm:ml-auto sm:w-auto">{t("Requisitos ainda não estão no site.")}</span>}
                {g.partners.length > 0 && <span className="font-normal text-muted">{t("Junto com {list}", { list: g.partners.map((m) => dn(m)).join(", ") })}</span>}
              </h3>
              {folds && <input type="checkbox" id={id} className="peer sr-only" />}
              <ul className={cn("grid gap-2 sm:grid-cols-2", !alts.length && "lg:grid-cols-4")}>
                {g.mons.map((m, j) => (
                  <li key={m.id} className={cn("relative min-w-0", folds && j >= PREVIEW && "hidden group-has-checked:block")}>
                    <Link href={`/digimon/${m.slug}`} className="group/mon flex items-center gap-3 rounded-[8px] border border-line bg-surface p-2 transition-colors hover:border-primary/70">
                      <DigimonAvatar name={dn(m)} imageUrl={m.imageUrl} color={m.stage?.color} stripe className="h-12 w-12 shrink-0" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold group-hover/mon:text-primary">{dn(m)}</span>
                        {m.stage && <span className="block truncate text-xs text-muted">{t(m.stage.name)}</span>}
                      </span>
                      {g.fusion && j < g.mons.length - 1 && <Plus size={16} aria-hidden="true" className="shrink-0 text-primary" />}
                    </Link>
                  </li>
                ))}
              </ul>
              {folds && (
                <>
                  <label htmlFor={id} className="nav-more mt-3 py-1.5 text-xs group-has-checked:hidden peer-focus-visible:underline">{t("Ver mais {n}", { n: g.mons.length - PREVIEW })}<ChevronDown size={14} aria-hidden="true" /></label>
                  <label htmlFor={id} className="nav-more mt-3 hidden py-1.5 text-xs group-has-checked:flex peer-focus-visible:underline">{t("Ver menos")}<ChevronUp size={14} aria-hidden="true" /></label>
                </>
              )}
            </div>
            {alts.length > 0 && (
              <div className="border-t border-line bg-surface-2/40 p-4 sm:p-5 lg:border-l lg:border-t-0">
                <h3 className="mb-3 text-sm font-semibold">{t("Requisitos")}</h3>
                {alts.map((alt, j) => (
                  <div key={j}>
                    {j > 0 && <div className="my-2.5 text-xs text-muted">{t("ou")}</div>}
                    <ul className="flex flex-wrap gap-2" translate="no">
                      {alt.map((r) => <Requirement key={r} text={r} />)}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
