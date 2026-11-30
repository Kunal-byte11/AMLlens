import React, { useEffect, useState } from 'react';
import { invoke } from '@forge/bridge';
import {
  Box, Stack, Inline,
  Text, Heading, Strong, Lozenge,
  Button, SectionMessage, Spinner,
} from '@forge/react';
import { Timeline } from './components/Timeline.jsx';
import { DraftNote } from './components/DraftNote.jsx';
import { DecisionDialog } from './components/DecisionDialog.jsx';

const BAND_APPEARANCE = {
  Low: 'success',
  Medium: 'moved',
  High: 'removed',
};

const RULE_DESCRIPTIONS = {
  R1: 'Near-threshold deposits',
  R2: 'Velocity - transaction burst',
  R3: 'Amount spike vs customer history',
};

function formatAmount(inr) {
  return `INR ${inr.toLocaleString('en-IN')}`;
}

export function Panel() {
  const [assessment, setAssessment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notAlert, setNotAlert] = useState(false);
  const [noAccess, setNoAccess] = useState(false);
  const [showDialog, setShowDialog] = useState(false);
  const [decisionRecorded, setDecisionRecorded] = useState(false);

  // Get the issueKey from the Forge context.
  const issueKey = window.__forge?.context?.extension?.issue?.key || null;

  useEffect(() => {
    if (!issueKey) {
      setNotAlert(true);
      setLoading(false);
      return;
    }
    loadAssessment();
  }, [issueKey]);

  async function loadAssessment() {
    setLoading(true);
    setError(null);
    try {
      const res = await invoke('getAssessment', { issueKey });
      if (!res.ok) {
        if (res.error?.includes('E_FORBIDDEN')) {
          setNoAccess(true);
        } else if (res.error?.includes('E_NOT_FOUND')) {
          setNotAlert(true);
        } else {
          setError(res.error || 'Could not load this assessment. Try again, or contact your administrator. (Ref: E_INTERNAL)');
        }
      } else {
        setAssessment(res.data);
        if (res.data?.decisionSummary) {
          setDecisionRecorded(true);
        }
      }
    } catch (err) {
      setError('We could not load this assessment. Try again, or contact your administrator. (Ref: E_INTERNAL)');
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <Box>
        <Inline space="space.100" alignBlock="center">
          <Spinner />
          <Text>Loading assessment...</Text>
        </Inline>
      </Box>
    );
  }

  if (noAccess) {
    return (
      <SectionMessage appearance="error">
        <Text>
          You do not have access to AML Lens. Ask an administrator to add you to the
          aml-analysts group.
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

  const { score, band, rulesVersion, triggered = [], timeline = [], draft, decisionSummary } = assessment;

  // Collect all flagged transactions for the decision dialog.
  const flaggedTxnIds = new Set(triggered.flatMap((t) => t.txnIds || []));
  const flaggedTxns = timeline.filter((t) => flaggedTxnIds.has(t.txnId));

  function handleDecisionConfirmed(data) {
    setShowDialog(false);
    setDecisionRecorded(true);
    // Reload to get updated decisionSummary.
    loadAssessment();
  }

  return (
    <Box>
      <Stack space="space.200">
        {/* Header */}
        <Inline space="space.100" alignBlock="center">
          <Heading size="large">
            Risk score: {score} / 100
          </Heading>
          <Lozenge appearance={BAND_APPEARANCE[band] || 'default'}>{band}</Lozenge>
          <Text>{rulesVersion}</Text>
        </Inline>
        <Text>Indicators for investigation. These are not proof of wrongdoing.</Text>

        {/* Why this alert */}
        {triggered.length > 0 ? (
          <Box>
            <Heading size="medium">Why this alert</Heading>
            <Stack space="space.050">
              {triggered.map((t) => (
                <Box key={t.rule}>
                  <Text>
                    <Strong>{t.rule} - {RULE_DESCRIPTIONS[t.rule] || t.rule}</Strong>
                    {' '}({t.clauseId}):{' '}
                    {describeRule(t)}
                  </Text>
                </Box>
              ))}
            </Stack>
          </Box>
        ) : (
          <SectionMessage appearance="information">
            <Text>No rules triggered. This alert is banded Low.</Text>
          </SectionMessage>
        )}

        {/* Evidence timeline */}
        <Box>
          <Heading size="medium">Evidence timeline</Heading>
          <Timeline timeline={timeline} />
        </Box>

        {/* AI draft note */}
        <DraftNote
          issueKey={issueKey}
          initialDraft={draft}
          onSaved={(updated) => setAssessment((a) => ({ ...a, draft: updated }))}
        />

        {/* Decision section */}
        <Box>
          {decisionRecorded && decisionSummary ? (
            <SectionMessage appearance="success">
              <Text>
                Decision recorded by {decisionSummary.reviewerName} on{' '}
                {new Date(decisionSummary.decidedAt).toLocaleDateString('en-IN', {
                  day: '2-digit', month: 'short', year: 'numeric',
                })}.
              </Text>
            </SectionMessage>
          ) : (
            <Button
              appearance="primary"
              onClick={() => setShowDialog(true)}
              isDisabled={decisionRecorded}
            >
              Record decision
            </Button>
          )}
        </Box>
      </Stack>

      {showDialog && (
        <DecisionDialog
          issueKey={issueKey}
          flaggedTxns={flaggedTxns}
          draftHash={draft?.draftHash}
          onClose={() => setShowDialog(false)}
          onConfirmed={handleDecisionConfirmed}
        />
      )}
    </Box>
  );
}

function describeRule(triggered) {
  const { rule, params } = triggered;
  if (rule === 'R1') {
    return `${params.count || '3+'} cash deposits between ${
      formatAmount(params.lower)
    } and ${formatAmount(params.upper)} within ${params.windowDays} days.`;
  }
  if (rule === 'R2') {
    return `${params.count || '10+'} transactions within ${params.windowHours} hours.`;
  }
  if (rule === 'R3') {
    return `Transaction unusually large (>=${params.spikeMult}x the customer's trailing median).`;
  }
  return '';
}

function formatAmount(inr) {
  if (inr === undefined || inr === null) return '—';
  return `INR ${inr.toLocaleString('en-IN')}`;
}
