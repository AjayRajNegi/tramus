"use client";

import { type Edge, MarkerType } from "@xyflow/react";
import { useMemo } from "react";
import { constructGraph } from "@/lib/helper/canvas/edges";
import { type ApiNode, describeOutcome } from "@/lib/helper/canvas/nodes";
import { getAncestry } from "@/lib/store/w/graph";
import type {
  EndpointId,
  NodeId,
  TimelineNode,
  Workspace,
} from "@/lib/store/w/types";

export type CanvasGraph = {
  nodes: ApiNode[];
  edges: Edge[];
  /** Store nodes drawn on this scenario's canvas, by id. */
  visible: Record<NodeId, TimelineNode>;
  inheritedIds: Set<NodeId>;
  /** Endpoint id → this scenario's own node for it (one per endpoint). */
  ownNodeByEndpoint: Map<EndpointId, NodeId>;
  readOnly: boolean;
};

export function nodeLabel(
  endpoints: Workspace["endpoints"],
  node: TimelineNode,
): string {
  const name = endpoints[node.endpointId]?.name.trim();
  if (name) return name;
  const { method, url } = node.requestSnapshot;
  return `${method} ${url}`.trim();
}

/**
 * What the canvas draws for the active scenario: its own nodes plus every
 * step they descend from. A fork owns no nodes at first, so without its
 * lineage its canvas would be empty.
 */
export function useCanvasGraph(ws: Workspace): CanvasGraph {
  const { nodes: storeNodes, activeScenarioId, scenarios } = ws;
  const scenario = scenarios[activeScenarioId];
  const headNodeId = scenario?.headNodeId ?? null;
  const readOnly = scenario?.archived ?? false;

  const lineage = useMemo(() => {
    const visible: Record<NodeId, TimelineNode> = {};
    const inheritedIds = new Set<NodeId>();
    const ownNodeByEndpoint = new Map<EndpointId, NodeId>();

    const include = (id: NodeId) => {
      for (const ancestorId of getAncestry(storeNodes, id)) {
        const node = storeNodes[ancestorId];
        if (!node || visible[ancestorId]) continue;
        visible[ancestorId] = node;
        if (node.scenarioId !== activeScenarioId) inheritedIds.add(ancestorId);
      }
    };

    if (headNodeId) include(headNodeId);
    for (const node of Object.values(storeNodes)) {
      if (node.scenarioId !== activeScenarioId) continue;
      include(node.id);
      ownNodeByEndpoint.set(node.endpointId, node.id);
    }
    return { inheritedIds, ownNodeByEndpoint, visible };
  }, [storeNodes, activeScenarioId, headNodeId]);

  const { positionOverrides, endpoints } = ws;
  const graph = useMemo(() => {
    const { visible, inheritedIds } = lineage;
    const base = constructGraph(visible, positionOverrides);

    const nodes = base.nodes.map((n): ApiNode => {
      const record = visible[n.id];
      const inherited = inheritedIds.has(n.id);
      const label = record ? nodeLabel(endpoints, record) : n.data.label;
      const outcome = record?.outcome;
      return {
        ...n,
        ariaLabel: `${label}, ${describeOutcome(outcome)}${
          inherited ? ", from parent scenario" : ""
        }`,
        // `group/node` lets the node body style the wrapper's keyboard focus.
        className: "group/node outline-none",
        data: {
          inherited,
          isHead: n.id === headNodeId,
          label,
          method: record?.requestSnapshot.method,
          outcome,
          ownerScenario: record
            ? scenarios[record.scenarioId]?.name
            : undefined,
          url: record?.requestSnapshot.url,
        },
        // Inherited steps belong to another scenario's history: show them,
        // but don't let this scenario delete them or change their parent.
        deletable: !readOnly && !inherited,
      };
    });

    const edges = base.edges.map((e): Edge => {
      const editable = !readOnly && !inheritedIds.has(e.target);
      return {
        ...e,
        deletable: editable,
        markerEnd: { height: 16, type: MarkerType.ArrowClosed, width: 16 },
        reconnectable: editable,
      };
    });

    return { edges, nodes };
  }, [lineage, positionOverrides, readOnly, headNodeId, scenarios, endpoints]);

  return { ...graph, ...lineage, readOnly };
}
