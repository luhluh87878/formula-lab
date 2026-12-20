import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, AlertTriangle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EmptyKnowledgeState } from '../components/EmptyKnowledgeState';
import { KatexMath } from '../components/KatexMath';
import { ErrorType } from '../types/formula';
import { getBacktrackRecommendation } from '../engines/spacedRepetitionEngine';

export const ApplicationLabPage: React.FC = () => {
  const { formulas, recordPracticeAnswer } = useApp();

  const formulasWithExamples = useMemo(
    () => formulas.filter((f) => f.examples && f.examples.length > 0),
    [formulas]
  );

  const [caseIdx, setCaseIdx] = useState(0);
  const [selectedFormulaId, setSelectedFormulaId] = useState('');
  const [diagnosedError, setDiagnosedError] = useState<ErrorType>('formula_confusion');
  const [submittedResult, setSubmittedResult] = useState<{
    correct: boolean;
    message: string;
    backtrackTarget?: string;
  } | null>(null);

  if (formulas.length === 0) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">實際應用訓練 Application Lab</h1>
        <EmptyKnowledgeState />
      </div>
    );
  }

  if (formulasWithExamples.length === 0) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">實際應用訓練 Application Lab</h1>
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          目前已匯入的公式尚未包含 <code className="font-mono">examples</code> 應用情境題組。
        </div>
      </div>
    );
  }

  const targetFormula = formulasWithExamples[caseIdx % formulasWithExamples.length];
  const activeExample = targetFormula.examples![0];

  const handleSubmitChoice = async () => {
    const isCorrect = selectedFormulaId === targetFormula.formula_id;
    await recordPracticeAnswer({
      formulaId: targetFormula.formula_id,
      module: 'application',
      drillType: 'application_judgment',
      abilityTargeted: 'APPLICATION',
      isCorrect,
      usedHints: 0,
      selfDifficulty: isCorrect ? 'medium' : 'forgot',
      errorType: isCorrect ? undefined : diagnosedError,
    });

    if (isCorrect) {
      setSubmittedResult({
        correct: true,
        message: '公式選擇正確！系統已更新您的 APPLICATION 能力評估。',
      });
    } else {
      const rec = getBacktrackRecommendation(diagnosedError);
      setSubmittedResult({
        correct: false,
        message: `判斷有誤（${rec.label}）：正確應使用「${targetFormula.name}」。${rec.actionHint}`,
        backtrackTarget: rec.targetModule === 'derivation' ? '/derivation' : rec.targetModule === 'graph' ? '/graph' : '/memory',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">實際應用訓練 Application Lab</h1>
          <p className="mt-1 text-sm text-slate-600">
            重點在於判斷「何時該使用哪個公式」、辨識題目條件與單位陷阱，並針對錯誤類型回溯知識節點。
          </p>
        </div>
        <button
          onClick={() => {
            setCaseIdx((i) => i + 1);
            setSelectedFormulaId('');
            setSubmittedResult(null);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          切換下一情境
        </button>
      </div>

      <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div>
          <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
            情境辨識與公式選擇
          </span>
          <p className="mt-3 text-base font-medium leading-relaxed text-slate-900">
            {activeExample.scenario}
          </p>
          <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-600">
            <span className="font-semibold">已知物理量：</span>
            {activeExample.given_quantities.map((g, i) => (
              <span key={i} className="rounded bg-slate-100 px-2 py-0.5 font-mono">{g}</span>
            ))}
            <span className="ml-2 font-semibold">目標求解：</span>
            <span className="rounded bg-sky-50 px-2 py-0.5 font-mono text-sky-900">{activeExample.target_quantity}</span>
          </div>
        </div>

        <div className="space-y-2 border-t border-slate-100 pt-4">
          <div className="text-xs font-semibold text-slate-700">請選擇最適合解決此情境的核心公式：</div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {formulas.map((f) => (
              <button
                key={f.formula_id}
                onClick={() => setSelectedFormulaId(f.formula_id)}
                className={`rounded-xl border p-3 text-left transition ${
                  selectedFormulaId === f.formula_id
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="text-sm font-medium">{f.name}</div>
                <div className="mt-1 text-xs opacity-80">
                  <KatexMath latex={f.expression.latex} />
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-600">若不確定或判斷錯誤，原因偏向：</span>
            <select
              value={diagnosedError}
              onChange={(e) => setDiagnosedError(e.target.value as ErrorType)}
              className="rounded border border-slate-300 px-2 py-1"
            >
              <option value="formula_confusion">選錯公式 / 公式混淆</option>
              <option value="condition_ignored">不知道適用條件</option>
              <option value="unit_error">題目單位未換算 / 不一致</option>
              <option value="quantity_unidentified">無法辨識物理量</option>
            </select>
          </div>
          <button
            onClick={handleSubmitChoice}
            disabled={!selectedFormulaId}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-40"
          >
            提交應用判斷
          </button>
        </div>

        {submittedResult && (
          <div
            className={`space-y-2 rounded-xl border p-4 text-xs ${
              submittedResult.correct
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-rose-200 bg-rose-50 text-rose-900'
            }`}
          >
            <div className="flex items-center gap-2 font-semibold">
              {submittedResult.correct ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <AlertTriangle className="h-4 w-4" />
              )}
              {submittedResult.message}
            </div>
            <div className="pt-1">
              <strong>標準解題流程：</strong>
              <ol className="mt-1 list-decimal space-y-1 pl-4">
                {activeExample.solution_steps.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ol>
            </div>
            {submittedResult.backtrackTarget && (
              <div className="pt-2">
                <Link
                  to={submittedResult.backtrackTarget}
                  className="inline-block rounded bg-rose-900 px-3 py-1 text-white hover:bg-rose-800"
                >
                  前往回溯補強 →
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
