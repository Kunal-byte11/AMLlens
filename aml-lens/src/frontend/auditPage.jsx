import React, { useState } from 'react';
import { invoke } from '@forge/bridge';
import {
  Box, Stack, Inline, Text, Heading, Lozenge,
  Button, Select, DynamicTable, SectionMessage, Spinner,
  Tabs, TabList, Tab, TabPanel,
} from '@forge/react';

function AuditTab() {
  const [records, setRecords] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [filterDecision, setFilterDecision] = useState('');

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await invoke('listAudit', { decision: filterDecision || undefined });
      if (res.ok) setRecords(res.data.records);
      else setError(res.error || 'Audit records could not be loaded. (Ref: E_INTERNAL)');
    } catch { setError('Audit records could not be loaded. (Ref: E_INTERNAL)'); }
    finally { setLoading(false); }
  }

  const DLABEL = { ESCALATE: 'Escalate', CLOSE: 'Close', REQUEST_INFO: 'Request info' };
  const DAPP = { ESCALATE: 'removed', CLOSE: 'success', REQUEST_INFO: 'moved' };

  const head = { cells: [
    { key: 'alert', content: 'Alert' },
    { key: 'decision', content: 'Decision' },
    { key: 'reviewer', content: 'Reviewer' },
    { key: 'decidedAt', content: 'Decided at', isSortable: true },
    { key: 'score', content: 'Score' },
    { key: 'edited', content: 'Draft edited' },
  ]};

  const rows = (records || []).map((r) => ({
    key: r.issueKey + r.decidedAt,
    cells: [
      { key: 'alert', content: <Text>{r.issueKey}</Text> },
      { key: 'decision', content: <Lozenge appearance={DAPP[r.decision] || 'default'}>{DLABEL[r.decision] || r.decision}</Lozenge> },
      { key: 'reviewer', content: <Text>{r.reviewerName}</Text> },
      { key: 'decidedAt', content: <Text>{new Date(r.decidedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</Text> },
      { key: 'score', content: <Text>{r.riskScore} ({r.riskBand})</Text> },
      { key: 'edited', content: <Text>{r.draftEdited ? 'Yes' : 'No'}</Text> },
    ],
  }));

  return (
    <Stack space="space.200">
      <Heading as="h2">Audit trail</Heading>
      <Inline space="space.100" alignBlock="end">
        <Select
          label="Decision"
          value={filterDecision}
          onChange={(e) => setFilterDecision(e.target.value)}
          options={[
            { label: 'All', value: '' },
            { label: 'Escalate', value: 'ESCALATE' },
            { label: 'Close', value: 'CLOSE' },
            { label: 'Request info', value: 'REQUEST_INFO' },
          ]}
        />
        <Button onClick={load} isLoading={loading}>Load records</Button>
      </Inline>
      {error && <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>}
      {loading && <Inline><Spinner size="small" /><Text>Loading...</Text></Inline>}
      {!loading && records !== null && (
        records.length === 0
          ? <Text>No decisions recorded yet.</Text>
          : <DynamicTable head={head} rows={rows} defaultSortKey="decidedAt" defaultSortOrder="DESC" />
      )}
    </Stack>
  );
}

function EvaluationTab() {
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  async function run() {
    setLoading(true);
    setError(null);
    try {
      const res = await invoke('runEvaluation', {});
      if (res.ok) setResults(res.data);
      else setError(res.error || 'Evaluation failed. (Ref: E_INTERNAL)');
    } catch { setError('Evaluation failed. (Ref: E_INTERNAL)'); }
    finally { setLoading(false); }
  }

  const summaryHead = { cells: [{ key: 'metric', content: 'Metric' }, { key: 'value', content: 'Value' }] };
  const summaryRows = results ? [
    { key: 'recall', cells: [{ key: 'metric', content: <Text>Recall on planted alerts</Text> }, { key: 'value', content: <Text>{(results.recall * 100).toFixed(1)}% ({results.plantedCaught}/{results.plantedTotal})</Text> }] },
    { key: 'benignLow', cells: [{ key: 'metric', content: <Text>Benign alerts banded Low</Text> }, { key: 'value', content: <Text>{results.benignLow}/{results.benignTotal}</Text> }] },
    { key: 'plantedLow', cells: [{ key: 'metric', content: <Text>Planted alerts banded Low (should be 0)</Text> }, { key: 'value', content: <Text>{results.plantedLow}</Text> }] },
  ] : [];

  const perRuleHead = { cells: [
    { key: 'rule', content: 'Rule' }, { key: 'planted', content: 'Planted' },
    { key: 'caught', content: 'Caught' }, { key: 'recall', content: 'Recall' },
  ]};
  const perRuleRows = (results?.perRule || []).map((r) => ({
    key: r.rule,
    cells: [
      { key: 'rule', content: <Text>{r.rule}</Text> },
      { key: 'planted', content: <Text>{r.planted}</Text> },
      { key: 'caught', content: <Text>{r.caught}</Text> },
      { key: 'recall', content: <Text>{r.recall !== null ? `${(r.recall * 100).toFixed(1)}%` : '—'}</Text> },
    ],
  }));

  return (
    <Stack space="space.200">
      <Heading as="h2">Evaluation</Heading>
      <SectionMessage appearance="information">
        <Text>Planted cases are generated by the project author. These figures are a regression test on synthetic data, not evidence of real-world accuracy.</Text>
      </SectionMessage>
      <Button appearance="primary" onClick={run} isLoading={loading}>Run evaluation</Button>
      {error && <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>}
      {!results && !loading && !error && <Text>Run the evaluation to see results.</Text>}
      {loading && <Inline><Spinner size="small" /><Text>Running...</Text></Inline>}
      {results && !loading && (
        <Stack space="space.200">
          <DynamicTable head={summaryHead} rows={summaryRows} />
          <Heading as="h3">Per-rule breakdown</Heading>
          <DynamicTable head={perRuleHead} rows={perRuleRows} />
        </Stack>
      )}
    </Stack>
  );
}

export function AuditPage() {
  return (
    <Box padding="space.200">
      <Tabs id="aml-tabs">
        <TabList>
          <Tab>Audit</Tab>
          <Tab>Evaluation</Tab>
        </TabList>
        <TabPanel>
          <AuditTab />
        </TabPanel>
        <TabPanel>
          <EvaluationTab />
        </TabPanel>
      </Tabs>
    </Box>
  );
}
