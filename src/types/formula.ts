export type SubjectId = 'math' | 'physics' | 'chemistry' | 'biology' | 'earth_science';

export type GradeLevel = 'G10' | 'G11' | 'G12' | 'GSAT_ALL';

export type FormulaType =
  | 'definition'
  | 'law'
  | 'theorem'
  | 'derived_formula'
  | 'empirical_relation'
  | 'reaction_rule';

export type RelationType =
  | 'prerequisite'
  | 'derived_from'
  | 'derives_to'
  | 'shares_variable'
  | 'similar_concept'
  | 'special_case'
  | 'easily_confused'
  | 'used_together'
  | 'application_dependency';

export type VerificationStatus =
  | 'pending'
  | 'format_valid'
  | 'machine_checked'
  | 'expert_verified'
  | 'rejected';

export type AbilityType =
  | 'MEMORY'
  | 'UNDERSTANDING'
  | 'DERIVATION'
  | 'RELATION'
  | 'APPLICATION'
  | 'UNIT';

export type ErrorType =
  | 'memory_lapse'
  | 'unit_error'
  | 'dimension_error'
  | 'condition_ignored'
  | 'formula_confusion'
  | 'law_misunderstood'
  | 'derivation_error'
  | 'algebra_error'
  | 'quantity_unidentified'
  | 'substitution_error';

export type DrillType =
  | 'full_recall'
  | 'formula_cloze'
  | 'symbol_meaning'
  | 'unit_identification'
  | 'unit_conversion'
  | 'condition_recall'
  | 'transformation'
  | 'similar_comparison'
  | 'derivation_recall'
  | 'application_judgment';

export interface DimensionVector {
  M: number;
  L: number;
  T: number;
  I: number;
  Theta: number;
  N: number;
  J: number;
}

export interface VariableDef {
  symbol: string;
  latex_symbol?: string;
  name: string;
  meaning: string;
  role: 'dependent' | 'independent' | 'constant' | 'parameter';
  calculation_method?: string;
  constraints?: string;
  sign_direction_meaning?: string;
  unit_id: string;
  dimension: {
    is_dimensionless: boolean;
    vector: Partial<DimensionVector>;
  };
}

export interface UnitAlternative {
  unit: string;
  scale_to_si: number;
  offset_to_si: number;
  note?: string;
}

export interface UnitDef {
  unit_id: string;
  symbol: string;
  si_unit: string;
  common_alternatives: UnitAlternative[];
  conversion_to_si?: string;
  unit_usage_conditions?: string;
}

export interface FormulaRelation {
  relation_id: string;
  source_id?: string;
  target_id: string;
  relation_type: RelationType;
  relation_description: string;
  applicable_conditions?: string;
  derivation_evidence?: string;
  verification_status?: VerificationStatus;
  source_reference?: string;
  version?: string;
}

export interface DerivationStep {
  step_index: number;
  latex: string;
  math_operation: string;
  principle_or_condition: string;
}

export interface DerivationDef {
  starting_point: string;
  definitions_used?: string[];
  laws_used: string[];
  steps: DerivationStep[];
  alternative_method?: string;
}

export interface TransformationDef {
  target_variable: string;
  latex: string;
  condition: string;
}

export interface ExampleDef {
  scenario: string;
  given_quantities: string[];
  target_quantity: string;
  solution_steps: string[];
  required_formula_ids?: string[];
  unit_trap?: string;
}

export interface CommonMistakeDef {
  mistake_type: 'unit_error' | 'condition_ignored' | 'sign_error' | 'formula_confusion' | 'algebra_error';
  description: string;
  correction: string;
}

export interface FormulaEntry {
  formula_id: string;
  name: string;
  subject: SubjectId;
  grade: GradeLevel;
  chapter: string;
  formula_type: FormulaType;
  tags?: string[];
  expression: {
    latex: string;
    lhs: string;
    rhs: string;
    equality_type?: 'exact' | 'approximate' | 'proportional' | 'definition';
  };
  description: {
    core_concept: string;
    plain_meaning: string;
    physical_or_math_significance?: string;
  };
  variables: VariableDef[];
  units: UnitDef[];
  dimensions: {
    dimensional_check_applicable: boolean;
    non_applicable_reason?: string;
    lhs_dimension_str?: string;
  };
  conditions: {
    applicable: string[];
    not_applicable: string[];
  };
  prerequisites: string[];
  relations: FormulaRelation[];
  derivations?: DerivationDef[];
  transformations?: TransformationDef[];
  examples?: ExampleDef[];
  common_mistakes?: CommonMistakeDef[];
  source_reference: string;
  version: string;
  verification: {
    status: VerificationStatus;
    machine_check_notes?: string[];
    verified_by?: string;
    verified_at?: string;
  };
}

