import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/integrations/supabase/client';
import { 
  Zap, ArrowLeft, Clock, CheckCircle, XCircle, Loader2, 
  RefreshCw, ChevronDown, ChevronRight 
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { toast } from '@/hooks/use-toast';
import { Tables, Json } from '@/integrations/supabase/types';

type Execution = Tables<'executions'> & {
  workflows?: { name: string } | null;
};

interface ExecutionLog {
  nodeId: string;
  nodeName: string;
  status: 'running' | 'success' | 'failed' | 'skipped';
  startedAt: string;
  finishedAt?: string;
  input?: unknown;
  output?: unknown;
  error?: string;
}

export default function ExecutionDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [execution, setExecution] = useState<Execution | null>(null);
  const [loading, setLoading] = useState(true);
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/signin');
    }
  }, [user, authLoading, navigate]);

  useEffect(() => {
    if (id && user) {
      loadExecution(id);
    }
  }, [id, user]);

  const loadExecution = async (executionId: string) => {
    try {
      const { data, error } = await supabase
        .from('executions')
        .select('*, workflows(name)')
        .eq('id', executionId)
        .single();

      if (error) throw error;
      setExecution(data);
    } catch (error) {
      console.error('Error loading execution:', error);
      toast({
        title: 'Error',
        description: 'Failed to load execution details',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const retryExecution = async () => {
    if (!execution) return;
    
    try {
      toast({ title: 'Retrying...', description: 'Starting execution' });
      
      const { data, error } = await supabase.functions.invoke('execute-workflow', {
        body: { workflowId: execution.workflow_id, input: execution.input },
      });

      if (error) throw error;

      toast({
        title: data.status === 'success' ? 'Success' : 'Failed',
        description: data.status === 'success' ? 'Workflow executed successfully' : 'Workflow execution failed',
        variant: data.status === 'success' ? 'default' : 'destructive',
      });

      // Navigate to new execution
      if (data.executionId) {
        navigate(`/execution/${data.executionId}`);
      }
    } catch (error) {
      console.error('Retry error:', error);
      toast({
        title: 'Error',
        description: 'Failed to retry execution',
        variant: 'destructive',
      });
    }
  };

  const toggleNode = (nodeId: string) => {
    setExpandedNodes(prev => {
      const next = new Set(prev);
      if (next.has(nodeId)) {
        next.delete(nodeId);
      } else {
        next.add(nodeId);
      }
      return next;
    });
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'success': return <CheckCircle className="h-4 w-4 text-success" />;
      case 'failed': return <XCircle className="h-4 w-4 text-destructive" />;
      case 'running': return <Loader2 className="h-4 w-4 text-primary animate-spin" />;
      default: return <Clock className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'success': return 'bg-success/10 text-success border-success/20';
      case 'failed': return 'bg-destructive/10 text-destructive border-destructive/20';
      case 'running': return 'bg-primary/10 text-primary border-primary/20';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  const formatDuration = (ms: number | null) => {
    if (!ms) return '-';
    if (ms < 1000) return `${ms}ms`;
    return `${(ms / 1000).toFixed(2)}s`;
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (!user || !execution) return null;

  const logs = (execution.logs as unknown as ExecutionLog[]) || [];

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => navigate('/executions')}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg gradient-primary">
                <Zap className="h-5 w-5 text-primary-foreground" />
              </div>
              <div>
                <span className="text-lg font-bold">{execution.workflows?.name || 'Execution'}</span>
                <div className="text-xs text-muted-foreground font-mono">{execution.id.slice(0, 8)}...</div>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className={getStatusColor(execution.status)}>
              {execution.status}
            </Badge>
            {execution.status === 'failed' && (
              <Button size="sm" onClick={retryExecution}>
                <RefreshCw className="mr-2 h-4 w-4" /> Retry
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        {/* Summary */}
        <div className="grid gap-4 md:grid-cols-4 mb-8">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Status</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                {getStatusIcon(execution.status)}
                <span className="font-semibold capitalize">{execution.status}</span>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Duration</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-xl font-bold">{formatDuration(execution.duration_ms)}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Started</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-sm">{new Date(execution.started_at).toLocaleString()}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Trigger</CardTitle>
            </CardHeader>
            <CardContent>
              <Badge variant="secondary">{execution.trigger}</Badge>
            </CardContent>
          </Card>
        </div>

        {/* Error Message */}
        {execution.error && (
          <Card className="mb-8 border-destructive/50">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-destructive">Error</CardTitle>
            </CardHeader>
            <CardContent>
              <pre className="text-sm text-destructive whitespace-pre-wrap font-mono bg-destructive/10 p-3 rounded">
                {execution.error}
              </pre>
            </CardContent>
          </Card>
        )}

        {/* Execution Logs */}
        <Card>
          <CardHeader>
            <CardTitle>Execution Steps</CardTitle>
          </CardHeader>
          <CardContent>
            {logs.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">No execution logs available</p>
            ) : (
              <div className="space-y-2">
                {logs.map((log, index) => (
                  <Collapsible
                    key={log.nodeId}
                    open={expandedNodes.has(log.nodeId)}
                    onOpenChange={() => toggleNode(log.nodeId)}
                  >
                    <CollapsibleTrigger asChild>
                      <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted cursor-pointer transition-colors">
                        <div className="flex items-center gap-3">
                          <div className="flex h-6 w-6 items-center justify-center rounded-full bg-muted-foreground/20 text-xs font-medium">
                            {index + 1}
                          </div>
                          {getStatusIcon(log.status)}
                          <span className="font-medium">{log.nodeName}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <Badge variant="outline" className={getStatusColor(log.status)}>
                            {log.status}
                          </Badge>
                          {expandedNodes.has(log.nodeId) ? (
                            <ChevronDown className="h-4 w-4" />
                          ) : (
                            <ChevronRight className="h-4 w-4" />
                          )}
                        </div>
                      </div>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <div className="ml-9 mt-2 space-y-3 border-l-2 border-muted pl-4 pb-2">
                        {log.input !== undefined && (
                          <div>
                            <div className="text-xs font-semibold uppercase text-muted-foreground mb-1">Input</div>
                            <pre className="text-xs bg-muted p-2 rounded overflow-x-auto max-h-40">
                              {JSON.stringify(log.input, null, 2)}
                            </pre>
                          </div>
                        )}
                        {log.output !== undefined && (
                          <div>
                            <div className="text-xs font-semibold uppercase text-muted-foreground mb-1">Output</div>
                            <pre className="text-xs bg-muted p-2 rounded overflow-x-auto max-h-40">
                              {JSON.stringify(log.output, null, 2)}
                            </pre>
                          </div>
                        )}
                        {log.error && (
                          <div>
                            <div className="text-xs font-semibold uppercase text-destructive mb-1">Error</div>
                            <pre className="text-xs bg-destructive/10 text-destructive p-2 rounded">
                              {log.error}
                            </pre>
                          </div>
                        )}
                      </div>
                    </CollapsibleContent>
                  </Collapsible>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Input/Output */}
        <div className="grid gap-4 md:grid-cols-2 mt-8">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Input</CardTitle>
            </CardHeader>
            <CardContent>
              <pre className="text-xs bg-muted p-3 rounded overflow-x-auto max-h-60">
                {JSON.stringify(execution.input, null, 2) || 'null'}
              </pre>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Output</CardTitle>
            </CardHeader>
            <CardContent>
              <pre className="text-xs bg-muted p-3 rounded overflow-x-auto max-h-60">
                {JSON.stringify(execution.output, null, 2) || 'null'}
              </pre>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
