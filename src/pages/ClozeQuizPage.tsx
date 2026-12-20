import React, { useMemo, useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, XCircle, RotateCcw, HelpCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EmptyKnowledgeState } from '../components/EmptyKnowledgeState';
import { KatexMath } from '../components/KatexMath';
import { SUBJECT_META } from '../types/formula';

interface FormulaToken {
  kind: 'op' | 'slot';
  text: string;
  slotIndex?: number;
}

const MATH_FUNCS = new Set(['sin', 'cos', 'tan', 'ln', 'log', 'exp', 'sqrt', 'abs']);

const GREEK_MAP: Record<string, string> = {
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  delta: 'δ',
  Delta: 'Δ',
  epsilon: 'ε',
  zeta: 'ζ',
  eta: 'η',
  theta: 'θ',
  Theta: 'Θ',
  lambda: 'λ',
  mu: 'μ',
  nu: 'ν',
  xi: 'ξ',
  pi: 'π',
  rho: 'ρ',
  sigma: 'σ',
  Sigma: 'Σ',
  tau: 'τ',
  phi: 'φ',
  Phi: 'Φ',
  chi: 'χ',
  psi: 'ψ',
  omega: 'ω',
  Omega: 'Ω',
};

function replaceGreek(str: string): string {
  return GREEK_MAP[str] ?? str;
}

const SymbolDisplay: React.FC<{ raw: string }> = ({ raw }) => {
  const parts = raw.split('_');
  if (parts.length === 1) {
    return <span>{replaceGreek(raw)}</span>;
  }
  const base = replaceGreek(parts[0]);
  const sub = parts.slice(1).map(replaceGreek).join('');
  return (
    <span>
      {base}
      <sub className="text-[0.75em]">{sub}</sub>
    </span>
  );
};

