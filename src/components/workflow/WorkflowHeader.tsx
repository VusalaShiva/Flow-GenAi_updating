import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Play, Save, Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useWorkflowStore } from '@/stores/workflowStore';
import WebhookSettings from './WebhookSettings';
import ScheduleSettings from './ScheduleSettings';

interface WorkflowHeaderProps {
  onSave: () => void;
  onRun: () => void;
  isRunning: boolean; // Re-added as it's a local state in WorkflowBuilder
}

export default function WorkflowHeader({ onSave, onRun, isRunning }: WorkflowHeaderProps) {
  const navigate = useNavigate();
  const { workflowId, workflowName, setWorkflowName, isDirty, isLoading: isSavingWorkflow } = useWorkflowStore(); // Renamed isLoading to isSavingWorkflow for clarity
  const [isEditing, setIsEditing] = useState(false);

  return (
    <header className="h-14 border-b border-border bg-card flex items-center justify-between px-4">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate('/workflows')}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        
        <div className="flex items-center gap-2">
          {isEditing ? (
            <Input
              value={workflowName}
              onChange={(e) => setWorkflowName(e.target.value)}
              onBlur={() => setIsEditing(false)}
              onKeyDown={(e) => e.key === 'Enter' && setIsEditing(false)}
              className="h-8 w-64"
              autoFocus
            />
          ) : (
            <button
              onClick={() => setIsEditing(true)}
              className="text-lg font-semibold hover:text-primary transition-colors"
            >
              {workflowName}
            </button>
          )}
          {isDirty && (
            <Badge variant="secondary" className="text-xs">
              Unsaved
            </Badge>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <ScheduleSettings workflowId={workflowId} />
        <WebhookSettings workflowId={workflowId} />
        
        <Button variant="outline" size="sm" onClick={onSave} disabled={isSavingWorkflow || !isDirty}>
          <Save className="mr-2 h-4 w-4" />
          {isSavingWorkflow ? 'Saving...' : 'Save'}
        </Button>
        
        <Button size="sm" className="gradient-primary text-primary-foreground" onClick={onRun} disabled={isRunning}>
          <Play className="mr-2 h-4 w-4" />
          {isRunning ? 'Running...' : 'Run'}
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon">
              <Settings className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem>Workflow Settings</DropdownMenuItem>
            <DropdownMenuItem>Version History</DropdownMenuItem>
            <DropdownMenuItem>Export as JSON</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-destructive">Delete Workflow</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}