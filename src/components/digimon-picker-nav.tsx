"use client";

import { useLocaleRouter } from "@/i18n/client";
import { encodeTeam } from "@/lib/team-code";
import { SearchBox } from "./search-box";

export function DigimonPickerNav({ basePath, param, keep, placeholder, append, template }: { basePath?: string; param?: string; keep?: Record<string, string>; placeholder?: string; append?: string[]; template?: string }) {
  const router = useLocaleRouter();
  return (
    <SearchBox
      compact
      placeholder={placeholder}
      onPick={(r) => {
        if (template) return router.push(template.replace("{slug}", encodeURIComponent(r.slug)).replace("{code}", encodeTeam([r.number])));
        const qs = new URLSearchParams();
        Object.entries(keep ?? {}).forEach(([k, v]) => v && qs.set(k, v));
        qs.set(param ?? "", append ? [...append, r.slug].join(",") : r.slug);
        router.push(`${basePath}?${qs}`);
      }}
    />
  );
}
