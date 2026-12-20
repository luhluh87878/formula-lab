import { FormulaEntry, ConceptNode } from '../types/formula';

export const formulaEntrySchema = {
  type: 'object',
  required: [
    'formula_id',
    'name',
    'subject',
    'grade',
    'chapter',
    'formula_type',
    'expression',
    'description',
    'variables',
    'units',
    'dimensions',
    'conditions',
    'prerequisites',
    'relations',
    'source_reference',
    'version',
    'verification',
  ],
  properties: {
    formula_id: {
      type: 'string',
      pattern: '^[a-z_]+\\.[a-z0-9_]+\\.[a-z0-9_]+$',
    },
    name: { type: 'string', minLength: 1 },
    subject: {
      type: 'string',
      enum: ['math', 'physics', 'chemistry', 'biology', 'earth_science'],
    },
    grade: {
      type: 'string',
      enum: ['G10', 'G11', 'G12', 'GSAT_ALL'],
    },
    chapter: { type: 'string', minLength: 1 },
    formula_type: {
      type: 'string',
      enum: [
        'definition',
        'law',
        'theorem',
        'derived_formula',
        'empirical_relation',
        'reaction_rule',
      ],
    },
    tags: { type: 'array', items: { type: 'string' } },
    expression: {
      type: 'object',
      required: ['latex', 'lhs', 'rhs'],
      properties: {
        latex: { type: 'string', minLength: 1 },
        lhs: { type: 'string', minLength: 1 },
        rhs: { type: 'string', minLength: 1 },
        equality_type: {
          type: 'string',
          enum: ['exact', 'approximate', 'proportional', 'definition'],
        },
      },
    },
    description: {
      type: 'object',
      required: ['core_concept', 'plain_meaning'],
      properties: {
        core_concept: { type: 'string', minLength: 1 },
        plain_meaning: { type: 'string', minLength: 1 },
        physical_or_math_significance: { type: 'string' },
      },
    },
    variables: {
      type: 'array',
      minItems: 1,
      items: {
        type: 'object',
        required: ['symbol', 'name', 'meaning', 'role', 'unit_id', 'dimension'],
        properties: {
          symbol: { type: 'string', minLength: 1 },
          latex_symbol: { type: 'string' },
          name: { type: 'string', minLength: 1 },
          meaning: { type: 'string', minLength: 1 },
          role: {
            type: 'string',
            enum: ['dependent', 'independent', 'constant', 'parameter'],
          },
          calculation_method: { type: 'string' },
          constraints: { type: 'string' },
          sign_direction_meaning: { type: 'string' },
          unit_id: { type: 'string', minLength: 1 },
          dimension: {
            type: 'object',
            required: ['is_dimensionless', 'vector'],
            properties: {
              is_dimensionless: { type: 'boolean' },
              vector: {
                type: 'object',
                properties: {
                  M: { type: 'number' },
                  L: { type: 'number' },
                  T: { type: 'number' },
                  I: { type: 'number' },
                  Theta: { type: 'number' },
                  N: { type: 'number' },
                  J: { type: 'number' },
                },
              },
            },
          },
        },
      },
    },
    units: {
      type: 'array',
      items: {
        type: 'object',
        required: ['unit_id', 'symbol', 'si_unit', 'common_alternatives'],
        properties: {
          unit_id: { type: 'string', minLength: 1 },
          symbol: { type: 'string', minLength: 1 },
          si_unit: { type: 'string', minLength: 1 },
          common_alternatives: {
            type: 'array',
            items: {
              type: 'object',
              required: ['unit', 'scale_to_si', 'offset_to_si'],
              properties: {
                unit: { type: 'string', minLength: 1 },
                scale_to_si: { type: 'number' },
                offset_to_si: { type: 'number' },
              },
            },
          },
          unit_usage_conditions: { type: 'string' },
        },
      },
    },
    dimensions: {
      type: 'object',
      required: ['dimensional_check_applicable'],
      properties: {
        dimensional_check_applicable: { type: 'boolean' },
        non_applicable_reason: { type: 'string' },
        lhs_dimension_str: { type: 'string' },
      },
    },
    conditions: {
      type: 'object',
      required: ['applicable', 'not_applicable'],
      properties: {
        applicable: { type: 'array', items: { type: 'string' } },
        not_applicable: { type: 'array', items: { type: 'string' } },
      },
    },
    prerequisites: {
      type: 'array',
      items: { type: 'string' },
    },
    relations: {
      type: 'array',
      items: {
        type: 'object',
        required: [
          'relation_id',
          'target_id',
          'relation_type',
          'relation_description',
        ],
        properties: {
          relation_id: { type: 'string', minLength: 1 },
          target_id: { type: 'string', minLength: 1 },
          relation_type: {
            type: 'string',
            enum: [
              'prerequisite',
              'derived_from',
              'derives_to',
              'shares_variable',
              'similar_concept',
              'special_case',
              'easily_confused',
              'used_together',
              'application_dependency',
            ],
          },
          relation_description: { type: 'string', minLength: 3 },
          applicable_conditions: { type: 'string' },
          derivation_evidence: { type: 'string' },
          source_reference: { type: 'string' },
        },
      },
    },
    derivations: {
      type: 'array',
      items: {
        type: 'object',
        required: ['starting_point', 'laws_used', 'steps'],
        properties: {
          starting_point: { type: 'string' },
          definitions_used: { type: 'array', items: { type: 'string' } },
          laws_used: { type: 'array', items: { type: 'string' } },
          steps: {
            type: 'array',
            items: {
              type: 'object',
              required: ['step_index', 'latex', 'math_operation', 'principle_or_condition'],
              properties: {
                step_index: { type: 'integer', minimum: 1 },
                latex: { type: 'string' },
                math_operation: { type: 'string' },
                principle_or_condition: { type: 'string' },
              },
            },
          },
        },
      },
    },
    transformations: {
      type: 'array',
      items: {
        type: 'object',
        required: ['target_variable', 'latex', 'condition'],
        properties: {
          target_variable: { type: 'string' },
          latex: { type: 'string' },
          condition: { type: 'string' },
        },
      },
    },
    examples: {
      type: 'array',
      items: {
        type: 'object',
        required: ['scenario', 'given_quantities', 'target_quantity', 'solution_steps'],
        properties: {
          scenario: { type: 'string' },
          given_quantities: { type: 'array', items: { type: 'string' } },
          target_quantity: { type: 'string' },
          solution_steps: { type: 'array', items: { type: 'string' } },
          required_formula_ids: { type: 'array', items: { type: 'string' } },
        },
      },
    },
    common_mistakes: {
      type: 'array',
      items: {
        type: 'object',
        required: ['mistake_type', 'description', 'correction'],
        properties: {
          mistake_type: {
            type: 'string',
            enum: [
              'unit_error',
              'condition_ignored',
              'sign_error',
              'formula_confusion',
              'algebra_error',
            ],
          },
          description: { type: 'string' },
          correction: { type: 'string' },
        },
      },
    },
    source_reference: { type: 'string', minLength: 1 },
    version: { type: 'string', pattern: '^\\d+\\.\\d+\\.\\d+$' },
    verification: {
      type: 'object',
      required: ['status'],
      properties: {
        status: {
          type: 'string',
          enum: ['pending', 'format_valid', 'machine_checked', 'expert_verified', 'rejected'],
        },
        machine_check_notes: { type: 'array', items: { type: 'string' } },
      },
    },
  },
} as const;

