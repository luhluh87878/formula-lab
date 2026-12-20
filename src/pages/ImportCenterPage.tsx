import React, { useMemo, useState } from 'react';
import { Copy, Check, Upload, ShieldCheck, AlertTriangle, XCircle, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { generateExternalAIPrompt } from '../schemas/formulaSchema';
import { ImportValidationReport, validateImportPayload } from '../engines/importValidator';
import { KatexMath } from '../components/KatexMath';

export const ImportCenterPage: React.FC = () => {
  const { formulas, concepts, importKnowledgeBundle, user } = useApp();

  const [targetScope, setTargetScope] = useState('108課綱 高中物理 運動學與牛頓力學');
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [rawJson, setRawJson] = useState('');
  const [report, setReport] = useState<ImportValidationReport | null>(null);
  const [overwriteIds, setOverwriteIds] = useState<Set<string>>(new Set());
  const [excludedIds, setExcludedIds] = useState<Set<string>>(new Set());
  const [importSuccess, setImportSuccess] = useState<string | null>(null);

  const promptText = useMemo(
    () => generateExternalAIPrompt(targetScope, formulas, concepts),
    [targetScope, formulas, concepts]
  );

  const handleCopyPrompt = async () => {
    await navigator.clipboard.writeText(promptText);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2000);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawJson(reader.result);
        setReport(null);
        setImportSuccess(null);
      }
    };
    reader.readAsText(file);
  };

  const handleValidate = () => {
    setImportSuccess(null);
    const res = validateImportPayload(rawJson, formulas, concepts);
    setReport(res);
    setOverwriteIds(new Set());
    setExcludedIds(new Set());
  };

  const handleConfirmImport = async () => {
    if (!report) return;
    const acceptedFormulas = report.formulaResults
      .filter((r) => !excludedIds.has(r.formula.formula_id) && r.errors.length === 0)
      .map((r) => r.formula);

    if (acceptedFormulas.length === 0 && report.concepts.length === 0) return;

    await importKnowledgeBundle(acceptedFormulas, report.concepts, overwriteIds);
    setImportSuccess(
      `已成功匯入 ${acceptedFormulas.length} 條公式與 ${report.concepts.length} 個概念節點${
        user ? '並同步至雲端資料庫' : '（目前為本地階段，登入 Google 後可同步雲端）'
      }。`
    );
    setReport(null);
    setRawJson('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">AI 資料匯入中心 Import Center</h1>
        <p className="mt-1 text-sm text-slate-600">
          所有公式資料由外部 AI 依統一 Schema 產生，經「格式 → 數學 AST → 單位與量綱 → 知識圖譜循環檢查 → 人工預覽確認」後才可寫入。
        </p>
      </div>

      {/* Step 1: Prompt Generator */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-slate-700" />
            <h2 className="text-base font-semibold text-slate-900">步驟 1：產生並複製外部 AI 提示詞</h2>
          </div>
          <button
            onClick={handleCopyPrompt}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
          >
            {copiedPrompt ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
            {copiedPrompt ? '已複製提示詞' : '複製完整提示詞'}
          </button>
        </div>

        <div className="mt-3">
          <label className="block text-xs font-medium text-slate-700">
            指定課程標題 / 章節範圍，或直接貼上課本與筆記內容
          </label>
          <textarea
            rows={2}
            value={targetScope}
            onChange={(e) => setTargetScope(e.target.value)}
            placeholder="例如：108課綱 高二物理 牛頓運動定律與動量守恆（可一次要求產生多條相關公式）"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
          />
          <p className="mt-1 text-[11px] text-slate-500">
            系統會自動將目前資料庫中已知的 {formulas.length + concepts.length} 個節點 ID 注入提示詞的 KNOWN_NODES，確保新舊公式能正確連接。
          </p>
        </div>

        <pre className="mt-3 max-h-56 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-700">
          {promptText}
        </pre>
      </section>

      {/* Step 2: JSON Input */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900">步驟 2：貼上外部 AI 產生的 JSON 或上傳檔案</h2>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
            <Upload className="h-4 w-4" />
            上傳 .json 檔
            <input type="file" accept=".json,application/json" onChange={handleFileUpload} className="hidden" />
          </label>
        </div>

        <textarea
          value={rawJson}
          onChange={(e) => setRawJson(e.target.value)}
          rows={10}
          placeholder='在此貼上 { "concepts": [...], "formulas": [...] } JSON 內容...'
          className="mt-3 w-full rounded-lg border border-slate-300 p-3 font-mono text-xs focus:border-slate-500 focus:outline-none"
        />

        <div className="mt-3 flex justify-end">
          <button
            onClick={handleValidate}
            disabled={!rawJson.trim()}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-40"
          >
            <ShieldCheck className="h-4 w-4" />
            執行 5 階段匯入前驗證
          </button>
        </div>
      </section>

      {importSuccess && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-900">
          {importSuccess}
        </div>
      )}

      {/* Step 3: Validation Report & Preview */}
      {report && (
        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">步驟 3：匯入預覽與人工審核確認</h2>

          {!report.jsonValid && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              JSON 語法錯誤：{report.jsonError}
            </div>
          )}

          {report.schemaErrors.length > 0 && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              <div className="font-semibold">JSON Schema 結構錯誤：</div>
              <ul className="mt-1 list-disc pl-4">
                {report.schemaErrors.slice(0, 8).map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
            </div>
          )}

          {report.concepts.length > 0 && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
              即將匯入 <strong>{report.concepts.length}</strong> 個基礎概念節點：
              {report.concepts.map((c) => c.name).join('、')}
            </div>
          )}

          <div className="space-y-3">
            {report.formulaResults.map((res) => {
              const id = res.formula.formula_id;
              const isExcluded = excludedIds.has(id);
              const isOverwrite = overwriteIds.has(id);

              return (
                <div
                  key={id}
                  className={`rounded-xl border p-4 ${
                    res.errors.length > 0
                      ? 'border-rose-200 bg-rose-50/40'
                      : res.warnings.length > 0
                        ? 'border-amber-200 bg-amber-50/30'
                        : 'border-emerald-200 bg-emerald-50/30'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        {res.errors.length > 0 ? (
                          <XCircle className="h-4 w-4 text-rose-600" />
                        ) : res.warnings.length > 0 ? (
                          <AlertTriangle className="h-4 w-4 text-amber-600" />
                        ) : (
                          <ShieldCheck className="h-4 w-4 text-emerald-600" />
                        )}
                        <span className="font-semibold text-slate-900">{res.formula.name}</span>
                        <span className="font-mono text-xs text-slate-500">{id}</span>
                      </div>
                      <div className="mt-2">
                        <KatexMath latex={res.formula.expression.latex} />
                      </div>
                    </div>

                    <div className="flex items-center gap-2 text-xs">
                      {res.isDuplicate && (
                        <label className="inline-flex items-center gap-1 rounded border border-amber-300 bg-white px-2 py-1">
                          <input
                            type="checkbox"
                            checked={isOverwrite}
                            onChange={(e) => {
                              const next = new Set(overwriteIds);
                              if (e.target.checked) next.add(id);
                              else next.delete(id);
                              setOverwriteIds(next);
                            }}
                          />
                          覆蓋既有公式
                        </label>
                      )}
                      <label className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1">
                        <input
                          type="checkbox"
                          checked={isExcluded}
                          onChange={(e) => {
                            const next = new Set(excludedIds);
                            if (e.target.checked) next.add(id);
                            else next.delete(id);
                            setExcludedIds(next);
                          }}
                        />
                        略過此筆
                      </label>
                    </div>
                  </div>

                  {res.dimReport.applicable && (
                    <div className="mt-2 text-xs text-slate-600">
                      量綱檢查：左側 <code className="font-mono">[{res.dimReport.lhsDim}]</code> vs 右側{' '}
                      <code className="font-mono">[{res.dimReport.rhsDim}]</code>
                    </div>
                  )}

                  {res.errors.length > 0 && (
                    <ul className="mt-2 list-disc pl-5 text-xs text-rose-700">
                      {res.errors.map((e, i) => (
                        <li key={i}>{e}</li>
                      ))}
                    </ul>
                  )}

                  {res.warnings.length > 0 && (
                    <ul className="mt-2 list-disc pl-5 text-xs text-amber-800">
                      {res.warnings.map((w, i) => (
                        <li key={i}>{w}</li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              onClick={() => setReport(null)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
            >
              取消
            </button>
            <button
              onClick={handleConfirmImport}
              disabled={!report.jsonValid || !report.formulaResults.some((r) => !excludedIds.has(r.formula.formula_id) && r.errors.length === 0)}
              className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-40"
            >
              確認寫入知識庫
            </button>
          </div>
        </section>
      )}
    </div>
  );
};
