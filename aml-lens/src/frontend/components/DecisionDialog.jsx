import React, { useState } from 'react';
import { invoke } from '@forge/bridge';
import {
  Modal,
  ModalTransition,
  ModalHeader,
  ModalTitle,
  ModalBody,
  ModalFooter,
  Stack,
  Box,
  Text,
  Heading,
  Label,
  Button,
  LoadingButton,
  RadioGroup,
  TextArea,
  SectionMessage,
  Checkbox,
} from '@forge/react';

const DECISION_OPTIONS = [
  { label: 'Escalate for STR review', value: 'ESCALATE' },
  { label: 'Close - no suspicion found', value: 'CLOSE' },
  { label: 'Request more information', value: 'REQUEST_INFO' },
];

export function DecisionDialog({ issueKey, flaggedTxns, draft, onClose, onConfirmed }) {
  const [decision, setDecision] = useState('');
  const [reason, setReason] = useState('');
  const [evidence, setEvidence] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);

  function validate() {
    const e = {};
    if (!decision) e.decision = 'Choose a decision.';
    if (reason.trim().length < 20) e.reason = 'Enter a reason of at least 20 characters.';
    if (decision === 'ESCALATE' && evidence.length === 0) {
      e.evidence = 'Select at least one piece of evidence to escalate.';
    }
    return e;
  }

  function toggleEvidence(txnId) {
    setEvidence((prev) =>
      prev.includes(txnId) ? prev.filter((id) => id !== txnId) : [...prev, txnId]
    );
  }

  async function handleConfirm() {
    const e = validate();
    if (Object.keys(e).length > 0) {
      setErrors(e);
      return;
    }
    setErrors({});
    setSubmitError(null);
    setSubmitting(true);
    try {
      const res = await invoke('recordDecision', {
        issueKey,
        decision,
        reason: reason.trim(),
        evidenceTxnIds: evidence,
        finalNote: draft?.text || null,
      });
      if (res.ok) {
        if (onConfirmed) onConfirmed(res.data);
      } else {
        setSubmitError(res.error || 'Your decision was not saved. Try again.');
      }
    } catch {
      setSubmitError('Your decision was not saved. Try again.');
    } finally {
      setSubmitting(false);
    }
  }

  const draftEdited = Boolean(
    draft?.agentDraftHash && draft?.draftHash && draft.agentDraftHash !== draft.draftHash
  );

  return (
    <ModalTransition>
      <Modal onClose={onClose}>
        <ModalHeader>
          <ModalTitle>Record your decision</ModalTitle>
        </ModalHeader>
        <ModalBody>
          <Stack space="space.200">
            {draftEdited && (
              <SectionMessage appearance="information">
                <Text>You edited the AI draft. Both versions are saved in the audit record.</Text>
              </SectionMessage>
            )}

            {submitError && (
              <SectionMessage appearance="error">
                <Text>{submitError}</Text>
              </SectionMessage>
            )}

            {/* Evidence checkboxes */}
            <Box>
              <Heading as="h4">Evidence you relied on</Heading>
              {flaggedTxns && flaggedTxns.length > 0 ? (
                flaggedTxns.map((txn) => (
                  <Checkbox
                    key={txn.txnId}
                    label={`${txn.txnId} — ${txn.type} INR ${txn.amountInr?.toLocaleString('en-IN')} on ${txn.date?.slice(0, 10)}`}
                    isChecked={evidence.includes(txn.txnId)}
                    onChange={() => toggleEvidence(txn.txnId)}
                  />
                ))
              ) : (
                <Text>No flagged transactions found.</Text>
              )}
              {errors.evidence && <Text color="color.text.danger">{errors.evidence}</Text>}
            </Box>

            {/* Decision radio group */}
            <Box>
              <Label labelFor="decision-radio-group">Decision</Label>
              <RadioGroup
                id="decision-radio-group"
                name="decision"
                options={DECISION_OPTIONS}
                value={decision}
                onChange={(e) => setDecision(e.target.value)}
              />
              {errors.decision && <Text color="color.text.danger">{errors.decision}</Text>}
            </Box>

            {/* Reason text area */}
            <Box>
              <Label labelFor="decision-reason-textarea">Reason (at least 20 characters)</Label>
              <TextArea
                id="decision-reason-textarea"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                isInvalid={Boolean(errors.reason)}
                minimumRows={3}
                maxLength={1000}
              />
              {errors.reason && <Text color="color.text.danger">{errors.reason}</Text>}
            </Box>
          </Stack>
        </ModalBody>
        <ModalFooter>
          <Button appearance="subtle" onClick={onClose} isDisabled={submitting}>
            Cancel
          </Button>
          <LoadingButton appearance="primary" onClick={handleConfirm} isLoading={submitting}>
            Confirm decision
          </LoadingButton>
        </ModalFooter>
      </Modal>
    </ModalTransition>
  );
}
