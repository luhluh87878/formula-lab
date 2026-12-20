import { DimensionVector, FormulaEntry, UnitDef, VariableDef } from '../types/formula';

export type FullDimVector = Required<DimensionVector>;

export const ZERO_DIM: FullDimVector = { M: 0, L: 0, T: 0, I: 0, Theta: 0, N: 0, J: 0 };

export function normalizeDim(v?: Partial<DimensionVector>): FullDimVector {
  return {
    M: v?.M ?? 0,
    L: v?.L ?? 0,
    T: v?.T ?? 0,
    I: v?.I ?? 0,
    Theta: v?.Theta ?? 0,
    N: v?.N ?? 0,
    J: v?.J ?? 0,
  };
}

export function addDim(a: FullDimVector, b: FullDimVector): FullDimVector {
  return {
    M: a.M + b.M,
    L: a.L + b.L,
    T: a.T + b.T,
    I: a.I + b.I,
    Theta: a.Theta + b.Theta,
    N: a.N + b.N,
    J: a.J + b.J,
  };
}

export function subDim(a: FullDimVector, b: FullDimVector): FullDimVector {
  return {
    M: a.M - b.M,
    L: a.L - b.L,
    T: a.T - b.T,
    I: a.I - b.I,
    Theta: a.Theta - b.Theta,
    N: a.N - b.N,
    J: a.J - b.J,
  };
}

export function scaleDim(a: FullDimVector, k: number): FullDimVector {
  return {
    M: a.M * k,
    L: a.L * k,
    T: a.T * k,
    I: a.I * k,
    Theta: a.Theta * k,
    N: a.N * k,
    J: a.J * k,
  };
}

export function isSameDim(a: FullDimVector, b: FullDimVector): boolean {
  const eps = 1e-6;
  return (
    Math.abs(a.M - b.M) < eps &&
    Math.abs(a.L - b.L) < eps &&
    Math.abs(a.T - b.T) < eps &&
    Math.abs(a.I - b.I) < eps &&
    Math.abs(a.Theta - b.Theta) < eps &&
    Math.abs(a.N - b.N) < eps &&
    Math.abs(a.J - b.J) < eps
  );
}

export function formatDimVector(d: FullDimVector): string {
  const keys: (keyof FullDimVector)[] = ['M', 'L', 'T', 'I', 'Theta', 'N', 'J'];
  const labels: Record<keyof FullDimVector, string> = {
    M: 'M',
    L: 'L',
    T: 'T',
    I: 'I',
    Theta: 'Θ',
    N: 'N',
    J: 'J',
  };
  const parts: string[] = [];
  for (const k of keys) {
    const val = d[k];
    if (Math.abs(val) > 1e-6) {
      parts.push(val === 1 ? labels[k] : `${labels[k]}^${val}`);
    }
  }
  return parts.length === 0 ? '1 (無量綱)' : parts.join(' ');
}

interface Token {
  type: 'number' | 'ident' | 'op' | 'lparen' | 'rparen';
  value: string;
}

const KNOWN_FUNCTIONS = new Set(['sin', 'cos', 'tan', 'ln', 'log', 'exp', 'sqrt', 'abs']);

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let num = '';
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        num += expr[i++];
      }
      tokens.push({ type: 'number', value: num });
      continue;
    }
    if (/[a-zA-Z_\\]/.test(ch)) {
      let ident = '';
      while (i < expr.length && /[a-zA-Z0-9_']/.test(expr[i])) {
        ident += expr[i++];
      }
      tokens.push({ type: 'ident', value: ident });
      continue;
    }
    if ('+-*/^'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lparen', value: ch });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen', value: ch });
      i++;
      continue;
    }
    throw new Error(`無法辨識的數學字元: "${ch}"`);
  }
  return tokens;
}

interface EvalResult {
  dim: FullDimVector;
  numericValue?: number;
  identifiersUsed: Set<string>;
}

class ExprDimParser {
  private pos = 0;
  private tokens: Token[];
  private varMap: Map<string, VariableDef>;
  public identifiersUsed = new Set<string>();

  constructor(expr: string, variables: VariableDef[]) {
    this.tokens = tokenize(expr);
    this.varMap = new Map(variables.map((v) => [v.symbol, v]));
  }

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private consume(): Token {
    return this.tokens[this.pos++];
  }

