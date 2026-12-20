import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import { importBundleSchema } from '../schemas/formulaSchema';
import { ConceptNode, FormulaEntry } from '../types/formula';
import { checkFormulaDimensions, DimensionalCheckReport } from './dimensionalEngine';
import { detectDependencyCycles } from './knowledgeGraphEngine';

const ajv = new Ajv({ allErrors: true, strict: false });
addFormats(ajv);
const validateBundleSchema = ajv.compile(importBundleSchema);

export interface FormulaValidationResult {
  formula: FormulaEntry;
  isDuplicate: boolean;
  schemaValid: boolean;
  dimReport: DimensionalCheckReport;
  missingTargets: string[];
  cycleErrors: string[];
  warnings: string[];
  errors: string[];
  suggestedStatus: 'format_valid' | 'machine_checked' | 'rejected';
}

export interface ImportValidationReport {
  jsonValid: boolean;
  jsonError?: string;
  schemaErrors: string[];
  concepts: ConceptNode[];
  formulaResults: FormulaValidationResult[];
  hasBlockingErrors: boolean;
}

function repairUnescapedLatexBackslashes(input: string): string {
  // Replace unescaped LaTeX command backslashes inside JSON strings, e.g. \frac, \mu, \sigma, \sqrt, \sum, \theta
  // Avoid touching valid JSON escapes like \", \\, \/, \uXXXX, or \n/\t/\r/\b/\f when NOT followed by letters
  return input.replace(/\\(?!["\\/u]|(?:[bfnrt](?![a-zA-Z])))/g, '\\\\');
}

export function validateImportPayload(
  rawJson: string,
  existingFormulas: FormulaEntry[],
  existingConcepts: ConceptNode[]
): ImportValidationReport {
  let cleaned = rawJson.trim();
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenceMatch) {
    cleaned = fenceMatch[1].trim();
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    try {
      parsed = JSON.parse(repairUnescapedLatexBackslashes(cleaned));
    } catch (e) {
      return {
        jsonValid: false,
        jsonError: e instanceof Error ? e.message : '無效的 JSON 語法',
        schemaErrors: [],
        concepts: [],
        formulaResults: [],
        hasBlockingErrors: true,
      };
    }
  }

  const schemaOk = validateBundleSchema(parsed);
  const schemaErrors = (validateBundleSchema.errors ?? []).map(
    (err) => `${err.instancePath || '/'} ${err.message ?? ''}`
  );

  const bundle = parsed as { concepts?: ConceptNode[]; formulas?: FormulaEntry[] };
  const incomingConcepts = Array.isArray(bundle.concepts) ? bundle.concepts : [];
  const incomingFormulas = Array.isArray(bundle.formulas) ? bundle.formulas : [];

  const existingFormulaIds = new Set(existingFormulas.map((f) => f.formula_id));
  const allKnownIds = new Set<string>([
    ...existingFormulas.map((f) => f.formula_id),
    ...existingConcepts.map((c) => c.concept_id),
    ...incomingFormulas.map((f) => f.formula_id),
    ...incomingConcepts.map((c) => c.concept_id),
  ]);

  const combinedFormulas = [...existingFormulas, ...incomingFormulas];
  const cycleReport = detectDependencyCycles(combinedFormulas);

  const formulaResults: FormulaValidationResult[] = incomingFormulas.map((f) => {
    const errors: string[] = [];
    const warnings: string[] = [];
    const isDuplicate = existingFormulaIds.has(f.formula_id);

    if (isDuplicate) {
      warnings.push(`公式 ID "${f.formula_id}" 已存在於資料庫中，匯入時請確認是否覆蓋或忽略。`);
    }

    const dimReport = checkFormulaDimensions(f);
    errors.push(...dimReport.errors);
    warnings.push(...dimReport.warnings);

    // Check missing relation / prerequisite targets
    const missingTargets: string[] = [];
    for (const pid of f.prerequisites ?? []) {
      if (!allKnownIds.has(pid)) {
        missingTargets.push(pid);
      }
    }
    for (const rel of f.relations ?? []) {
      if (!allKnownIds.has(rel.target_id)) {
        missingTargets.push(rel.target_id);
      }
      if (
        (rel.relation_type === 'derived_from' || rel.relation_type === 'derives_to') &&
        (!rel.derivation_evidence || rel.derivation_evidence.trim().length < 5)
      ) {
        errors.push(`推導關係 ${rel.relation_id} 缺少有效的推導依據 (derivation_evidence)`);
      }
    }

    if (missingTargets.length > 0) {
      warnings.push(
        `發現 ${missingTargets.length} 個尚未建立的關聯節點 (${missingTargets.join(', ')})，匯入後將暫存為待補齊節點。`
      );
    }

    const cycleErrors: string[] = [];
    for (const cycle of cycleReport.cycles) {
      if (cycle.includes(f.formula_id)) {
        cycleErrors.push(`偵測到知識循環依賴: ${cycle.join(' → ')}`);
      }
    }
    errors.push(...cycleErrors);

    const suggestedStatus: FormulaValidationResult['suggestedStatus'] =
      errors.length > 0 ? 'rejected' : schemaOk ? 'machine_checked' : 'format_valid';

    return {
      formula: {
        ...f,
        verification: {
          ...f.verification,
          status: suggestedStatus,
          machine_check_notes: [...errors, ...warnings],
        },
      },
      isDuplicate,
      schemaValid: Boolean(schemaOk),
      dimReport,
      missingTargets: Array.from(new Set(missingTargets)),
      cycleErrors,
      warnings,
      errors,
      suggestedStatus,
    };
  });

  return {
    jsonValid: true,
    schemaErrors,
    concepts: incomingConcepts,
    formulaResults,
    hasBlockingErrors: !schemaOk || formulaResults.some((r) => r.errors.length > 0),
  };
}
