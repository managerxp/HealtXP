// Suggests generic name, strength and form from RxNorm (a US list: Indian brands are mostly not in it).
// A pick only fills the boxes; every one stays editable.
import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Button, FormControl, FormHelperText, FormLabel, Input, VStack } from '@chakra-ui/react';
import { API_ORIGIN } from '../../utils/apiOrigin';

// RxNorm says "Oral Tablet", "Injectable Solution"...: pick the matching choice in the Form list. Order matters.
const FORMS = [[/tablet/i, 'Tablet'], [/capsule/i, 'Capsule'], [/inject|prefilled/i, 'Injection'], [/ointment/i, 'Ointment'], [/cream/i, 'Cream'],
  [/inhal|metered/i, 'Inhaler'], [/drops|ophthalmic|otic/i, 'Drops'], [/oral (solution|suspension)|syrup/i, 'Syrup'], [/powder/i, 'Powder'], [/solution/i, 'Solution']];
export const toFormType = (form) => FORMS.find(([pattern]) => pattern.test(form || ''))?.[1] || '';

const RxLookup = ({ onPick }) => {
  const [text, setText] = useState('');
  const [rows, setRows] = useState(null);

  useEffect(() => {
    const term = text.trim();
    setRows(null);
    if (term.length < 3) return undefined;
    let live = true;
    const timer = setTimeout(() => {
      axios.get(`${API_ORIGIN}/api/drugs-items/rxnorm/suggest`, { params: { q: term } })
        .then((r) => { if (live) setRows(r.data.data); })
        .catch(() => { if (live) setRows([]); });
    }, 400);
    return () => { live = false; clearTimeout(timer); };
  }, [text]);

  return (
    <FormControl mb={6}>
      <FormLabel>Look up medicine (RxNorm)</FormLabel>
      <Input value={text} onChange={(e) => setText(e.target.value)} maxLength={60} autoComplete="off" placeholder="Type a generic name, e.g. paracetamol 500" bg="white" />
      <FormHelperText>
        {rows?.length === 0
          ? 'No match. Indian brand names are usually not in this list, so fill the boxes below yourself.'
          : 'RxNorm is a US list: check what it fills in before you save.'}
      </FormHelperText>
      {rows?.length > 0 && (
        <VStack align="stretch" spacing={1} mt={2}>
          {rows.map((r) => (
            <Button key={r.rxcui} variant="outline" justifyContent="flex-start" whiteSpace="normal" height="auto" py={2} textAlign="left" fontWeight="500"
              onClick={() => { onPick(r); setText(''); }}>
              {[r.generic, r.strength, r.form].filter(Boolean).join(', ')}
            </Button>
          ))}
        </VStack>
      )}
    </FormControl>
  );
};

export default RxLookup;
