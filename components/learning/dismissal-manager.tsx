'use client';

import React, { useState, useEffect } from 'react';
import { DismissalTracker, DismissalStats } from '@/lib/learning/dismissal-tracker';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Brain, 
  TrendingDown, 
  Clock, 
  BarChart3, 
  RefreshCw, 
  Download, 
  Upload,
  Trash2,
  AlertTriangle
} from 'lucide-react';
import { format } from 'date-fns';

interface DismissalManagerProps {
  dismissalTracker: DismissalTracker;
  onSettingsChange?: (learningEnabled: boolean) => void;
}

export function DismissalManager({ dismissalTracker, onSettingsChange }: DismissalManagerProps) {
  const [stats, setStats] = useState<DismissalStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadStats = () => {
    setIsLoading(true);
    try {
      const currentStats = dismissalTracker.getStats();
      setStats(currentStats);
    } catch (error) {
      console.error('Failed to load dismissal stats:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, [dismissalTracker]);

  const handleLearningToggle = (enabled: boolean) => {
    dismissalTracker.setLearningEnabled(enabled);
    onSettingsChange?.(enabled);
    loadStats();
  };

  const handleClearPatterns = () => {
    if (confirm('Are you sure you want to clear all dismissal patterns? This will reset the learning system.')) {
      dismissalTracker.clearPatterns();
      loadStats();
    }
  };

  const handleClearOldPatterns = () => {
    dismissalTracker.clearOldPatterns(30); // Clear patterns older than 30 days
    loadStats();
  };

  const handleExportPatterns = () => {
    try {
      const data = dismissalTracker.exportPatterns();
      const blob = new Blob([data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `dismissal-patterns-${format(new Date(), 'yyyy-MM-dd')}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Failed to export patterns:', error);
    }
  };

  const handleImportPatterns = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = e.target?.result as string;
        dismissalTracker.importPatterns(data);
        loadStats();
      } catch (error) {
        console.error('Failed to import patterns:', error);
        alert('Failed to import patterns. Please check the file format.');
      }
    };
    reader.readAsText(file);
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center p-6">
          <RefreshCw className="h-6 w-6 animate-spin mr-2" />
          Loading dismissal data...
        </CardContent>
      </Card>
    );
  }

  if (!stats) {
    return (
      <Card>
        <CardContent className="p-6">
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>Failed to load dismissal statistics.</AlertDescription>
          </Alert>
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
            Dismissal Learning System
          </CardTitle>
          <CardDescription>
            The system learns from your dismissal patterns to reduce unwanted interruptions.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="learning-toggle">Enable Learning</Label>
              <p className="text-sm text-muted-foreground">
                Learn from dismissal patterns to improve future suggestions
              </p>
            </div>
            <Switch
              id="learning-toggle"
              checked={stats.learningEnabled}
              onCheckedChange={handleLearningToggle}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="text-center p-3 bg-muted rounded-lg">
              <div className="text-2xl font-bold">{stats.totalDismissals}</div>
              <div className="text-sm text-muted-foreground">Recent Dismissals</div>
            </div>
            <div className="text-center p-3 bg-muted rounded-lg">
              <div className="text-2xl font-bold">{stats.patternsByContext.size}</div>
              <div className="text-sm text-muted-foreground">Context Types</div>
            </div>
          </div>

          <div className="flex gap-2 flex-wrap">
            <Button onClick={loadStats} variant="outline" size="sm">
              <RefreshCw className="h-4 w-4 mr-2" />
              Refresh
            </Button>
            <Button onClick={handleExportPatterns} variant="outline" size="sm">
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
                onChange={handleImportPatterns}
                className="hidden"
              />
            </label>
            <Button onClick={handleClearOldPatterns} variant="outline" size="sm">
              <Clock className="h-4 w-4 mr-2" />
              Clear Old
            </Button>
            <Button onClick={handleClearPatterns} variant="destructive" size="sm">
              <Trash2 className="h-4 w-4 mr-2" />
              Reset All
            </Button>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="patterns" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="patterns">Learned Patterns</TabsTrigger>
          <TabsTrigger value="recent">Recent Dismissals</TabsTrigger>
        </TabsList>

        <TabsContent value="patterns" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5" />
                Dismissal Patterns by Context
              </CardTitle>
              <CardDescription>
                Patterns learned from your dismissal behavior
              </CardDescription>
            </CardHeader>
            <CardContent>
              {stats.patternsByContext.size === 0 ? (
                <Alert>
                  <Brain className="h-4 w-4" />
                  <AlertDescription>
                    No patterns learned yet. The system will start learning as you use it.
                  </AlertDescription>
                </Alert>
              ) : (
                <ScrollArea className="h-64">
                  <div className="space-y-4">
                    {Array.from(stats.patternsByContext.entries()).map(([contextType, patterns]) => (
                      <div key={contextType} className="space-y-2">
                        <h4 className="font-medium capitalize">{contextType} Context</h4>
                        <div className="space-y-2 pl-4">
                          {patterns.map((pattern, index) => (
                            <div key={index} className="flex items-center justify-between p-2 bg-muted rounded">
                              <div className="flex-1">
                                <p className="text-sm font-medium">
                                  {pattern.triggerPhrase || 'General pattern'}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  Last dismissed: {format(pattern.lastDismissed, 'MMM d, yyyy')}
                                </p>
                              </div>
                              <div className="flex items-center gap-2">
                                <Badge variant="secondary">
                                  {pattern.dismissalCount} dismissals
                                </Badge>
                                <Badge variant="outline">
                                  <TrendingDown className="h-3 w-3 mr-1" />
                                  -{Math.round(pattern.confidenceReduction * 100)}%
                                </Badge>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="recent" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                Recent Dismissals
              </CardTitle>
              <CardDescription>
                Your recent dismissal activity
              </CardDescription>
            </CardHeader>
            <CardContent>
              {stats.recentDismissals.length === 0 ? (
                <Alert>
                  <Clock className="h-4 w-4" />
                  <AlertDescription>
                    No recent dismissals recorded.
                  </AlertDescription>
                </Alert>
              ) : (
                <ScrollArea className="h-64">
                  <div className="space-y-2">
                    {stats.recentDismissals.map((dismissal, index) => (
                      <div key={index} className="flex items-center justify-between p-2 bg-muted rounded">
                        <div className="flex-1">
                          <p className="text-sm">{dismissal.context}</p>
                          <p className="text-xs text-muted-foreground">
                            {format(dismissal.timestamp, 'MMM d, yyyy HH:mm')}
                          </p>
                        </div>
                        {dismissal.reason && (
                          <Badge variant="outline" className="capitalize">
                            {dismissal.reason.replace('_', ' ')}
                          </Badge>
                        )}
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}