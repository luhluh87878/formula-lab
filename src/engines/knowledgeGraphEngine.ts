import { ConceptNode, FormulaEntry, FormulaProgress, FormulaRelation, RelationType } from '../types/formula';

export interface KnowledgeNodeRef {
  id: string;
  kind: 'formula' | 'concept' | 'stub';
  name: string;
  subject?: string;
}

export interface CycleReport {
  hasCycle: boolean;
  cycles: string[][];
}

const DAG_RELATION_TYPES: Set<RelationType> = new Set(['prerequisite', 'derived_from']);

export function detectDependencyCycles(
  formulas: FormulaEntry[],
  extraRelations: FormulaRelation[] = []
): CycleReport {
  const adj = new Map<string, string[]>();

  const addEdge = (from: string, to: string) => {
    if (!adj.has(from)) adj.set(from, []);
    adj.get(from)!.push(to);
  };

  for (const f of formulas) {
    for (const prereq of f.prerequisites) {
      addEdge(f.formula_id, prereq);
    }
    for (const rel of f.relations) {
      if (DAG_RELATION_TYPES.has(rel.relation_type)) {
        addEdge(rel.source_id || f.formula_id, rel.target_id);
      }
    }
  }

  for (const rel of extraRelations) {
    if (rel.source_id && DAG_RELATION_TYPES.has(rel.relation_type)) {
      addEdge(rel.source_id, rel.target_id);
    }
  }

  const state = new Map<string, 0 | 1 | 2>(); // 0 unvisited, 1 visiting, 2 visited
  const stack: string[] = [];
  const cycles: string[][] = [];

  const dfs = (node: string) => {
    state.set(node, 1);
    stack.push(node);

    for (const next of adj.get(node) ?? []) {
      const nextState = state.get(next) ?? 0;
      if (nextState === 1) {
        const idx = stack.indexOf(next);
        cycles.push([...stack.slice(idx), next]);
      } else if (nextState === 0) {
        dfs(next);
      }
    }

    stack.pop();
    state.set(node, 2);
  };

  for (const node of adj.keys()) {
    if ((state.get(node) ?? 0) === 0) {
      dfs(node);
    }
  }

  return { hasCycle: cycles.length > 0, cycles };
}

export function tracePrerequisitesBackward(
  targetFormulaId: string,
  formulas: FormulaEntry[],
  concepts: ConceptNode[]
): {
  orderedPath: KnowledgeNodeRef[];
  missingNodes: string[];
} {
  const formulaMap = new Map(formulas.map((f) => [f.formula_id, f]));
  const conceptMap = new Map(concepts.map((c) => [c.concept_id, c]));

  const visited = new Set<string>();
  const missingNodes: string[] = [];
  const deps = new Map<string, Set<string>>();

  const collect = (id: string) => {
    if (visited.has(id)) return;
    visited.add(id);

    const f = formulaMap.get(id);
    if (!f) {
      if (!conceptMap.has(id)) {
        missingNodes.push(id);
      }
      deps.set(id, new Set());
      return;
    }

    const prereqIds = new Set<string>(f.prerequisites);
    for (const rel of f.relations) {
      if (rel.relation_type === 'prerequisite' || rel.relation_type === 'derived_from') {
        prereqIds.add(rel.target_id);
      }
    }
    deps.set(id, prereqIds);
    for (const p of prereqIds) {
      collect(p);
    }
  };

  collect(targetFormulaId);

  // Topological sort (prerequisites first)
  const inDegree = new Map<string, number>();
  const reverseAdj = new Map<string, string[]>();

  for (const node of visited) {
    inDegree.set(node, 0);
    reverseAdj.set(node, []);
  }

  for (const [node, prereqs] of deps.entries()) {
    for (const p of prereqs) {
      if (visited.has(p)) {
        inDegree.set(node, (inDegree.get(node) ?? 0) + 1);
        reverseAdj.get(p)!.push(node);
      }
    }
  }

  const queue: string[] = [];
  for (const [node, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(node);
  }

  const orderedIds: string[] = [];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    orderedIds.push(curr);
    for (const next of reverseAdj.get(curr) ?? []) {
      const nextDeg = (inDegree.get(next) ?? 1) - 1;
      inDegree.set(next, nextDeg);
      if (nextDeg === 0) queue.push(next);
    }
  }

  const orderedPath: KnowledgeNodeRef[] = orderedIds.map((id) => {
    const f = formulaMap.get(id);
    if (f) return { id, kind: 'formula', name: f.name, subject: f.subject };
    const c = conceptMap.get(id);
    if (c) return { id, kind: 'concept', name: c.name, subject: c.subject };
    return { id, kind: 'stub', name: `待補齊節點 (${id})` };
  });

  return { orderedPath, missingNodes };
}

export function computeRecommendedLearningQueue(
  formulas: FormulaEntry[],
  concepts: ConceptNode[],
  progressMap: Map<string, FormulaProgress>
): {
  readyToLearn: FormulaEntry[];
  blockedByPrerequisites: Array<{ formula: FormulaEntry; unmetPrerequisites: KnowledgeNodeRef[] }>;
} {
  const formulaMap = new Map(formulas.map((f) => [f.formula_id, f]));
  const conceptMap = new Map(concepts.map((c) => [c.concept_id, c]));

  const isMastered = (id: string): boolean => {
    if (conceptMap.has(id)) return true; // Concepts are foundational definitions
    const p = progressMap.get(id);
    if (!p) return false;
    const scores = [p.memory, p.understanding, p.application].filter((s): s is number => s !== null);
    if (scores.length === 0) return false;
    const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
    return avg >= 60;
  };

  const readyToLearn: FormulaEntry[] = [];
  const blockedByPrerequisites: Array<{ formula: FormulaEntry; unmetPrerequisites: KnowledgeNodeRef[] }> = [];

  for (const f of formulas) {
    const p = progressMap.get(f.formula_id);
    const alreadyStarted = p && p.attempts_count > 0;
    if (alreadyStarted) continue;

    const prereqIds = new Set<string>(f.prerequisites);
    for (const rel of f.relations) {
      if (rel.relation_type === 'prerequisite' || rel.relation_type === 'derived_from') {
        prereqIds.add(rel.target_id);
      }
    }

    const unmet: KnowledgeNodeRef[] = [];
    for (const pid of prereqIds) {
      if (!isMastered(pid)) {
        const pf = formulaMap.get(pid);
        if (pf) {
          unmet.push({ id: pid, kind: 'formula', name: pf.name, subject: pf.subject });
        } else if (!conceptMap.has(pid)) {
          unmet.push({ id: pid, kind: 'stub', name: `待補齊 (${pid})` });
        }
      }
    }

    if (unmet.length === 0) {
      readyToLearn.push(f);
    } else {
      blockedByPrerequisites.push({ formula: f, unmetPrerequisites: unmet });
    }
  }

  return { readyToLearn, blockedByPrerequisites };
}
