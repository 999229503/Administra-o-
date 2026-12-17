import type { ChangeEvent, FocusEvent } from "react";
import { MAX_CENTS, plainNumber } from "./money";

type Props = {
  cents: number;
  onChange: (cents: number) => void;
  label: string;
  inputRef?: (el: HTMLInputElement | null) => void;
};

/** Ao tocar no valor, o cursor vai para o fim (sem selecionar o texto, que faria aparecer o menu "Pesquisar no Google"). */
function moveCaretToEnd(e: FocusEvent<HTMLInputElement>) {
  const input = e.target;
  window.setTimeout(() => {
    const end = input.value.length;
    input.setSelectionRange(end, end);
  }, 0);
}

/**
 * Campo de dinheiro estilo aplicativo de banco: você digita só os números e o valor
 * vai se formando da direita para a esquerda (1 → 0,01 · 10 → 0,10 · 1000 → 10,00).
 */
export function MoneyInput({ cents, onChange, label, inputRef }: Props) {
  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const digits = e.target.value.replace(/\D/g, "").slice(0, 11);
    onChange(digits ? Math.min(MAX_CENTS, parseInt(digits, 10)) : 0);
  }
  return (
    <span className="money">
      <span className="money-prefix" aria-hidden="true">R$</span>
      <input
        ref={inputRef}
        className="money-input"
        type="text"
        inputMode="numeric"
        autoComplete="off"
        aria-label={label}
        placeholder="0,00"
        value={cents > 0 ? plainNumber(cents) : ""}
        onChange={handleChange}
        onFocus={moveCaretToEnd}
      />
    </span>
  );
}
