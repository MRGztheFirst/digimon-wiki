import { PX, type PixelIcon } from "@/components/pixel-icons";

export type NavLink = { href: string; label: string; description: string; icon: PixelIcon };
export type NavSection = { title?: string; layout?: "list" | "grid" | "chips"; links: NavLink[] };
export type NavItem = { label: string; href?: string; icon?: PixelIcon; highlight?: "solid" | "ghost"; sections?: NavSection[]; footer?: NavLink[] };

const L = {
  all: { href: "/digimon", label: "Todos os Digimon", description: "Busca avançada com filtros combinados", icon: PX.all },
  compare: { href: "/comparar", label: "Comparar Digimon", description: "Status, golpes e evoluções lado a lado", icon: PX.compare },
  random: { href: "/digimon/aleatorio", label: "Digimon aleatório", description: "Abre a página de um Digimon qualquer", icon: PX.random },
  universes: { href: "/universos", label: "Digimon por Universo", description: "Animes, jogos, mangás e V-Pets", icon: PX.universes },
  trivia: { href: "/curiosidades", label: "Curiosidades", description: "Fusões, variantes e grupos lendários", icon: PX.trivia },
  stages: { href: "/estagios", label: "Estágios", description: "Do Digiovo ao Mega e os especiais", icon: PX.stages },
  attributes: { href: "/atributos", label: "Atributos", description: "Vacina, Dados, Vírus e outros", icon: PX.attributes },
  types: { href: "/tipos", label: "Tipos", description: "A espécie, como Dragon ou Holy Knight", icon: PX.types },
  families: { href: "/familias", label: "Famílias", description: "Os Fields, como Nature Spirits", icon: PX.families },
  groups: { href: "/grupos", label: "Grupos", description: "Royal Knights, Demon Lords e outros", icon: PX.groups },
  years: { href: "/anos", label: "Por ano", description: "O ano de estreia de cada Digimon", icon: PX.years },
  lines: { href: "/linhas", label: "Linhas evolutivas", description: "Comece por um Novato e veja para onde ele pode evoluir.", icon: PX.lines },
  route: { href: "/rota", label: "Rota de evolução", description: "O caminho mais curto até o Digimon que você quer", icon: PX.route },
  team: { href: "/time", label: "Montar time", description: "Até 6 Digimon, com status e fraquezas", icon: PX.team },
  matchups: { href: "/vantagens", label: "Vantagens em batalha", description: "Quem vence quem em cada jogo", icon: PX.matchups },
  games: { href: "/universos/comparar", label: "Comparar entre jogos", description: "A mesma evolução em obras diferentes", icon: PX.games },
  daily: { href: "/desafio", label: "Digimon do Dia", description: "Adivinhe o Digimon secreto de hoje", icon: PX.daily },
  sources: { href: "/fontes", label: "Fontes", description: "De onde vem cada informação", icon: PX.sources },
  about: { href: "/sobre", label: "Sobre o projeto", description: "Quem faz, contato e aviso legal", icon: PX.about },
} satisfies Record<string, NavLink>;

export const NAV: NavItem[] = [
  {
    label: "Enciclopédia",
    sections: [
      { title: "Digimon", links: [L.all, L.compare, L.random, L.universes, L.trivia] },
      { title: "Classificações", layout: "chips", links: [L.stages, L.attributes, L.types, L.families, L.groups, L.years] },
    ],
    footer: [L.sources, L.about],
  },
  { label: "Linhas evolutivas", href: "/linhas", icon: PX.lines },
  { label: "Jogos", sections: [{ links: [L.daily, L.route, L.team, L.matchups, L.games] }] },
  { label: "Chat", href: "/chat", icon: PX.chat, highlight: "solid" },
  { label: "Apoiar", href: "/apoiar", icon: PX.support, highlight: "ghost" },
];

export const FEATURED: NavLink[] = [L.daily, L.route, L.team, L.lines];

export const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

export const itemActive = (pathname: string, item: NavItem) =>
  item.href ? isActive(pathname, item.href) : (item.sections ?? []).some((s) => s.links.some((l) => isActive(pathname, l.href)));
