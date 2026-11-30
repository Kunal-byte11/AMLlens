import React, { useEffect, useState } from 'react';
import { invoke } from '@forge/bridge';
import {
  Box, Stack, Inline, Text, Heading,
  Button, SectionMessage, Spinner, Textfield,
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

  async function runBatch() {
    setLoading(true);
    setError(null);
    try {
      const res = await invoke('seedAlerts', { projectKey: 'AML', batchSize: 10 });
      if (res.ok) setStatus(res.data);
      else setError(res.error || 'Seeding stopped. Run it again to continue.');
    } catch { setError('Seeding stopped. Run it again to continue.'); }
    finally { setLoading(false); }
  }

  return (
    <Stack space="space.100">
      <Heading as="h2">Demo data</Heading>
      <Text>Creates up to 10 synthetic AML alerts per click. Run repeatedly until all 200 alerts exist. Idempotent — running again will not duplicate alerts.</Text>
      <Button appearance="primary" onClick={runBatch} isLoading={loading}>
        Create 200 synthetic alerts (10 per batch)
      </Button>
      {loading && <Inline><Spinner size="small" /><Text>Seeding alerts...</Text></Inline>}
      {error && <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>}
      {status && !loading && (
        status.done
          ? <SectionMessage appearance="success"><Text>Done. 200 alerts exist.</Text></SectionMessage>
          : <SectionMessage appearance="information"><Text>Batch complete. Click again to continue seeding.</Text></SectionMessage>
      )}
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

  useEffect(() => { loadConfig(); }, []);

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
    } catch { setError('Could not load settings.'); }
    finally { setLoading(false); }
  }

  async function handleSave() {
    setSaving(true); setSaveMsg(null); setError(null);
    try {
      const parse = (v, name) => {
        const n = parseInt(v, 10);
        if (!Number.isInteger(n) || n <= 0) throw new Error(`${name}: enter a whole number greater than 0.`);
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
      if (res.ok) { setSaveMsg(`Settings saved as Rules ${res.data.version}.`); await loadConfig(); }
      else setError(res.error || 'Could not save settings.');
    } catch (err) { setError(err.message || 'Could not save settings.'); }
    finally { setSaving(false); }
  }

  if (loading) return <Inline><Spinner size="small" /><Text>Loading settings...</Text></Inline>;

  return (
    <Stack space="space.150">
      <Heading as="h2">Thresholds — {config?.version || ''}</Heading>
      <Text>These are illustrative demo values only. Not legal or regulatory guidance.</Text>
      {error && <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>}
      {saveMsg && <SectionMessage appearance="success"><Text>{saveMsg}</Text></SectionMessage>}
      <Textfield label="Reporting threshold (INR)" value={threshold} onChange={(e) => setThreshold(e.target.value)} />
      <Textfield label="R1 minimum deposit count" value={r1Count} onChange={(e) => setR1Count(e.target.value)} />
      <Textfield label="R1 window (days)" value={r1Days} onChange={(e) => setR1Days(e.target.value)} />
      <Textfield label="R2 minimum transaction count" value={r2Count} onChange={(e) => setR2Count(e.target.value)} />
      <Textfield label="R2 window (hours)" value={r2Hours} onChange={(e) => setR2Hours(e.target.value)} />
      <Button appearance="primary" onClick={handleSave} isLoading={saving}>Save settings</Button>
    </Stack>
  );
}
