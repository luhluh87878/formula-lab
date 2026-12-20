import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { HelpCircle, CheckCircle2, XCircle, RotateCw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EmptyKnowledgeState } from '../components/EmptyKnowledgeState';
import { KatexMath } from '../components/KatexMath';
import { AbilityType, DrillType, ErrorType } from '../types/formula';
import { convertUnitValue } from '../engines/dimensionalEngine';

const DRILL_MODES: Array<{ id: DrillType; label: string; ability: AbilityType }> = [
  { id: 'full_recall', label: '1. 完整公式回憶', ability: 'MEMORY' },
  { id: 'formula_cloze', label: '2. 公式挖空', ability: 'MEMORY' },
  { id: 'symbol_meaning', label: '3. 符號意義辨識', ability: 'UNDERSTANDING' },
  { id: 'unit_identification', label: '4. 單位辨識', ability: 'UNIT' },
  { id: 'unit_conversion', label: '5. 單位換算', ability: 'UNIT' },
  { id: 'condition_recall', label: '6. 適用條件回憶', ability: 'UNDERSTANDING' },
  { id: 'transformation', label: '7. 公式變形', ability: 'DERIVATION' },
  { id: 'similar_comparison', label: '8. 相似公式比較', ability: 'RELATION' },
  { id: 'derivation_recall', label: '9. 推導起點回憶', ability: 'DERIVATION' },
  { id: 'application_judgment', label: '10. 公式應用判斷', ability: 'APPLICATION' },
];

