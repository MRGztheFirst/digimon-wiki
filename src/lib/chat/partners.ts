// Digimon que a pessoa pode escolher como retrato no chat, com a cor do balão de cada um.
export const PARTNERS: Record<string, string> = {
  agumon: "#f59e0b", gabumon: "#3b82f6", piyomon: "#f472b6", tentomon: "#dc2626", palmon: "#22c55e", gomamon: "#a78bfa",
  patamon: "#fb923c", plotmon: "#eab308", "v-mon": "#2563eb", wormmon: "#84cc16", hawkmon: "#e11d48", armadimon: "#ca8a04",
  guilmon: "#ef4444", renamon: "#facc15", terriermon: "#4ade80", lopmon: "#b45309", impmon: "#8b5cf6", shoutmon: "#f43f5e",
  dorumon: "#7c3aed", gaomon: "#0ea5e9", lalamon: "#ec4899", gammamon: "#f97316", angoramon: "#14b8a6", jellymon: "#06b6d4",
};

export const isPartner = (v: unknown): v is string => typeof v === "string" && Object.hasOwn(PARTNERS, v);

export type Partner = { slug: string; name: string; color: string };