function extractRawTokens(lhs: string, rhs: string): {
  tokens: FormulaToken[];
  expectedSlots: string[];
} {
  const full = `${lhs} = ${rhs}`;
  const tokens: FormulaToken[] = [];
  const expectedSlots: string[] = [];

  let i = 0;
  while (i < full.length) {
    const ch = full[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let num = '';
      while (i < full.length && /[0-9.]/.test(full[i])) {
        num += full[i++];
      }
      const slotIndex = expectedSlots.length;
      expectedSlots.push(num);
      tokens.push({ kind: 'slot', text: num, slotIndex });
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let ident = '';
      while (i < full.length && /[a-zA-Z0-9_']/.test(full[i])) {
        ident += full[i++];
      }
      if (MATH_FUNCS.has(ident)) {
        const displayFunc = ident === 'sqrt' ? '√' : ident;
        tokens.push({ kind: 'op', text: displayFunc });
      } else {
        const slotIndex = expectedSlots.length;
        expectedSlots.push(ident);
        tokens.push({ kind: 'slot', text: ident, slotIndex });
      }
      continue;
    }
    const displayOp = ch === '*' ? '×' : ch === '/' ? '÷' : ch;
    tokens.push({ kind: 'op', text: displayOp });
    i++;
  }
  return { tokens, expectedSlots };
}

const FALLBACK_DISTRACTORS = ['alpha', 'beta', 'Delta_x', 'v_0', 't', 'm', 'g', '2', '0.5', 'k'];

function tokenizeExpressionForCloze(
  lhs: string,
  rhs: string,
  otherFormulas: Array<{ expression: { lhs: string; rhs: string } }>
): {
  tokens: FormulaToken[];
  expectedSlots: string[];
  optionPool: string[];
} {
  const { tokens, expectedSlots } = extractRawTokens(lhs, rhs);
  const expectedSet = new Set(expectedSlots);

  // 從其他公式收集干擾選項
  const otherTokenSet = new Set<string>();
  for (const f of otherFormulas) {
    const { expectedSlots: otherSlots } = extractRawTokens(f.expression.lhs, f.expression.rhs);
    for (const s of otherSlots) {
      if (!expectedSet.has(s)) {
        otherTokenSet.add(s);
      }
    }
  }
  for (const fb of FALLBACK_DISTRACTORS) {
    if (otherTokenSet.size >= Math.max(5, expectedSlots.length)) break;
    if (!expectedSet.has(fb)) {
      otherTokenSet.add(fb);
    }
  }

  const distractors = Array.from(otherTokenSet);
  for (let j = distractors.length - 1; j > 0; j--) {
    const k = Math.floor(Math.random() * (j + 1));
    [distractors[j], distractors[k]] = [distractors[k], distractors[j]];
  }

  const distractorCount = Math.min(distractors.length, Math.max(4, expectedSlots.length));
  const combined = [...expectedSlots, ...distractors.slice(0, distractorCount)];

  for (let j = combined.length - 1; j > 0; j--) {
    const k = Math.floor(Math.random() * (j + 1));
    [combined[j], combined[k]] = [combined[k], combined[j]];
  }

  return { tokens, expectedSlots, optionPool: combined };
}

interface PoolOption {
  uid: number;
  label: string;
  used: boolean;
}

export const ClozeQuizPage: React.FC = () => {
  const { formulas, schedules, recordPracticeAnswer } = useApp();
  const [searchParams] = useSearchParams();
  const initialId = searchParams.get('formula') || '';

  const pickByForgettingCurve = (excludeId?: string): { formulaId: string; reason: string } => {
    if (formulas.length === 0) return { formulaId: '', reason: '' };
    const nowIso = new Date().toISOString();
    const clozeSchedMap = new Map(
      schedules.filter((s) => s.drill_type === 'formula_cloze').map((s) => [s.formula_id, s])
    );

    const candidates = formulas.length > 1 && excludeId
      ? formulas.filter((f) => f.formula_id !== excludeId)
      : formulas;

    // 1. 到期需複習（依逾期最久優先）
    const due = candidates
      .filter((f) => {
        const s = clozeSchedMap.get(f.formula_id);
        return s && s.next_review_at <= nowIso;
      })
      .sort((a, b) =>
        clozeSchedMap.get(a.formula_id)!.next_review_at.localeCompare(
          clozeSchedMap.get(b.formula_id)!.next_review_at
        )
      );
    if (due.length > 0) {
      return { formulaId: due[0].formula_id, reason: '到期複習 (SM-2 遺忘曲線)' };
    }

    // 2. 尚未練習過的新公式
    const unpracticed = candidates.filter((f) => !clozeSchedMap.has(f.formula_id));
    if (unpracticed.length > 0) {
      const idx = Math.floor(Math.random() * unpracticed.length);
      return { formulaId: unpracticed[idx].formula_id, reason: '尚未練習新公式' };
    }

    // 3. 尚未到期，挑選距離下次複習最近（最接近遺忘）的公式
    const upcoming = [...candidates].sort((a, b) =>
      clozeSchedMap.get(a.formula_id)!.next_review_at.localeCompare(
        clozeSchedMap.get(b.formula_id)!.next_review_at
      )
    );
    return { formulaId: upcoming[0].formula_id, reason: '提前複習（最接近遺忘點）' };
  };

  const [selectedId, setSelectedId] = useState(initialId);
  const [pickReason, setPickReason] = useState<string>(() => (initialId ? '指定練習' : ''));

  useEffect(() => {
    if (!selectedId && formulas.length > 0) {
      const picked = pickByForgettingCurve();
      setSelectedId(picked.formulaId);
      setPickReason(picked.reason);
    }
  }, [formulas.length]);

  const activeFormula = useMemo(
    () => formulas.find((f) => f.formula_id === selectedId) ?? formulas[0],
    [formulas, selectedId]
  );

  const [puzzleKey, setPuzzleKey] = useState(0);
  const puzzle = useMemo(() => {
    if (!activeFormula) return null;
    const others = formulas.filter((f) => f.formula_id !== activeFormula.formula_id);
    return tokenizeExpressionForCloze(
      activeFormula.expression.lhs,
      activeFormula.expression.rhs,
      others
    );
  }, [activeFormula, formulas, puzzleKey]);

  const [answers, setAnswers] = useState<(PoolOption | null)[]>([]);
  const [pool, setPool] = useState<PoolOption[]>([]);
  const [activeSlot, setActiveSlot] = useState<number>(0);
  const [submitted, setSubmitted] = useState(false);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [startTime, setStartTime] = useState(() => Date.now());

  useEffect(() => {
    if (!puzzle) return;
    setAnswers(Array(puzzle.expectedSlots.length).fill(null));
    setPool(puzzle.optionPool.map((label, idx) => ({ uid: idx, label, used: false })));
    setActiveSlot(0);
    setSubmitted(false);
    setHintsUsed(0);
    setStartTime(Date.now());
  }, [puzzle]);

  if (formulas.length === 0) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">公式填空測驗</h1>
        <EmptyKnowledgeState />
      </div>
    );
  }

  if (!activeFormula || !puzzle) return null;

  const handlePickOption = (opt: PoolOption) => {
    if (submitted || opt.used) return;
    const targetIdx =
      answers[activeSlot] === null
        ? activeSlot
        : answers.findIndex((a) => a === null);
    if (targetIdx === -1) return;

    const nextAnswers = [...answers];
    nextAnswers[targetIdx] = opt;
    setAnswers(nextAnswers);
    setPool((prev) => prev.map((p) => (p.uid === opt.uid ? { ...p, used: true } : p)));

    const nextEmpty = nextAnswers.findIndex((a) => a === null);
    if (nextEmpty !== -1) setActiveSlot(nextEmpty);
  };

  const handleClearSlot = (slotIdx: number) => {
    if (submitted) return;
    const existing = answers[slotIdx];
    if (existing) {
      setPool((prev) => prev.map((p) => (p.uid === existing.uid ? { ...p, used: false } : p)));
      const nextAnswers = [...answers];
      nextAnswers[slotIdx] = null;
      setAnswers(nextAnswers);
    }
    setActiveSlot(slotIdx);
  };

  const handleSubmit = async () => {
    if (answers.some((a) => a === null)) return;
    setSubmitted(true);
    const allCorrect = puzzle.expectedSlots.every((exp, idx) => answers[idx]?.label === exp);
    await recordPracticeAnswer({
      formulaId: activeFormula.formula_id,
      module: 'memory',
      drillType: 'formula_cloze',
      abilityTargeted: 'MEMORY',
      isCorrect: allCorrect,
      usedHints: hintsUsed,
      responseTimeMs: Date.now() - startTime,
      selfDifficulty: allCorrect ? (hintsUsed > 0 ? 'hard' : 'easy') : 'forgot',
      errorType: allCorrect ? undefined : 'memory_lapse',
    });
  };

  const allFilled = answers.every((a) => a !== null);
  const allCorrect =
    submitted && puzzle.expectedSlots.every((exp, idx) => answers[idx]?.label === exp);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">公式填空測驗</h1>
          <p className="mt-1 text-sm text-slate-600">
            保留公式名稱、意義與運算符號；所有變數與數字皆已複製兩份為選項，請點擊空格與選項作答。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {pickReason && (
            <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 border border-amber-200">
              {pickReason}
            </span>
          )}
          <select
            value={activeFormula.formula_id}
            onChange={(e) => {
              setSelectedId(e.target.value);
              setPickReason('手動選擇');
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {formulas.map((f) => (
              <option key={f.formula_id} value={f.formula_id}>
                {f.name} ({SUBJECT_META[f.subject].label})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        {/* Retained Formula Name & Meaning */}
        <div className="border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2">
            <span className={`rounded border px-2 py-0.5 text-xs font-medium ${SUBJECT_META[activeFormula.subject].badge}`}>
              {SUBJECT_META[activeFormula.subject].label}
            </span>
            <span className="text-xs text-slate-500">{activeFormula.chapter}</span>
          </div>
          <h2 className="mt-2 text-xl font-bold text-slate-900">{activeFormula.name}</h2>
          <p className="mt-1 text-sm text-slate-600">{activeFormula.description.plain_meaning}</p>
        </div>

        {/* Expression with Operators Preserved & Variables/Numbers as Blanks */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
          <div className="flex flex-wrap items-center justify-center gap-2 font-mono text-lg">
            {puzzle.tokens.map((tok, i) => {
              if (tok.kind === 'op') {
                return (
                  <span key={i} className="px-1 font-bold text-slate-700">
                    {tok.text}
                  </span>
                );
              }
              const sIdx = tok.slotIndex!;
              const filled = answers[sIdx];
              const isSlotCorrect = submitted && filled?.label === puzzle.expectedSlots[sIdx];
              const isSlotWrong = submitted && filled?.label !== puzzle.expectedSlots[sIdx];

              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => handleClearSlot(sIdx)}
                  className={`min-w-[3.2rem] rounded-lg border-2 px-3 py-1.5 text-sm font-semibold transition ${
                    isSlotCorrect
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                      : isSlotWrong
                        ? 'border-rose-500 bg-rose-50 text-rose-800'
                        : activeSlot === sIdx
                          ? 'border-slate-900 bg-white text-slate-900 ring-2 ring-slate-900/20'
                          : filled
                            ? 'border-slate-400 bg-white text-slate-900'
                            : 'border-dashed border-slate-300 bg-white text-slate-400'
                  }`}
                >
                  {filled ? <SymbolDisplay raw={filled.label} /> : '___'}
                </button>
              );
            })}
          </div>
        </div>

        {hintsUsed > 0 && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <strong>變數提示：</strong>
            {activeFormula.variables
              .map((v) =>
                v.calculation_method
                  ? `${v.symbol} (${v.name}，計算：${v.calculation_method})`
                  : `${v.symbol} (${v.name})`
              )
              .join('、')}
          </div>
        )}

        {/* Option Pool with Distractors from Other Formulas */}
        <div>
          <div className="mb-2 text-xs font-medium text-slate-500">
            選項池（已混入其他公式的變數與數字干擾項，請依序填入空格）：
          </div>
          <div className="flex flex-wrap gap-2">
            {pool.map((opt) => (
              <button
                key={opt.uid}
                type="button"
                disabled={opt.used || submitted}
                onClick={() => handlePickOption(opt)}
                className={`rounded-lg border px-3.5 py-2 text-sm font-medium transition ${
                  opt.used
                    ? 'cursor-not-allowed border-slate-100 bg-slate-100 text-slate-300'
                    : 'border-slate-300 bg-white text-slate-800 shadow-sm hover:border-slate-900 hover:bg-slate-50'
                }`}
              >
                <SymbolDisplay raw={opt.label} />
              </button>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setHintsUsed((h) => h + 1)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <HelpCircle className="h-4 w-4" />
              顯示變數提示
            </button>
            <button
              type="button"
              onClick={() => {
                const picked = pickByForgettingCurve(activeFormula.formula_id);
                setSelectedId(picked.formulaId);
                setPickReason(picked.reason);
                setPuzzleKey((k) => k + 1);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-4 w-4" />
              下一題（依遺忘曲線）
            </button>
          </div>

          {!submitted && (
            <button
              type="button"
              disabled={!allFilled}
              onClick={handleSubmit}
              className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-40"
            >
              提交答案
            </button>
          )}
        </div>

        {submitted && (
          <div
            className={`space-y-2 rounded-xl border p-4 text-sm ${
              allCorrect
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-rose-200 bg-rose-50 text-rose-900'
            }`}
          >
            <div className="flex items-center gap-2 font-semibold">
              {allCorrect ? <CheckCircle2 className="h-5 w-5" /> : <XCircle className="h-5 w-5" />}
              {allCorrect ? '完全正確！已記錄並更新記憶曲線。' : '部分空格有誤，請對照下方標準公式：'}
            </div>
            <div className="rounded-lg bg-white p-3 text-center text-slate-900">
              <KatexMath latex={activeFormula.expression.latex} block />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
