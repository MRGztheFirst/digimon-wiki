const OWNERS: [RegExp, string][] = [
  [/Bandai Namco|バンダイナムコ/, "https://www.bandainamco.co.jp/"],
  [/Toei Animation|東映アニメーション/, "https://www.toei-anim.co.jp/"],
];

const PATTERN = new RegExp(`(${OWNERS.map(([r]) => r.source).join("|")})`);

export function OwnerLinks({ text }: { text: string }) {
  return (
    <>
      {text.split(PATTERN).map((part, i) => {
        const href = OWNERS.find(([r]) => part.match(r)?.[0] === part)?.[1];
        return href ? (
          <a key={i} href={href} target="_blank" rel="noreferrer" className="text-fg/80 underline decoration-line underline-offset-2 transition-colors hover:text-primary hover:decoration-primary">
            {part}
          </a>
        ) : (
          part
        );
      })}
    </>
  );
}
