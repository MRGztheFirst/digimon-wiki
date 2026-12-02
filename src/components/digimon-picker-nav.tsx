"use client";

import { useLocaleRouter } from "@/i18n/client";
import { SearchBox } from "./search-box";

export function DigimonPickerNav({ basePath, param, keep, placeholder, append }: { basePath: string; param: string; keep?: Record<string, string>; placeholder?: string; append?: string[] }) {
  const router = useLocaleRouter();
  return (
    <SearchBox
      compact
      placeholder={placeholder}
      onPick={(r) => {
        const qs = new URLSearchParams();
        Object.entries(keep ?? {}).forEach(([k, v]) => v && qs.set(k, v));
        qs.set(param, append ? [...append, r.slug].join(",") : r.slug);
        router.push(`${basePath}?${qs}`);
      }}
    />
  );
}
