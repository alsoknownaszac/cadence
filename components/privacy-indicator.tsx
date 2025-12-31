'use client';

import React, { useState, useEffect } from 'react';
import { PrivacyController } from '@/lib/privacy/privacy-controller';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Shield, ShieldCheck, ShieldAlert, Eye, EyeOff } from 'lucide-react';

interface PrivacyIndicatorProps {
  privacyController: PrivacyController;
}

export function PrivacyIndicator({ privacyController }: PrivacyIndicatorProps) {
  const [isMounted, setIsMounted] = useState(false);
  const [privacyStatus, setPrivacyStatus] = useState(privacyController.getPrivacyStatus());
  const [stats, setStats] = useState(privacyController.getPrivacyStats());

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (!isMounted) return;
    
    const updateStatus = () => {
      setPrivacyStatus(privacyController.getPrivacyStatus());
      setStats(privacyController.getPrivacyStats());
    };

    // Update every 30 seconds
    const interval = setInterval(updateStatus, 30000);
    
    return () => clearInterval(interval);
  }, [privacyController, isMounted]);

  // Show loading state during hydration
  if (!isMounted) {
    return (
      <Button variant="ghost" size="sm" className="h-8 px-2">
        <Shield className="h-4 w-4 text-blue-500" />
        <span className="ml-1 text-xs">Loading...</span>
      </Button>
    );
  }

  const getPrivacyIcon = () => {
    if (privacyStatus.compliant) {
      return <ShieldCheck className="h-4 w-4 text-green-500" />;
    } else if (privacyStatus.issues.length > 0) {
      return <ShieldAlert className="h-4 w-4 text-yellow-500" />;
    } else {
      return <Shield className="h-4 w-4 text-blue-500" />;
    }
  };

  const getPrivacyText = () => {
    if (privacyStatus.compliant) {
      return "Privacy Protected";
    } else {
      return `${privacyStatus.issues.length} Issue${privacyStatus.issues.length !== 1 ? 's' : ''}`;
    }
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="h-8 px-2">
          {getPrivacyIcon()}
          <span className="ml-1 text-xs">{getPrivacyText()}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80" align="end">
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            {getPrivacyIcon()}
            <h3 className="font-medium">Privacy Status</h3>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="flex items-center gap-1">
              <EyeOff className="h-3 w-3" />
              <span>Local Storage: {stats.config.localStorageOnly ? 'Yes' : 'No'}</span>
            </div>
            <div className="flex items-center gap-1">
              <Shield className="h-3 w-3" />
              <span>Encrypted: {stats.config.dataEncryptionEnabled ? 'Yes' : 'No'}</span>
            </div>
            <div className="flex items-center gap-1">
              <Eye className="h-3 w-3" />
              <span>Analytics: {stats.config.analyticsEnabled ? 'On' : 'Off'}</span>
            </div>
            <div className="flex items-center gap-1">
              <Shield className="h-3 w-3" />
              <span>Blocked: {stats.blockedRequestsCount} requests</span>
            </div>
          </div>

          {privacyStatus.issues.length > 0 && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-yellow-600">Issues:</p>
              <ul className="text-xs text-muted-foreground space-y-0.5">
                {privacyStatus.issues.map((issue, index) => (
                  <li key={index}>• {issue}</li>
                ))}
              </ul>
            </div>
          )}

          {privacyStatus.recommendations.length > 0 && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-blue-600">Recommendations:</p>
              <ul className="text-xs text-muted-foreground space-y-0.5">
                {privacyStatus.recommendations.slice(0, 2).map((rec, index) => (
                  <li key={index}>• {rec}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="pt-2 border-t">
            <p className="text-xs text-muted-foreground">
              All data stored locally and encrypted. No external transmission.
            </p>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}