/** Todos os valores do app são guardados em CENTAVOS (número inteiro), para a soma nunca errar por arredondamento. */

const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const plain = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 123456 → "R$ 1.234,56" */
export function brl(cents: number): string {
  return currency.format(cents / 100);
}

/** 123456 → "1.234,56" (sem o símbolo, para usar dentro dos campos) */
export function plainNumber(cents: number): string {
  return plain.format(cents / 100);
}

export const MAX_CENTS = 99999999999;
