import type { Locale } from "@/i18n/config";
import { cn } from "@/lib/utils";

const STRIPE = 14 / 13;

export function Flag({ locale, className }: { locale: Locale; className?: string }) {
  return (
    <svg viewBox="0 0 20 14" aria-hidden="true" className={cn("shrink-0 overflow-hidden rounded-[2px] ring-1 ring-black/15", className)}>
      {locale === "pt" && (
        <>
          <rect width="20" height="14" fill="#009c3b" />
          <polygon points="10,1.6 18.4,7 10,12.4 1.6,7" fill="#ffdf00" />
          <circle cx="10" cy="7" r="3.3" fill="#002776" />
          <path d="M6.8 6.4 Q10 5.4 13.2 7.6" stroke="#fff" strokeWidth="0.6" fill="none" />
        </>
      )}
      {locale === "en" && (
        <>
          <rect width="20" height="14" fill="#fff" />
          {Array.from({ length: 7 }, (_, i) => (
            <rect key={i} y={i * 2 * STRIPE} width="20" height={STRIPE} fill="#b22234" />
          ))}
          <rect width="8.5" height={STRIPE * 7} fill="#3c3b6e" />
          {Array.from({ length: 12 }, (_, i) => (
            <circle key={i} cx={1.2 + (i % 4) * 2} cy={1.3 + Math.floor(i / 4) * 2.4} r="0.4" fill="#fff" />
          ))}
        </>
      )}
      {locale === "ja" && (
        <>
          <rect width="20" height="14" fill="#fff" />
          <circle cx="10" cy="7" r="4.2" fill="#bc002d" />
        </>
      )}
    </svg>
  );
}