  parse(): EvalResult {
    if (this.tokens.length === 0) {
      throw new Error('表達式不可為空');
    }
    const res = this.parseAddSub();
    if (this.pos < this.tokens.length) {
      throw new Error(`多餘的語法符號: "${this.tokens[this.pos].value}"`);
    }
    return res;
  }

  private parseAddSub(): EvalResult {
    let left = this.parseMulDiv();
    while (this.peek()?.type === 'op' && (this.peek()!.value === '+' || this.peek()!.value === '-')) {
      const op = this.consume().value;
      const right = this.parseMulDiv();
      if (!isSameDim(left.dim, right.dim)) {
        throw new Error(
          `加減法量綱不一致: [${formatDimVector(left.dim)}] ${op} [${formatDimVector(right.dim)}]`
        );
      }
      left = {
        dim: left.dim,
        numericValue:
          left.numericValue !== undefined && right.numericValue !== undefined
            ? op === '+'
              ? left.numericValue + right.numericValue
              : left.numericValue - right.numericValue
            : undefined,
        identifiersUsed: this.identifiersUsed,
      };
    }
    return left;
  }

  private parseMulDiv(): EvalResult {
    let left = this.parsePower();
    while (this.peek()?.type === 'op' && (this.peek()!.value === '*' || this.peek()!.value === '/')) {
      const op = this.consume().value;
      const right = this.parsePower();
      left = {
        dim: op === '*' ? addDim(left.dim, right.dim) : subDim(left.dim, right.dim),
        numericValue:
          left.numericValue !== undefined && right.numericValue !== undefined
            ? op === '*'
              ? left.numericValue * right.numericValue
              : right.numericValue !== 0
                ? left.numericValue / right.numericValue
                : undefined
            : undefined,
        identifiersUsed: this.identifiersUsed,
      };
    }
    return left;
  }

  private parsePower(): EvalResult {
    const base = this.parseUnary();
    if (this.peek()?.type === 'op' && this.peek()!.value === '^') {
      this.consume();
      const exp = this.parsePower();
      if (!isSameDim(exp.dim, ZERO_DIM)) {
        throw new Error(`指數必須為無量綱量，目前為 [${formatDimVector(exp.dim)}]`);
      }
      if (exp.numericValue === undefined) {
        if (!isSameDim(base.dim, ZERO_DIM)) {
          throw new Error('非無量綱量的指數必須為已知數值常數');
        }
        return { dim: ZERO_DIM, identifiersUsed: this.identifiersUsed };
      }
      return {
        dim: scaleDim(base.dim, exp.numericValue),
        numericValue:
          base.numericValue !== undefined ? Math.pow(base.numericValue, exp.numericValue) : undefined,
        identifiersUsed: this.identifiersUsed,
      };
    }
    return base;
  }

  private parseUnary(): EvalResult {
    if (this.peek()?.type === 'op' && (this.peek()!.value === '+' || this.peek()!.value === '-')) {
      const op = this.consume().value;
      const inner = this.parseUnary();
      return {
        dim: inner.dim,
        numericValue:
          inner.numericValue !== undefined
            ? op === '-'
              ? -inner.numericValue
              : inner.numericValue
            : undefined,
        identifiersUsed: this.identifiersUsed,
      };
    }
    return this.parsePrimary();
  }

  private parsePrimary(): EvalResult {
    const tok = this.peek();
    if (!tok) {
      throw new Error('預期運算元但已達結尾');
    }
    if (tok.type === 'number') {
      this.consume();
      return { dim: ZERO_DIM, numericValue: parseFloat(tok.value), identifiersUsed: this.identifiersUsed };
    }
    if (tok.type === 'lparen') {
      this.consume();
      const inner = this.parseAddSub();
      if (this.peek()?.type !== 'rparen') {
        throw new Error('括號未閉合');
      }
      this.consume();
      return inner;
    }
    if (tok.type === 'ident') {
      this.consume();
      if (KNOWN_FUNCTIONS.has(tok.value) && this.peek()?.type === 'lparen') {
        this.consume();
        const arg = this.parseAddSub();
        if (this.peek()?.type !== 'rparen') {
          throw new Error(`函數 ${tok.value} 括號未閉合`);
        }
        this.consume();
        if (tok.value === 'sqrt') {
          return { dim: scaleDim(arg.dim, 0.5), identifiersUsed: this.identifiersUsed };
        }
        if (tok.value === 'abs') {
          return { dim: arg.dim, identifiersUsed: this.identifiersUsed };
        }
        if (!isSameDim(arg.dim, ZERO_DIM)) {
          throw new Error(`超越函數 ${tok.value}() 的引數必須無量綱，目前為 [${formatDimVector(arg.dim)}]`);
        }
        return { dim: ZERO_DIM, identifiersUsed: this.identifiersUsed };
      }
      this.identifiersUsed.add(tok.value);
      const varDef = this.varMap.get(tok.value);
      if (!varDef) {
        if (tok.value === 'pi') {
          return { dim: ZERO_DIM, numericValue: Math.PI, identifiersUsed: this.identifiersUsed };
        }
        throw new Error(`表達式中的符號 "${tok.value}" 未定義於 variables 陣列中`);
      }
      const dim = varDef.dimension.is_dimensionless ? ZERO_DIM : normalizeDim(varDef.dimension.vector);
      return { dim, identifiersUsed: this.identifiersUsed };
    }
    throw new Error(`非預期的符號: "${tok.value}"`);
  }
}

