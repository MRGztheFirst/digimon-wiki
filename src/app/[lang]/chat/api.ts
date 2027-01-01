import type { Locale } from "@/i18n/config";

export type Message = { id: number; nick: string; partner: string; body: string; lang: Locale; at: number; owner: boolean };

export type Me =
  | { enabled: false }
  | ({ enabled: true; google: boolean; dev: boolean } & (
      | { state: "anon" }
      | { state: "pending"; banned: boolean }
      | { state: "user"; banned: boolean; nick: string; partner: string; owner: boolean; code: string; wait: number }
    ));

export type Queue = { reported: (Omit<Message, "owner"> & { hidden: boolean; reports: number })[]; banned: { id: number; nick: string; at: number }[] };

export type Result<T> = ({ ok: true } & T) | { ok: false; error: string; wait?: number };

export async function call<T = object>(path: string, method = "GET", body?: object): Promise<Result<T>> {
  try {
    const res = await fetch(`/api/chat/${path}`, method === "GET" ? { cache: "no-store" } : { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) });
    const data = await res.json();
    return res.ok ? { ...data, ok: true } : { ok: false, error: data.error ?? "failed", wait: data.wait };
  } catch {
    return { ok: false, error: "failed" };
  }
}

const ERRORS: Record<string, string> = {
  empty: "Escreva alguma coisa antes de enviar.",
  long: "A mensagem passou do limite de 500 caracteres ou 10 linhas.",
  link: "Links não são aceitos no chat. Tire o link e envie de novo.",
  personal: "Parece que tem um telefone ou e-mail na mensagem. Tire e envie de novo.",
  word: "A mensagem tem uma palavra que não é aceita aqui.",
  repeat: "Você acabou de mandar essa mesma mensagem.",
  wait: "Espere o tempo acabar para mandar outra mensagem.",
  banned: "Sua conta foi bloqueada e não pode mais escrever.",
  login: "Sua entrada expirou. Entre de novo para continuar.",
  nick: "Use de 2 a 20 letras ou números, sem símbolos especiais.",
  "nick-word": "Esse apelido não é aceito. Escolha outro.",
  "nick-reserved": "Esse apelido é reservado. Escolha outro.",
  "nick-taken": "Já existe um apelido igual ou muito parecido. Escolha outro.",
  partner: "Escolha um parceiro da lista.",
  agree: "Confirme a idade e as regras para continuar.",
  "not-found": "Essa mensagem não existe mais.",
};

export const errorText = (code: string) => ERRORS[code] ?? "Não deu certo agora. Tente de novo em instantes.";
