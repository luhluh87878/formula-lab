import React, { useMemo, useState } from 'react';
import { CheckCircle2, XCircle, RotateCw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EmptyKnowledgeState } from '../components/EmptyKnowledgeState';
import { KatexMath } from '../components/KatexMath';
import { AbilityType, DrillType, ErrorType, FormulaEntry, SUBJECT_META } from '../types/formula';
import { convertUnitValue } from '../engines/dimensionalEngine';

type QuizCategory = 'all' | 'unit' | 'symbol' | 'condition' | 'scenario';

interface MCQuestion {
  id: string;
  formula: FormulaEntry;
  category: Exclude<QuizCategory, 'all'>;
  categoryLabel: string;
  abilityTargeted: AbilityType;
  drillType: DrillType;
  errorTypeOnWrong: ErrorType;
  prompt: string;
  latexHint?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

const FALLBACK_UNITS = ['m/s', 'm/s²', 'kg/m³', 'N', 'J', 'mol/L', 'K', '1 (無單位)'];

function shuffleWithCorrect(correct: string, distractors: string[]): { options: string[]; correctIndex: number } {
  const unique = Array.from(new Set(distractors.filter((d) => d && d !== correct))).slice(0, 3);
  while (unique.length < 3) {
    unique.push(`選項 ${unique.length + 2}`);
  }
  const all = [correct, ...unique];
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  return { options: all, correctIndex: all.indexOf(correct) };
}

function buildQuestionBank(formulas: FormulaEntry[]): MCQuestion[] {
  const bank: MCQuestion[] = [];
  const allUnitsInDb = Array.from(
    new Set(formulas.flatMap((f) => f.units.map((u) => u.si_unit)).concat(FALLBACK_UNITS))
  );
  const allVarMeanings = formulas.flatMap((f) => f.variables.map((v) => `${v.name}：${v.meaning}`));

  for (const f of formulas) {
    // 1. 單位辨識題
    for (const v of f.variables) {
      const unitObj = f.units.find((u) => u.unit_id === v.unit_id);
      if (unitObj) {
        const correctUnit = unitObj.si_unit === '1' ? '1 (無單位)' : unitObj.si_unit;
        const { options, correctIndex } = shuffleWithCorrect(correctUnit, allUnitsInDb);
        bank.push({
          id: `unit_id_${f.formula_id}_${v.symbol}`,
          formula: f,
          category: 'unit',
          categoryLabel: '單位辨識',
          abilityTargeted: 'UNIT',
          drillType: 'unit_identification',
          errorTypeOnWrong: 'unit_error',
          prompt: `在「${f.name}」中，變數 ${v.symbol}（${v.name}）的標準 SI 單位為何？`,
          latexHint: f.expression.latex,
          options,
          correctIndex,
          explanation: `${v.symbol} 代表${v.name}，標準單位為 ${correctUnit}。`,
        });
      }
    }

    // 2. 單位換算題
    for (const u of f.units) {
      for (const alt of u.common_alternatives) {
        if (alt.scale_to_si === 1 && alt.offset_to_si === 0) continue;
        const res = convertUnitValue(1, alt.unit, u.si_unit, u);
        if (res.ok) {
          const correctStr = `${res.result} ${u.si_unit}`;
          const distractors = [
            `${Number((res.result * 10).toPrecision(6))} ${u.si_unit}`,
            `${Number((res.result / 10).toPrecision(6))} ${u.si_unit}`,
            `${Number((res.result * 100).toPrecision(6))} ${u.si_unit}`,
          ];
          const { options, correctIndex } = shuffleWithCorrect(correctStr, distractors);
          bank.push({
            id: `unit_conv_${f.formula_id}_${u.unit_id}_${alt.unit}`,
            formula: f,
            category: 'unit',
            categoryLabel: '單位換算',
            abilityTargeted: 'UNIT',
            drillType: 'unit_conversion',
            errorTypeOnWrong: 'unit_error',
            prompt: `1 ${alt.unit} 換算為 SI 單位應等於多少 ${u.si_unit}？`,
            options,
            correctIndex,
            explanation: `依據換算關係，1 ${alt.unit} = ${correctStr}。`,
          });
        }
      }
    }

    // 3. 符號意義題
    if (f.variables.length > 0) {
      const targetVar = f.variables[0];
      const correctMeaning = `${targetVar.name}：${targetVar.meaning}`;
      const { options, correctIndex } = shuffleWithCorrect(correctMeaning, allVarMeanings);
      bank.push({
        id: `sym_${f.formula_id}_${targetVar.symbol}`,
        formula: f,
        category: 'symbol',
        categoryLabel: '符號意義',
        abilityTargeted: 'UNDERSTANDING',
        drillType: 'symbol_meaning',
        errorTypeOnWrong: 'quantity_unidentified',
        prompt: `在「${f.name}」中，符號「${targetVar.symbol}」代表什麼意義？`,
        latexHint: f.expression.latex,
        options,
        correctIndex,
        explanation: `在${f.name}中，${targetVar.symbol} 表示${targetVar.name}（${targetVar.meaning}）。`,
      });
    }

    // 4. 適用條件題
    if (f.conditions.applicable.length > 0 && f.conditions.not_applicable.length > 0) {
      const correctCond = f.conditions.applicable[0];
      const distractors = [
        ...f.conditions.not_applicable,
        '任何非線性或類別型資料皆可直接套用',
        '所有物理量皆無需先統一單位即可代入',
      ];
      const { options, correctIndex } = shuffleWithCorrect(correctCond, distractors);
      bank.push({
        id: `cond_${f.formula_id}`,
        formula: f,
        category: 'condition',
        categoryLabel: '適用條件',
        abilityTargeted: 'UNDERSTANDING',
        drillType: 'condition_recall',
        errorTypeOnWrong: 'condition_ignored',
        prompt: `下列何者為「${f.name}」的正確適用條件？`,
        latexHint: f.expression.latex,
        options,
        correctIndex,
        explanation: `適用條件為：${correctCond}；不適用情況：${f.conditions.not_applicable.join('；')}。`,
      });
    }

    // 5. 情境公式選擇題
    if (f.examples && f.examples.length > 0 && formulas.length >= 2) {
      const ex = f.examples[0];
      const { options, correctIndex } = shuffleWithCorrect(
        f.name,
        formulas.filter((x) => x.formula_id !== f.formula_id).map((x) => x.name)
      );
      bank.push({
        id: `scen_${f.formula_id}`,
        formula: f,
        category: 'scenario',
        categoryLabel: '情境應用',
        abilityTargeted: 'APPLICATION',
        drillType: 'application_judgment',
        errorTypeOnWrong: 'formula_confusion',
        prompt: `題目情境：「${ex.scenario}」應選用下列哪一個公式？`,
        options,
        correctIndex,
        explanation: `此情境應使用「${f.name}」，步驟：${ex.solution_steps.join(' → ')}`,
      });
    }
  }

  return bank;
}

export const MultipleChoiceQuizPage: React.FC = () => {
  const { formulas, recordPracticeAnswer } = useApp();
  const [category, setCategory] = useState<QuizCategory>('all');
  const [qIndex, setQIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const bank = useMemo(() => buildQuestionBank(formulas), [formulas]);
  const filteredBank = useMemo(
    () => (category === 'all' ? bank : bank.filter((q) => q.category === category)),
    [bank, category]
  );

  if (formulas.length === 0) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">選擇題測驗</h1>
        <EmptyKnowledgeState />
      </div>
    );
  }

