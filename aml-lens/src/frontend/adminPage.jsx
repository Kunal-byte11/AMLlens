import React, { useEffect, useState } from 'react';
import { invoke } from '@forge/bridge';
import {
  Box, Stack, Inline,
  Text, Heading, Strong,
  Button, SectionMessage, Spinner, TextArea,
} from '@forge/react';

export function AdminPage() {
  return (
    <Box>
      <Stack space="space.300">
        <Heading size="large">AML Lens Admin</Heading>
        <SeedSection />
        <SettingsSection />
      </Stack>
    </Box>
  );
}

function SeedSection() {
  const [status, setStatus] = useState(null); // { created, total, done }
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  async function runBatch() {
    setLoading(true);
    setError(null);
    try {
      const res = await invoke('seedAlerts', { projectKey: 'AML', batchSize: 10 });
      if (res.ok) {
        setStatus(res.data);
      } else {
        setError(res.error || 'Seeding stopped. Run it again to continue.');
      }
    } catch {
      setError('Seeding stopped. Run it again to continue.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Box>
      <Stack space="space.100">
        <Heading size="medium">Demo data</Heading>
        <Text>
          Creates up to 10 synthetic AML alerts per click. Run repeatedly until all 200 alerts exist.
          Seeding is idempotent — running it again will not create duplicates.
        </Text>

        <Button appearance="primary" onClick={runBatch} isLoading={loading}>
          Create 200 synthetic alerts (10 per batch)
        </Button>

        {loading && (
          <Inline>
            <Spinner />
            <Text>Seeding alerts...</Text>
          </Inline>
        )}

        {error && (
          <SectionMessage appearance="error">
            <Text>{error}</Text>
          </SectionMessage>
        )}

        {status && !loading && (
          status.done ? (
            <SectionMessage appearance="success">
              <Text>Done. 200 alerts exist.</Text>
            </SectionMessage>
          ) : (
            <SectionMessage appearance="information">
              <Text>
                Created {status.created} alerts this batch. Total seeded so far: keep clicking until done.
              </Text>
            </SectionMessage>
          )
        )}
      </Stack>
    </Box>
  );
}

function SettingsSection() {
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [saveMsg, setSaveMsg] = useState(null);

  // Editable fields.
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
      } else {
        setError(res.error || 'Could not load settings.');
      }
    } catch {
      setError('Could not load settings.');
    } finally {
      setLoading(false);
    }
  }

  function parsePositiveInt(val, name) {
    const n = parseInt(val, 10);
    if (!Number.isInteger(n) || n <= 0) throw new Error(`${name}: enter a whole number greater than 0.`);
    return n;
  }

  async function handleSave() {
    setSaving(true);
    setSaveMsg(null);
    setError(null);
    try {
      const changes = {
        reportingThresholdInr: parsePositiveInt(threshold, 'Reporting threshold'),
        r1MinCount: parsePositiveInt(r1Count, 'R1 minimum count'),
        r1WindowDays: parsePositiveInt(r1Days, 'R1 window days'),
        r2MinCount: parsePositiveInt(r2Count, 'R2 minimum count'),
        r2WindowHours: parsePositiveInt(r2Hours, 'R2 window hours'),
      };
      const res = await invoke('updateConfig', { changes });
      if (res.ok) {
        setSaveMsg(`Settings saved as Rules ${res.data.version}. This change is recorded in the audit trail.`);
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
      <Inline>
        <Spinner />
        <Text>Loading settings...</Text>
      </Inline>
    );
  }

  return (
    <Box>
      <Stack space="space.150">
        <Heading size="medium">Thresholds — {config?.version || ''}</Heading>
        <Text>
          These are illustrative demo values only. They are not legal or regulatory guidance.
        </Text>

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

        <FieldRow label="Reporting threshold (INR)" value={threshold} onChange={setThreshold} />
        <FieldRow label="R1 minimum deposit count" value={r1Count} onChange={setR1Count} />
        <FieldRow label="R1 window (days)" value={r1Days} onChange={setR1Days} />
        <FieldRow label="R2 minimum transaction count" value={r2Count} onChange={setR2Count} />
        <FieldRow label="R2 window (hours)" value={r2Hours} onChange={setR2Hours} />

        <Button appearance="primary" onClick={handleSave} isLoading={saving}>
          Save settings
        </Button>
      </Stack>
    </Box>
  );
}

function FieldRow({ label, value, onChange }) {
  return (
    <Inline space="space.100" alignBlock="center">
      <Text>
        <Strong>{label}:</Strong>
      </Text>
      <TextArea
        label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        minimumRows={1}
      />
    </Inline>
  );
}
