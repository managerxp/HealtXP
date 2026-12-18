// "Explain in plain words": an AI draft of one lab result for staff to read, edit and share. Nothing is saved.
import React, { useState } from "react";
import { Box, Button, Text, Textarea } from "@chakra-ui/react";

export default function ExplainDraft({ resultId }) {
  const [draft, setDraft] = useState(null); // { text, label }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const ask = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/ai/lab-explain/${resultId}`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Could not make a draft");
      setDraft(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box mt={2}>
      <Button size="sm" variant="outline" onClick={ask} isLoading={busy} loadingText="Writing a draft">
        Explain in plain words
      </Button>
      {error && <Text mt={2} fontSize="sm" color="red.600">{error}</Text>}
      {draft && (
        <Box mt={2}>
          <Text fontSize="xs" color="orange.700" fontWeight="semibold" mb={1}>{draft.label}</Text>
          <Textarea value={draft.text} onChange={(e) => setDraft({ ...draft, text: e.target.value })} rows={5} fontSize="sm" />
        </Box>
      )}
    </Box>
  );
}
