import React, { useState } from 'react';
import { invoke } from '@forge/bridge';
import {
  Box,
  Stack,
  Inline,
  Text,
  Heading,
  Lozenge,
  Label,
  Button,
  LoadingButton,
  Select,
  Textfield,
  DynamicTable,
  SectionMessage,
  Spinner,
  Tabs,
  TabList,
  Tab,
  TabPanel,
} from '@forge/react';

const DECISION_FILTER_OPTIONS = [
  { label: 'All', value: '' },
  { label: 'Escalate', value: 'ESCALATE' },
  { label: 'Close', value: 'CLOSE' },
  { label: 'Request info', value: 'REQUEST_INFO' },
];

function AuditTab() {
  const [records, setRecords] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [noAccess, setNoAccess] = useState(false);
  const [filterDecision, setFilterDecision] = useState('');
  const [filterReviewer, setFilterReviewer] = useState('');
  const [selectedRecord, setSelectedRecord] = useState(null);

  async function load() {
    setLoading(true);
    setError(null);
    setNoAccess(false);
    setSelectedRecord(null);
    try {
      const res = await invoke('listAudit', {
        decision: filterDecision || undefined,
        reviewer: filterReviewer.trim() || undefined,
      });
      if (res.ok) {
        setRecords(res.data.records);
      } else if (res.error?.includes('E_FORBIDDEN')) {
        setNoAccess(true);
      } else {
        setError(res.error || 'Audit records could not be loaded. (Ref: E_INTERNAL)');
      }
    } catch {
      setError('Audit records could not be loaded. (Ref: E_INTERNAL)');
    } finally {
      setLoading(false);
    }
  }

  const DLABEL = { ESCALATE: 'Escalate', CLOSE: 'Close', REQUEST_INFO: 'Request info' };
  const DAPP = { ESCALATE: 'removed', CLOSE: 'success', REQUEST_INFO: 'moved' };

  const head = {
    cells: [
      { key: 'alert', content: 'Alert' },
      { key: 'decision', content: 'Decision' },
      { key: 'reviewer', content: 'Reviewer' },
      { key: 'decidedAt', content: 'Decided at', isSortable: true },
      { key: 'score', content: 'Score' },
      { key: 'edited', content: 'Draft edited' },
      { key: 'detail', content: 'Details' },
    ],
  };

  const rows = (records || []).map((r) => ({
    key: r.issueKey + r.decidedAt,
    cells: [
      { key: 'alert', content: <Text>{r.issueKey}</Text> },
      {
        key: 'decision',
        content: (
          <Lozenge appearance={DAPP[r.decision] || 'default'}>
            {DLABEL[r.decision] || r.decision}
          </Lozenge>
        ),
      },
      { key: 'reviewer', content: <Text>{r.reviewerName}</Text> },
      {
        key: 'decidedAt',
        content: (
          <Text>
            {new Date(r.decidedAt).toLocaleDateString('en-IN', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            })}
          </Text>
        ),
      },
      {
        key: 'score',
        content: (
          <Text>
            {r.riskScore} ({r.riskBand})
          </Text>
        ),
      },
      { key: 'edited', content: <Text>{r.draftEdited ? 'Yes' : 'No'}</Text> },
      {
        key: 'detail',
        content: (
          <Button appearance="subtle" onClick={() => setSelectedRecord(r)}>
            Inspect
          </Button>
        ),
      },
    ],
  }));

  const selectedDecisionOption =
    DECISION_FILTER_OPTIONS.find((opt) => opt.value === filterDecision) ||
    DECISION_FILTER_OPTIONS[0];

  return (
    <Stack space="space.200">
      <Heading as="h2">Audit trail</Heading>
      <Inline space="space.100" alignBlock="end">
        <Box>
          <Label labelFor="audit-decision-filter">Decision</Label>
          <Select
            id="audit-decision-filter"
            value={selectedDecisionOption}
            onChange={(opt) => setFilterDecision(opt?.value ?? '')}
            options={DECISION_FILTER_OPTIONS}
          />
        </Box>
        <Box>
          <Label labelFor="audit-reviewer-filter">Reviewer</Label>
          <Textfield
            id="audit-reviewer-filter"
            placeholder="Name or account ID"
            value={filterReviewer}
            onChange={(e) => setFilterReviewer(e.target.value)}
          />
        </Box>
        <LoadingButton onClick={load} isLoading={loading}>
          Load records
        </LoadingButton>
      </Inline>
      {noAccess && (
        <SectionMessage appearance="error">
          <Text>Only compliance managers and administrators can view the audit trail.</Text>
        </SectionMessage>
      )}
      {error && (
        <SectionMessage appearance="error">
          <Text>{error}</Text>
        </SectionMessage>
      )}
      {loading && (
        <Inline space="space.100" alignBlock="center">
          <Spinner size="small" />
          <Text>Loading...</Text>
        </Inline>
      )}
      {!loading &&
        records !== null &&
        (records.length === 0 ? (
          <Text>No decisions recorded yet.</Text>
        ) : (
          <DynamicTable
            head={head}
            rows={rows}
            defaultSortKey="decidedAt"
            defaultSortOrder="DESC"
          />
        ))}
      {selectedRecord && (
        <Box padding="space.150">
          <Stack space="space.100">
            <Inline space="space.100" alignBlock="center">
              <Heading as="h3">Decision detail — {selectedRecord.issueKey}</Heading>
              <Button appearance="subtle" onClick={() => setSelectedRecord(null)}>
                Close detail
              </Button>
            </Inline>
            <Text>
              <Text weight="bold">Alert ID:</Text> {selectedRecord.alertId} |{' '}
              <Text weight="bold">Rules:</Text> {selectedRecord.rulesVersion} |{' '}
              <Text weight="bold">Status transition:</Text> {selectedRecord.statusTransition}
            </Text>
            <Text>
              <Text weight="bold">Reason:</Text> {selectedRecord.reason}
            </Text>
            <Text>
              <Text weight="bold">Evidence TXNs:</Text>{' '}
              {selectedRecord.evidenceTxnIds?.length > 0
                ? selectedRecord.evidenceTxnIds.join(', ')
                : 'None'}
            </Text>
            <Text>
              <Text weight="bold">Draft present:</Text> {selectedRecord.draftPresent ? 'Yes' : 'No'}{' '}
              | <Text weight="bold">Draft edited:</Text> {selectedRecord.draftEdited ? 'Yes' : 'No'}
            </Text>
          </Stack>
        </Box>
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
    } catch {
      setError('Evaluation failed. (Ref: E_INTERNAL)');
    } finally {
      setLoading(false);
    }
  }

  const summaryHead = {
    cells: [
      { key: 'metric', content: 'Metric' },
      { key: 'value', content: 'Value' },
    ],
  };
  const summaryRows = results
    ? [
        {
          key: 'recall',
          cells: [
            { key: 'metric', content: <Text>Recall on planted alerts</Text> },
            {
              key: 'value',
              content: (
                <Text>
                  {(results.recall * 100).toFixed(1)}% ({results.plantedCaught}/
                  {results.plantedTotal})
                </Text>
              ),
            },
          ],
        },
        {
          key: 'benignLow',
          cells: [
            { key: 'metric', content: <Text>Benign alerts banded Low</Text> },
            {
              key: 'value',
              content: (
                <Text>
                  {results.benignLow}/{results.benignTotal}
                </Text>
              ),
            },
          ],
        },
        {
          key: 'plantedLow',
          cells: [
            { key: 'metric', content: <Text>Planted alerts banded Low (should be 0)</Text> },
            { key: 'value', content: <Text>{results.plantedLow}</Text> },
          ],
        },
      ]
    : [];

  const perRuleHead = {
    cells: [
      { key: 'rule', content: 'Rule' },
      { key: 'planted', content: 'Planted' },
      { key: 'caught', content: 'Caught' },
      { key: 'recall', content: 'Recall' },
    ],
  };
  const perRuleRows = (results?.perRule || []).map((r) => ({
    key: r.rule,
    cells: [
      { key: 'rule', content: <Text>{r.rule}</Text> },
      { key: 'planted', content: <Text>{r.planted}</Text> },
      { key: 'caught', content: <Text>{r.caught}</Text> },
      {
        key: 'recall',
        content: <Text>{r.recall !== null ? `${(r.recall * 100).toFixed(1)}%` : '—'}</Text>,
      },
    ],
  }));

  return (
    <Stack space="space.200">
      <Heading as="h2">Evaluation</Heading>
      <SectionMessage appearance="information">
        <Text>
          Planted cases are generated by the project author. These figures are a regression test on
          synthetic data, not evidence of real-world accuracy.
        </Text>
      </SectionMessage>
      <LoadingButton appearance="primary" onClick={run} isLoading={loading}>
        Run evaluation
      </LoadingButton>
      {error && (
        <SectionMessage appearance="error">
          <Text>{error}</Text>
        </SectionMessage>
      )}
      {!results && !loading && !error && <Text>Run the evaluation to see results.</Text>}
      {loading && (
        <Inline>
          <Spinner size="small" />
          <Text>Running...</Text>
        </Inline>
      )}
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
