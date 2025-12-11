import { create } from 'zustand';
import {
  Node,
  Edge,
  NodeChange,
  EdgeChange,
  applyNodeChanges,
  applyEdgeChanges,
  Connection,
  addEdge,
  Viewport, // Import Viewport for type
} from '@xyflow/react';
import { supabase } from '../integrations/supabase/client'; // Import supabase client
import { toast } from 'sonner'; // For notifications

export type NodeCategory = 'triggers' | 'ai' | 'logic' | 'data' | 'output';

export interface NodeData {
  label: string;
  type: string;
  category: NodeCategory;
  icon: string;
  config: Record<string, unknown>;
  [key: string]: unknown;
}

export type WorkflowNode = Node<NodeData>;

interface WorkflowState {
  nodes: WorkflowNode[];
  edges: Edge[];
  selectedNode: WorkflowNode | null;
  workflowId: string | null;
  workflowName: string;
  isDirty: boolean;
  isLoading: boolean; // Added isLoading state

  // Actions
  setNodes: (nodes: WorkflowNode[]) => void;
  setEdges: (edges: Edge[]) => void;
  onNodesChange: (changes: NodeChange<WorkflowNode>[]) => void;
  onEdgesChange: (changes: EdgeChange[]) => void;
  onConnect: (connection: Connection) => void;
  addNode: (node: WorkflowNode) => void;
  updateNodeConfig: (nodeId: string, config: Record<string, unknown>) => void;
  selectNode: (node: WorkflowNode | null) => void;
  deleteSelectedNode: () => void;
  setWorkflowId: (id: string | null) => void;
  setWorkflowName: (name: string) => void;
  setIsDirty: (dirty: boolean) => void;
  resetWorkflow: () => void;
  loadWorkflowById: (id: string) => Promise<void>; // New action
  saveWorkflow: (viewport: Viewport) => Promise<void>; // New action, viewport will be passed from builder
}
export const useWorkflowStore = create<WorkflowState>((set, get) => ({
  nodes: [],
  edges: [],
  selectedNode: null,
  workflowId: null,
  workflowName: 'Untitled Workflow',
  isDirty: false,
  isLoading: false, // Added isLoading to initial state

  setNodes: (nodes) => set({ nodes, isDirty: true }),
  setEdges: (edges) => set({ edges, isDirty: true }),
  
  onNodesChange: (changes) => {
    set({
      nodes: applyNodeChanges(changes, get().nodes) as WorkflowNode[],
      isDirty: true,
    });
  },
  
  onEdgesChange: (changes) => {
    set({
      edges: applyEdgeChanges(changes, get().edges),
      isDirty: true,
    });
  },
  
  onConnect: (connection) => {
    set({
      edges: addEdge(connection, get().edges),
      isDirty: true,
    });
  },
  
  addNode: (node) => {
    set({
      nodes: [...get().nodes, node],
      isDirty: true,
    });
  },
  
  updateNodeConfig: (nodeId, config) => {
    const updatedNodes = get().nodes.map((node) =>
      node.id === nodeId
        ? { ...node, data: { ...node.data, config: { ...node.data.config, ...config } } }
        : node
    );

    const { selectedNode } = get();
    const updatedSelectedNode =
      selectedNode?.id === nodeId
        ? updatedNodes.find((n) => n.id === nodeId) || null
        : selectedNode;

    set({
      nodes: updatedNodes,
      selectedNode: updatedSelectedNode,
      isDirty: true,
    });
  },
  
  selectNode: (node) => set({ selectedNode: node }),
  
  deleteSelectedNode: () => {
    const { selectedNode, nodes, edges } = get();
    if (!selectedNode) return;
    
    set({
      nodes: nodes.filter((n) => n.id !== selectedNode.id),
      edges: edges.filter((e) => e.source !== selectedNode.id && e.target !== selectedNode.id),
      selectedNode: null,
      isDirty: true,
    });
  },
  
  setWorkflowId: (id) => set({ workflowId: id }),
  setWorkflowName: (name) => set({ workflowName: name, isDirty: true }),
  setIsDirty: (dirty) => set({ isDirty: dirty }),
  
  resetWorkflow: () => set({
    nodes: [],
    edges: [],
    selectedNode: null,
    workflowId: null,
    workflowName: 'Untitled Workflow',
    isDirty: false,
  }),

  // New action to load a workflow by ID
  loadWorkflowById: async (id: string) => {
    set({ isLoading: true });
    try {
      const { data, error } = await supabase
        .from('workflows')
        .select('name, nodes, edges, id, viewport')
        .eq('id', id)
        .single();

      if (error) {
        throw error;
      }

      if (data) {
        set({
          workflowId: data.id,
          workflowName: data.name,
          nodes: data.nodes as WorkflowNode[],
          edges: data.edges as Edge[],
          // @ts-expect-error TODO: Fix type for viewport
          viewport: data.viewport || { x: 0, y: 0, zoom: 1 },
          isDirty: false,
        });
      } else {
        toast.error('Workflow not found.');
        get().resetWorkflow();
      }
    } catch (error) {
      console.error('Error loading workflow:', error);
      toast.error('Failed to load workflow.');
      get().resetWorkflow();
    } finally {
      set({ isLoading: false });
    }
  },

  // New action to save the current workflow
  saveWorkflow: async (viewport: Viewport) => {
    set({ isLoading: true });
    const state = get();
    const { workflowId, workflowName, nodes, edges } = state;

    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError || !userData?.user) {
        throw new Error('User not authenticated.');
      }
      const userId = userData.user.id;

      const workflowData = {
        name: workflowName,
        nodes: nodes,
        edges: edges,
        viewport: viewport,
        user_id: userId,
      };

      if (workflowId) {
        // Update existing workflow
        const { error } = await supabase
          .from('workflows')
          .update(workflowData)
          .eq('id', workflowId);

        if (error) {
          throw error;
        }
        toast.success('Workflow saved successfully!');
      } else {
        // Create new workflow
        const { data, error } = await supabase
          .from('workflows')
          .insert([workflowData])
          .select('id')
          .single();

        if (error) {
          throw error;
        }
        if (data) {
          set({ workflowId: data.id });
          toast.success('Workflow created and saved successfully!');
        }
      }
      set({ isDirty: false });
    } catch (error: unknown) { // Changed to unknown
      console.error('Error saving workflow:', error);
      // Safely access error message if it's an Error instance
      const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
      toast.error(`Failed to save workflow: ${errorMessage}`);
    } finally {
      set({ isLoading: false });
    }
  },
}));
