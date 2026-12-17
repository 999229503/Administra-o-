import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import {
  CalendarDays, Check, ChevronLeft, ChevronRight, Copy, Download, History, PiggyBank,
  Plus, Settings, Trash2, TrendingUp, Undo2, Upload, Wallet
} from "lucide-react";
import { MoneyInput } from "./MoneyInput";
import { brl } from "./money";
import {
  autoLabel, calcTotals, currentKey, defaultMonth, emptyData, hasData, loadData, monthKey, monthNames,
  monthShort, pad2, parseKey, sanitize, saveData, shiftKey, uid,
  type Data, type Entry, type EntryType
} from "./store";

type Tab = "mes" | "historico" | "mais";

type Toast = { message: string; undo?: () => void };

/* ------------------------------------------------------------------ */
/* Linha da planilha: número · descrição · valor · pago · apagar       */
/* ------------------------------------------------------------------ */

type RowProps = {
  entry: Entry;
  label: string;
  badge: string;
  onChange: (patch: Partial<Entry>) => void;
  onDelete: () => void;
  registerRef: (el: HTMLInputElement | null) => void;
};

function Row({ entry, label, badge, onChange, onDelete, registerRef }: RowProps) {
  const isOut = entry.type === "out";
  return (
    <div className={`row ${isOut ? "out" : "in"} ${isOut && entry.paid ? "is-paid" : ""}`}>
      <span className={`badge ${isOut ? "badge-out" : "badge-in"}`} aria-hidden="true">
        {isOut ? badge : <TrendingUp size={14} strokeWidth={2.6} />}
      </span>
      <input
        className="name-input"
        type="text"
        value={entry.name}
        maxLength={60}
        placeholder={label}
        aria-label={`Descrição: ${label}`}
        onChange={(e) => onChange({ name: e.target.value })}
      />
      <MoneyInput cents={entry.cents} label={`Valor: ${label}`} onChange={(cents) => onChange({ cents })} inputRef={registerRef} />
      {isOut ? (
        <button
          type="button"
          className={`paid-toggle ${entry.paid ? "on" : ""}`}
          aria-pressed={entry.paid}
          aria-label={entry.paid ? `${label}: pago (toque para marcar como a pagar)` : `${label}: a pagar (toque para marcar como pago)`}
          onClick={() => onChange({ paid: !entry.paid })}
        >
          <Check size={14} strokeWidth={3} />
        </button>
      ) : (
        <span className="paid-spacer" />
      )}
      <button type="button" className="icon-btn" aria-label={`Apagar ${label}`} onClick={onDelete}>
        <Trash2 size={16} />
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Aplicativo                                                          */
/* ------------------------------------------------------------------ */

export default function App() {
  const [data, setData] = useState<Data>(loadData);
  const [tab, setTab] = useState<Tab>("mes");
  const [selected, setSelected] = useState<string>(currentKey);
  const [histYear, setHistYear] = useState<number>(() => parseKey(currentKey()).year);
  const [toast, setToast] = useState<Toast | null>(null);
  const [heroVisible, setHeroVisible] = useState(true);
  const [saveFailed, setSaveFailed] = useState(false);

  const refs = useRef<Record<string, HTMLInputElement | null>>({});
  const [focusId, setFocusId] = useState<string | null>(null);
  const heroRef = useRef<HTMLDivElement | null>(null);
  const activeChip = useRef<HTMLButtonElement | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const fileInput = useRef<HTMLInputElement | null>(null);

  /* ---------- dados do mês selecionado ---------- */

  const entries = useMemo(() => (data.months[selected] ?? defaultMonth()).entries, [data, selected]);
  const totals = useMemo(() => calcTotals(entries), [entries]);
  const ins = entries.filter((e) => e.type === "in");
  const outs = entries.filter((e) => e.type === "out");
  const negative = totals.balance < 0;
  const { year: selYear, month: selMonth } = parseKey(selected);
  const prevKey = shiftKey(selected, -1);
  const prevEntries = data.months[prevKey]?.entries;
  const prevTotals = useMemo(() => (prevEntries ? calcTotals(prevEntries) : null), [prevEntries]);
  const prevName = monthNames[parseKey(prevKey).month];
  const canCopyPayments = outs.length === 0 && !!prevEntries && prevEntries.some((e) => e.type === "out");
  const canCarry = !!prevTotals && prevTotals.balance > 0 && !entries.some((e) => e.carryFrom === prevKey);

  /* ---------- salvar automaticamente ---------- */

  useEffect(() => {
    setSaveFailed(!saveData(data));
  }, [data]);

  /* ---------- cor da barra de status do celular acompanha o topo ---------- */

  useEffect(() => {
    const color = tab === "mes" && negative ? "#8f1f1b" : "#0b5d44";
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", color);
  }, [tab, negative]);

  /* ---------- barra de saldo que aparece ao rolar a tela ---------- */

  useEffect(() => {
    const el = heroRef.current;
    if (!el || tab !== "mes" || typeof IntersectionObserver === "undefined") {
      setHeroVisible(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => setHeroVisible(entry.isIntersecting), { threshold: 0 });
    observer.observe(el);
    return () => observer.disconnect();
  }, [tab]);

  /* ---------- foco no valor da linha recém-criada ---------- */

  useEffect(() => {
    if (focusId) {
      refs.current[focusId]?.focus();
      setFocusId(null);
    }
  }, [focusId, entries]);

  /* ---------- mês escolhido fica visível na faixa de meses ---------- */

  useEffect(() => {
    activeChip.current?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [selected, tab]);

  /* ---------- avisos (toast) ---------- */

  const showToast = useCallback((next: Toast) => {
    window.clearTimeout(toastTimer.current);
    setToast(next);
    toastTimer.current = window.setTimeout(() => setToast(null), 6000);
  }, []);

  const dismissToast = useCallback(() => {
    window.clearTimeout(toastTimer.current);
    setToast(null);
  }, []);

  /* ---------- ações ---------- */

  const updateMonth = useCallback((key: string, fn: (list: Entry[]) => Entry[]) => {
    setData((prev) => {
      const current = prev.months[key] ?? defaultMonth();
      return { ...prev, months: { ...prev.months, [key]: { entries: fn(current.entries) } } };
    });
  }, []);

  function addEntry(type: EntryType) {
    const id = uid();
    const entry: Entry = { id, type, name: "", cents: 0, paid: false };
    updateMonth(selected, (list) => [...list, entry]);
    setFocusId(id);
  }

  function patchEntry(id: string, patch: Partial<Entry>) {
    updateMonth(selected, (list) => list.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  }

  function deleteEntry(entry: Entry, label: string) {
    const key = selected;
    const index = entries.findIndex((e) => e.id === entry.id);
    updateMonth(key, (list) => list.filter((e) => e.id !== entry.id));
    showToast({
      message: `${label} apagado`,
      undo: () => {
        updateMonth(key, (list) => {
          const copy = [...list];
          copy.splice(Math.min(index, copy.length), 0, entry);
          return copy;
        });
        dismissToast();
      }
    });
  }

  function copyPayments() {
    if (!prevEntries) return;
    const copies: Entry[] = prevEntries
      .filter((e) => e.type === "out")
      .map((e) => ({ id: uid(), type: "out", name: e.name, cents: e.cents, paid: false }));
    updateMonth(selected, (list) => [...list, ...copies]);
    showToast({ message: `${copies.length} pagamento${copies.length === 1 ? "" : "s"} copiado${copies.length === 1 ? "" : "s"} de ${prevName}` });
  }

  function carryOver() {
    if (!prevTotals) return;
    const entry: Entry = {
      id: uid(), type: "in", name: `Sobra de ${prevName.toLowerCase()}`,
      cents: prevTotals.balance, paid: true, carryFrom: prevKey
    };
    updateMonth(selected, (list) => [...list, entry]);
  }

  function clearMonth() {
    if (!window.confirm(`Apagar todos os lançamentos de ${monthNames[selMonth]} de ${selYear}?`)) return;
    setData((prev) => {
      const months = { ...prev.months };
      delete months[selected];
      return { ...prev, months };
    });
    showToast({ message: `${monthNames[selMonth]} limpo` });
  }

  function goToMonth(key: string) {
    setSelected(key);
    setTab("mes");
    window.scrollTo({ top: 0 });
  }

  function changeTab(next: Tab) {
    setTab(next);
    window.scrollTo({ top: 0 });
  }

  /* ---------- backup ---------- */

  function exportBackup() {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const today = new Date();
    link.href = url;
    link.download = `meu-orcamento-backup-${today.getFullYear()}-${pad2(today.getMonth() + 1)}-${pad2(today.getDate())}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast({ message: "Backup salvo no seu aparelho" });
  }

  function importBackup(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = sanitize(JSON.parse(String(reader.result)));
        if (!parsed) throw new Error("formato");
        const count = Object.keys(parsed.months).length;
        if (!window.confirm(`Importar backup com ${count} ${count === 1 ? "mês" : "meses"}? Isso substitui os dados que estão neste aparelho agora.`)) return;
        setData(parsed);
        showToast({ message: "Backup importado" });
      } catch {
        showToast({ message: "Esse arquivo não é um backup válido" });
      }
    };
    reader.readAsText(file);
  }

  function clearAll() {
    if (!window.confirm("Apagar TODOS os meses e lançamentos deste aparelho? Faça um backup antes se quiser guardar.")) return;
    setData(emptyData());
    showToast({ message: "Tudo foi apagado" });
  }

  /* ---------- histórico do ano ---------- */

  const yearRows = useMemo(
    () =>
      monthNames.map((_, m) => {
        const key = monthKey(histYear, m);
        const month = data.months[key];
        return { key, month: m, filled: hasData(month), totals: calcTotals(month?.entries ?? []) };
      }),
    [data, histYear]
  );
  const yearTotals = useMemo(() => {
    let income = 0;
    let out = 0;
    for (const r of yearRows) {
      income += r.totals.income;
      out += r.totals.out;
    }
    return { income, out, balance: income - out, months: yearRows.filter((r) => r.filled).length };
  }, [yearRows]);

  const today = currentKey();
  const stripKeys = monthNames.map((_, m) => monthKey(selYear, m));

  /* ---------------------------------------------------------------- */

  return (
    <div className="app">
      <div className="shell">
        {/* barra compacta de saldo: aparece quando o cartão grande sai da tela */}
        {tab === "mes" && !heroVisible && (
          <div className={`mini-bar ${negative ? "neg" : ""}`} role="status" aria-live="polite">
            <span>{monthNames[selMonth]} · Saldo disponível</span>
            <strong>{brl(totals.balance)}</strong>
          </div>
        )}

        <header className={`top ${tab === "mes" && negative ? "neg" : ""}`}>
          <div className="top-row">
            <div className="brand"><Wallet size={20} strokeWidth={2.4} /> <span>Meu Orçamento</span></div>
            {tab === "mes" && (
              <div className="month-nav">
                <button type="button" aria-label="Mês anterior" onClick={() => setSelected(shiftKey(selected, -1))}><ChevronLeft size={20} /></button>
                <button type="button" className="today" onClick={() => setSelected(today)} disabled={selected === today} aria-label="Ir para o mês atual">Hoje</button>
                <button type="button" aria-label="Próximo mês" onClick={() => setSelected(shiftKey(selected, 1))}><ChevronRight size={20} /></button>
              </div>
            )}
          </div>

          {tab === "mes" && (
            <>
              <div className="strip" role="tablist" aria-label={`Meses de ${selYear}`}>
                {stripKeys.map((key, m) => {
                  const active = key === selected;
                  return (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      ref={active ? activeChip : undefined}
                      className={`chip ${active ? "active" : ""}`}
                      onClick={() => setSelected(key)}
                    >
                      {monthShort[m]}
                      {hasData(data.months[key]) && <i className="dot" aria-label="tem lançamentos" />}
                    </button>
                  );
                })}
              </div>

              <div className="hero" ref={heroRef}>
                <p className="hero-month">{monthNames[selMonth]} de {selYear}</p>
                <p className="hero-label">{negative ? "Faltam para fechar o mês" : "Saldo disponível"}</p>
                <p className="hero-value" aria-live="polite">{brl(negative ? -totals.balance : totals.balance)}</p>
                <div className="hero-stats">
                  <div><span>Entradas</span><strong>{brl(totals.income)}</strong></div>
                  <div><span>Pagamentos</span><strong>{brl(totals.out)}</strong></div>
                </div>
                <div className="meter" aria-hidden="true"><span style={{ width: `${totals.usedPct}%` }} /></div>
                <p className="hero-note">
                  {totals.income === 0 && totals.out === 0
                    ? "Comece colocando o valor que você vai receber."
                    : totals.income === 0
                      ? "Informe quanto você vai receber neste mês."
                      : `${totals.usedPct}% do que você recebe já está comprometido`}
                </p>
              </div>
            </>
          )}

          {tab === "historico" && (
            <div className="page-head">
              <h1>Histórico</h1>
              <div className="year-nav">
                <button type="button" aria-label="Ano anterior" onClick={() => setHistYear(histYear - 1)}><ChevronLeft size={20} /></button>
                <strong>{histYear}</strong>
                <button type="button" aria-label="Próximo ano" onClick={() => setHistYear(histYear + 1)}><ChevronRight size={20} /></button>
              </div>
            </div>
          )}

          {tab === "mais" && (
            <div className="page-head">
              <h1>Mais</h1>
            </div>
          )}
        </header>

        <main className="content">
          {/* ======================= MÊS ======================= */}
          {tab === "mes" && (
            <>
              <section className="card" aria-label="Entradas">
                <div className="card-head">
                  <h2>Entradas</h2>
                  <span className="sub">o que você vai receber</span>
                </div>
                <div className="sheet-head"><span /><span>Descrição</span><span className="right">Valor</span><span /><span /></div>
                {ins.map((e) => {
                  const label = autoLabel(entries, entries.indexOf(e));
                  return (
                    <Row
                      key={e.id}
                      entry={e}
                      label={label}
                      badge=""
                      onChange={(patch) => patchEntry(e.id, patch)}
                      onDelete={() => deleteEntry(e, label)}
                      registerRef={(el) => { refs.current[e.id] = el; }}
                    />
                  );
                })}
                {ins.length === 0 && <p className="empty-line">Nenhuma entrada neste mês.</p>}
                <div className="card-foot">
                  <button type="button" className="add-btn" onClick={() => addEntry("in")}><Plus size={16} strokeWidth={2.6} /> Adicionar entrada</button>
                  <div className="total-line"><span>Total de entradas</span><strong className="pos">{brl(totals.income)}</strong></div>
                </div>
                {canCarry && prevTotals && (
                  <button type="button" className="suggest" onClick={carryOver}>
                    <PiggyBank size={16} /> Trazer a sobra de {prevName} ({brl(prevTotals.balance)})
                  </button>
                )}
              </section>

              <section className="card" aria-label="Pagamentos">
                <div className="card-head">
                  <h2>Pagamentos</h2>
                  <span className="sub">o que você precisa pagar</span>
                </div>
                <div className="sheet-head"><span>Nº</span><span>Descrição</span><span className="right">Valor</span><span className="center">Pago</span><span /></div>
                {outs.map((e, i) => {
                  const label = autoLabel(entries, entries.indexOf(e));
                  return (
                    <Row
                      key={e.id}
                      entry={e}
                      label={label}
                      badge={pad2(i + 1)}
                      onChange={(patch) => patchEntry(e.id, patch)}
                      onDelete={() => deleteEntry(e, label)}
                      registerRef={(el) => { refs.current[e.id] = el; }}
                    />
                  );
                })}
                {outs.length === 0 && <p className="empty-line">Nenhum pagamento ainda. Toque em “Adicionar pagamento”.</p>}
                <div className="card-foot">
                  <button type="button" className="add-btn primary" onClick={() => addEntry("out")}><Plus size={16} strokeWidth={2.6} /> Adicionar pagamento</button>
                  <div className="total-line"><span>Total de pagamentos</span><strong className="neg-text">{brl(totals.out)}</strong></div>
                  {outs.length > 0 && (
                    <div className="split-line">
                      <span><i className="sq paid" /> Pago {brl(totals.paid)}</span>
                      <span><i className="sq open" /> A pagar {brl(totals.pending)}</span>
                    </div>
                  )}
                </div>
                {canCopyPayments && (
                  <button type="button" className="suggest" onClick={copyPayments}>
                    <Copy size={16} /> Copiar os pagamentos de {prevName}
                  </button>
                )}
              </section>

              <section className={`card summary ${negative ? "neg" : ""}`} aria-label="Resumo do mês">
                <div className="sum-line"><span>Total de entradas</span><span>{brl(totals.income)}</span></div>
                <div className="sum-line"><span>(−) Total de pagamentos</span><span>{brl(totals.out)}</span></div>
                <div className="sum-line final"><span>Saldo disponível</span><strong>{brl(totals.balance)}</strong></div>
              </section>

              <button type="button" className="text-btn" onClick={clearMonth}>Limpar {monthNames[selMonth].toLowerCase()}</button>
            </>
          )}

          {/* ======================= HISTÓRICO ======================= */}
          {tab === "historico" && (
            <>
              <section className="card year-card" aria-label={`Resumo de ${histYear}`}>
                <div className="card-head">
                  <h2>Resumo de {histYear}</h2>
                  <span className="sub">{yearTotals.months === 0 ? "sem lançamentos" : `${yearTotals.months} ${yearTotals.months === 1 ? "mês" : "meses"} com lançamentos`}</span>
                </div>
                <div className="year-grid">
                  <div><span>Entradas</span><strong className="pos">{brl(yearTotals.income)}</strong></div>
                  <div><span>Pagamentos</span><strong className="neg-text">{brl(yearTotals.out)}</strong></div>
                  <div><span>Saldo</span><strong className={yearTotals.balance < 0 ? "neg-text" : ""}>{brl(yearTotals.balance)}</strong></div>
                </div>
              </section>

              <ul className="month-list">
                {yearRows.map((r) => {
                  const pct = r.totals.usedPct;
                  return (
                    <li key={r.key}>
                      <button type="button" className={`month-item ${r.filled ? "" : "blank"} ${r.key === today ? "now" : ""}`} onClick={() => goToMonth(r.key)}>
                        <div className="mi-top">
                          <strong>{monthNames[r.month]}{r.key === today && <em>mês atual</em>}</strong>
                          {r.filled ? (
                            <b className={r.totals.balance < 0 ? "neg-text" : "pos"}>{brl(r.totals.balance)}</b>
                          ) : (
                            <span className="muted">Sem lançamentos</span>
                          )}
                        </div>
                        {r.filled && (
                          <>
                            <div className="mi-meter" aria-hidden="true"><span className={r.totals.balance < 0 ? "over" : ""} style={{ width: `${pct}%` }} /></div>
                            <div className="mi-sub">
                              <span>Entradas {brl(r.totals.income)}</span>
                              <span>Pagamentos {brl(r.totals.out)}</span>
                            </div>
                          </>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}

          {/* ======================= MAIS ======================= */}
          {tab === "mais" && (
            <>
              <section className="card pad">
                <h2>Como funciona</h2>
                <ul className="howto">
                  <li>Na aba <b>Mês</b>, coloque o valor que vai receber em <b>Salário recebido</b>.</li>
                  <li>Toque em <b>Adicionar pagamento</b> e digite o valor: o saldo é recalculado na hora.</li>
                  <li>Marque o círculo <b>Pago</b> quando quitar. O saldo continua descontando tudo que você lançou.</li>
                  <li>Use as abas Jan–Dez para trocar de mês e o <b>Histórico</b> para ver os meses anteriores.</li>
                </ul>
              </section>

              <section className="card pad">
                <h2>Backup dos dados</h2>
                <p className="muted-text">Seus dados ficam salvos só neste aparelho, no navegador. Se trocar de celular ou limpar o navegador, eles somem. Guarde um backup de vez em quando.</p>
                <div className="btn-row">
                  <button type="button" className="btn" onClick={exportBackup}><Download size={16} /> Salvar backup</button>
                  <button type="button" className="btn" onClick={() => fileInput.current?.click()}><Upload size={16} /> Importar backup</button>
                </div>
                <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={importBackup} />
                {saveFailed && <p className="warn">Não consegui salvar neste navegador (armazenamento bloqueado). Seus lançamentos vão sumir ao fechar a página.</p>}
              </section>

              <section className="card pad">
                <h2>Começar do zero</h2>
                <p className="muted-text">Apaga todos os meses e lançamentos deste aparelho.</p>
                <button type="button" className="btn danger" onClick={clearAll}><Trash2 size={16} /> Apagar tudo</button>
              </section>
            </>
          )}
        </main>
      </div>

      {toast && (
        <div className="toast" role="status">
          <span>{toast.message}</span>
          {toast.undo && <button type="button" onClick={toast.undo}><Undo2 size={14} /> Desfazer</button>}
        </div>
      )}

      <nav className="tabbar" aria-label="Navegação">
        <div className="tabbar-inner">
          <button type="button" className={tab === "mes" ? "active" : ""} aria-current={tab === "mes" ? "page" : undefined} onClick={() => changeTab("mes")}>
            <CalendarDays size={22} /><span>Mês</span>
          </button>
          <button type="button" className={tab === "historico" ? "active" : ""} aria-current={tab === "historico" ? "page" : undefined} onClick={() => changeTab("historico")}>
            <History size={22} /><span>Histórico</span>
          </button>
          <button type="button" className={tab === "mais" ? "active" : ""} aria-current={tab === "mais" ? "page" : undefined} onClick={() => changeTab("mais")}>
            <Settings size={22} /><span>Mais</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