export interface DimensionalCheckReport {
  valid: boolean;
  applicable: boolean;
  lhsDim?: string;
  rhsDim?: string;
  undefinedVariables: string[];
  errors: string[];
  warnings: string[];
}

export function checkFormulaDimensions(formula: FormulaEntry): DimensionalCheckReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const undefinedVariables: string[] = [];

  try {
    const lhsParser = new ExprDimParser(formula.expression.lhs, formula.variables);
    const lhsRes = lhsParser.parse();

    const rhsParser = new ExprDimParser(formula.expression.rhs, formula.variables);
    const rhsRes = rhsParser.parse();

    const usedSymbols = new Set([...lhsRes.identifiersUsed, ...rhsRes.identifiersUsed]);
    for (const v of formula.variables) {
      if (!usedSymbols.has(v.symbol)) {
        warnings.push(`變數 "${v.symbol}" (${v.name}) 已定義但未出現在表達式中`);
      }
    }

    if (!formula.dimensions.dimensional_check_applicable) {
      return {
        valid: true,
        applicable: false,
        undefinedVariables,
        errors,
        warnings,
      };
    }

    const lhsDimStr = formatDimVector(lhsRes.dim);
    const rhsDimStr = formatDimVector(rhsRes.dim);

    if (!isSameDim(lhsRes.dim, rhsRes.dim)) {
      errors.push(`公式左右兩側量綱不一致：左側 [${lhsDimStr}] ≠ 右側 [${rhsDimStr}]`);
    }

    return {
      valid: errors.length === 0,
      applicable: true,
      lhsDim: lhsDimStr,
      rhsDim: rhsDimStr,
      undefinedVariables,
      errors,
      warnings,
    };
  } catch (err) {
    errors.push(err instanceof Error ? err.message : '表達式解析失敗');
    return {
      valid: false,
      applicable: formula.dimensions.dimensional_check_applicable,
      undefinedVariables,
      errors,
      warnings,
    };
  }
}

export function convertUnitValue(
  value: number,
  fromUnit: string,
  toUnit: string,
  unitDef: UnitDef
): { ok: true; result: number } | { ok: false; error: string } {
  if (fromUnit === toUnit) {
    return { ok: true, result: value };
  }

  const toSi = (val: number, unit: string): number | null => {
    if (unit === unitDef.si_unit || unit === unitDef.symbol) return val;
    const alt = unitDef.common_alternatives.find((a) => a.unit === unit);
    if (!alt) return null;
    return val * alt.scale_to_si + alt.offset_to_si;
  };

  const fromSi = (siVal: number, unit: string): number | null => {
    if (unit === unitDef.si_unit || unit === unitDef.symbol) return siVal;
    const alt = unitDef.common_alternatives.find((a) => a.unit === unit);
    if (!alt || alt.scale_to_si === 0) return null;
    return (siVal - alt.offset_to_si) / alt.scale_to_si;
  };

  const siValue = toSi(value, fromUnit);
  if (siValue === null) {
    return { ok: false, error: `不支援的來源單位: ${fromUnit}` };
  }
  const targetValue = fromSi(siValue, toUnit);
  if (targetValue === null) {
    return { ok: false, error: `不支援的目標單位: ${toUnit}` };
  }
  return { ok: true, result: Number(targetValue.toPrecision(8)) };
}
