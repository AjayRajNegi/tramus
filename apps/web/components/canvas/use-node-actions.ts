"use client";

import { type Edge, type InternalNode, useReactFlow } from "@xyflow/react";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { toast } from "sonner";
import {
  type ApiNode,
  NODE_HEIGHT,
  NODE_WIDTH,
} from "@/lib/helper/canvas/nodes";
import { nodeLabel } from "@/lib/helper/canvas/use-canvas-graph";
import { sendTab } from "@/lib/request/run-request";
import { stripFileContents } from "@/lib/store/w/helpers";
import { findScenarioNode } from "@/lib/store/w/ops";
import type { EndpointId, NodeId, Point } from "@/lib/store/w/types";
import { useWorkspaceStore } from "@/lib/store/w/workspace.store";
import { useCanvasUi } from "./canvas-ui-store";

const current = () => {
  const s = useWorkspaceStore.getState();
  return { s, w: s.workspaces[s.activeWorkspaceId] };
};

/**
 * Actions on a canvas step, shared by the node context menu, the details
 * panel and the sidebar. Needs a <ReactFlowProvider> above it.
 */
export function useNodeActions() {
  const rf = useReactFlow<ApiNode, Edge>();
  const router = useRouter();

  return useMemo(() => {
    const centerOn = (node: InternalNode<ApiNode> | ApiNode) => {
      const width = node.measured?.width ?? NODE_WIDTH;
      const height = node.measured?.height ?? NODE_HEIGHT;
      void rf.setCenter(
        node.position.x + width / 2,
        node.position.y + height / 2,
        { duration: 300, zoom: Math.max(rf.getZoom(), 1) },
      );
    };

    /** Select a step and scroll it into view. */
    const focus = (id: NodeId) => {
      current().s.selectNode(id);
      const node = rf.getNode(id);
      if (node) centerOn(node);
      else useCanvasUi.setState({ pendingFocusId: id });
    };

    /** The step's tab in the active scenario, opened if needed. */
    const tabFor = (id: NodeId) => {
      const { s, w } = current();
      const node = w?.nodes[id];
      if (!w || !node) return null;
      if (!w.endpoints[node.endpointId]) {
        toast.error("This step's endpoint has been deleted.");
        return null;
      }
      const tabId = s.openTab(w.id, {
        endpointId: node.endpointId,
        scenarioId: w.activeScenarioId,
        seed: { draft: node.requestSnapshot },
      });
      return tabId ? { tabId, wsId: w.id } : null;
    };

    const isReadOnly = () => {
      const { w } = current();
      const archived = w?.scenarios[w.activeScenarioId]?.archived ?? false;
      if (archived) toast.error("Archived scenarios are read-only.");
      return archived;
    };

    return {
      /**
       * Put an endpoint on the active scenario's canvas, or show the node it
       * already has there (one node per endpoint).
       */
      addEndpoint: (
        endpointId: EndpointId,
        opts?: { parentId?: NodeId; position?: Point },
      ) => {
        const { s, w } = current();
        const endpoint = w?.endpoints[endpointId];
        if (!w || !endpoint || isReadOnly()) return;

        const existing = findScenarioNode(w, w.activeScenarioId, endpointId);
        if (existing) {
          toast(`“${endpoint.name}” is already on this canvas.`);
          focus(existing.id);
          return;
        }
        const id = s.addNode(
          w.id,
          {
            endpointId,
            requestId: crypto.randomUUID(),
            snapshot: stripFileContents(endpoint.definition),
          },
          opts,
        );
        focus(id);
      },

      /** Scroll to a node already on the canvas (without selecting it). */
      center: centerOn,

      detach: (id: NodeId) => {
        const { s, w } = current();
        if (w && !isReadOnly()) s.setParent(w.id, id, null);
      },

      focus,

      fork: (id: NodeId) => {
        const { w } = current();
        const node = w?.nodes[id];
        if (!w || !node) return;
        useCanvasUi.setState({
          forkTarget: { label: nodeLabel(w.endpoints, node), nodeId: id },
        });
      },

      openInEditor: (id: NodeId) => {
        if (tabFor(id)) router.push("/editor");
      },

      remove: (id: NodeId) => {
        // Through React Flow, so the confirmation in onBeforeDelete runs.
        void rf.deleteElements({ nodes: [{ id }] });
      },

      /** Send the step's request again in the active scenario. */
      send: (id: NodeId) => {
        if (isReadOnly()) return;
        const ref = tabFor(id);
        if (ref) void sendTab(ref.wsId, ref.tabId);
      },

      setAsHead: (id: NodeId) => {
        const { s, w } = current();
        if (w && !isReadOnly()) s.setScenarioHead(w.id, w.activeScenarioId, id);
      },
    };
  }, [rf, router]);
}

export type NodeActions = ReturnType<typeof useNodeActions>;