  if (filteredBank.length === 0) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">選擇題測驗</h1>
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          此題型分類目前尚無可生成的題目，請切換「全部題型」或匯入更多公式資料。
        </div>
      </div>
    );
  }

  const currentQ = filteredBank[qIndex % filteredBank.length];

  const handleSubmit = async (choiceIdx: number) => {
    if (submitted) return;
    setSelectedOption(choiceIdx);
    setSubmitted(true);
    const isCorrect = choiceIdx === currentQ.correctIndex;
    await recordPracticeAnswer({
      formulaId: currentQ.formula.formula_id,
      module: currentQ.abilityTargeted === 'UNIT' ? 'unit' : 'application',
      drillType: currentQ.drillType,
      abilityTargeted: currentQ.abilityTargeted,
      isCorrect,
      usedHints: 0,
      selfDifficulty: isCorrect ? 'medium' : 'forgot',
      errorType: isCorrect ? undefined : currentQ.errorTypeOnWrong,
      unitErrorDetail:
        !isCorrect && currentQ.abilityTargeted === 'UNIT'
          ? `選擇題單位錯誤：${currentQ.prompt}`
          : undefined,
    });
  };

  const handleNext = () => {
    setQIndex((i) => i + 1);
    setSelectedOption(null);
    setSubmitted(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">選擇題測驗</h1>
          <p className="mt-1 text-sm text-slate-600">
            針對單位辨識、單位換算、符號意義、適用條件與情境公式選擇進行綜合評量。
          </p>
        </div>

        <select
          value={category}
          onChange={(e) => {
            setCategory(e.target.value as QuizCategory);
            setQIndex(0);
            setSelectedOption(null);
            setSubmitted(false);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="all">全部題型 ({bank.length})</option>
          <option value="unit">單位與換算 ({bank.filter((q) => q.category === 'unit').length})</option>
          <option value="symbol">符號意義 ({bank.filter((q) => q.category === 'symbol').length})</option>
          <option value="condition">適用條件 ({bank.filter((q) => q.category === 'condition').length})</option>
          <option value="scenario">情境應用 ({bank.filter((q) => q.category === 'scenario').length})</option>
        </select>
      </div>

      <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span className={`rounded border px-2 py-0.5 font-medium ${SUBJECT_META[currentQ.formula.subject].badge}`}>
              {SUBJECT_META[currentQ.formula.subject].label}
            </span>
            <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
              {currentQ.categoryLabel}
            </span>
          </div>
          <span>
            第 {(qIndex % filteredBank.length) + 1} / {filteredBank.length} 題
          </span>
        </div>

        <div className="text-base font-semibold leading-relaxed text-slate-900">
          {currentQ.prompt}
        </div>

        {currentQ.latexHint && (
          <div className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-center">
            <KatexMath latex={currentQ.latexHint} block />
          </div>
        )}

        <div className="space-y-2.5">
          {currentQ.options.map((opt, idx) => {
            const isSelected = selectedOption === idx;
            const isCorrectOpt = idx === currentQ.correctIndex;
            let btnStyle = 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50';
            if (submitted) {
              if (isCorrectOpt) {
                btnStyle = 'border-emerald-500 bg-emerald-50 text-emerald-900 font-semibold';
              } else if (isSelected) {
                btnStyle = 'border-rose-500 bg-rose-50 text-rose-900';
              } else {
                btnStyle = 'border-slate-200 bg-white text-slate-400';
              }
            }

            return (
              <button
                key={idx}
                type="button"
                disabled={submitted}
                onClick={() => handleSubmit(idx)}
                className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left text-sm transition ${btnStyle}`}
              >
                <span>
                  <span className="mr-2 font-mono font-semibold">
                    {String.fromCharCode(65 + idx)}.
                  </span>
                  {opt}
                </span>
                {submitted && isCorrectOpt && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
                {submitted && isSelected && !isCorrectOpt && <XCircle className="h-4 w-4 text-rose-600" />}
              </button>
            );
          })}
        </div>

        {submitted && (
          <div className="space-y-3 border-t border-slate-100 pt-4">
            <div className="rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
              <strong>解析：</strong>{currentQ.explanation}
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
              >
                <RotateCw className="h-3.5 w-3.5" />
                下一題
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
