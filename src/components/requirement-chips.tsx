import { Fragment } from "react";
import { getI18n } from "@/i18n/server";

const chip = "rounded-[4px] border border-line bg-surface-2/60 px-2 py-0.5 text-xs text-fg/85";
const SHOWN = 8;

// " · " separa o que vale junto e " / " separa os caminhos diferentes.
export async function RequirementChips({ text }: { text: string }) {
  const { t } = await getI18n();
  return (
    <ul className="flex flex-wrap items-center gap-1.5">
      {text.split(" / ").map((alt, i) => (
        <Fragment key={i}>
          {i > 0 && <li className="px-0.5 text-xs text-muted">{t("ou")}</li>}
          {alt.split(" · ").map((c, j) => {
            const names = c.split(/, |、/);
            const rest = names.length - SHOWN;
            if (rest < 3) return <li key={j} className={chip}>{c}</li>;
            const comma = c.includes("、") ? "、" : ", ";
            return (
              <li key={j} className={chip}>
                <details className="group/req">
                  <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                    <span className="group-open/req:hidden">{names.slice(0, SHOWN).join(comma)}{comma}<span className="font-semibold text-primary">{t("mais {n}", { n: rest })}</span></span>
                    <span className="hidden font-semibold text-primary group-open/req:inline">{t("Ver menos")}</span>
                  </summary>
                  <span className="mt-1 block">{c}</span>
                </details>
              </li>
            );
          })}
        </Fragment>
      ))}
    </ul>
  );
}