export const MemoryCenterPage: React.FC = () => {
  const { formulas, schedules, recordPracticeAnswer } = useApp();
  const [searchParams] = useSearchParams();
  const initialFormulaId = searchParams.get('formula');

  const [drillType, setDrillType] = useState<DrillType>('full_recall');
  const [selectedFormulaId, setSelectedFormulaId] = useState<string>(initialFormulaId || '');
  const [userInput, setUserInput] = useState('');
  const [hintsUsed, setHintsUsed] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [startTime, setStartTime] = useState<number>(() => Date.now());
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const activeFormula = useMemo(() => {
    if (selectedFormulaId) {
      return formulas.find((f) => f.formula_id === selectedFormulaId) ?? formulas[0];
    }
    const nowIso = new Date().toISOString();
    const due = schedules.find((s) => s.next_review_at <= nowIso);
    if (due) {
      return formulas.find((f) => f.formula_id === due.formula_id) ?? formulas[0];
    }
    return formulas[0];
  }, [formulas, schedules, selectedFormulaId]);

  const currentMode = DRILL_MODES.find((m) => m.id === drillType)!;

  const resetQuestion = () => {
    setUserInput('');
    setHintsUsed(0);
    setRevealed(false);
    setStartTime(Date.now());
    setFeedbackMsg(null);
  };

  if (formulas.length === 0) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">記憶訓練 Memory Center</h1>
        <EmptyKnowledgeState />
      </div>
    );
  }

  const handleUnitConversionCheck = () => {
    if (!activeFormula || activeFormula.units.length === 0) return;
    const u = activeFormula.units[0];
    const alt = u.common_alternatives[0];
    if (!alt) {
      setRevealed(true);
      return;
    }
    const expected = convertUnitValue(1, alt.unit, u.si_unit, u);
    const numInput = parseFloat(userInput);
    const isCorrect =
      expected.ok && !Number.isNaN(numInput) && Math.abs(numInput - expected.result) <= Math.abs(expected.result) * 0.02 + 1e-6;
    submitResult(isCorrect, isCorrect ? 'medium' : 'forgot', isCorrect ? undefined : 'unit_error');
  };

  const submitResult = async (
    isCorrect: boolean,
    selfDifficulty: 'easy' | 'medium' | 'hard' | 'forgot',
    errorType?: ErrorType
  ) => {
    if (!activeFormula) return;
    const elapsed = Date.now() - startTime;
    await recordPracticeAnswer({
      formulaId: activeFormula.formula_id,
      module: currentMode.ability === 'UNIT' ? 'unit' : 'memory',
      drillType,
      abilityTargeted: currentMode.ability,
      isCorrect,
      usedHints: hintsUsed,
      responseTimeMs: elapsed,
      selfDifficulty,
      errorType,
      unitErrorDetail: errorType === 'unit_error' ? `單位換算或辨識錯誤 (${activeFormula.name})` : undefined,
    });
    setFeedbackMsg(
      isCorrect
        ? hintsUsed > 0
          ? '已記錄答對（因使用提示，系統已適度縮短下次複習間隔）'
          : '已記錄獨立答對，SM-2 已更新下次複習時間！'
        : '已記錄錯誤並納入近期加強排程。'
    );
  };

  const renderPromptBody = () => {
    if (!activeFormula) return null;
    const firstVar = activeFormula.variables[0];
    const firstUnit = activeFormula.units[0];
    const firstAlt = firstUnit?.common_alternatives[0];

    switch (drillType) {
      case 'full_recall':
        return (
          <div className="space-y-3">
            <p className="text-sm text-slate-600">請回想「<strong>{activeFormula.name}</strong>」的完整數學表達式：</p>
            <p className="text-xs text-slate-500">核心概念：{activeFormula.description.core_concept}</p>
            {hintsUsed > 0 && (
              <div className="rounded bg-amber-50 p-2 text-xs text-amber-800">
                提示：左側符號為 <code className="font-mono">{activeFormula.expression.lhs}</code>，包含變數{' '}
                {activeFormula.variables.map((v) => v.symbol).join(', ')}
              </div>
            )}
            {revealed && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-center">
                <KatexMath latex={activeFormula.expression.latex} block />
              </div>
            )}
          </div>
        );

      case 'formula_cloze':
        return (
          <div className="space-y-3">
            <p className="text-sm text-slate-600">請補全「<strong>{activeFormula.name}</strong>」右側表達式：</p>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-center font-mono text-base">
              {activeFormula.expression.lhs} = ______
            </div>
            {revealed && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-center">
                <KatexMath latex={activeFormula.expression.latex} block />
              </div>
            )}
          </div>
        );

      case 'symbol_meaning':
        return (
          <div className="space-y-3">
            <p className="text-sm text-slate-600">
              在「<strong>{activeFormula.name}</strong>」中，符號 <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono font-bold">{firstVar?.symbol}</code> 代表什麼物理量/意義？
            </p>
            {revealed && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-800">
                <strong>{firstVar?.name}</strong>：{firstVar?.meaning}
              </div>
            )}
          </div>
        );

      case 'unit_identification':
        return (
          <div className="space-y-3">
            <p className="text-sm text-slate-600">
              在「<strong>{activeFormula.name}</strong>」中，變數 <code className="font-mono font-bold">{firstVar?.symbol}</code> ({firstVar?.name}) 的標準 SI 單位與量綱為何？
            </p>
            {revealed && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-800">
                SI 單位：<code className="font-mono font-semibold">{firstUnit?.si_unit ?? firstVar?.unit_id}</code> · 量綱：
                <code className="font-mono">{activeFormula.dimensions.lhs_dimension_str}</code>
              </div>
            )}
          </div>
        );

      case 'unit_conversion':
        return (
          <div className="space-y-3">
            {firstUnit && firstAlt ? (
              <>
                <p className="text-sm text-slate-600">
                  單位換算測驗：請將 <code className="font-mono font-semibold">1 {firstAlt.unit}</code> 換算為 SI 單位{' '}
                  <code className="font-mono font-semibold">{firstUnit.si_unit}</code>（僅輸入數值）：
                </p>
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={userInput}
                    onChange={(e) => setUserInput(e.target.value)}
                    placeholder="輸入換算數值..."
                    className="w-48 rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                  <button
                    onClick={handleUnitConversionCheck}
                    className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
                  >
                    檢查單位換算
                  </button>
                </div>
              </>
            ) : (
              <p className="text-sm text-slate-500">此公式目前無替代單位換算設定，請切換其他公式或題型。</p>
            )}
          </div>
        );

      case 'condition_recall':
        return (
          <div className="space-y-3">
            <p className="text-sm text-slate-600">請回想「<strong>{activeFormula.name}</strong>」的適用條件與不適用情況：</p>
            {revealed && (
              <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                <div><strong>適用：</strong>{activeFormula.conditions.applicable.join('；')}</div>
                <div><strong>不適用：</strong>{activeFormula.conditions.not_applicable.join('；')}</div>
              </div>
            )}
          </div>
        );

      default:
        return (
          <div className="space-y-3">
            <p className="text-sm text-slate-600">
              [{currentMode.label}] 請針對「<strong>{activeFormula.name}</strong>」進行自我測驗：
            </p>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-center">
              <KatexMath latex={activeFormula.expression.latex} block />
            </div>
            {revealed && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 space-y-1">
                <div><strong>核心意義：</strong>{activeFormula.description.plain_meaning}</div>
                {activeFormula.transformations && activeFormula.transformations.length > 0 && (
                  <div><strong>變形：</strong>{activeFormula.transformations.map((t) => t.latex).join(' , ')}</div>
                )}
                {activeFormula.derivations && activeFormula.derivations.length > 0 && (
                  <div><strong>推導起點：</strong>{activeFormula.derivations[0].starting_point}</div>
                )}
              </div>
            )}
          </div>
        );
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">記憶訓練 Memory Center</h1>
        <p className="mt-1 text-sm text-slate-600">
          採用改良版 SM-2 間隔複習演算法，獨立排程公式記憶、符號、單位換算、適用條件與推導能力。
        </p>
      </div>

      {/* Mode & Formula Selector */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <select
          value={drillType}
          onChange={(e) => {
            setDrillType(e.target.value as DrillType);
            resetQuestion();
          }}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          {DRILL_MODES.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label} ({m.ability})
            </option>
          ))}
        </select>

        <select
          value={activeFormula?.formula_id || ''}
          onChange={(e) => {
            setSelectedFormulaId(e.target.value);
            resetQuestion();
          }}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          {formulas.map((f) => (
            <option key={f.formula_id} value={f.formula_id}>
              {f.name} ({f.formula_id})
            </option>
          ))}
        </select>
      </div>

      {/* Training Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between text-xs text-slate-500">
          <span>目標能力：<strong className="text-slate-800">{currentMode.ability}</strong></span>
          <span>已用提示：{hintsUsed} 次</span>
        </div>

        {renderPromptBody()}

        {drillType !== 'unit_conversion' && (
          <div className="mt-5">
            <textarea
              value={userInput}
              onChange={(e) => setUserInput(e.target.value)}
              rows={2}
              placeholder="在此寫下您的作答或思考筆記（選填）..."
              className="w-full rounded-lg border border-slate-300 p-2.5 text-sm focus:border-slate-500 focus:outline-none"
            />
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setHintsUsed((h) => h + 1)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <HelpCircle className="h-4 w-4" />
              顯示提示
            </button>
            {!revealed && (
              <button
                onClick={() => setRevealed(true)}
                className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
              >
                顯示標準答案
              </button>
            )}
          </div>

          {revealed && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => submitResult(true, 'easy')}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> 簡單 / 熟練
              </button>
              <button
                onClick={() => submitResult(true, 'hard')}
                className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700"
              >
                答對但吃力
              </button>
              <button
                onClick={() =>
                  submitResult(
                    false,
                    'forgot',
                    currentMode.ability === 'UNIT' ? 'unit_error' : 'memory_lapse'
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700"
              >
                <XCircle className="h-3.5 w-3.5" /> 答錯 / 忘記
              </button>
              <button
                onClick={resetQuestion}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
              >
                <RotateCw className="h-3.5 w-3.5" /> 再練一次
              </button>
            </div>
          )}
        </div>

        {feedbackMsg && (
          <div className="mt-4 rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs text-sky-900">
            {feedbackMsg}
          </div>
        )}
      </div>
    </div>
  );
};
