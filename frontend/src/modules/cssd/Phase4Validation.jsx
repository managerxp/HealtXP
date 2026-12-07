// src/pages/Phase4Validation.jsx
import React, { useEffect, useState } from 'react';
import {
  Box, Grid, VStack, Button, Input, Select, FormControl,
  FormLabel, Text, useToast, Alert, AlertIcon, Textarea,
  IconButton, Modal, ModalOverlay, ModalContent, ModalHeader,
  ModalBody, ModalFooter, useDisclosure, Tooltip, HStack,
  Badge, Divider,
} from '@chakra-ui/react';
import { EditIcon, WarningIcon } from '@chakra-ui/icons';
import { CSSDAPI } from "../../utils/api";
import { PhaseHeader, DataTable, FormCard, StatusBadge, LoadingSpinner } from './components/SharedComponents';
import { fmtDate } from './utils/helpers';
export default function Phase4Validation() {
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();

  const [batches, setBatches]         = useState([]);
  const [tests, setTests]             = useState([]);
  const [loading, setLoading]         = useState(true);
  const [saving, setSaving]           = useState(false);

  // ── Edit state ──────────────────────────────────────────────────────────────
  const [editingTest, setEditingTest] = useState(null);
  const [editForm, setEditForm]       = useState({});

  const [form, setForm] = useState({
    batch_id: '', indicator_type: 'Biological', indicator_brand: '', lot_no: '',
    result: 'Pending', incubation_hours: 24, notes: '',
  });

  // ── Load ────────────────────────────────────────────────────────────────────
  const loadData = () => {
    Promise.all([CSSDAPI.getBatches(), CSSDAPI.getIndicatorTests()])
      .then(([b, t]) => {
        //console.log(b.data);
        setBatches(b.data.filter(x => x.status !== 'Failed' && x.status !== 'Recalled' && x.indicator_test_result !== 'Pass'));
        setTests(t.data);
      })
      .catch(e => toast({ title: 'Failed to load data', description: e.message, status: 'error' }))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, []);

  const set     = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const setEdit = (k, v) => setEditForm(f => ({ ...f, [k]: v }));

  // ── Submit new test ─────────────────────────────────────────────────────────
  const submit = async () => {
    if (!form.batch_id)
      return toast({ title: 'Batch is required', status: 'warning' });

    setSaving(true);
    try {
      await CSSDAPI.createIndicatorTest(form);
      if (form.result === 'Fail' && form.indicator_type === 'Biological') {
        toast({
          title: '⚠️ Biological test FAILED — batch flagged for recall!',
          status: 'error', duration: 8000,
        });
      } else {
        toast({ title: 'Indicator test saved!', status: 'success' });
      }
      const t = await CSSDAPI.getIndicatorTests();
      setTests(t.data);
      setForm({
        batch_id: '', indicator_type: 'Biological', indicator_brand: '', lot_no: '',
        result: 'Pending', incubation_hours: 24, notes: '',
      });
    } catch (e) {
      toast({ title: e.message, status: 'error' });
    } finally { setSaving(false); }
  };

  // ── Open edit modal ─────────────────────────────────────────────────────────
  const openEdit = (record) => {
    setEditingTest(record);
    setEditForm({
      result:           record.result,
      indicator_brand:  record.indicator_brand || '',
      lot_no:           record.lot_no || '',
      incubation_hours: record.incubation_hours || '',
      notes:            record.notes || '',
    });
    onOpen();
  };

  // ── Submit edit ─────────────────────────────────────────────────────────────
  const submitEdit = async () => {
    // If changing a previously Passed test to Fail on a Biological — warn
    if (
      editForm.result === 'Fail' &&
      editingTest.indicator_type === 'Biological' &&
      editingTest.result !== 'Fail'
    ) {
      // Still allow — backend will handle batch status update
    }

    setSaving(true);
    try {
      await CSSDAPI.updateIndicatorTest(editingTest.id, editForm);

      if (editForm.result === 'Fail' && editingTest.indicator_type === 'Biological') {
        toast({
          title: '⚠️ Biological test marked FAILED — batch flagged for recall!',
          status: 'error', duration: 8000,
        });
      } else {
        toast({ title: 'Indicator test updated successfully!', status: 'success' });
      }
      handleClose();
      loadData();
    } catch (e) {
      toast({ title: e.message, status: 'error' });
    } finally { setSaving(false); }
  };

  const handleClose = () => {
    setEditingTest(null);
    setEditForm({});
    onClose();
  };

  if (loading) return <LoadingSpinner />;

  const failedBIs = tests.filter(t => t.indicator_type === 'Biological' && t.result === 'Fail');

  // ── Table columns ───────────────────────────────────────────────────────────
  const columns = [
    { key: 'test_no',        label: 'Test No.' },
    { key: 'batch_no',       label: 'Batch No.' },
    { key: 'indicator_type', label: 'Type' },
    { key: 'indicator_brand', label: 'Brand' },
    { key: 'lot_no',         label: 'Lot No.' },
    { key: 'result',         label: 'Result', render: r => <StatusBadge status={r.result} /> },
    {
      key: 'incubation_hours', label: 'Incubation (hrs)',
      render: r => r.incubation_hours ? `${r.incubation_hours}h` : '—'
    },
    { key: 'tested_by',  label: 'Tested By' },
    { key: 'tested_at',  label: 'Tested At', render: r => fmtDate(r.tested_at) },
    {
      key: 'actions', label: '',
      render: r => {
        // Block edit if Biological test already Failed and recall is initiated
        if (r.indicator_type === 'Biological' && r.result === 'Fail' && r.recall_initiated) {
          return (
            <Tooltip label="Cannot edit — recall already initiated for this failed test">
              <IconButton icon={<EditIcon />} size="xs" isDisabled
                variant="ghost" colorScheme="gray" />
            </Tooltip>
          );
        }
        return (
          <Tooltip label="Edit test record">
            <IconButton
              icon={<EditIcon />} size="xs"
              variant="ghost" colorScheme="medical"
              onClick={() => openEdit(r)}
            />
          </Tooltip>
        );
      }
    },
  ];

  return (
    <Box>
      <PhaseHeader
        title="Validation & Quality Assurance"
        description="Test biological and chemical indicators to confirm actual sterility. Mandatory for NABH & ISO 15189."
      />

      {failedBIs.length > 0 && (
        <Alert status="error" borderRadius="xl" mb={4}>
          <AlertIcon />
          <Text fontWeight="bold">
            {failedBIs.length} failed Biological Indicator test(s) detected! Go to Phase 7 to initiate recalls.
          </Text>
        </Alert>
      )}

      <Grid templateColumns={{ base: '1fr', xl: '1fr' }} gap={6}>

        {/* ── New Test Form ── */}
        <FormCard title="New Indicator Test">
          <VStack spacing={4} align="stretch">
            <FormControl isRequired>
              <FormLabel fontSize="sm" color="gray.600">Linked Batch</FormLabel>
              <Select variant="filled" placeholder="Select batch..."
                value={form.batch_id} onChange={e => set('batch_id', e.target.value)}>
                {batches.map(b => (
                  <option key={b.id} value={b.id}>{b.batch_no} — {b.method}</option>
                ))}
              </Select>
            </FormControl>

            <FormControl>
              <FormLabel fontSize="sm" color="gray.600">Indicator Type</FormLabel>
              <Select variant="filled" value={form.indicator_type}
                onChange={e => set('indicator_type', e.target.value)}>
                <option>Biological</option>
                <option>Chemical</option>
                <option>Bowie-Dick</option>
              </Select>
            </FormControl>

            <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap={3}>
              <FormControl>
                <FormLabel fontSize="sm" color="gray.600">Brand</FormLabel>
                <Input variant="filled" placeholder="e.g. 3M Attest"
                  value={form.indicator_brand} onChange={e => set('indicator_brand', e.target.value)} />
              </FormControl>
              <FormControl>
                <FormLabel fontSize="sm" color="gray.600">Lot No.</FormLabel>
                <Input variant="filled" placeholder="e.g. LOT-B2341"
                  value={form.lot_no} onChange={e => set('lot_no', e.target.value)} />
              </FormControl>
            </Grid>

            <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap={3}>
              <FormControl>
                <FormLabel fontSize="sm" color="gray.600">Result</FormLabel>
                <Select variant="filled" value={form.result}
                  onChange={e => set('result', e.target.value)}>
                  <option>Pass</option>
                  <option>Fail</option>
                  <option>Pending</option>
                </Select>
              </FormControl>
              {form.indicator_type === 'Biological' && (
                <FormControl>
                  <FormLabel fontSize="sm" color="gray.600">Incubation (hrs)</FormLabel>
                  <Input variant="filled" type="number" value={form.incubation_hours}
                    onChange={e => set('incubation_hours', e.target.value)} />
                </FormControl>
              )}
            </Grid>

            <FormControl>
              <FormLabel fontSize="sm" color="gray.600">Notes</FormLabel>
              <Textarea variant="filled" rows={2}
                value={form.notes} onChange={e => set('notes', e.target.value)} />
            </FormControl>

            <Button colorScheme="medical" size="lg" isLoading={saving} onClick={submit}>
              Record Indicator Test
            </Button>
          </VStack>
        </FormCard>

        {/* ── Test Records Table ── */}
        <Box>
          <HStack justify="space-between" mb={4}>
            <Text fontSize="lg" fontWeight="bold" color="medical.700">Indicator Test Records</Text>
            <Badge colorScheme="gray" borderRadius="full" px={3}>
              {tests.length} records
            </Badge>
          </HStack>
          <DataTable columns={columns} rows={tests} emptyMsg="No tests yet" />
        </Box>
      </Grid>

      {/* ── Edit Modal ──────────────────────────────────────────────────────── */}
      <Modal isOpen={isOpen} onClose={handleClose} size="lg">
        <ModalOverlay />
        <ModalContent borderRadius="xl">
          <ModalHeader>
            <Text color="medical.700">Edit Indicator Test</Text>
            {editingTest && (
              <Text fontSize="sm" fontWeight="normal" color="gray.500" mt={1}>
                {editingTest.test_no} — {editingTest.indicator_type} — Batch: {editingTest.batch_no}
              </Text>
            )}
          </ModalHeader>

          <ModalBody>
            <VStack spacing={4} align="stretch">

              {/* ── Locked fields ── */}
              <Box p={3} bg="gray.50" borderRadius="lg" border="1px solid" borderColor="gray.200">
                <Text fontSize="xs" fontWeight="bold" color="gray.500" mb={2} textTransform="uppercase">
                  Locked — Cannot be changed
                </Text>
                <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap={3}>
                  <Box>
                    <Text fontSize="xs" color="gray.400">Test No.</Text>
                    <Text fontSize="sm" fontWeight="bold" fontFamily="mono">
                      {editingTest?.test_no}
                    </Text>
                  </Box>
                  <Box>
                    <Text fontSize="xs" color="gray.400">Batch No.</Text>
                    <Text fontSize="sm" fontWeight="bold" fontFamily="mono">
                      {editingTest?.batch_no}
                    </Text>
                  </Box>
                  <Box>
                    <Text fontSize="xs" color="gray.400">Indicator Type</Text>
                    <Badge
                      colorScheme={
                        editingTest?.indicator_type === 'Biological' ? 'purple' :
                        editingTest?.indicator_type === 'Chemical'   ? 'blue'   : 'orange'
                      }
                      fontSize="xs"
                    >
                      {editingTest?.indicator_type}
                    </Badge>
                  </Box>
                  <Box>
                    <Text fontSize="xs" color="gray.400">Tested By</Text>
                    <Text fontSize="sm">{editingTest?.tested_by}</Text>
                  </Box>
                  <Box>
                    <Text fontSize="xs" color="gray.400">Tested At</Text>
                    <Text fontSize="sm">{fmtDate(editingTest?.tested_at)}</Text>
                  </Box>
                  <Box>
                    <Text fontSize="xs" color="gray.400">Current Result</Text>
                    <StatusBadge status={editingTest?.result} />
                  </Box>
                </Grid>
              </Box>

              <Divider />

              <Text fontSize="sm" fontWeight="bold" color="medical.700">Editable Fields</Text>

              {/* ── Result ── */}
              <FormControl>
                <FormLabel fontSize="sm" color="gray.600">Result</FormLabel>
                <Select variant="filled" value={editForm.result}
                  onChange={e => setEdit('result', e.target.value)}>
                  <option>Pass</option>
                  <option>Fail</option>
                  <option>Pending</option>
                </Select>
              </FormControl>

              {/* ── Brand & Lot ── */}
              <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap={3}>
                <FormControl>
                  <FormLabel fontSize="sm" color="gray.600">Brand</FormLabel>
                  <Input variant="filled" placeholder="e.g. 3M Attest"
                    value={editForm.indicator_brand}
                    onChange={e => setEdit('indicator_brand', e.target.value)} />
                </FormControl>
                <FormControl>
                  <FormLabel fontSize="sm" color="gray.600">Lot No.</FormLabel>
                  <Input variant="filled" placeholder="e.g. LOT-B2341"
                    value={editForm.lot_no}
                    onChange={e => setEdit('lot_no', e.target.value)} />
                </FormControl>
              </Grid>

              {/* ── Incubation hours — only for Biological ── */}
              {editingTest?.indicator_type === 'Biological' && (
                <FormControl>
                  <FormLabel fontSize="sm" color="gray.600">Incubation (hrs)</FormLabel>
                  <Input variant="filled" type="number"
                    value={editForm.incubation_hours}
                    onChange={e => setEdit('incubation_hours', e.target.value)} />
                </FormControl>
              )}

              {/* ── Notes ── */}
              <FormControl>
                <FormLabel fontSize="sm" color="gray.600">Notes</FormLabel>
                <Textarea variant="filled" rows={3}
                  placeholder="Optional notes about this test..."
                  value={editForm.notes}
                  onChange={e => setEdit('notes', e.target.value)} />
              </FormControl>

              {/* ── Warning: changing Pending → Fail on Biological ── */}
              {editForm.result === 'Fail' &&
               editingTest?.indicator_type === 'Biological' &&
               editingTest?.result !== 'Fail' && (
                <Alert status="error" borderRadius="lg" fontSize="sm">
                  <AlertIcon />
                  <Box>
                    <Text fontWeight="bold">This will flag the batch for recall!</Text>
                    <Text>
                      Marking a Biological Indicator as Failed will automatically update
                      batch <strong>{editingTest?.batch_no}</strong> status to Failed.
                      Go to Phase 7 after saving to initiate the recall.
                    </Text>
                  </Box>
                </Alert>
              )}

              {/* ── Warning: changing Fail → Pass on Biological ── */}
              {editForm.result === 'Pass' &&
               editingTest?.indicator_type === 'Biological' &&
               editingTest?.result === 'Fail' && (
                <Alert status="warning" borderRadius="lg" fontSize="sm">
                  <AlertIcon />
                  <Box>
                    <Text fontWeight="bold">Changing Failed BI to Pass</Text>
                    <Text>
                      This will revert batch <strong>{editingTest?.batch_no}</strong> status
                      back to Completed. Only do this if the original result was recorded in error.
                    </Text>
                  </Box>
                </Alert>
              )}

            </VStack>
          </ModalBody>

          <ModalFooter gap={3}>
            <Button variant="outline" onClick={handleClose} isDisabled={saving}>
              Cancel
            </Button>
            <Button colorScheme="medical" isLoading={saving} onClick={submitEdit}>
              Save Changes
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
}