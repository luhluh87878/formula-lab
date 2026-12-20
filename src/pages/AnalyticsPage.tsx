import React, { useMemo } from 'react';
import {
  Chart as ChartJS,
  RadialLinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  BarElement,
} from 'chart.js';
import { Radar, Bar } from 'react-chartjs-2';
import { useApp } from '../context/AppContext';
import { EmptyKnowledgeState } from '../components/EmptyKnowledgeState';
import { AbilityType, ErrorType } from '../types/formula';

ChartJS.register(
  RadialLinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  BarElement
);

const ABILITY_ORDER: AbilityType[] = [
  'MEMORY',
  'UNDERSTANDING',
  'DERIVATION',
  'RELATION',
  'APPLICATION',
  'UNIT',
];

export const AnalyticsPage: React.FC = () => {
  const { formulas, answerRecords, progressMap } = useApp();

  const abilityStats = useMemo(() => {
    const progresses = Array.from(progressMap.values());
    const keyMap: Record<AbilityType, keyof typeof progresses[0]> = {
      MEMORY: 'memory',
      UNDERSTANDING: 'understanding',
      DERIVATION: 'derivation',
      RELATION: 'relation',
      APPLICATION: 'application',
      UNIT: 'unit_mastery',
    };

    return ABILITY_ORDER.map((ab) => {
      const vals = progresses
        .map((p) => p[keyMap[ab]] as number | null)
        .filter((v): v is number => v !== null && v !== undefined);
      return {
        ability: ab,
        evaluatedCount: vals.length,
        avg: vals.length > 0 ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null,
      };
    });
  }, [progressMap]);

  const unitAccuracy = useMemo(() => {
    const unitRecords = answerRecords.filter(
      (r) => r.ability_targeted === 'UNIT' || r.error_type === 'unit_error' || r.error_type === 'dimension_error'
    );
    if (unitRecords.length === 0) return null;
    const correct = unitRecords.filter((r) => r.is_correct).length;
    return Math.round((correct / unitRecords.length) * 100);
  }, [answerRecords]);

  const errorBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of answerRecords) {
      if (!r.is_correct) {
        const k = r.error_type || 'other';
        counts.set(k, (counts.get(k) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries());
  }, [answerRecords]);

  if (formulas.length === 0) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">學習分析 Analytics</h1>
        <EmptyKnowledgeState />
      </div>
    );
  }

  const radarData = {
    labels: ABILITY_ORDER,
    datasets: [
      {
        label: '能力掌握度（未評估顯示為 0 僅作圖表基準）',
        data: abilityStats.map((s) => s.avg ?? 0),
        backgroundColor: 'rgba(15, 23, 42, 0.15)',
        borderColor: '#0f172a',
        borderWidth: 2,
      },
    ],
  };

  const errorBarData = {
    labels: errorBreakdown.map(([k]) => k),
    datasets: [
      {
        label: '錯誤發生次數',
        data: errorBreakdown.map(([, v]) => v),
        backgroundColor: '#e11d48',
      },
    ],
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">學習分析 Analytics</h1>
        <p className="mt-1 text-sm text-slate-600">
          所有數據 100% 來自真實作答紀錄（answer_records），絕不以收藏數量或停留時間推斷掌握度。
        </p>
      </div>

      {answerRecords.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          目前尚無任何練習作答紀錄。請先前往「記憶訓練」、「推導實驗室」或「實際應用訓練」完成練習，系統才會開始計算能力分析。
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">五大能力 + 單位能力雷達圖</h2>
            <div className="mt-4 max-h-80">
              <Radar
                data={radarData}
                options={{
                  scales: { r: { min: 0, max: 100 } },
                  maintainAspectRatio: false,
                }}
              />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
              {abilityStats.map((s) => (
                <div key={s.ability} className="flex justify-between rounded bg-slate-50 px-2.5 py-1.5">
                  <span className="font-medium text-slate-700">{s.ability}</span>
                  <span className="font-mono text-slate-900">
                    {s.avg === null ? '尚未評估' : `${s.avg}%`}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-5">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">單位與量綱專項分析</h2>
              <div className="mt-3 text-sm text-slate-700">
                單位相關測驗正確率：
                <span className="ml-2 font-mono text-lg font-bold text-slate-900">
                  {unitAccuracy === null ? '尚未評估' : `${unitAccuracy}%`}
                </span>
              </div>
              <div className="mt-1 text-xs text-slate-500">
                總作答次數：{answerRecords.length} 次
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">錯誤類型分佈</h2>
              {errorBreakdown.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">目前無錯誤作答紀錄。</p>
              ) : (
                <div className="mt-3 h-52">
                  <Bar
                    data={errorBarData}
                    options={{
                      maintainAspectRatio: false,
                      scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } },
                    }}
                  />
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
