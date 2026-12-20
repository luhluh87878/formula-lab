import { describe, it, expect } from 'vitest';
import { checkFormulaDimensions, convertUnitValue } from '../engines/dimensionalEngine';
import { detectDependencyCycles, tracePrerequisitesBackward } from '../engines/knowledgeGraphEngine';
import {
  computeQualityScore,
  updateFormulaProgressFromAnswer,
  updateSM2Schedule,
} from '../engines/spacedRepetitionEngine';
import { validateImportPayload } from '../engines/importValidator';
import { FormulaEntry, ConceptNode } from '../types/formula';

const sampleConcept: ConceptNode = {
  concept_id: 'physics.kinematics.concept_acc',
  name: '加速度定義',
  subject: 'physics',
  description: '單位時間內速度的變化量',
};

const sampleFormula: FormulaEntry = {
  formula_id: 'physics.kinematics.uniform_accel_v',
  name: '等加速度末速度公式',
  subject: 'physics',
  grade: 'G10',
  chapter: '直線運動',
  formula_type: 'derived_formula',
  expression: {
    latex: 'v = v_0 + a t',
    lhs: 'v',
    rhs: 'v_0 + a * t',
  },
  description: {
    core_concept: '速度隨時間線性變化',
    plain_meaning: '末速度等於初速度加加速度乘時間',
  },
  variables: [
    {
      symbol: 'v',
      name: '末速度',
      meaning: 't 秒後速度',
      role: 'dependent',
      unit_id: 'unit_mps',
      dimension: { is_dimensionless: false, vector: { L: 1, T: -1 } },
    },
    {
      symbol: 'v_0',
      name: '初速度',
      meaning: 't=0 速度',
      role: 'independent',
      unit_id: 'unit_mps',
      dimension: { is_dimensionless: false, vector: { L: 1, T: -1 } },
    },
    {
      symbol: 'a',
      name: '加速度',
      meaning: '加速度',
      role: 'parameter',
      unit_id: 'unit_mps2',
      dimension: { is_dimensionless: false, vector: { L: 1, T: -2 } },
    },
    {
      symbol: 't',
      name: '時間',
      meaning: '經過時間',
      role: 'independent',
      unit_id: 'unit_s',
      dimension: { is_dimensionless: false, vector: { T: 1 } },
    },
  ],
  units: [
    {
      unit_id: 'unit_mps',
      symbol: 'm/s',
      si_unit: 'm/s',
      common_alternatives: [{ unit: 'km/h', scale_to_si: 1 / 3.6, offset_to_si: 0 }],
    },
  ],
  dimensions: {
    dimensional_check_applicable: true,
    lhs_dimension_str: 'L T^-1',
  },
  conditions: {
    applicable: ['等加速度運動'],
    not_applicable: ['變加速度運動'],
  },
  prerequisites: ['physics.kinematics.concept_acc'],
  relations: [
    {
      relation_id: 'rel_1',
      target_id: 'physics.kinematics.concept_acc',
      relation_type: 'prerequisite',
      relation_description: '需先理解加速度定義',
      derivation_evidence: '由 a = (v - v_0)/t 移項得證',
    },
  ],
  source_reference: '108課綱物理',
  version: '1.0.0',
  verification: { status: 'pending' },
};

