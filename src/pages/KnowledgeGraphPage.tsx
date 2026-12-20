import React, { useEffect, useMemo, useRef, useState } from 'react';
import cytoscape from 'cytoscape';
import dagre from 'cytoscape-dagre';
import { useApp } from '../context/AppContext';
import { EmptyKnowledgeState } from '../components/EmptyKnowledgeState';
import { RELATION_META, RelationType, SUBJECT_META } from '../types/formula';
import { tracePrerequisitesBackward } from '../engines/knowledgeGraphEngine';
import { KatexMath } from '../components/KatexMath';

cytoscape.use(dagre);

export const KnowledgeGraphPage: React.FC = () => {
  const { formulas, concepts } = useApp();
  const containerRef = useRef<HTMLDivElement>(null);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [activeRelations, setActiveRelations] = useState<Set<RelationType>>(
    () => new Set(Object.keys(RELATION_META) as RelationType[])
  );

  const toggleRelation = (rt: RelationType) => {
    setActiveRelations((prev) => {
      const next = new Set(prev);
      if (next.has(rt)) next.delete(rt);
      else next.add(rt);
      return next;
    });
  };

  const elements = useMemo(() => {
    const nodes: cytoscape.ElementDefinition[] = [];
    const nodeIds = new Set<string>();

    for (const c of concepts) {
      nodeIds.add(c.concept_id);
      nodes.push({
        data: {
          id: c.concept_id,
          label: `[概念] ${c.name}`,
          color: SUBJECT_META[c.subject].color,
          shape: 'round-rectangle',
        },
      });
    }

    for (const f of formulas) {
      nodeIds.add(f.formula_id);
      nodes.push({
        data: {
          id: f.formula_id,
          label: f.name,
          color: SUBJECT_META[f.subject].color,
          shape: 'ellipse',
        },
      });
    }

    const edges: cytoscape.ElementDefinition[] = [];
    const addEdge = (id: string, source: string, target: string, type: RelationType) => {
      if (!activeRelations.has(type)) return;
      if (!nodeIds.has(target)) {
        nodeIds.add(target);
        nodes.push({
          data: {
            id: target,
            label: `待補齊 (${target})`,
            color: '#94a3b8',
            shape: 'diamond',
          },
        });
      }
      edges.push({
        data: {
          id,
          source,
          target,
          label: RELATION_META[type].label,
          color: RELATION_META[type].color,
          lineStyle: RELATION_META[type].style,
        },
      });
    };

    for (const f of formulas) {
      f.prerequisites.forEach((p, idx) => {
        addEdge(`prereq_${f.formula_id}_${p}_${idx}`, f.formula_id, p, 'prerequisite');
      });
      f.relations.forEach((r) => {
        addEdge(r.relation_id, r.source_id || f.formula_id, r.target_id, r.relation_type);
      });
    }

    return [...nodes, ...edges];
  }, [formulas, concepts, activeRelations]);

  useEffect(() => {
    if (!containerRef.current || formulas.length === 0) return;

    const cy = cytoscape({
      container: containerRef.current,
      elements,
      style: [
        {
          selector: 'node',
          style: {
            label: 'data(label)',
            'background-color': 'data(color)',
            color: '#0f172a',
            'font-size': '11px',
            'text-valign': 'bottom',
            'text-margin-y': 6,
            'text-wrap': 'wrap',
            'text-max-width': '110px',
            width: 32,
            height: 32,
            shape: 'data(shape)' as any,
          },
        },
        {
          selector: 'edge',
          style: {
            width: 2,
            'line-color': 'data(color)',
            'target-arrow-color': 'data(color)',
            'target-arrow-shape': 'triangle',
            'curve-style': 'bezier',
            'line-style': 'data(lineStyle)' as any,
            label: 'data(label)',
            'font-size': '9px',
            color: '#475569',
            'text-rotation': 'autorotate',
          },
        },
      ],
      layout: {
        name: 'dagre',
        rankDir: 'BT',
        nodeSep: 50,
        rankSep: 70,
      } as any,
    });

    cy.on('tap', 'node', (evt) => {
      setSelectedNodeId(evt.target.id());
    });

    return () => {
      cy.destroy();
    };
  }, [elements, formulas.length]);

  const selectedFormula = formulas.find((f) => f.formula_id === selectedNodeId);
  const selectedConcept = concepts.find((c) => c.concept_id === selectedNodeId);
  const trace = useMemo(
    () => (selectedFormula ? tracePrerequisitesBackward(selectedFormula.formula_id, formulas, concepts) : null),
    [selectedFormula, formulas, concepts]
  );

  if (formulas.length === 0) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">知識關聯圖 Knowledge Graph</h1>
        <EmptyKnowledgeState />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">知識關聯圖 Knowledge Graph</h1>
        <p className="mt-1 text-sm text-slate-600">
          以不同顏色與線型區分「先備知識、推導來源、共享變數、容易混淆、共同應用」等 9 種語意關係。點擊節點可反向追蹤先備路徑。
        </p>
      </div>

      {/* Relation Filter Chips */}
      <div className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
        {(Object.keys(RELATION_META) as RelationType[]).map((rt) => {
          const active = activeRelations.has(rt);
          return (
            <button
              key={rt}
              onClick={() => toggleRelation(rt)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                active ? 'border-slate-800 bg-slate-900 text-white' : 'border-slate-200 bg-slate-50 text-slate-500'
              }`}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: RELATION_META[rt].color }}
              />
              {RELATION_META[rt].label}
            </button>
          );
        })}
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <div
            ref={containerRef}
            className="h-[480px] w-full rounded-xl border border-slate-200 bg-white shadow-sm"
          />
        </div>

        <aside className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900">節點資訊與先備知識回溯</h2>
          {!selectedNodeId ? (
            <p className="mt-3 text-xs text-slate-500">請點擊圖譜中的任一公式或概念節點。</p>
          ) : selectedFormula ? (
            <div className="mt-3 space-y-3 text-xs">
              <div className="font-semibold text-slate-900 text-sm">{selectedFormula.name}</div>
              <div className="rounded bg-slate-50 p-2.5 text-center">
                <KatexMath latex={selectedFormula.expression.latex} block />
              </div>
              {trace && (
                <div>
                  <div className="font-medium text-slate-700">建議學習順序（從基礎到目標）：</div>
                  <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-slate-600">
                    {trace.orderedPath.map((n) => (
                      <li key={n.id}>
                        <span className="font-medium text-slate-800">{n.name}</span>
                        {n.kind === 'stub' && <span className="ml-1 text-amber-600">(待匯入)</span>}
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          ) : selectedConcept ? (
            <div className="mt-3 space-y-2 text-xs">
              <div className="font-semibold text-slate-900 text-sm">[概念] {selectedConcept.name}</div>
              <p className="text-slate-600">{selectedConcept.description}</p>
            </div>
          ) : (
            <div className="mt-3 text-xs text-amber-700">
              此為尚未匯入的佔位節點（{selectedNodeId}），可於 AI 匯入中心補齊。
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
