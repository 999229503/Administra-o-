import { MAX_CENTS } from "./money";

/* ------------------------------------------------------------------ */
/* Tipos                                                               */
/* ------------------------------------------------------------------ */

export type EntryType = "in" | "out";

export type Entry = {
  id: string;
  type: EntryType;
  /** Nome digitado pelo usuário. Vazio = o app mostra o nome automático ("Pagamento 01"). */
  name: string;
  cents: number;
  /** Só faz sentido para pagamentos: já foi pago? */
  paid: boolean;
  /** Preenchido quando a entrada é a "sobra" trazida de outro mês (ex.: "2026-11"). */
  carryFrom?: string;
};

export type MonthData = { entries: Entry[] };
export type Data = { version: 1; months: Record<string, MonthData> };

export const monthNames = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
];
export const monthShort = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

/* ------------------------------------------------------------------ */
/* Chaves de mês ("2026-12")                                           */
/* ------------------------------------------------------------------ */

export function monthKey(year: number, month: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}`;
}

export function parseKey(key: string): { year: number; month: number } {
  const [y, m] = key.split("-");
  return { year: Number(y), month: Number(m) - 1 };
}

export function shiftKey(key: string, delta: number): string {
  const { year, month } = parseKey(key);
  const total = year * 12 + month + delta;
  return monthKey(Math.floor(total / 12), ((total % 12) + 12) % 12);
}

export function currentKey(): string {
  const now = new Date();
  return monthKey(now.getFullYear(), now.getMonth());
}

export function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 9) + Date.now().toString(36);
}

/* ------------------------------------------------------------------ */
/* Cálculos (tudo é recalculado a partir da lista, nunca guardado)     */
/* ------------------------------------------------------------------ */

export type Totals = {
  income: number;
  out: number;
  paid: number;
  pending: number;
  balance: number;
  /** Quanto da renda já está comprometida com pagamentos (0 a 100). */
  usedPct: number;
};

export function calcTotals(entries: Entry[]): Totals {
  let income = 0;
  let out = 0;
  let paid = 0;
  for (const e of entries) {
    if (e.type === "in") income += e.cents;
    else {
      out += e.cents;
      if (e.paid) paid += e.cents;
    }
  }
  const usedPct = income > 0 ? Math.min(100, Math.round((out / income) * 100)) : out > 0 ? 100 : 0;
  return { income, out, paid, pending: out - paid, balance: income - out, usedPct };
}

export function hasData(month: MonthData | undefined): boolean {
  return !!month && month.entries.some((e) => e.cents > 0 || e.name.trim() !== "");
}

/** Nome mostrado quando o usuário não digitou nada: "Salário recebido", "Entrada extra 01", "Pagamento 03". */
export function autoLabel(entries: Entry[], index: number): string {
  const e = entries[index];
  const position = entries.slice(0, index + 1).filter((x) => x.type === e.type).length;
  if (e.type === "out") return `Pagamento ${pad2(position)}`;
  return position === 1 ? "Salário recebido" : `Entrada extra ${pad2(position - 1)}`;
}

export function defaultMonth(): MonthData {
  return { entries: [{ id: "salario", type: "in", name: "", cents: 0, paid: true }] };
}

/* ------------------------------------------------------------------ */
/* Armazenamento no aparelho (localStorage)                            */
/* ------------------------------------------------------------------ */

const STORAGE_KEY = "meu-orcamento-v1";

export function emptyData(): Data {
  return { version: 1, months: {} };
}

/** Valida qualquer JSON (do armazenamento ou de um backup) e devolve só o que está bem formado. */
export function sanitize(raw: unknown): Data | null {
  if (!raw || typeof raw !== "object") return null;
  const months = (raw as { months?: unknown }).months;
  if (!months || typeof months !== "object") return null;
  const result = emptyData();
  for (const [key, value] of Object.entries(months as Record<string, unknown>)) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(key)) continue;
    const list = value && typeof value === "object" ? (value as { entries?: unknown }).entries : undefined;
    if (!Array.isArray(list)) continue;
    const entries: Entry[] = [];
    for (const item of list) {
      if (!item || typeof item !== "object") continue;
      const o = item as Record<string, unknown>;
      const type = o.type;
      if (type !== "in" && type !== "out") continue;
      const cents = Math.max(0, Math.min(MAX_CENTS, Math.round(Number(o.cents) || 0)));
      const entry: Entry = {
        id: typeof o.id === "string" && o.id ? o.id : uid(),
        type,
        name: typeof o.name === "string" ? o.name.slice(0, 60) : "",
        cents,
        paid: Boolean(o.paid)
      };
      if (typeof o.carryFrom === "string") entry.carryFrom = o.carryFrom;
      entries.push(entry);
    }
    result.months[key] = { entries };
  }
  return result;
}

export function loadData(): Data {
  try {
    const text = localStorage.getItem(STORAGE_KEY);
    if (text) return sanitize(JSON.parse(text)) ?? emptyData();
  } catch {
    /* armazenamento bloqueado ou corrompido: começa vazio */
  }
  return emptyData();
}

export function saveData(data: Data): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
