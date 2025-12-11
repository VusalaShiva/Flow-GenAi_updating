import { useEffect, useCallback, useState } from 'react';
import {supabase} from '@/integrations/supabase/client';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { useWorkflowStore, WorkflowNode } from '@/stores/workflowStore';
// import { supabase } from '@/integrations/supabase/client'; // Supabase moved to store
// import { toast } from '@/hooks/use-toast'; // Replaced by sonner in store
import { NodeTypeDefinition } from '@/components/workflow/nodeTypes';
import WorkflowHeader from '@/components/workflow/WorkflowHeader';
import NodeLibrary from '@/components/workflow/NodeLibrary';
import WorkflowCanvas from '@/components/workflow/WorkflowCanvas';
import PropertiesPanel from '@/components/workflow/PropertiesPanel';
import { Edge, ReactFlowInstance } from '@xyflow/react'; // Removed useReactFlow, added ReactFlowInstance type
// import { Json } from '@/integrations/supabase/types'; // Not needed anymore as store handles types

import { Button } from '@/components/ui/button'; // Added Button
import { toast } from '@/hooks/use-toast'; // Added toast}
import { Loader2, Save } from 'lucide-react'; // Added Loader2 and Save icon
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'; // Added Tooltip components

export default function WorkflowBuilder() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  //const [isSaving, setIsSaving] = useState(false); // isSaving handled by store's isLoading
  const [isRunning, setIsRunning] = useState(false);
  const [reactFlowInstance, setReactFlowInstance] = useState<ReactFlowInstance | null>(null); // State to store reactFlowInstance

  const {
    nodes,
    edges,
    workflowId, // Added workflowId
    workflowName, // Added workflowName
    isDirty,
    isLoading, // Added isLoading
    loadWorkflowById, // Added loadWorkflowById
    saveWorkflow, // Added saveWorkflow
    setWorkflowId,
    setWorkflowName,
    // setNodes, // Not needed directly here anymore, handled by loadWorkflowById
    // setEdges, // Not needed directly here anymore, handled by loadWorkflowById
    // setIsDirty, // Not needed directly here anymore, handled by loadWorkflowById
    resetWorkflow,
  } = useWorkflowStore();

  // Load workflow if editing
  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/signin');
    }
  }, [user, authLoading, navigate]);

  useEffect(() => {
    if (id && id !== 'new' && user) {
      loadWorkflowById(id);
    } else {
      resetWorkflow();
    }
  }, [id, user, loadWorkflowById, resetWorkflow]);

  const handleSave = useCallback(async () => {
    if (!user) {
      // toast will be handled by store
      return;
    }
    if (!reactFlowInstance) {
      console.error('React Flow instance not available for saving.');
      return;
    }
    const viewport = reactFlowInstance.getViewport(); // Access getViewport from the instance
    await saveWorkflow(viewport);
    if (!workflowId) { // If it was a new workflow, navigate to its ID
      navigate(`/workflow/${useWorkflowStore.getState().workflowId}`, { replace: true });
    }
  }, [user, saveWorkflow, reactFlowInstance, workflowId, navigate]);

  const handleRun = useCallback(async () => {
    const workflowId = useWorkflowStore.getState().workflowId;
    
    if (nodes.length === 0) {
      toast({
        title: 'No nodes',
        description: 'Add some nodes to your workflow before running',
        variant: 'destructive',
      });
      return;
    }

    if (!workflowId) {
      toast({
        title: 'Save required',
        description: 'Please save your workflow before running',
        variant: 'destructive',
      });
      return;
    }

    setIsRunning(true);
    toast({
      title: 'Running workflow',
      description: 'Execution started...',
    });

    try {
      const { data, error } = await supabase.functions.invoke('execute-workflow', {
        body: { workflowId, input: {} },
      });

      if (error) throw error;

      toast({
        title: data.status === 'success' ? 'Execution complete' : 'Execution failed',
        description: data.status === 'success' 
          ? `Completed in ${data.durationMs}ms` 
          : data.error || 'Unknown error',
        variant: data.status === 'success' ? 'default' : 'destructive',
      });

      if (data.executionId) {
        navigate(`/execution/${data.executionId}`);
      }
    } catch (error) {
      console.error('Execution error:', error);
      toast({
        title: 'Error',
        description: 'Failed to execute workflow',
        variant: 'destructive',
      });
    } finally {
      setIsRunning(false);
    }
  }, [nodes, navigate]);


  const onDragStart = useCallback((event: React.DragEvent, nodeType: NodeTypeDefinition) => {
    event.dataTransfer.setData('application/reactflow', JSON.stringify(nodeType));
    event.dataTransfer.effectAllowed = 'move';
  }, []);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="h-screen flex flex-col bg-background overflow-hidden">
      {isLoading && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
          <Loader2 className="h-10 w-10 animate-spin text-primary" />
        </div>
      )}
      <WorkflowHeader
        onSave={handleSave}
        onRun={handleRun}
        isSaving={isLoading} // Use store's isLoading for saving state
        isRunning={isRunning}
        workflowName={workflowName}
        setWorkflowName={setWorkflowName}
        isDirty={isDirty}
      />
      <div className="flex-1 flex overflow-hidden">
        <NodeLibrary onDragStart={onDragStart} />
        <WorkflowCanvas setReactFlowInstance={setReactFlowInstance} />
        <PropertiesPanel />
      </div>
    </div>
  );
}
