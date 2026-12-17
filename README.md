# Meu Orçamento

Controle financeiro mensal feito em React + TypeScript + Vite, instalável no celular (PWA). Você coloca quanto vai receber no mês, lança os pagamentos e o **saldo disponível é recalculado automaticamente** a cada número digitado.

## Executar e validar

Requer Node.js 20+ e npm.

```bash
npm install
npm run dev
npm run build
npm run preview
```

## Como funciona

Exemplo de um mês:

| Descrição          | Valor      |
| ------------------ | ---------- |
| Salário recebido   | R$ 1.000   |
| Pagamento 01       | − R$ 200   |
| Pagamento 02       | − R$ 150   |
| Pagamento 03       | − R$ 100   |
| **Saldo disponível** | **R$ 550** |

- **Mês:** faixa Jan–Dez para trocar de mês (as setas passam de um ano para o outro e o botão *Hoje* volta ao mês atual). O topo mostra o saldo em destaque, as entradas, os pagamentos e quanto da renda já está comprometido. Se os pagamentos passarem do que você recebe, o topo fica vermelho e mostra quanto falta.
- **Entradas:** *Salário recebido* e quantas entradas extras quiser.
- **Pagamentos:** numerados automaticamente (Pagamento 01, 02, 03…). A numeração se ajusta sozinha se você apagar um. A descrição é opcional: se você digitar um nome (ex.: "Aluguel"), ele substitui o nome automático. O círculo **Pago** marca o que já foi quitado; o saldo continua descontando tudo que foi lançado, e o app mostra o total *Pago* e *A pagar*.
- **Valores:** digite só os números, como em app de banco (`20000` vira `200,00`). Os valores são guardados em centavos inteiros, então a conta nunca erra por arredondamento.
- **Mês novo:** botões opcionais para *copiar os pagamentos do mês anterior* e *trazer a sobra do mês anterior* como entrada.
- **Histórico:** resumo do ano (entradas, pagamentos e saldo) e a lista dos 12 meses, cada um com saldo e barra de quanto da renda foi usada. Tocar num mês abre ele na aba Mês. As setas trocam o ano.
- **Mais:** backup em arquivo (`.json`) e importação, além de apagar tudo.
- Apagar uma linha mostra um aviso com **Desfazer**.

## Onde ficam os dados

Tudo é salvo automaticamente **no navegador do aparelho** (`localStorage`, chave `meu-orcamento-v1`). Não há servidor nem conta. Trocar de celular ou limpar os dados do navegador apaga tudo, então use *Mais → Salvar backup* de vez em quando.

## Estrutura

- `src/App.tsx`: telas (Mês, Histórico, Mais) e ações.
- `src/store.ts`: tipos, cálculo dos totais (`calcTotals`), nomes automáticos, validação de backup e gravação no `localStorage`.
- `src/money.ts` e `src/MoneyInput.tsx`: formatação em reais e campo de valor.
- `src/styles.css`: visual, com modo escuro automático.
- `public/`: ícones, manifesto PWA e `sw.js` (cache offline básico).
