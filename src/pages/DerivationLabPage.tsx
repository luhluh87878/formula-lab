import React, { useMemo, useState } from 'react';
import { Eye, EyeOff, CheckCircle2, AlertTriangle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EmptyKnowledgeState } from '../components/EmptyKnowledgeState';
import { KatexMath } from '../components/KatexMath';
import { ErrorType } from '../types/formula';
import { getBacktrackRecommendation } from '../engines/spacedRepetitionEngine';

export const DerivationLabPage: React.FC = () => {
  const { formulas, recordPracticeAnswer } = useApp();

  const derivableFormulas = useMemo(
    () => formulas.filter((f) => f.derivations && f.derivations.length > 0),
    [formulas]
  );

  const [selectedId, setSelectedId] = useState('');
  const [hideSteps, setHideSteps] = useState(true);
  const [revealedSteps, setRevealedSteps] = useState<Set<number>>(new Set());
  const [userStepInput, setUserStepInput] = useState('');
  const [selectedErrorType, setSelectedErrorType] = useState<ErrorType>('derivation_error');
  const [resultMsg, setResultMsg] = useState<string | null>(null);

  const activeFormula =
    derivableFormulas.find((f) => f.formula_id === selectedId) ?? derivableFormulas[0];
  const activeDerivation = activeFormula?.derivations?.[0];

  if (formulas.length === 0) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">公式推導實驗室 Derivation Lab</h1>
        <EmptyKnowledgeState />
      </div>
    );
  }

  if (derivableFormulas.length === 0) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">公式推導實驗室 Derivation Lab</h1>
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          目前已匯入的公式尚未包含 <code className="font-mono">derivations</code> 推導步驟資料。請透過 AI 匯入中心補充推導步驟後再進行訓練。
        </div>
      </div>
    );
  }

  const toggleStep = (idx: number) => {
    setRevealedSteps((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const handleRecord = async (isCorrect: boolean) => {
    if (!activeFormula) return;
    await recordPracticeAnswer({
      formulaId: activeFormula.formula_id,
      module: 'derivation',
      drillType: 'derivation_recall',
      abilityTargeted: 'DERIVATION',
      isCorrect,
      usedHints: revealedSteps.size,
      selfDifficulty: isCorrect ? 'medium' : 'forgot',
      errorType: isCorrect ? undefined : selectedErrorType,
    });
    if (isCorrect) {
      setResultMsg('推導能力已記錄並更新進度！');
    } else {
      const rec = getBacktrackRecommendation(selectedErrorType);
      setResultMsg(`已記錄錯誤 (${rec.label})：${rec.actionHint}`);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">公式推導實驗室 Derivation Lab</h1>
        <p className="mt-1 text-sm text-slate-600">
          透過隱藏步驟、辨識數學操作與物理定律，理解公式的真正來源與成立條件。
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <select
          value={activeFormula?.formula_id || ''}
          onChange={(e) => {
            setSelectedId(e.target.value);
            setRevealedSteps(new Set());
            setResultMsg(null);
          }}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          {derivableFormulas.map((f) => (
            <option key={f.formula_id} value={f.formula_id}>
              {f.name}
            </option>
          ))}
        </select>

        <button
          onClick={() => setHideSteps(!hideSteps)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          {hideSteps ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
          {hideSteps ? '切換為完整推導檢視' : '切換為遮蔽訓練模式'}
        </button>
      </div>

      {activeFormula && activeDerivation && (
        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="border-b border-slate-100 pb-4">
            <div className="text-xs font-medium text-slate-500">推導目標公式</div>
            <h2 className="mt-1 text-lg font-bold text-slate-900">{activeFormula.name}</h2>
            <div className="mt-2 rounded-lg bg-slate-50 p-3 text-center">
              <KatexMath latex={activeFormula.expression.latex} block />
            </div>
            <div className="mt-3 grid gap-2 text-xs text-slate-600 sm:grid-cols-2">
              <div><strong>推導起點：</strong>{activeDerivation.starting_point}</div>
              <div><strong>使用定律：</strong>{activeDerivation.laws_used.join('、')}</div>
            </div>
          </div>

          <div className="space-y-3">
            {activeDerivation.steps.map((step) => {
              const isVisible = !hideSteps || revealedSteps.has(step.step_index);
              return (
                <div key={step.step_index} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800">步驟 {step.step_index}</span>
                    {hideSteps && (
                      <button
                        onClick={() => toggleStep(step.step_index)}
                        className="font-medium text-slate-700 underline"
                      >
                        {isVisible ? '隱藏此步驟' : '顯示此步驟'}
                      </button>
                    )}
                  </div>
                  <div className="mt-2 text-xs text-slate-600">
                    <strong>數學操作：</strong>{step.math_operation} ·{' '}
                    <strong>成立條件/原理：</strong>{step.principle_or_condition}
                  </div>
                  {isVisible ? (
                    <div className="mt-3 rounded-lg bg-slate-50 p-3 text-center">
                      <KatexMath latex={step.latex} block />
                    </div>
                  ) : (
                    <div className="mt-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3 text-center text-xs text-slate-400">
                      （已遮蔽推導式，請先自行推演後點擊顯示確認）
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="space-y-3 border-t border-slate-100 pt-4">
            <textarea
              value={userStepInput}
              onChange={(e) => setUserStepInput(e.target.value)}
              rows={2}
              placeholder="在此記錄您的自行推導草稿..."
              className="w-full rounded-lg border border-slate-300 p-2.5 font-mono text-xs"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-600">若推導卡關，錯誤來源為：</span>
                <select
                  value={selectedErrorType}
                  onChange={(e) => setSelectedErrorType(e.target.value as ErrorType)}
                  className="rounded border border-slate-300 px-2 py-1"
                >
                  <option value="algebra_error">數學變形 / 代數運算錯誤</option>
                  <option value="law_misunderstood">物理定律理解錯誤</option>
                  <option value="condition_ignored">適用條件忽略</option>
                  <option value="unit_error">單位錯誤</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleRecord(true)}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-4 w-4" /> 成功完成推導
                </button>
                <button
                  onClick={() => handleRecord(false)}
                  className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-rose-700"
                >
                  <AlertTriangle className="h-4 w-4" /> 記錄推導錯誤並回溯
                </button>
              </div>
            </div>
            {resultMsg && (
              <div className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900">
                {resultMsg}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
