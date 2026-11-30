import React, { useEffect, useState } from 'react';
import { invoke } from '@forge/bridge';
import {
  Box,
  Stack,
  Inline,
  Text,
  Heading,
  Lozenge,
  Label,
  TextArea,
  LoadingButton,
  SectionMessage,
} from '@forge/react';

export function DraftNote({ issueKey, initialDraft, onSaved }) {
  const [draft, setDraft] = useState(initialDraft);
  const [editText, setEditText] = useState(initialDraft?.text || '');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);

  useEffect(() => {
    setDraft(initialDraft);
    setEditText(initialDraft?.text || '');
  }, [initialDraft]);

  const noDraft = !draft;

  async function handleSave() {
    setSaving(true);
    setSaveError(null);
    try {
      const res = await invoke('saveEditedNote', { issueKey, text: editText });
      if (res.ok) {
        const updated = {
          ...draft,
          text: editText,
          draftHash: res.data.draftHash,
          agentDraftHash: res.data.agentDraftHash ?? draft?.agentDraftHash ?? null,
          validation: res.data.validation,
          source: 'analyst',
        };
        setDraft(updated);
        if (onSaved) onSaved(updated);
      } else {
        setSaveError(res.error || 'Could not save the note. Try again.');
      }
    } catch {
      setSaveError('Could not save the note. Try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Box>
      <Stack space="space.100">
        <Inline space="space.100" alignBlock="center">
          <Heading as="h3">AI draft note</Heading>
          <Lozenge appearance="new">AI draft</Lozenge>
          {draft && (
            <Lozenge appearance={draft.validation?.status === 'VALID' ? 'success' : 'removed'}>
              {draft.validation?.status === 'VALID' ? 'Citations verified' : 'Citation errors'}
            </Lozenge>
          )}
        </Inline>

        {noDraft && (
          <SectionMessage appearance="information">
            <Text>
              No draft yet. Open Rovo, choose &quot;AML Lens Investigator&quot;, and ask it to
              investigate {issueKey}.
            </Text>
          </SectionMessage>
        )}

        {!noDraft &&
          draft.validation?.status === 'INVALID' &&
          draft.validation.errors?.length > 0 && (
            <SectionMessage appearance="warning" title="Citation errors in this draft">
              {draft.validation.errors.map((e, i) => (
                <Text key={i}>{e}</Text>
              ))}
              <Text>Edit the draft before using it.</Text>
            </SectionMessage>
          )}

        {saveError && (
          <SectionMessage appearance="error">
            <Text>{saveError}</Text>
          </SectionMessage>
        )}

        <Label labelFor="draft-note-textarea">Draft note</Label>
        <TextArea
          id="draft-note-textarea"
          value={editText}
          onChange={(e) => setEditText(e.target.value)}
          isDisabled={saving}
          minimumRows={6}
          maxLength={4000}
        />

        <Inline space="space.100" alignBlock="center">
          <LoadingButton
            appearance="primary"
            onClick={handleSave}
            isLoading={saving}
            isDisabled={saving || editText.trim().length === 0}
          >
            Save note
          </LoadingButton>
          <Text>{editText.length}/4000 characters</Text>
        </Inline>
      </Stack>
    </Box>
  );
}
