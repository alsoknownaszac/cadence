'use client';

import React, { useState, useEffect } from 'react';
import { SilenceController, SilenceConfig } from '@/lib/silence/silence-controller';
import { PrivacyController, PrivacyConfig } from '@/lib/privacy/privacy-controller';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Volume, 
  VolumeX, 
  Shield, 
  ShieldCheck, 
  Clock, 
  AlertTriangle,
  Download,
  Upload,
  RefreshCw,
  Trash2
} from 'lucide-react';

interface PrivacySilenceSettingsProps {
  silenceController: SilenceController;
  privacyController: PrivacyController;
  onSettingsChange?: (type: 'silence' | 'privacy', config: any) => void;
}

export function PrivacySilenceSettings({ 
  silenceController, 
  privacyController, 
  onSettingsChange 
}: PrivacySilenceSettingsProps) {
  const [silenceConfig, setSilenceConfig] = useState<SilenceConfig>(silenceController.getConfig());
  const [privacyConfig, setPrivacyConfig] = useState<PrivacyConfig>(privacyController.getPrivacyStats().config);
  const [privacyStatus, setPrivacyStatus] = useState(privacyController.getPrivacyStatus());
  const [silenceStats, setSilenceStats] = useState(silenceController.getStats());

  const refreshData = () => {
    setSilenceConfig(silenceController.getConfig());
    setPrivacyConfig(privacyController.getPrivacyStats().config);
    setPrivacyStatus(privacyController.getPrivacyStatus());
    setSilenceStats(silenceController.getStats());
  };

  useEffect(() => {
    refreshData();
  }, [silenceController, privacyController]);

  const handleSilenceConfigChange = (updates: Partial<SilenceConfig>) => {
    silenceController.updateConfig(updates);
    const newConfig = silenceController.getConfig();
    setSilenceConfig(newConfig);
    onSettingsChange?.('silence', newConfig);
    refreshData();
  };

  const handlePrivacyConfigChange = (updates: Partial<PrivacyConfig>) => {
    privacyController.updateConfig(updates);
    const newConfig = privacyController.getPrivacyStats().config;
    setPrivacyConfig(newConfig);
    onSettingsChange?.('privacy', newConfig);
    refreshData();
  };

  const handleQuietHoursChange = (start: string, end: string) => {
    const startHour = start ? parseInt(start) : null;
    const endHour = end ? parseInt(end) : null;
    silenceController.setQuietHours(startHour, endHour);
    refreshData();
  };

  const handleExportSettings = () => {
    const silenceData = silenceController.exportConfig();
    const privacyData = privacyController.exportPrivacyData();
    
    const combinedData = {
      silence: JSON.parse(silenceData),
      privacy: JSON.parse(privacyData),
      exportDate: new Date().toISOString()
    };

    const blob = new Blob([JSON.stringify(combinedData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `voice-companion-settings-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImportSettings = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target?.result as string);
        
        if (data.silence) {
          silenceController.importConfig(JSON.stringify(data.silence));
        }
        
        if (data.privacy) {
          // Privacy controller doesn't have import method, so we'll update config
          if (data.privacy.config) {
            privacyController.updateConfig(data.privacy.config);
          }
        }
        
        refreshData();
      } catch (error) {
        console.error('Failed to import settings:', error);
        alert('Failed to import settings. Please check the file format.');
      }
    };
    reader.readAsText(file);
  };

  const handleResetSettings = () => {
    if (confirm('Are you sure you want to reset all settings to defaults?')) {
      silenceController.resetToDefaults();
      privacyController.updateConfig({
        dataEncryptionEnabled: true,
        externalTransmissionBlocked: true,
        analyticsEnabled: false,
        crashReportingEnabled: false,
        localStorageOnly: true,
        dataRetentionDays: 30
      });
      refreshData();
    }
  };

  const handleDataRetentionCleanup = () => {
    const result = privacyController.enforceDataRetention();
    alert(`Cleaned up ${result.deletedItems} old items. ${result.errors.length > 0 ? 'Some errors occurred.' : ''}`);
    refreshData();
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">Privacy & Silence Settings</h2>
        <div className="flex gap-2">
          <Button onClick={refreshData} variant="outline" size="sm">
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          <Button onClick={handleExportSettings} variant="outline" size="sm">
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
              onChange={handleImportSettings}
              className="hidden"
            />
          </label>
          <Button onClick={handleResetSettings} variant="destructive" size="sm">
            <Trash2 className="h-4 w-4 mr-2" />
            Reset
          </Button>
        </div>
      </div>

      <Tabs defaultValue="silence" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="silence">Silence Control</TabsTrigger>
          <TabsTrigger value="privacy">Privacy Protection</TabsTrigger>
        </TabsList>

        <TabsContent value="silence" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {silenceConfig.globalSilenceMode ? (
                  <VolumeX className="h-5 w-5" />
                ) : (
                  <Volume className="h-5 w-5" />
                )}
                Silence Control
              </CardTitle>
              <CardDescription>
                Configure when the system should remain silent to avoid unwanted interruptions.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="global-silence">Global Silence Mode</Label>
                  <p className="text-sm text-muted-foreground">
                    Completely disable all voice interruptions
                  </p>
                </div>
                <Switch
                  id="global-silence"
                  checked={silenceConfig.globalSilenceMode}
                  onCheckedChange={(checked) => 
                    handleSilenceConfigChange({ globalSilenceMode: checked })
                  }
                />
              </div>

              <div className="space-y-2">
                <Label>Confidence Threshold: {Math.round(silenceConfig.lowConfidenceThreshold * 100)}%</Label>
                <p className="text-sm text-muted-foreground">
                  Minimum confidence required before interrupting (higher = fewer interruptions)
                </p>
                <Slider
                  value={[silenceConfig.lowConfidenceThreshold]}
                  onValueChange={([value]) => 
                    handleSilenceConfigChange({ lowConfidenceThreshold: value })
                  }
                  max={1}
                  min={0}
                  step={0.05}
                  className="w-full"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="time-based">Time-Based Interruptions</Label>
                    <p className="text-xs text-muted-foreground">
                      Allow scheduled reminders
                    </p>
                  </div>
                  <Switch
                    id="time-based"
                    checked={silenceConfig.timeBasedInterruptionsEnabled}
                    onCheckedChange={(checked) => 
                      handleSilenceConfigChange({ timeBasedInterruptionsEnabled: checked })
                    }
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="unsolicited-advice">Unsolicited Advice</Label>
                    <p className="text-xs text-muted-foreground">
                      Allow suggestions without requests
                    </p>
                  </div>
                  <Switch
                    id="unsolicited-advice"
                    checked={silenceConfig.unsolicitedAdviceEnabled}
                    onCheckedChange={(checked) => 
                      handleSilenceConfigChange({ unsolicitedAdviceEnabled: checked })
                    }
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="contextual-silence">Contextual Silence</Label>
                    <p className="text-xs text-muted-foreground">
                      Only interrupt with relevant context
                    </p>
                  </div>
                  <Switch
                    id="contextual-silence"
                    checked={silenceConfig.contextualSilenceEnabled}
                    onCheckedChange={(checked) => 
                      handleSilenceConfigChange({ contextualSilenceEnabled: checked })
                    }
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Quiet Hours</Label>
                <p className="text-sm text-muted-foreground">
                  Set hours when the system should remain completely silent
                </p>
                <div className="flex gap-2 items-center">
                  <Input
                    type="time"
                    value={silenceConfig.silenceHours?.start ? 
                      String(silenceConfig.silenceHours.start).padStart(2, '0') + ':00' : ''}
                    onChange={(e) => {
                      const endValue = silenceConfig.silenceHours?.end ? 
                        String(silenceConfig.silenceHours.end).padStart(2, '0') + ':00' : '';
                      handleQuietHoursChange(e.target.value.split(':')[0], endValue.split(':')[0]);
                    }}
                    className="w-32"
                  />
                  <span>to</span>
                  <Input
                    type="time"
                    value={silenceConfig.silenceHours?.end ? 
                      String(silenceConfig.silenceHours.end).padStart(2, '0') + ':00' : ''}
                    onChange={(e) => {
                      const startValue = silenceConfig.silenceHours?.start ? 
                        String(silenceConfig.silenceHours.start).padStart(2, '0') + ':00' : '';
                      handleQuietHoursChange(startValue.split(':')[0], e.target.value.split(':')[0]);
                    }}
                    className="w-32"
                  />
                  {silenceConfig.silenceHours && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleQuietHoursChange('', '')}
                    >
                      Clear
                    </Button>
                  )}
                </div>
                {silenceStats.inQuietHours && (
                  <Badge variant="secondary">
                    <Clock className="h-3 w-3 mr-1" />
                    Currently in quiet hours
                  </Badge>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="privacy" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {privacyStatus.compliant ? (
                  <ShieldCheck className="h-5 w-5 text-green-500" />
                ) : (
                  <Shield className="h-5 w-5 text-yellow-500" />
                )}
                Privacy Protection
              </CardTitle>
              <CardDescription>
                Ensure your personal data stays private and secure.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {!privacyStatus.compliant && (
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>
                    <div className="space-y-1">
                      <p className="font-medium">Privacy Issues Detected:</p>
                      <ul className="list-disc list-inside text-sm">
                        {privacyStatus.issues.map((issue, index) => (
                          <li key={index}>{issue}</li>
                        ))}
                      </ul>
                    </div>
                  </AlertDescription>
                </Alert>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="encryption">Data Encryption</Label>
                    <p className="text-xs text-muted-foreground">
                      Encrypt stored intention data
                    </p>
                  </div>
                  <Switch
                    id="encryption"
                    checked={privacyConfig.dataEncryptionEnabled}
                    onCheckedChange={(checked) => 
                      handlePrivacyConfigChange({ dataEncryptionEnabled: checked })
                    }
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="block-transmission">Block External Transmission</Label>
                    <p className="text-xs text-muted-foreground">
                      Prevent data from leaving your device
                    </p>
                  </div>
                  <Switch
                    id="block-transmission"
                    checked={privacyConfig.externalTransmissionBlocked}
                    onCheckedChange={(checked) => 
                      handlePrivacyConfigChange({ externalTransmissionBlocked: checked })
                    }
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="local-only">Local Storage Only</Label>
                    <p className="text-xs text-muted-foreground">
                      Store data only on this device
                    </p>
                  </div>
                  <Switch
                    id="local-only"
                    checked={privacyConfig.localStorageOnly}
                    onCheckedChange={(checked) => 
                      handlePrivacyConfigChange({ localStorageOnly: checked })
                    }
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="analytics">Analytics</Label>
                    <p className="text-xs text-muted-foreground">
                      Allow usage analytics
                    </p>
                  </div>
                  <Switch
                    id="analytics"
                    checked={privacyConfig.analyticsEnabled}
                    onCheckedChange={(checked) => 
                      handlePrivacyConfigChange({ analyticsEnabled: checked })
                    }
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Data Retention: {privacyConfig.dataRetentionDays} days</Label>
                <p className="text-sm text-muted-foreground">
                  Automatically delete old data after this many days
                </p>
                <Slider
                  value={[privacyConfig.dataRetentionDays]}
                  onValueChange={([value]) => 
                    handlePrivacyConfigChange({ dataRetentionDays: value })
                  }
                  max={365}
                  min={1}
                  step={1}
                  className="w-full"
                />
                <Button onClick={handleDataRetentionCleanup} variant="outline" size="sm">
                  Clean Up Old Data Now
                </Button>
              </div>

              {privacyStatus.recommendations.length > 0 && (
                <Alert>
                  <Shield className="h-4 w-4" />
                  <AlertDescription>
                    <div className="space-y-1">
                      <p className="font-medium">Privacy Recommendations:</p>
                      <ul className="list-disc list-inside text-sm">
                        {privacyStatus.recommendations.map((rec, index) => (
                          <li key={index}>{rec}</li>
                        ))}
                      </ul>
                    </div>
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}