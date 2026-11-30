import React, { useEffect, useState } from 'react';
import { invoke } from '@forge/bridge';
import {
  Box,
  Stack,
  Inline,
  Text,
  Heading,
  Lozenge,
  Button,
  SectionMessage,
  Spinner,
  useProductContext,
} from '@forge/react';
import { Timeline } from './components/Timeline.jsx';
import { DraftNote } from './components/DraftNote.jsx';
import { DecisionDialog } from './components/DecisionDialog.jsx';

const BAND_APPEARANCE = { Low: 'success', Medium: 'moved', High: 'removed' };

const RULE_DESCRIPTIONS = {
  R1: 'Near-threshold deposits',
  R2: 'Velocity - transaction burst',
  R3: 'Amount spike vs customer history',
};

function formatAmountInr(inr) {
  if (inr === undefined || inr === null) return '—';
  return `INR ${inr.toLocaleString('en-IN')}`;
}

function describeRule({ rule, params }) {
  if (rule === 'R1')
    return `${params.count || '3+'} cash deposits between ${formatAmountInr(params.lower)} and ${formatAmountInr(params.upper)} within ${params.windowDays} days.`;
  if (rule === 'R2')
    return `${params.count || '10+'} transactions within ${params.windowHours} hours.`;
  if (rule === 'R3')
    return `Transaction unusually large (>=${params.spikeMult}x the customer's trailing median).`;
  return '';
}

export function Panel() {
  const context = useProductContext();
  const issueKey = context?.extension?.issue?.key;

  const [assessment, setAssessment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notAlert, setNotAlert] = useState(false);
  const [noAccess, setNoAccess] = useState(false);
  const [showDialog, setShowDialog] = useState(false);
  const [decisionRecorded, setDecisionRecorded] = useState(false);
  const [transitionWarning, setTransitionWarning] = useState(false);

  useEffect(() => {
    if (!context) return;
    if (!issueKey) {
      setNotAlert(true);
      setLoading(false);
      return;
    }
    loadAssessment();
  }, [context, issueKey]);

  async function loadAssessment() {
    setLoading(true);
    setError(null);
    setNotAlert(false);
    setNoAccess(false);
    try {
      const res = await invoke('getAssessment', { issueKey });
      if (!res.ok) {
        if (res.error?.includes('E_FORBIDDEN')) setNoAccess(true);
        else if (res.error?.includes('E_NOT_FOUND')) setNotAlert(true);
        else setError(res.error || 'Could not load this assessment. (Ref: E_INTERNAL)');
      } else {
        setAssessment(res.data);
        if (res.data?.decisionSummary) setDecisionRecorded(true);
      }
    } catch {
      setError('Could not load this assessment. Try again. (Ref: E_INTERNAL)');
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <Inline space="space.100" alignBlock="center">
        <Spinner size="small" />
        <Text>Loading assessment...</Text>
      </Inline>
    );
  }

  if (noAccess) {
    return (
      <SectionMessage appearance="error">
        <Text>
          You do not have access to AML Lens. Ask an administrator to add you to the aml-analysts
          group.
        </Text>
      </SectionMessage>
    );
  }

  if (notAlert) {
    return <Text>This issue is not an AML Lens alert.</Text>;
  }

  if (error) {
    return (
      <SectionMessage appearance="error">
        <Text>{error}</Text>
      </SectionMessage>
    );
  }

  if (!assessment) return null;

  const {
    score,
    band,
    rulesVersion,
    triggered = [],
    timeline = [],
    draft,
    decisionSummary,
  } = assessment;
  const flaggedTxnIds = new Set(triggered.flatMap((t) => t.txnIds || []));
  const flaggedTxns = timeline.filter((t) => flaggedTxnIds.has(t.txnId));

  return (
    <Box padding="space.200">
      <Stack space="space.200">
        {/* Header */}
        <Inline space="space.100" alignBlock="center">
          <Heading as="h2">Risk score: {score} / 100</Heading>
          <Lozenge appearance={BAND_APPEARANCE[band] || 'default'}>{band}</Lozenge>
          <Text>{rulesVersion}</Text>
        </Inline>
        <Text>Indicators for investigation. These are not proof of wrongdoing.</Text>

        {/* Why this alert */}
        {triggered.length > 0 ? (
          <Stack space="space.050">
            <Heading as="h3">Why this alert</Heading>
            {triggered.map((t) => (
              <Text key={t.rule}>
                <Text weight="bold">
                  {t.rule} — {RULE_DESCRIPTIONS[t.rule]}
                </Text>{' '}
                ({t.clauseId}): {describeRule(t)}
              </Text>
            ))}
          </Stack>
        ) : (
          <SectionMessage appearance="information">
            <Text>No rules triggered. This alert is banded Low.</Text>
          </SectionMessage>
        )}

        {/* Timeline */}
        <Stack space="space.050">
          <Heading as="h3">Evidence timeline</Heading>
          <Timeline timeline={timeline} />
        </Stack>

        {/* AI draft */}
        <DraftNote
          issueKey={issueKey}
          initialDraft={draft}
          onSaved={(updated) => setAssessment((a) => ({ ...a, draft: updated }))}
        />

        {/* Decision */}
        {transitionWarning && (
          <SectionMessage appearance="warning">
            <Text>
              Your decision was saved, but the issue status could not be updated. An administrator
              can move it manually.
            </Text>
          </SectionMessage>
        )}
        {decisionRecorded && decisionSummary ? (
          <SectionMessage appearance="success">
            <Text>
              Decision recorded by {decisionSummary.reviewerName} on{' '}
              {new Date(decisionSummary.decidedAt).toLocaleDateString('en-IN', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}
              .
            </Text>
          </SectionMessage>
        ) : (
          <Button appearance="primary" onClick={() => setShowDialog(true)}>
            Record decision
          </Button>
        )}
      </Stack>

      {showDialog && (
        <DecisionDialog
          issueKey={issueKey}
          flaggedTxns={flaggedTxns}
          draft={draft}
          onClose={() => setShowDialog(false)}
          onConfirmed={(result) => {
            setShowDialog(false);
            setDecisionRecorded(true);
            setTransitionWarning(result?.statusTransition === 'FAILED');
            loadAssessment();
          }}
        />
      )}
    </Box>
  );
}
