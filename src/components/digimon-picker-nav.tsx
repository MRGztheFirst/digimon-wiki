"use client";

import { useLocaleRouter } from "@/i18n/client";
import { encodeTeam } from "@/lib/team-code";
import { SearchBox } from "./search-box";

export function DigimonPickerNav({ basePath, param, keep, placeholder, append, path, code }: { basePath?: string; param?: string; keep?: Record<string, string>; placeholder?: string; append?: string[]; path?: string[]; code?: boolean }) {
  const router = useLocaleRouter();
  return (
    <SearchBox
      compact
      placeholder={placeholder}
      onPick={(r) => {
        if (path) return router.push(`/${path.map((s) => s.replace("*", code ? encodeTeam([r.number]) : encodeURIComponent(r.slug))).join("/")}`);
        const qs = new URLSearchParams();
        Object.entries(keep ?? {}).forEach(([k, v]) => v && qs.set(k, v));
        qs.set(param ?? "", append ? [...append, r.slug].join(",") : r.slug);
        router.push(`${basePath}?${qs}`);
      }}
    />
  );
}
