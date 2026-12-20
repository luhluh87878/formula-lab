import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, AlertTriangle, CheckCircle2, Clock, BookOpen, Brain, UploadCloud } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EmptyKnowledgeState } from '../components/EmptyKnowledgeState';
import { computeRecommendedLearningQueue } from '../engines/knowledgeGraphEngine';
import { SUBJECT_META, SubjectId } from '../types/formula';
import { KatexMath } from '../components/KatexMath';

const ABILITY_LABELS: Array<{ key: 'memory' | 'understanding' | 'derivation' | 'relation' | 'application' | 'unit_mastery'; label: string }> = [
  { key: 'memory', label: 'MEMORY 公式記憶' },
  { key: 'understanding', label: 'UNDERSTANDING 公式理解' },
  { key: 'derivation', label: 'DERIVATION 公式推導' },
  { key: 'relation', label: 'RELATION 知識關聯' },
  { key: 'application', label: 'APPLICATION 實際應用' },
  { key: 'unit_mastery', label: 'UNIT 單位與量綱' },
];

export const DashboardPage: React.FC = () => {
  const { formulas, concepts, progressMap, schedules, answerRecords } = useApp();

  const nowIso = new Date().toISOString();

  const dueSchedules = useMemo(
    () => schedules.filter((s) => s.next_review_at <= nowIso),
    [schedules, nowIso]
  );

  const learningQueue = useMemo(
    () => computeRecommendedLearningQueue(formulas, concepts, progressMap),
    [formulas, concepts, progressMap]
  );

  const weakFormulas = useMemo(() => {
    return formulas.filter((f) => {
      const p = progressMap.get(f.formula_id);
      if (!p) return false;
      const vals = [p.memory, p.understanding, p.derivation, p.relation, p.application, p.unit_mastery].filter(
        (v): v is number => v !== null
      );
      if (vals.length === 0) return false;
      const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
      return avg < 60;
    });
  }, [formulas, progressMap]);

  const abilityAverages = useMemo(() => {
    const progresses = Array.from(progressMap.values());
    return ABILITY_LABELS.map((item) => {
      const vals = progresses
        .map((p) => p[item.key])
        .filter((v): v is number => v !== null && v !== undefined);
      return {
        ...item,
        score: vals.length > 0 ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null,
      };
    });
  }, [progressMap]);

  const recentErrors = useMemo(
    () => answerRecords.filter((r) => !r.is_correct).slice(0, 5),
    [answerRecords]
  );

  const subjectStats = useMemo(() => {
    return (Object.keys(SUBJECT_META) as SubjectId[]).map((sub) => {
      const list = formulas.filter((f) => f.subject === sub);
      const practiced = list.filter((f) => (progressMap.get(f.formula_id)?.attempts_count ?? 0) > 0).length;
      return {
        subject: sub,
        ...SUBJECT_META[sub],
        total: list.length,
        practiced,
      };
    });
  }, [formulas, progressMap]);

  if (formulas.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">學習首頁 Dashboard</h1>
          <p className="mt-1 text-sm text-slate-600">
            以先備知識依賴與實際作答表現為核心的個人化學習行動中心。
          </p>
        </div>
        <EmptyKnowledgeState />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">學習首頁 Dashboard</h1>
          <p className="mt-1 text-sm text-slate-600">
            優先顯示今日應採取的學習行動與尚未掌握的先備知識。
          </p>
        </div>
        <Link
          to="/import"
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
        >
          <UploadCloud className="h-4 w-4" />
          匯入更多 AI 公式
        </Link>
      </div>

      {/* Action-First Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>今日到期複習</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{dueSchedules.length} 項</div>
          <Link to="/memory" className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-950">
            前往記憶訓練 <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>可立即學習新公式</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{learningQueue.readyToLearn.length} 條</div>
          <div className="mt-3 text-xs text-slate-500">已滿足所有先備知識條件</div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>先備知識缺口阻擋</span>
            <AlertTriangle className="h-4 w-4 text-rose-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {learningQueue.blockedByPrerequisites.length} 條
          </div>
          <Link to="/graph" className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-950">
            檢視知識依賴路徑 <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>記憶較弱公式</span>
            <Brain className="h-4 w-4 text-slate-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{weakFormulas.length} 條</div>
          <div className="mt-3 text-xs text-slate-500">綜合掌握度低於 60%</div>
        </div>
      </div>

      {/* Recommended Next Actions + Blocked Prerequisites */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">建議優先學習（依知識依賴排序）</h2>
          {learningQueue.readyToLearn.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">目前可立即學習的新公式皆已開始練習。</p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {learningQueue.readyToLearn.slice(0, 5).map((f) => (
                <li
                  key={f.formula_id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${SUBJECT_META[f.subject].badge}`}>
                        {SUBJECT_META[f.subject].label}
                      </span>
                      <span className="truncate text-sm font-medium text-slate-900">{f.name}</span>
                    </div>
                    <div className="mt-1 text-xs text-slate-600">
                      <KatexMath latex={f.expression.latex} />
                    </div>
                  </div>
                  <Link
                    to={`/memory?formula=${encodeURIComponent(f.formula_id)}`}
                    className="shrink-0 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                  >
                    開始學習
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">五大能力與單位能力（獨立評估）</h2>
          <p className="mt-0.5 text-xs text-slate-500">尚未測驗之能力顯示為「尚未評估」，絕不計為零分。</p>
          <div className="mt-4 space-y-3">
            {abilityAverages.map((ab) => (
              <div key={ab.key}>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700">{ab.label}</span>
                  <span className="font-mono text-slate-600">
                    {ab.score === null ? '尚未評估' : `${ab.score}%`}
                  </span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-slate-800 transition-all"
                    style={{ width: `${ab.score ?? 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Subject Progress & Recent Mistakes */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">各科學習進度</h2>
          <div className="mt-4 space-y-3">
            {subjectStats.map((s) => (
              <div key={s.subject} className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-sm">
                <div className="flex items-center gap-2">
                  <span className={`rounded border px-2 py-0.5 text-xs font-medium ${s.badge}`}>
                    {s.label}
                  </span>
                </div>
                <div className="text-xs text-slate-600">
                  已練習 <span className="font-semibold text-slate-900">{s.practiced}</span> / {s.total} 條
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">最近錯誤類型紀錄</h2>
          {recentErrors.length === 0 ? (
            <div className="mt-4 flex items-center gap-2 text-sm text-slate-500">
              <BookOpen className="h-4 w-4" />
              尚無錯誤作答紀錄。
            </div>
          ) : (
            <ul className="mt-3 space-y-2">
              {recentErrors.map((err) => {
                const f = formulas.find((x) => x.formula_id === err.formula_id);
                return (
                  <li key={err.record_id} className="rounded-lg border border-rose-100 bg-rose-50/50 px-3 py-2 text-xs">
                    <div className="flex items-center justify-between font-medium text-rose-900">
                      <span>{f?.name ?? err.formula_id}</span>
                      <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px]">
                        {err.error_type || '未分類錯誤'}
                      </span>
                    </div>
                    {err.unit_error_detail && (
                      <div className="mt-1 text-rose-700">{err.unit_error_detail}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
