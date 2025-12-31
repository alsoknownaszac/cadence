'use client';

import React, { useState, useEffect } from 'react';
import { ErrorHandler } from '@/lib/error/error-handler';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  AlertTriangle, 
  CheckCircle, 
  XCircle, 
  RefreshCw,
  TrendingUp,
  Activity
} from 'lucide-react';

interface ErrorMonitorProps {
  errorHandler: ErrorHandler;
}

export function ErrorMonitor({ errorHandler }: ErrorMonitorProps) {
  const [isMounted, setIsMounted] = useState(false);
  const [stats, setStats] = useState(errorHandler.getErrorStats());
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (!isMounted) return;
    
    const updateStats = () => {
      setStats(errorHandler.getErrorStats());
    };

    // Update stats every 30 seconds
    const interval = setInterval(updateStats, 30000);
    
    // Listen for new errors
    const errorListener = () => {
      updateStats();
    };
    
    errorHandler.addErrorListener(errorListener);

    return () => {
      clearInterval(interval);
      errorHandler.removeErrorListener(errorListener);
    };
  }, [errorHandler, isMounted]);

  // Show loading state during hydration
  if (!isMounted) {
    return (
      <div className="text-center py-4">
        <Activity className="h-8 w-8 text-blue-500 mx-auto mb-2 animate-pulse" />
        <p className="text-sm text-muted-foreground">
          Loading system health...
        </p>
      </div>
    );
  }

  const handleRefresh = () => {
    setIsRefreshing(true);
    setStats(errorHandler.getErrorStats());
    setTimeout(() => setIsRefreshing(false), 500);
  };

  const handleClearErrors = () => {
    errorHandler.clearErrorReports();
    setStats(errorHandler.getErrorStats());
  };

  const getHealthStatus = () => {
    if (stats.totalErrors === 0) {
      return { status: 'healthy', color: 'text-green-500', icon: CheckCircle };
    } else if (stats.recoveryRate > 0.8) {
      return { status: 'stable', color: 'text-yellow-500', icon: AlertTriangle };
    } else {
      return { status: 'issues', color: 'text-red-500', icon: XCircle };
    }
  };

  const health = getHealthStatus();
  const HealthIcon = health.icon;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <HealthIcon className={`h-4 w-4 ${health.color}`} />
          <span className="text-sm font-medium">System Health</span>
          <Badge variant={health.status === 'healthy' ? 'default' : 'secondary'}>
            {health.status}
          </Badge>
        </div>
        
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleRefresh}
            disabled={isRefreshing}
          >
            <RefreshCw className={`h-3 w-3 ${isRefreshing ? 'animate-spin' : ''}`} />
          </Button>
          {stats.totalErrors > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClearErrors}
            >
              Clear
            </Button>
          )}
        </div>
      </div>

      {stats.totalErrors > 0 && (
        <div className="grid grid-cols-2 gap-4 text-xs">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span>Total Errors:</span>
              <span className="font-medium">{stats.totalErrors}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Recovery Rate:</span>
              <span className="font-medium">{Math.round(stats.recoveryRate * 100)}%</span>
            </div>
          </div>
          
          <div className="space-y-1">
            <Progress value={stats.recoveryRate * 100} className="h-2" />
            <div className="flex items-center gap-1 text-muted-foreground">
              <TrendingUp className="h-3 w-3" />
              <span>Recovery Trend</span>
            </div>
          </div>
        </div>
      )}

      {stats.errorsByComponent.size > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-medium">Errors by Component</h4>
          <div className="space-y-1">
            {Array.from(stats.errorsByComponent.entries()).slice(0, 3).map(([component, count]) => (
              <div key={component} className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">{component}:</span>
                <Badge variant="outline" className="text-xs">
                  {count}
                </Badge>
              </div>
            ))}
          </div>
        </div>
      )}

      {stats.recentErrors.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-medium">Recent Issues</h4>
          <div className="space-y-1">
            {stats.recentErrors.slice(0, 2).map((error, index) => (
              <Alert key={index} className="py-2">
                <Activity className="h-3 w-3" />
                <AlertDescription className="text-xs">
                  <div className="flex items-center justify-between">
                    <span>{error.context.component}</span>
                    <Badge 
                      variant={error.recovered ? "default" : "destructive"}
                      className="text-xs"
                    >
                      {error.recovered ? "Recovered" : error.severity}
                    </Badge>
                  </div>
                  {error.recoveryAction && (
                    <p className="text-muted-foreground mt-1">
                      {error.recoveryAction}
                    </p>
                  )}
                </AlertDescription>
              </Alert>
            ))}
          </div>
        </div>
      )}

      {stats.totalErrors === 0 && (
        <div className="text-center py-4">
          <CheckCircle className="h-8 w-8 text-green-500 mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">
            No errors detected. System running smoothly.
          </p>
        </div>
      )}
    </div>
  );
}