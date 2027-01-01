"use client";

import { useId } from "react";
import type { Partner } from "@/lib/chat/partners";
import { Portrait } from "@/components/pixel-bubble";

export function PartnerPicker({ partners, value, onChange, legend }: { partners: Partner[]; value: string; onChange: (slug: string) => void; legend: string }) {
  const name = useId();
  const current = partners.find((p) => p.slug === value);
  return (
    <fieldset>
      <legend className="mb-2 font-medium">
        {legend}
        {current && <span className="ml-2 font-brand font-semibold" style={{ color: `color-mix(in oklab, ${current.color} 65%, var(--fg))` }}>{current.name}</span>}
      </legend>
      <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-8 sm:gap-2">
        {partners.map((p) => (
          <label key={p.slug} className="group relative cursor-pointer" style={{ "--c": p.slug === value ? p.color : "var(--line)" } as React.CSSProperties}>
            <input type="radio" name={name} value={p.slug} checked={p.slug === value} onChange={() => onChange(p.slug)} className="peer sr-only" aria-label={p.name} />
            <Portrait slug={p.slug} name={p.name} sizes="64px" className="aspect-square w-full transition-transform group-hover:-translate-y-0.5 peer-checked:-translate-y-0.5 motion-reduce:transition-none" />
            <span className="pointer-events-none absolute inset-0 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary" />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
