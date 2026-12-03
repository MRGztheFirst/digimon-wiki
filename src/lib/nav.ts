import {
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  Columns3,
  Dices,
  Gamepad2,
  GitBranch,
  HandHeart,
  Globe,
  Hexagon,
  Info,
  LayoutGrid,
  Library,
  Lightbulb,
  Scale,
  Shield,
  Swords,
  Tags,
  Users,
  UsersRound,
  Route,
  type LucideIcon,
} from "lucide-react";

export type NavLink = { href: string; label: string; description: string; icon: LucideIcon };
export type NavSection = { title?: string; links: NavLink[] };
export type NavItem = { label: string; href?: string; icon?: LucideIcon; highlight?: boolean; sections?: NavSection[] };

export const NAV: NavItem[] = [
  {
    label: "Enciclopédia",
    sections: [
      {
        title: "Digimon",
        links: [
          { href: "/digimon", label: "Todos os Digimon", description: "Busca avançada com filtros combinados", icon: LayoutGrid },
          { href: "/digimon/aleatorio", label: "Digimon aleatório", description: "Abre a página de um Digimon qualquer", icon: Dices },
        ],
      },
      {
        title: "Classificações",
        links: [
          { href: "/estagios", label: "Estágios", description: "Do Digiovo ao Mega e os especiais", icon: ChartNoAxesColumnIncreasing },
          { href: "/atributos", label: "Atributos", description: "Vacina, Dados, Vírus e outros", icon: Hexagon },
          { href: "/tipos", label: "Tipos", description: "A espécie, como Dragon ou Holy Knight", icon: Tags },
          { href: "/familias", label: "Famílias", description: "Os Fields, como Nature Spirits", icon: Shield },
          { href: "/grupos", label: "Grupos", description: "Royal Knights, Demon Lords e outros", icon: Users },
          { href: "/anos", label: "Por ano", description: "Quando entraram no Reference Book", icon: CalendarDays },
        ],
      },
    ],
  },
  { label: "Linhas evolutivas", href: "/linhas", icon: GitBranch },
  {
    label: "Universos",
    sections: [
      {
        links: [
          { href: "/universos", label: "Todos os universos", description: "Animes, jogos, mangás e V-Pets", icon: Globe },
          { href: "/universos/comparar", label: "Comparar entre jogos", description: "A mesma evolução em obras diferentes", icon: Columns3 },
        ],
      },
    ],
  },
  {
    label: "Explorar",
    sections: [
      {
        links: [
          { href: "/desafio", label: "Digimon do Dia", description: "Adivinhe o Digimon secreto de hoje", icon: Gamepad2 },
          { href: "/time", label: "Montar time", description: "Até 6 Digimon, com status e fraquezas", icon: UsersRound },
          { href: "/rota", label: "Rota de evolução", description: "O caminho mais curto até o Digimon que você quer", icon: Route },
          { href: "/comparar", label: "Comparar Digimon", description: "Status, golpes e evoluções lado a lado", icon: Scale },
          { href: "/vantagens", label: "Vantagens em batalha", description: "Quem vence quem em cada jogo", icon: Swords },
          { href: "/curiosidades", label: "Curiosidades", description: "Fusões, variantes e grupos lendários", icon: Lightbulb },
        ],
      },
      {
        title: "Referência",
        links: [
          { href: "/fontes", label: "Fontes", description: "De onde vem cada informação", icon: Library },
          { href: "/sobre", label: "Sobre o projeto", description: "Quem faz, contato e aviso legal", icon: Info },
        ],
      },
    ],
  },
  { label: "Apoiar", href: "/apoiar", icon: HandHeart, highlight: true },
];

export const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

export const itemActive = (pathname: string, item: NavItem) =>
  item.href ? isActive(pathname, item.href) : (item.sections ?? []).some((s) => s.links.some((l) => isActive(pathname, l.href)));
