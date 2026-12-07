import { Clock } from "lucide-react";
import { PX } from "@/components/pixel-icons";
import type { Dw1Breakdown } from "@/lib/dw1";
import { cn } from "@/lib/utils";

const CHIP = "rounded-[3px] bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] leading-tight tabular-nums text-fg/90";
const HEAD = "flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-wider text-muted";
const GRID = "sm:grid-cols-[7.5rem_minmax(0,1.5fr)_8.5rem_5.5rem_minmax(0,1.4fr)]";

function Chips({ items, always }: { items: string[]; always?: boolean }) {
  return (
    <div className="flex flex-wrap gap-1">
      {items.map((s) => <span key={s} className={cn(CHIP, always && "bg-primary/10 text-primary")}>{s}</span>)}
    </div>
  );
}

function Special({ text, label }: { text: string; label?: string }) {
  return (
    <p className="flex items-start gap-1.5 text-xs leading-relaxed text-muted">
      <PX.sparkles size={13} aria-hidden="true" className="mt-0.5 shrink-0 text-accent" />
      <span>{label && <span className="font-medium text-fg/80">{label}: </span>}{text}</span>
    </p>
  );
}

function Alone({ text }: { text: string }) {
  return (
    <p className="flex items-center gap-1.5 text-xs text-muted">
      <Clock size={13} aria-hidden="true" className="shrink-0" />
      {text}
    </p>
  );
}

function Cell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline gap-3 sm:block">
      <span className="w-28 shrink-0 text-[11px] text-muted sm:hidden">{label}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function Dw1Table({ rows: input }: { rows: { id: number; name: string; b: Dw1Breakdown }[] }) {
  const rows = [...input.filter((r) => r.b.head), ...input.filter((r) => !r.b.head)];
  const full = rows.find((r) => r.b.head)?.b;
  const L = rows[0].b.labels;
  if (!full)
    return (
      <ul className="mt-2.5 space-y-1.5">
        {rows.map(({ id, name, b }) => (
          <li key={id} className="flex flex-wrap items-baseline gap-x-2 text-xs">
            <span className="font-semibold text-fg">{name}</span>
            {b.alone ? <Alone text={b.alone} /> : b.special && <Special text={b.special} />}
          </li>
        ))}
      </ul>
    );
  return (
    <div className="mt-3 space-y-1.5">
      {full && <div className={HEAD}><Clock size={12} aria-hidden="true" />{full.head}</div>}
      <div className="overflow-hidden rounded-[6px] border border-line">
        {full && (
          <div className={cn("hidden gap-3 border-b border-line bg-surface-2/60 px-3 py-1.5 font-mono text-[10.5px] uppercase tracking-wider text-muted sm:grid", GRID)}>
            <span>Digimon</span>
            <span>{L.stats}</span>
            <span>{L.care}</span>
            <span>{L.weight}</span>
            <span>{L.bonus}</span>
          </div>
        )}
        <ul className="divide-y divide-line/70">
          {rows.map(({ id, name, b }) => (
            <li key={id} className={cn("grid gap-x-3 gap-y-1.5 px-3 py-2.5 text-xs", GRID)}>
              <span className="font-semibold text-fg">{name}</span>
              {b.head ? (
                <>
                  <Cell label={L.stats}>
                    <Chips items={b.stats} />
                    {b.highest && <span className="mt-1 block text-[11px] text-muted">{b.highest}</span>}
                  </Cell>
                  <Cell label={L.care}><span className="font-mono tabular-nums">{b.care}</span></Cell>
                  <Cell label={L.weight}><span className="font-mono tabular-nums">{b.weight}</span></Cell>
                  <Cell label={L.bonus}><Chips items={b.bonus} always={b.always} /></Cell>
                  {b.special && <div className="sm:col-span-4 sm:col-start-2"><Special label={L.other} text={b.special} /></div>}
                </>
              ) : (
                <div className="sm:col-span-4">{b.alone ? <Alone text={b.alone} /> : b.special && <Special text={b.special} />}</div>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function Dw1Card({ b }: { b: Dw1Breakdown }) {
  const L = b.labels;
  if (!b.head) return <div className="mt-1.5">{b.alone ? <Alone text={b.alone} /> : b.special && <Special text={b.special} />}</div>;
  return (
    <div className="mt-2 space-y-2">
      <div className={HEAD}><Clock size={12} aria-hidden="true" />{b.head}</div>
      <dl className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-baseline gap-x-2 gap-y-1.5 text-xs">
        <dt className="text-[11px] text-muted">{L.stats}</dt>
        <dd>
          <Chips items={b.stats} />
          {b.highest && <span className="mt-1 block text-[11px] text-muted">{b.highest}</span>}
        </dd>
        <dt className="text-[11px] text-muted">{L.care}</dt>
        <dd className="font-mono tabular-nums">{b.care}</dd>
        <dt className="text-[11px] text-muted">{L.weight}</dt>
        <dd className="font-mono tabular-nums">{b.weight}</dd>
        <dt className="text-[11px] text-muted">{L.bonus}</dt>
        <dd><Chips items={b.bonus} always={b.always} /></dd>
      </dl>
      {b.special && <Special label={L.other} text={b.special} />}
    </div>
  );
}