export interface ConceptNode {
  concept_id: string;
  name: string;
  subject: SubjectId;
  grade?: GradeLevel;
  chapter?: string;
  description: string;
  source_reference?: string;
  version?: string;
}

export interface FormulaProgress {
  formula_id: string;
  memory: number | null;
  understanding: number | null;
  derivation: number | null;
  relation: number | null;
  application: number | null;
  unit_mastery: number | null;
  attempts_count: number;
  updated_at: string;
}

export interface ReviewSchedule {
  schedule_id: string;
  formula_id: string;
  drill_type: DrillType;
  ease_factor: number;
  interval_days: number;
  repetitions: number;
  next_review_at: string;
  last_quality?: number;
  updated_at: string;
}

export interface AnswerRecord {
  record_id: string;
  formula_id: string;
  module: 'memory' | 'derivation' | 'application' | 'unit';
  drill_type: DrillType | string;
  ability_targeted: AbilityType;
  is_correct: boolean;
  used_hints: number;
  response_time_ms?: number;
  self_difficulty?: 'easy' | 'medium' | 'hard' | 'forgot';
  error_type?: ErrorType;
  unit_error_detail?: string;
  timestamp: string;
}

export interface PersonalNote {
  formula_id: string;
  content: string;
  updated_at: string;
}

export interface FavoriteEntry {
  formula_id: string;
  created_at: string;
}

export const SUBJECT_META: Record<
  SubjectId,
  { label: string; color: string; bg: string; border: string; badge: string }
> = {
  math: {
    label: '數學',
    color: '#2563eb',
    bg: 'bg-blue-50',
    border: 'border-blue-200',
    badge: 'bg-blue-100 text-blue-800 border-blue-200',
  },
  physics: {
    label: '物理',
    color: '#0f766e',
    bg: 'bg-teal-50',
    border: 'border-teal-200',
    badge: 'bg-teal-100 text-teal-800 border-teal-200',
  },
  chemistry: {
    label: '化學',
    color: '#b45309',
    bg: 'bg-amber-50',
    border: 'border-amber-200',
    badge: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  biology: {
    label: '生物',
    color: '#15803d',
    bg: 'bg-emerald-50',
    border: 'border-emerald-200',
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  earth_science: {
    label: '地球科學',
    color: '#6d28d9',
    bg: 'bg-violet-50',
    border: 'border-violet-200',
    badge: 'bg-violet-100 text-violet-800 border-violet-200',
  },
};

export const RELATION_META: Record<
  RelationType,
  { label: string; color: string; style: 'solid' | 'dashed' | 'dotted'; description: string }
> = {
  prerequisite: {
    label: '先備知識',
    color: '#dc2626',
    style: 'solid',
    description: '學習此公式前必須先掌握的基礎知識',
  },
  derived_from: {
    label: '推導來源',
    color: '#2563eb',
    style: 'solid',
    description: '此公式由哪個公式、定義或定律推導而來',
  },
  derives_to: {
    label: '可推導出',
    color: '#0284c7',
    style: 'solid',
    description: '由此公式可進一步推導出的衍生公式',
  },
  shares_variable: {
    label: '共享變數',
    color: '#64748b',
    style: 'dotted',
    description: '兩公式使用相同的物理量或數學變數',
  },
  similar_concept: {
    label: '概念相似',
    color: '#7c3aed',
    style: 'dashed',
    description: '概念結構或知識內涵相近',
  },
  special_case: {
    label: '特殊情況',
    color: '#0d9488',
    style: 'dashed',
    description: '在特定條件下可簡化或轉換為另一公式',
  },
  easily_confused: {
    label: '容易混淆',
    color: '#ea580c',
    style: 'dashed',
    description: '外觀、符號或使用情境容易混淆',
  },
  used_together: {
    label: '共同應用',
    color: '#16a34a',
    style: 'dotted',
    description: '解題時常需聯立使用的公式',
  },
  application_dependency: {
    label: '應用依賴',
    color: '#ca8a04',
    style: 'solid',
    description: '解決特定問題前需依序掌握的知識',
  },
};
