'use client';

import React, { useState, useEffect } from 'react';
import { LocalMemoryStore } from '@/lib/storage/memory-store';
import { StoredIntention } from '@/lib/types/intent';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  Trash2, 
  CheckCircle, 
  Clock, 
  Brain, 
  Download, 
  Upload, 
  AlertTriangle,
  RefreshCw
} from 'lucide-react';
import { format } from 'date-fns';

interface IntentionManagerProps {
  onIntentionDeleted?: (id: string) => void;
  onIntentionCompleted?: (id: string) => void;
}

export function IntentionManager({ onIntentionDeleted, onIntentionCompleted }: IntentionManagerProps) {
  const [memoryStore] = useState(() => new LocalMemoryStore());
  const [intentions, setIntentions] = useState<StoredIntention[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadIntentions = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const allIntentions = await memoryStore.getAllIntentions();
      setIntentions(allIntentions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load intentions');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadIntentions();
  }, []);

  const handleDeleteIntention = async (id: string) => {
    try {
      await memoryStore.deleteIntention(id);
      setIntentions(prev => prev.filter(intention => intention.id !== id));
      onIntentionDeleted?.(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete intention');
    }
  };

  const handleMarkCompleted = async (id: string) => {
    try {
      await memoryStore.markCompleted(id);
      setIntentions(prev => 
        prev.map(intention => 
          intention.id === id 
            ? { ...intention, isCompleted: true }
            : intention
        )
      );
      onIntentionCompleted?.(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to mark as completed');
    }
  };

  const handleExportData = async () => {
    try {
      const backup = await memoryStore.createBackup();
      const blob = new Blob([backup], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `voice-companion-backup-${format(new Date(), 'yyyy-MM-dd')}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export data');
    }
  };

  const handleImportData = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const backupData = e.target?.result as string;
        await memoryStore.restoreFromBackup(backupData);
        await loadIntentions();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to import data');
      }
    };
    reader.readAsText(file);
  };

  const handleClearAllData = async () => {
    if (!confirm('Are you sure you want to delete all stored intentions? This cannot be undone.')) {
      return;
    }

    try {
      await memoryStore.clearAllData();
      setIntentions([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to clear data');
    }
  };

  const activeIntentions = intentions.filter(i => !i.isCompleted);
  const completedIntentions = intentions.filter(i => i.isCompleted);

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center p-6">
          <RefreshCw className="h-6 w-6 animate-spin mr-2" />
          Loading intentions...
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Brain className="h-5 w-5" />
            Stored Intentions
          </CardTitle>
          <CardDescription>
            Review and manage your stored intentions. Data is encrypted and stored locally.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {error && (
            <Alert variant="destructive" className="mb-4">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="flex gap-2 mb-4">
            <Button onClick={loadIntentions} variant="outline" size="sm">
              <RefreshCw className="h-4 w-4 mr-2" />
              Refresh
            </Button>
            <Button onClick={handleExportData} variant="outline" size="sm">
              <Download className="h-4 w-4 mr-2" />
              Export
            </Button>
            <label className="cursor-pointer">
              <Button variant="outline" size="sm" asChild>
                <span>
                  <Upload className="h-4 w-4 mr-2" />
                  Import
                </span>
              </Button>
              <input
                type="file"
                accept=".json"
                onChange={handleImportData}
                className="hidden"
              />
            </label>
            {intentions.length > 0 && (
              <Button 
                onClick={handleClearAllData} 
                variant="destructive" 
                size="sm"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Clear All
              </Button>
            )}
          </div>

          {intentions.length === 0 ? (
            <Alert>
              <Brain className="h-4 w-4" />
              <AlertDescription>
                No intentions stored yet. Start by speaking an intention to the voice companion.
              </AlertDescription>
            </Alert>
          ) : (
            <div className="space-y-4">
              {activeIntentions.length > 0 && (
                <div>
                  <h3 className="font-medium mb-2 flex items-center gap-2">
                    <Clock className="h-4 w-4" />
                    Active Intentions ({activeIntentions.length})
                  </h3>
                  <ScrollArea className="h-64">
                    <div className="space-y-2">
                      {activeIntentions.map((intention) => (
                        <IntentionCard
                          key={intention.id}
                          intention={intention}
                          onDelete={handleDeleteIntention}
                          onMarkCompleted={handleMarkCompleted}
                        />
                      ))}
                    </div>
                  </ScrollArea>
                </div>
              )}

              {completedIntentions.length > 0 && (
                <div>
                  <h3 className="font-medium mb-2 flex items-center gap-2">
                    <CheckCircle className="h-4 w-4" />
                    Completed Intentions ({completedIntentions.length})
                  </h3>
                  <ScrollArea className="h-32">
                    <div className="space-y-2">
                      {completedIntentions.map((intention) => (
                        <IntentionCard
                          key={intention.id}
                          intention={intention}
                          onDelete={handleDeleteIntention}
                          isCompleted
                        />
                      ))}
                    </div>
                  </ScrollArea>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

interface IntentionCardProps {
  intention: StoredIntention;
  onDelete: (id: string) => void;
  onMarkCompleted?: (id: string) => void;
  isCompleted?: boolean;
}

function IntentionCard({ intention, onDelete, onMarkCompleted, isCompleted }: IntentionCardProps) {
  return (
    <Card className={`${isCompleted ? 'opacity-60' : ''}`}>
      <CardContent className="p-4">
        <div className="space-y-2">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <p className="font-medium text-sm">{intention.clarifiedAction}</p>
              <p className="text-xs text-muted-foreground">
                Original: "{intention.originalText}"
              </p>
            </div>
            <div className="flex gap-1 ml-2">
              {!isCompleted && onMarkCompleted && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onMarkCompleted(intention.id)}
                >
                  <CheckCircle className="h-3 w-3" />
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                onClick={() => onDelete(intention.id)}
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1">
            {intention.contextTriggers.map((trigger, index) => (
              <Badge key={index} variant="secondary" className="text-xs">
                {trigger}
              </Badge>
            ))}
          </div>

          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Created: {format(intention.createdAt, 'MMM d, yyyy')}</span>
            {intention.dismissalCount > 0 && (
              <span>Dismissed: {intention.dismissalCount} times</span>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}