export const importBundleSchema = {
  type: 'object',
  required: ['formulas'],
  properties: {
    concepts: {
      type: 'array',
      items: {
        type: 'object',
        required: ['concept_id', 'name', 'subject', 'description'],
        properties: {
          concept_id: { type: 'string', minLength: 3 },
          name: { type: 'string', minLength: 1 },
          subject: {
            type: 'string',
            enum: ['math', 'physics', 'chemistry', 'biology', 'earth_science'],
          },
          grade: { type: 'string' },
          chapter: { type: 'string' },
          description: { type: 'string', minLength: 1 },
          source_reference: { type: 'string' },
          version: { type: 'string' },
        },
      },
    },
    formulas: {
      type: 'array',
      minItems: 1,
      items: formulaEntrySchema,
    },
  },
} as const;

export function generateExternalAIPrompt(
  targetScope: string,
  knownFormulas: FormulaEntry[],
  knownConcepts: ConceptNode[]
): string {
  const knownNodes = [
    ...knownConcepts.map((c) => ({
      id: c.concept_id,
      kind: 'concept',
      name: c.name,
      subject: c.subject,
    })),
    ...knownFormulas.map((f) => ({
      id: f.formula_id,
      kind: 'formula',
      name: f.name,
      subject: f.subject,
      expression: `${f.expression.lhs} = ${f.expression.rhs}`,
    })),
  ];

  return `你是一位台灣 108 課綱高中數理化生科教師。請根據我提供的【目標範圍 / 章節標題 / 筆記】，產生符合 FORMULA LAB 標準 JSON Schema 的資料。

### 嚴格規則（違反任一項將導致系統驗證失敗）
1. **只輸出合法 JSON**：格式為 \`{ "concepts": [...], "formulas": [...] }\`，不要輸出任何額外寒暄或非 JSON 文字。**一次請產生多條公式（建議每次 5～12 條，涵蓋該主題所有重要公式）**，可自行設定任何自訂章節名稱 \`chapter\`。**若遇到「相同用途但不同代數符號或不同變形」的公式（例如 $P = IV$、$P = I^2 R$、$P = V^2 / R$，或不同課本使用的符號版本），請務必拆分為獨立的 \`formulas\` 條目並賦予不同的 \`formula_id\`**（例如 \`..._iv\`、\`..._i2r\`），讓學生能分別練習填空與選擇題。
2. **禁止捏造**：不得創造不存在的公式、適用條件、單位或實驗定律。
3. **變數、計算方式與單位完整（極重要）**：每個變數必須定義 \`unit_id\`、\`si_unit\`、常用單位換算係數（\`scale_to_si\`, \`offset_to_si\`）與 7 維量綱向量 \`{ M, L, T, I, Theta, N, J }\`。**若某個變數不是直接量測值，而是需要透過其他式子計算出來的量（例如 $S_{xx} = \\sum (x_i - \\mu)^2$、$T_{xx} = \\sum x_i^2$、合力 $F_{\\text{net}} = \\sum F_i$），請務必在該變數加上 \`calculation_method\` 欄位說明其計算公式與步驟**。
4. **純數學或非物理量綱公式**：若不適用物理量綱檢查，請設 \`dimensions.dimensional_check_applicable: false\` 並填寫 \`non_applicable_reason\`。
5. **填空測驗表達式語法規範（極重要）**：
   - \`expression.latex\` 寫標準 LaTeX（供顯示），**JSON 字串中的反斜線請寫成雙反斜線**（如 \`"\\\\frac{T_x}{n}"\`、\`"\\\\mu"\`、\`"\\\\sigma"\`）。
   - \`expression.lhs\` 與 \`expression.rhs\` 必須寫為**可程式解析的 ASCII 數學式**，乘法必須明確寫 \`*\`（例如 \`v_0 + a * t\`、\`0.5 * m * v^2\`、\`m / V\`），系統會保留運算符號並將其中的變數與數字拆分為填空選項。除了 \`sin, cos, tan, ln, log, exp, sqrt, abs, pi\` 之外，所有符號都必須完全對應 \`variables[].symbol\`。
6. **選擇題素材完整**：請填寫 \`conditions.applicable\` / \`not_applicable\` 與 \`examples\`（情境題），系統將自動據此生成選擇題。
7. **精簡知識關係**：若無明確推導需求，\`prerequisites\` 與 \`relations\` 可填 \`[]\`；若有填入，請優先使用下方【KNOWN_NODES】中已存在的 \`id\`。
8. **欄位 Enum 允許值（不可自創其他英文值）**：
   - \`subject\`: \`"math"\` | \`"physics"\` | \`"chemistry"\` | \`"biology"\` | \`"earth_science"\`
   - \`grade\`: \`"G10"\` | \`"G11"\` | \`"G12"\` | \`"GSAT_ALL"\`
   - \`formula_type\`: \`"definition"\` | \`"law"\` | \`"theorem"\` | \`"derived_formula"\` | \`"empirical_relation"\` | \`"reaction_rule"\`
   - \`variables[].role\`: \`"dependent"\` | \`"independent"\` | \`"constant"\` | \`"parameter"\`
   - \`relations[].relation_type\`: \`"prerequisite"\` | \`"derived_from"\` | \`"derives_to"\` | \`"shares_variable"\` | \`"similar_concept"\` | \`"special_case"\` | \`"easily_confused"\` | \`"used_together"\` | \`"application_dependency"\`
   - \`common_mistakes[].mistake_type\`: \`"unit_error"\` | \`"condition_ignored"\` | \`"sign_error"\` | \`"formula_confusion"\` | \`"algebra_error"\`
   - \`verification.status\`: \`"pending"\`

### 目標範圍
${targetScope || '（請在此填入您要匯入的科目、年級、章節或貼上課本/筆記內容）'}

### 系統已知既有節點（KNOWN_NODES）
${JSON.stringify(knownNodes, null, 2)}

### 輸出 JSON 結構範本
{
  "concepts": [
    {
      "concept_id": "physics.kinematics.concept_acceleration",
      "name": "加速度定義概念",
      "subject": "physics",
      "grade": "G10",
      "chapter": "物質的組成與運動",
      "description": "單位時間內速度的變化量，為向量。",
      "source_reference": "108課綱 物理全一冊",
      "version": "1.0.0"
    }
  ],
  "formulas": [
    {
      "formula_id": "physics.kinematics.uniform_accel_v",
      "name": "等加速度末速度公式",
      "subject": "physics",
      "grade": "G10",
      "chapter": "直線運動",
      "formula_type": "derived_formula",
      "tags": ["運動學", "學測必考"],
      "expression": {
        "latex": "v = v_0 + a t",
        "lhs": "v",
        "rhs": "v_0 + a * t",
        "equality_type": "exact"
      },
      "description": {
        "core_concept": "等加速度運動中速度隨時間線性變化",
        "plain_meaning": "末速度等於初速度加上加速度與時間的乘積",
        "physical_or_math_significance": "描述恆定合外力下物體運動狀態的改變"
      },
      "variables": [
        {
          "symbol": "v",
          "name": "末速度",
          "meaning": "經過時間 t 後的瞬時速度",
          "role": "dependent",
          "sign_direction_meaning": "正負號代表運動方向",
          "unit_id": "unit_m_per_s",
          "dimension": { "is_dimensionless": false, "vector": { "L": 1, "T": -1 } }
        },
        {
          "symbol": "v_0",
          "name": "初速度",
          "meaning": "t = 0 時的初始瞬時速度",
          "role": "independent",
          "unit_id": "unit_m_per_s",
          "dimension": { "is_dimensionless": false, "vector": { "L": 1, "T": -1 } }
        },
        {
          "symbol": "a",
          "name": "加速度",
          "meaning": "單位時間速度變化量",
          "role": "parameter",
          "constraints": "必須為定值",
          "unit_id": "unit_m_per_s2",
          "dimension": { "is_dimensionless": false, "vector": { "L": 1, "T": -2 } }
        },
        {
          "symbol": "t",
          "name": "經過時間",
          "meaning": "運動持續的時間間隔",
          "role": "independent",
          "constraints": "t >= 0",
          "unit_id": "unit_s",
          "dimension": { "is_dimensionless": false, "vector": { "T": 1 } }
        }
      ],
      "units": [
        {
          "unit_id": "unit_m_per_s",
          "symbol": "m/s",
          "si_unit": "m/s",
          "common_alternatives": [{ "unit": "km/h", "scale_to_si": 0.277778, "offset_to_si": 0 }]
        },
        {
          "unit_id": "unit_m_per_s2",
          "symbol": "m/s²",
          "si_unit": "m/s²",
          "common_alternatives": [{ "unit": "cm/s²", "scale_to_si": 0.01, "offset_to_si": 0 }]
        },
        {
          "unit_id": "unit_s",
          "symbol": "s",
          "si_unit": "s",
          "common_alternatives": [{ "unit": "min", "scale_to_si": 60, "offset_to_si": 0 }]
        }
      ],
      "dimensions": {
        "dimensional_check_applicable": true,
        "lhs_dimension_str": "L T^-1"
      },
      "conditions": {
        "applicable": ["物體做直線等加速度運動（加速度大小與方向皆不變）"],
        "not_applicable": ["變加速度運動（如簡諧運動、變力作用）"]
      },
      "prerequisites": ["physics.kinematics.concept_acceleration"],
      "relations": [
        {
          "relation_id": "rel_uav_prereq_acc",
          "target_id": "physics.kinematics.concept_acceleration",
          "relation_type": "prerequisite",
          "relation_description": "需先理解平均加速度定義 a = (v - v_0) / t",
          "derivation_evidence": "將平均加速度定義式移項即可得等加速度末速度公式"
        }
      ],
      "derivations": [
        {
          "starting_point": "平均加速度定義 a = (v - v_0) / t",
          "laws_used": ["加速度定義"],
          "steps": [
            {
              "step_index": 1,
              "latex": "a = \\frac{v - v_0}{t}",
              "math_operation": "寫出等加速度條件下瞬時加速度等於平均加速度",
              "principle_or_condition": "a 為常數"
            },
            {
              "step_index": 2,
              "latex": "v = v_0 + a t",
              "math_operation": "兩側同乘 t 並移項",
              "principle_or_condition": "t > 0（t = 0 時亦顯然成立）"
            }
          ]
        }
      ],
      "transformations": [
        { "target_variable": "a", "latex": "a = \\frac{v - v_0}{t}", "condition": "t > 0" }
      ],
      "examples": [
        {
          "scenario": "汽車以初速 36 km/h 行駛，踩煞車產生 2 m/s² 減速度，問 3 秒後速度？",
          "given_quantities": ["v_0 = 36 km/h", "a = -2 m/s²", "t = 3 s"],
          "target_quantity": "v (m/s)",
          "solution_steps": ["先將 v_0 換算為 SI 單位 10 m/s", "代入 v = 10 + (-2)(3) = 4 m/s"],
          "required_formula_ids": ["physics.kinematics.uniform_accel_v"]
        }
      ],
      "common_mistakes": [
        {
          "mistake_type": "unit_error",
          "description": "未將 km/h 換算為 m/s 即直接代入計算",
          "correction": "除以 3.6 換算為 m/s 後再代入"
        }
      ],
      "source_reference": "108課綱 高中物理全一冊",
      "version": "1.0.0",
      "verification": { "status": "pending", "machine_check_notes": [] }
    }
  ]
}`;
}
