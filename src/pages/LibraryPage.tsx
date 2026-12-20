import React, { useMemo, useState } from 'react';
import {
  Search,
  Star,
  GitCompare,
  Trash2,
  StickyNote,
  Calculator,
  CheckCircle2,
  AlertCircle,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EmptyKnowledgeState } from '../components/EmptyKnowledgeState';
import { KatexMath } from '../components/KatexMath';
import { FormulaEntry, RELATION_META, SUBJECT_META, SubjectId } from '../types/formula';
import { convertUnitValue } from '../engines/dimensionalEngine';
import { tracePrerequisitesBackward } from '../engines/knowledgeGraphEngine';

export const LibraryPage: React.FC = () => {
  const {
    formulas,
    concepts,
    progressMap,
    notesMap,
    favoritesSet,
    saveNote,
    toggleFavorite,
    deleteFormula,
  } = useApp();

  const [query, setQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<SubjectId | 'all'>('all');
  const [gradeFilter, setGradeFilter] = useState<string>('all');
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  const [selectedFormula, setSelectedFormula] = useState<FormulaEntry | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);

  // Unit converter state inside detail modal
  const [convValue, setConvValue] = useState('1');
  const [convUnitIdx, setConvUnitIdx] = useState(0);
  const [convFrom, setConvFrom] = useState('');
  const [convTo, setConvTo] = useState('');

  // Personal note draft
  const [noteDraft, setNoteDraft] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return formulas.filter((f) => {
      if (subjectFilter !== 'all' && f.subject !== subjectFilter) return false;
      if (gradeFilter !== 'all' && f.grade !== gradeFilter) return false;
      if (onlyFavorites && !favoritesSet.has(f.formula_id)) return false;
      if (!q) return true;
      const inBasic =
        f.name.toLowerCase().includes(q) ||
        f.formula_id.toLowerCase().includes(q) ||
        f.chapter.toLowerCase().includes(q) ||
        f.description.core_concept.toLowerCase().includes(q) ||
        f.expression.latex.toLowerCase().includes(q);
      const inVars = f.variables.some(
        (v) => v.symbol.toLowerCase().includes(q) || v.name.toLowerCase().includes(q)
      );
      const inUnits = f.units.some(
        (u) =>
          u.symbol.toLowerCase().includes(q) ||
          u.si_unit.toLowerCase().includes(q) ||
          u.common_alternatives.some((a) => a.unit.toLowerCase().includes(q))
      );
      const inTags = (f.tags ?? []).some((t) => t.toLowerCase().includes(q));
      return inBasic || inVars || inUnits || inTags;
    });
  }, [formulas, query, subjectFilter, gradeFilter, onlyFavorites, favoritesSet]);

  const openDetail = (f: FormulaEntry) => {
    setSelectedFormula(f);
    setNoteDraft(notesMap.get(f.formula_id)?.content ?? '');
    setConvUnitIdx(0);
    if (f.units.length > 0) {
      setConvFrom(f.units[0].common_alternatives[0]?.unit || f.units[0].si_unit);
      setConvTo(f.units[0].si_unit);
    }
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 2 ? [...prev, id] : [prev[1], id]
    );
  };

  const compareFormulas = useMemo(
    () => compareIds.map((id) => formulas.find((f) => f.formula_id === id)).filter((f): f is FormulaEntry => Boolean(f)),
    [compareIds, formulas]
  );

  if (formulas.length === 0) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">公式資料庫 Formula Library</h1>
        <EmptyKnowledgeState />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">公式資料庫 Formula Library</h1>
          <p className="mt-1 text-sm text-slate-600">
            支援依公式、變數符號、概念、單位、年級與標籤檢索，並整合單位量綱與先備知識追蹤。
          </p>
        </div>
        {compareIds.length === 2 && (
          <button
            onClick={() => setShowCompareModal(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
          >
            <GitCompare className="h-4 w-4" />
            比較已選公式 (2)
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative sm:col-span-2">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜尋公式名稱、變數 (如 ρ, v_0)、單位 (g/cm³) 或標籤..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-slate-500 focus:outline-none"
          />
        </div>

        <select
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value as SubjectId | 'all')}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="all">所有科目</option>
          {(Object.keys(SUBJECT_META) as SubjectId[]).map((sub) => (
            <option key={sub} value={sub}>
              {SUBJECT_META[sub].label}
            </option>
          ))}
        </select>

        <select
          value={gradeFilter}
          onChange={(e) => setGradeFilter(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="all">所有年級</option>
          <option value="G10">高一 (G10)</option>
          <option value="G11">高二 (G11)</option>
          <option value="G12">高三 (G12)</option>
          <option value="GSAT_ALL">學測總複習</option>
        </select>

        <button
          onClick={() => setOnlyFavorites(!onlyFavorites)}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium transition ${
            onlyFavorites
              ? 'border-amber-300 bg-amber-50 text-amber-800'
              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Star className={`h-4 w-4 ${onlyFavorites ? 'fill-amber-500 text-amber-500' : ''}`} />
          僅顯示收藏
        </button>
      </div>

      {/* Formula Cards Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {filtered.map((f) => {
          const prog = progressMap.get(f.formula_id);
          const isFav = favoritesSet.has(f.formula_id);
          const isCmp = compareIds.includes(f.formula_id);

          return (
            <div
              key={f.formula_id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`rounded border px-2 py-0.5 text-[11px] font-medium ${SUBJECT_META[f.subject].badge}`}>
                      {SUBJECT_META[f.subject].label}
                    </span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                      {f.grade} · {f.chapter}
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-medium ${
                        f.verification.status === 'expert_verified'
                          ? 'bg-emerald-100 text-emerald-800'
                          : f.verification.status === 'machine_checked'
                            ? 'bg-sky-100 text-sky-800'
                            : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {f.verification.status}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => toggleCompare(f.formula_id)}
                      title="加入比較"
                      className={`rounded p-1.5 text-xs ${
                        isCmp ? 'bg-slate-900 text-white' : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
                      }`}
                    >
                      <GitCompare className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => toggleFavorite(f.formula_id)}
                      title="收藏"
                      className="rounded p-1.5 text-slate-400 hover:bg-slate-100"
                    >
                      <Star className={`h-4 w-4 ${isFav ? 'fill-amber-400 text-amber-500' : ''}`} />
                    </button>
                  </div>
                </div>

                <h3 className="mt-3 text-lg font-semibold text-slate-900">{f.name}</h3>
                <div className="mt-3 rounded-lg border border-slate-100 bg-slate-50 px-4 py-3 text-center text-lg">
                  <KatexMath latex={f.expression.latex} block />
                </div>
                <p className="mt-3 text-sm text-slate-600">{f.description.plain_meaning}</p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {f.variables.map((v) => (
                    <span key={v.symbol} className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700">
                      {v.symbol}: {v.name}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                <div>
                  量綱：<span className="font-mono">{f.dimensions.lhs_dimension_str}</span> ·{' '}
                  {prog ? `已練習 ${prog.attempts_count} 次` : '尚未測驗'}
                </div>
                <button
                  onClick={() => openDetail(f)}
                  className="font-medium text-slate-900 hover:underline"
                >
                  查看完整解析 →
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Formula Detail Modal */}
      {selectedFormula && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className={`rounded border px-2 py-0.5 text-xs font-medium ${SUBJECT_META[selectedFormula.subject].badge}`}>
                    {SUBJECT_META[selectedFormula.subject].label}
                  </span>
                  <span className="font-mono text-xs text-slate-500">{selectedFormula.formula_id}</span>
                </div>
                <h2 className="mt-1.5 text-xl font-bold text-slate-900">{selectedFormula.name}</h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    deleteFormula(selectedFormula.formula_id);
                    setSelectedFormula(null);
                  }}
                  title="刪除此公式"
                  className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setSelectedFormula(null)}
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="mt-5 space-y-6">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-center text-xl">
                <KatexMath latex={selectedFormula.expression.latex} block />
                <div className="mt-2 text-sm text-slate-600">{selectedFormula.description.core_concept}</div>
              </div>

              {/* Variables & Dimensions */}
              <div>
                <h3 className="text-sm font-semibold text-slate-900">變數、單位與量綱定義</h3>
                <div className="mt-2 overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600">
                      <tr>
                        <th className="px-3 py-2">符號</th>
                        <th className="px-3 py-2">物理量 / 意義</th>
                        <th className="px-3 py-2">單位 ID</th>
                        <th className="px-3 py-2">限制 / 方向</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedFormula.variables.map((v) => (
                        <tr key={v.symbol}>
                          <td className="px-3 py-2 font-mono font-semibold text-slate-900">{v.symbol}</td>
                          <td className="px-3 py-2">
                            <div className="font-medium text-slate-800">{v.name}</div>
                            <div className="text-slate-500">{v.meaning}</div>
                            {v.calculation_method && (
                              <div className="mt-1 rounded bg-sky-50 px-1.5 py-0.5 font-mono text-[11px] text-sky-800">
                                計算方式：{v.calculation_method}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2 font-mono text-slate-700">
                            {v.unit_id}
                            {v.dimension.is_dimensionless && ' (無量綱)'}
                          </td>
                          <td className="px-3 py-2 text-slate-600">
                            {[v.constraints, v.sign_direction_meaning].filter(Boolean).join('；') || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Interactive Unit Converter */}
              {selectedFormula.units.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <Calculator className="h-4 w-4" />
                    即時單位換算工具
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                    <select
                      value={convUnitIdx}
                      onChange={(e) => {
                        const idx = Number(e.target.value);
                        setConvUnitIdx(idx);
                        const u = selectedFormula.units[idx];
                        setConvFrom(u.common_alternatives[0]?.unit || u.si_unit);
                        setConvTo(u.si_unit);
                      }}
                      className="rounded border border-slate-300 bg-white px-2.5 py-1.5"
                    >
                      {selectedFormula.units.map((u, i) => (
                        <option key={u.unit_id} value={i}>
                          {u.unit_id} (SI: {u.si_unit})
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      value={convValue}
                      onChange={(e) => setConvValue(e.target.value)}
                      className="w-24 rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono"
                    />
                    {(() => {
                      const u = selectedFormula.units[convUnitIdx];
                      if (!u) return null;
                      const options = [u.si_unit, ...u.common_alternatives.map((a) => a.unit)];
                      const res = convertUnitValue(Number(convValue) || 0, convFrom || u.si_unit, convTo || u.si_unit, u);
                      return (
                        <>
                          <select
                            value={convFrom}
                            onChange={(e) => setConvFrom(e.target.value)}
                            className="rounded border border-slate-300 bg-white px-2.5 py-1.5"
                          >
                            {options.map((opt) => (
                              <option key={opt} value={opt}>{opt}</option>
                            ))}
                          </select>
                          <span>→</span>
                          <select
                            value={convTo}
                            onChange={(e) => setConvTo(e.target.value)}
                            className="rounded border border-slate-300 bg-white px-2.5 py-1.5"
                          >
                            {options.map((opt) => (
                              <option key={opt} value={opt}>{opt}</option>
                            ))}
                          </select>
                          <span className="rounded bg-slate-900 px-2.5 py-1.5 font-mono font-semibold text-white">
                            {res.ok ? `${res.result} ${convTo}` : res.error}
                          </span>
                        </>
                      );
                    })()}
                  </div>
                </div>
              )}

              {/* Applicable / Not Applicable Conditions */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-900">
                    <CheckCircle2 className="h-4 w-4" /> 適用條件
                  </div>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-emerald-800">
                    {selectedFormula.conditions.applicable.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-900">
                    <AlertCircle className="h-4 w-4" /> 不適用情況
                  </div>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-rose-800">
                    {selectedFormula.conditions.not_applicable.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Prerequisites & Relations */}
              <div>
                <h3 className="text-sm font-semibold text-slate-900">先備知識路徑與知識關係</h3>
                <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                  <span className="font-medium text-slate-700">建議學習順序：</span>
                  {tracePrerequisitesBackward(selectedFormula.formula_id, formulas, concepts)
                    .orderedPath.map((n) => n.name)
                    .join(' → ')}
                </div>
                {selectedFormula.relations.length > 0 && (
                  <div className="mt-2 space-y-2">
                    {selectedFormula.relations.map((r) => (
                      <div key={r.relation_id} className="rounded-lg border border-slate-200 px-3 py-2 text-xs">
                        <span className="font-semibold text-slate-800">
                          [{RELATION_META[r.relation_type]?.label ?? r.relation_type}]
                        </span>{' '}
                        <span className="font-mono text-slate-600">{r.target_id}</span>
                        <div className="mt-1 text-slate-600">{r.relation_description}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Personal Notes */}
              <div>
                <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                  <StickyNote className="h-4 w-4" /> 個人筆記
                </div>
                <textarea
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  rows={3}
                  placeholder="寫下您對這個公式的理解、考題提醒或易錯點..."
                  className="mt-2 w-full rounded-lg border border-slate-300 p-2.5 text-sm focus:border-slate-500 focus:outline-none"
                />
                <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                  <span>來源：{selectedFormula.source_reference} (v{selectedFormula.version})</span>
                  <button
                    onClick={() => saveNote(selectedFormula.formula_id, noteDraft)}
                    className="rounded-lg bg-slate-900 px-3 py-1.5 font-medium text-white hover:bg-slate-800"
                  >
                    儲存筆記
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Compare Modal */}
      {showCompareModal && compareFormulas.length === 2 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="text-lg font-bold text-slate-900">公式並列比較</h2>
              <button onClick={() => setShowCompareModal(false)} className="rounded p-1 text-slate-500 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {compareFormulas.map((f) => (
                <div key={f.formula_id} className="space-y-3 rounded-xl border border-slate-200 p-4">
                  <h3 className="font-semibold text-slate-900">{f.name}</h3>
                  <div className="rounded bg-slate-50 p-3 text-center">
                    <KatexMath latex={f.expression.latex} block />
                  </div>
                  <div className="text-xs text-slate-600">
                    <strong>量綱：</strong><span className="font-mono">{f.dimensions.lhs_dimension_str}</span>
                  </div>
                  <div className="text-xs text-slate-600">
                    <strong>核心意義：</strong>{f.description.plain_meaning}
                  </div>
                  <div className="text-xs text-slate-600">
                    <strong>適用條件：</strong>{f.conditions.applicable.join('；')}
                  </div>
                  <div className="text-xs text-slate-600">
                    <strong>不適用情況：</strong>{f.conditions.not_applicable.join('；')}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
