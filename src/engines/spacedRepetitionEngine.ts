import {
  AbilityType,
  AnswerRecord,
  DrillType,
  ErrorType,
  FormulaProgress,
  ReviewSchedule,
} from '../types/formula';

export function computeQualityScore(
  isCorrect: boolean,
  usedHints: number,
  selfDifficulty: 'easy' | 'medium' | 'hard' | 'forgot'
): number {
  if (!isCorrect || selfDifficulty === 'forgot') {
    return 1;
  }
  if (usedHints > 0) {
    // 使用提示後答對，上限鎖定為 3，不可大幅拉長遺忘間隔
    return selfDifficulty === 'hard' ? 2 : 3;
  }
  if (selfDifficulty === 'easy') return 5;
  if (selfDifficulty === 'medium') return 4;
  return 3;
}

export function updateSM2Schedule(
  existing: ReviewSchedule | undefined,
  formulaId: string,
  drillType: DrillType,
  quality: number,
  now: Date = new Date()
): ReviewSchedule {
  const prevEase = existing?.ease_factor ?? 2.5;
  const prevInterval = existing?.interval_days ?? 0;
  const prevReps = existing?.repetitions ?? 0;

  let repetitions = prevReps;
  let intervalDays = prevInterval;

  if (quality < 3) {
    repetitions = 0;
    intervalDays = 1;
  } else {
    if (repetitions === 0) {
      intervalDays = 1;
    } else if (repetitions === 1) {
      intervalDays = 6;
    } else {
      intervalDays = Math.round(prevInterval * prevEase);
    }
    repetitions += 1;
  }

  const nextEase = Math.max(
    1.3,
    Number((prevEase + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))).toFixed(2))
  );

  const nextDate = new Date(now.getTime() + intervalDays * 24 * 60 * 60 * 1000);

  return {
    schedule_id: `${formulaId}__${drillType}`,
    formula_id: formulaId,
    drill_type: drillType,
    ease_factor: nextEase,
    interval_days: intervalDays,
    repetitions,
    next_review_at: nextDate.toISOString(),
    last_quality: quality,
    updated_at: now.toISOString(),
  };
}

export function updateFormulaProgressFromAnswer(
  existing: FormulaProgress | undefined,
  record: AnswerRecord
): FormulaProgress {
  const base: FormulaProgress = existing ?? {
    formula_id: record.formula_id,
    memory: null,
    understanding: null,
    derivation: null,
    relation: null,
    application: null,
    unit_mastery: null,
    attempts_count: 0,
    updated_at: record.timestamp,
  };

  const abilityKeyMap: Record<AbilityType, keyof Pick<FormulaProgress, 'memory' | 'understanding' | 'derivation' | 'relation' | 'application' | 'unit_mastery'>> = {
    MEMORY: 'memory',
    UNDERSTANDING: 'understanding',
    DERIVATION: 'derivation',
    RELATION: 'relation',
    APPLICATION: 'application',
    UNIT: 'unit_mastery',
  };

  const key = abilityKeyMap[record.ability_targeted];
  const prevScore = base[key];

  let delta = record.is_correct ? (record.used_hints > 0 ? 12 : 22) : -18;
  if (record.error_type === 'unit_error' && key !== 'unit_mastery') {
    // 單位錯誤須獨立扣減 UNIT 能力
    const prevUnit = base.unit_mastery ?? 50;
    base.unit_mastery = Math.max(0, Math.min(100, prevUnit - 15));
  }

  const initialScore = record.is_correct ? (record.used_hints > 0 ? 65 : 85) : 30;
  const nextScore =
    prevScore === null
      ? initialScore
      : Math.max(0, Math.min(100, Math.round(prevScore * 0.7 + (prevScore + delta) * 0.3)));

  return {
    ...base,
    [key]: nextScore,
    attempts_count: base.attempts_count + 1,
    updated_at: record.timestamp,
  };
}

export function getBacktrackRecommendation(errorType: ErrorType): {
  label: string;
  targetModule: 'memory' | 'derivation' | 'application' | 'graph';
  actionHint: string;
} {
  switch (errorType) {
    case 'unit_error':
    case 'dimension_error':
      return {
        label: '單位與量綱錯誤',
        targetModule: 'memory',
        actionHint: '建議前往「記憶訓練 → 單位辨識與換算」強化各變數 SI 單位與量綱觀念。',
      };
    case 'condition_ignored':
    case 'formula_confusion':
      return {
        label: '適用條件 / 公式混淆',
        targetModule: 'memory',
        actionHint: '建議進行「相似公式比較」與「適用條件回憶」，並於知識圖譜檢視 easily_confused 節點。',
      };
    case 'law_misunderstood':
    case 'derivation_error':
      return {
        label: '物理定律 / 推導斷層',
        targetModule: 'derivation',
        actionHint: '建議回到「知識圖譜」檢視先備知識與推導來源，並在「推導實驗室」重新練習推導步驟。',
      };
    default:
      return {
        label: '記憶或代數代入錯誤',
        targetModule: 'memory',
        actionHint: '建議透過公式挖空與變形練習鞏固記憶。',
      };
  }
}
