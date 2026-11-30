import React, { useEffect, useRef, useState } from 'react';
import { invoke } from '@forge/bridge';
import {
  Box,
  Stack,
  Inline,
  Text,
  Heading,
  Label,
  Button,
  LoadingButton,
  SectionMessage,
  Spinner,
  Textfield,
} from '@forge/react';

export function AdminPage() {
  return (
    <Box padding="space.200">
      <Stack space="space.300">
        <Heading as="h1">AML Lens Admin</Heading>
        <SeedSection />
        <SettingsSection />
      </Stack>
    </Box>
  );
}

function SeedSection() {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const stopRef = useRef(false);

  async function runAllBatches() {
    stopRef.current = false;
    setLoading(true);
    setError(null);
    try {
      while (!stopRef.current) {
        const res = await invoke('seedAlerts', { projectKey: 'AML', batchSize: 10 });
        if (!res.ok) {
          setError(res.error || 'Seeding stopped. Run it again to continue.');
          break;
        }
        setStatus(res.data);
        if (res.data.done || res.data.created === 0) break;
      }
    } catch {
      setError('Seeding stopped. Run it again to continue.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Stack space="space.100">
      <Heading as="h2">Demo data</Heading>
      <Text>
        Creates all 200 synthetic AML alerts in batches of 10. Idempotent — running again will not
        duplicate alerts.
      </Text>
      <Inline space="space.100" alignBlock="center">
        <LoadingButton appearance="primary" onClick={runAllBatches} isLoading={loading}>
          Create 200 synthetic alerts
        </LoadingButton>
        {loading && (
          <Button appearance="subtle" onClick={() => (stopRef.current = true)}>
            Stop
          </Button>
        )}
      </Inline>
      {loading && (
        <Inline space="space.100" alignBlock="center">
          <Spinner size="small" />
          <Text>
            {status
              ? `Created ${status.seeded ?? status.created} of ${status.total} alerts...`
              : 'Seeding alerts...'}
          </Text>
        </Inline>
      )}
      {error && (
        <SectionMessage appearance="error">
          <Text>{error}</Text>
        </SectionMessage>
      )}
      {status &&
        !loading &&
        (status.done ? (
          <SectionMessage appearance="success">
            <Text>Done. {status.total} alerts exist.</Text>
          </SectionMessage>
        ) : (
          <SectionMessage appearance="information">
            <Text>
              Created {status.seeded ?? status.created} of {status.total} alerts. Click again to
              continue seeding.
            </Text>
          </SectionMessage>
        ))}
    </Stack>
  );
}

function SettingsSection() {
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [saveMsg, setSaveMsg] = useState(null);
  const [threshold, setThreshold] = useState('');
  const [r1Count, setR1Count] = useState('');
  const [r1Days, setR1Days] = useState('');
  const [r2Count, setR2Count] = useState('');
  const [r2Hours, setR2Hours] = useState('');

  useEffect(() => {
    loadConfig();
  }, []);

  async function loadConfig() {
    setLoading(true);
    try {
      const res = await invoke('getConfig', {});
      if (res.ok) {
        const c = res.data;
        setConfig(c);
        setThreshold(String(c.reportingThresholdInr));
        setR1Count(String(c.r1MinCount));
        setR1Days(String(c.r1WindowDays));
        setR2Count(String(c.r2MinCount));
        setR2Hours(String(c.r2WindowHours));
      } else setError(res.error || 'Could not load settings.');
    } catch {
      setError('Could not load settings.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    setSaveMsg(null);
    setError(null);
    try {
      const parse = (v, name) => {
        const n = parseInt(v, 10);
        if (!Number.isInteger(n) || n <= 0) {
          throw new Error(`${name}: enter a whole number greater than 0.`);
        }
        return n;
      };
      const changes = {
        reportingThresholdInr: parse(threshold, 'Reporting threshold'),
        r1MinCount: parse(r1Count, 'R1 minimum count'),
        r1WindowDays: parse(r1Days, 'R1 window days'),
        r2MinCount: parse(r2Count, 'R2 minimum count'),
        r2WindowHours: parse(r2Hours, 'R2 window hours'),
      };
      const res = await invoke('updateConfig', { changes });
      if (res.ok) {
        setSaveMsg(
          `Settings saved as Rules ${res.data.version}. This change is recorded in the audit trail.`
        );
        await loadConfig();
      } else {
        setError(res.error || 'Could not save settings.');
      }
    } catch (err) {
      setError(err.message || 'Could not save settings.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <Inline space="space.100" alignBlock="center">
        <Spinner size="small" />
        <Text>Loading settings...</Text>
      </Inline>
    );
  }

  return (
    <Stack space="space.150">
      <Heading as="h2">Thresholds — {config?.version || ''}</Heading>
      <Text>These are illustrative demo values only. Not legal or regulatory guidance.</Text>
      {error && (
        <SectionMessage appearance="error">
          <Text>{error}</Text>
        </SectionMessage>
      )}
      {saveMsg && (
        <SectionMessage appearance="success">
          <Text>{saveMsg}</Text>
        </SectionMessage>
      )}
      <Box>
        <Label labelFor="cfg-threshold">Reporting threshold (INR)</Label>
        <Textfield
          id="cfg-threshold"
          value={threshold}
          onChange={(e) => setThreshold(e.target.value)}
        />
      </Box>
      <Box>
        <Label labelFor="cfg-r1-count">R1 minimum deposit count</Label>
        <Textfield id="cfg-r1-count" value={r1Count} onChange={(e) => setR1Count(e.target.value)} />
      </Box>
      <Box>
        <Label labelFor="cfg-r1-days">R1 window (days)</Label>
        <Textfield id="cfg-r1-days" value={r1Days} onChange={(e) => setR1Days(e.target.value)} />
      </Box>
      <Box>
        <Label labelFor="cfg-r2-count">R2 minimum transaction count</Label>
        <Textfield id="cfg-r2-count" value={r2Count} onChange={(e) => setR2Count(e.target.value)} />
      </Box>
      <Box>
        <Label labelFor="cfg-r2-hours">R2 window (hours)</Label>
        <Textfield id="cfg-r2-hours" value={r2Hours} onChange={(e) => setR2Hours(e.target.value)} />
      </Box>
      <LoadingButton appearance="primary" onClick={handleSave} isLoading={saving}>
        Save settings
      </LoadingButton>
    </Stack>
  );
}