describe('FORMULA LAB Core Engines', () => {
  it('verifies dimensional consistency of v = v_0 + a * t', () => {
    const report = checkFormulaDimensions(sampleFormula);
    expect(report.valid).toBe(true);
    expect(report.lhsDim).toBe('L T^-1');
    expect(report.rhsDim).toBe('L T^-1');
  });

  it('detects dimensional mismatch when adding incompatible quantities', () => {
    const badFormula: FormulaEntry = {
      ...sampleFormula,
      expression: { ...sampleFormula.expression, rhs: 'v_0 + a' },
    };
    const report = checkFormulaDimensions(badFormula);
    expect(report.valid).toBe(false);
    expect(report.errors.length).toBeGreaterThan(0);
  });

  it('converts g/cm³ to kg/m³ accurately', () => {
    const res = convertUnitValue(1, 'g/cm³', 'kg/m³', {
      unit_id: 'unit_density',
      symbol: 'kg/m³',
      si_unit: 'kg/m³',
      common_alternatives: [{ unit: 'g/cm³', scale_to_si: 1000, offset_to_si: 0 }],
    });
    expect(res).toEqual({ ok: true, result: 1000 });
  });

  it('detects dependency cycles in knowledge graph', () => {
    const fA: FormulaEntry = { ...sampleFormula, formula_id: 'physics.a.f1', prerequisites: ['physics.a.f2'], relations: [] };
    const fB: FormulaEntry = { ...sampleFormula, formula_id: 'physics.a.f2', prerequisites: ['physics.a.f1'], relations: [] };
    const cycle = detectDependencyCycles([fA, fB]);
    expect(cycle.hasCycle).toBe(true);
  });

  it('traces prerequisites in topological order', () => {
    const trace = tracePrerequisitesBackward(
      sampleFormula.formula_id,
      [sampleFormula],
      [sampleConcept]
    );
    expect(trace.orderedPath.map((n) => n.id)).toEqual([
      'physics.kinematics.concept_acc',
      'physics.kinematics.uniform_accel_v',
    ]);
  });

  it('caps SM-2 quality when hints are used and keeps untested abilities null', () => {
    const qWithHint = computeQualityScore(true, 1, 'easy');
    expect(qWithHint).toBeLessThanOrEqual(3);

    const sched = updateSM2Schedule(undefined, sampleFormula.formula_id, 'full_recall', qWithHint);
    expect(sched.interval_days).toBe(1);

    const prog = updateFormulaProgressFromAnswer(undefined, {
      record_id: 'r1',
      formula_id: sampleFormula.formula_id,
      module: 'memory',
      drill_type: 'full_recall',
      ability_targeted: 'MEMORY',
      is_correct: true,
      used_hints: 0,
      timestamp: new Date().toISOString(),
    });
    expect(prog.memory).toBe(85);
    expect(prog.understanding).toBeNull();
    expect(prog.derivation).toBeNull();
  });

  it('validates external AI JSON import bundle end-to-end', () => {
    const payload = JSON.stringify({
      concepts: [sampleConcept],
      formulas: [sampleFormula],
    });
    const report = validateImportPayload(payload, [], []);
    expect(report.jsonValid).toBe(true);
    expect(report.hasBlockingErrors).toBe(false);
    expect(report.formulaResults[0].suggestedStatus).toBe('machine_checked');
  });

  it('repairs unescaped LaTeX backslashes and allows optional lhs_dimension_str on non-dimensional math formulas', () => {
    const rawWithSingleBackslashes = `{
      "concepts": [
        {
          "concept_id": "math.data_analysis.concept_central_tendency",
          "name": "集中趨勢量數概念",
          "subject": "math",
          "description": "描述數據中心位置的統計量數"
        }
      ],
      "formulas": [
        {
          "formula_id": "math.data_analysis.arithmetic_mean",
          "name": "算術平均數",
          "subject": "math",
          "grade": "G10",
          "chapter": "數據分析",
          "formula_type": "definition",
          "expression": {
            "latex": "\\mu = \\frac{T_x}{n}",
            "lhs": "mu",
            "rhs": "T_x / n"
          },
          "description": {
            "core_concept": "總和除以筆數",
            "plain_meaning": "平均數"
          },
          "variables": [
            {
              "symbol": "mu",
              "name": "算術平均數",
              "meaning": "平均值",
              "role": "dependent",
              "unit_id": "unit_dimensionless",
              "dimension": { "is_dimensionless": true, "vector": {} }
            },
            {
              "symbol": "T_x",
              "name": "數據總和",
              "meaning": "總和",
              "role": "independent",
              "unit_id": "unit_dimensionless",
              "dimension": { "is_dimensionless": true, "vector": {} }
            },
            {
              "symbol": "n",
              "name": "資料筆數",
              "meaning": "個數",
              "role": "independent",
              "unit_id": "unit_count",
              "dimension": { "is_dimensionless": true, "vector": {} }
            }
          ],
          "units": [],
          "dimensions": {
            "dimensional_check_applicable": false,
            "non_applicable_reason": "純數學統計公式"
          },
          "conditions": { "applicable": ["n >= 1"], "not_applicable": ["類別資料"] },
          "prerequisites": ["math.data_analysis.concept_central_tendency"],
          "relations": [
            {
              "relation_id": "rel_mean_prereq",
              "target_id": "math.data_analysis.concept_central_tendency",
              "relation_type": "prerequisite",
              "relation_description": "先備概念"
            }
          ],
          "source_reference": "108課綱",
          "version": "1.0.0",
          "verification": { "status": "pending" }
        }
      ]
    }`;
    const report = validateImportPayload(rawWithSingleBackslashes, [], []);
    expect(report.jsonValid).toBe(true);
    expect(report.schemaErrors).toEqual([]);
    expect(report.hasBlockingErrors).toBe(false);
    expect(report.formulaResults[0].suggestedStatus).toBe('machine_checked');
  });
});
