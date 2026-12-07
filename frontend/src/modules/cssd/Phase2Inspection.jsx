// src/pages/Phase2Inspection.jsx
import React, { useEffect, useState } from 'react';
import {
  Box, Grid, VStack, Button, Input, Select, Text, Flex,
  Switch, FormControl, FormLabel, Textarea, useToast,
  Badge, Alert, AlertIcon, IconButton, Modal, ModalOverlay,
  ModalContent, ModalHeader, ModalBody, ModalFooter,
  useDisclosure, HStack, Divider, Tooltip,
} from '@chakra-ui/react';
import { EditIcon } from '@chakra-ui/icons';
import { CSSDAPI } from "../../utils/api";
import { PhaseHeader, DataTable, FormCard, StatusBadge, LoadingSpinner } from './components/SharedComponents';
import { fmtDate } from './utils/helpers';
// ─── Empty form state ─────────────────────────────────────────────────────────
const emptyForm = () => ({
  receipt_item_id: '',
  instrument_id: '',
  is_set_complete: true,
  is_damaged: false,
  chemical_indicator_placed: false,
  damage_notes: '',
});

export default function Phase2Inspection() {
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();

  const [pendingItems, setPendingItems]   = useState([]);
  const [inspections, setInspections]     = useState([]);
  const [loading, setLoading]             = useState(true);
  const [saving, setSaving]               = useState(false);
  const [selectedItem, setSelectedItem]   = useState(null);

  // ── Edit state ──────────────────────────────────────────────────────────────
  const [editingRecord, setEditingRecord] = useState(null); // the inspection row being edited
  const [editForm, setEditForm]           = useState({});   // copy of form for modal

  const [form, setForm] = useState(emptyForm());

  // ── Load data ───────────────────────────────────────────────────────────────
  const loadData = () => {
    setLoading(true);
    Promise.all([CSSDAPI.getPendingReceiptItems(), CSSDAPI.getInspections()])
      .then(([items, ins]) => {
        setPendingItems(items.data.data);
        setInspections(ins.data);
      })
      .catch(e => toast({ title: 'Failed to load data', description: e.message, status: 'error' }))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, []);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const setEdit = (k, v) => setEditForm(f => ({ ...f, [k]: v }));

  // ── Select receipt item (Phase 1 item) ─────────────────────────────────────
  const handleSelectReceiptItem = (receiptItemId) => {
    const item = pendingItems.find(i => String(i.id) === String(receiptItemId));
    setSelectedItem(item || null);
    set('receipt_item_id', receiptItemId);
    set('instrument_id', item?.instrument_id || '');
    if (item && !item.is_set) set('is_set_complete', true);
  };

  // ── Submit new inspection ──────────────────────────────────────────────────
  const submit = async () => {
    if (!form.receipt_item_id)
      return toast({ title: 'Please select a received item to inspect', status: 'warning' });
    if (form.is_damaged && !form.damage_notes)
      return toast({ title: 'Please describe the damage', status: 'warning' });

    setSaving(true);
    try {
      await CSSDAPI.createInspection(form);
      toast({ title: 'Inspection record saved!', status: 'success' });
      setForm(emptyForm());
      setSelectedItem(null);
      loadData();
    } catch (e) {
      toast({ title: e.message, status: 'error' });
    } finally { setSaving(false); }
  };

  // ── Open edit modal ────────────────────────────────────────────────────────
  const openEdit = (record) => {
    setEditingRecord(record);
    setEditForm({
      is_set_complete:           record.is_set_complete,
      is_damaged:                record.is_damaged,
      chemical_indicator_placed: record.chemical_indicator_placed,
      damage_notes:              record.damage_notes || '',
    });
    onOpen();
  };

  // ── Submit edit ────────────────────────────────────────────────────────────
  const submitEdit = async () => {
    if (editForm.is_damaged && !editForm.damage_notes)
      return toast({ title: 'Please describe the damage', status: 'warning' });

    setSaving(true);
    try {
      await CSSDAPI.updateInspection(editingRecord.id, editForm);
      toast({ title: 'Inspection updated successfully!', status: 'success' });
      onClose();
      loadData();
    } catch (e) {
      toast({ title: e.message, status: 'error' });
    } finally { setSaving(false); }
  };

  const handleClose = () => {
    setEditingRecord(null);
    setEditForm({});
    onClose();
  };

  if (loading) return <LoadingSpinner />;

  // ── Table columns ──────────────────────────────────────────────────────────
  const columns = [
    { key: 'inspection_no',  label: 'Inspection No.' },
    { key: 'receipt_no',     label: 'Receipt No.' },
    { key: 'instrument_name', label: 'Instrument' },
    { key: 'package_label',  label: 'Package Label' },
    {
      key: 'is_set_complete', label: 'Set Complete?',
      render: r => r.is_set
        ? <StatusBadge status={r.is_set_complete ? 'Pass' : 'Fail'} />
        : <Text fontSize="xs" color="gray.400">N/A</Text>
    },
    {
      key: 'is_damaged', label: 'Damaged?',
      render: r => <StatusBadge status={r.is_damaged ? 'Damaged' : 'Good'} />
    },
    {
      key: 'chemical_indicator_placed', label: 'Chem. Indicator',
      render: r => <StatusBadge status={r.chemical_indicator_placed ? 'Pass' : 'Pending'} />
    },
    { key: 'packaged_by',  label: 'Packaged By' },
    { key: 'packaged_at',  label: 'Date & Time', render: r => fmtDate(r.packaged_at) },
    {
      key: 'actions', label: '',
      render: r => (
        // ⚠️ Only allow edit if NOT yet loaded into a sterilization batch
        r.batch_loaded ? (
          <Tooltip label="Cannot edit — already loaded into a sterilization batch">
            <IconButton icon={<EditIcon />} size="xs" isDisabled
              variant="ghost" colorScheme="gray" />
          </Tooltip>
        ) : (
          <Tooltip label="Edit inspection record">
            <IconButton
              icon={<EditIcon />} size="xs"
              variant="ghost" colorScheme="medical"
              onClick={() => openEdit(r)}
            />
          </Tooltip>
        )
      )
    },
  ];

  const rejectedItems = inspections.filter(r => r.is_damaged || !r.is_set_complete);

  return (
    <Box>
      <PhaseHeader
        title="Inspection, Assembly & Packaging"
        description="Inspect instruments received in Phase 1, assemble sets, place chemical indicators, and generate package labels"
      />

      {pendingItems.length > 0 ? (
        <Alert status="warning" borderRadius="xl" mb={5}>
          <AlertIcon />
          <Text fontWeight="medium">
            {pendingItems.length} received item(s) from Phase 1 are pending inspection
          </Text>
        </Alert>
      ) : (
        <Alert status="success" borderRadius="xl" mb={5}>
          <AlertIcon />All received items have been inspected
        </Alert>
      )}

      {rejectedItems.length > 0 && (
        <Alert status="error" borderRadius="xl" mb={5}>
          <AlertIcon />
          <Box>
            <Text fontWeight="bold">{rejectedItems.length} item(s) rejected — damaged or incomplete sets</Text>
            <Text fontSize="sm">These items will not proceed to sterilization. Notify the originating department for replacement.</Text>
          </Box>
        </Alert>
      )}

      <Grid templateColumns={{ base: '1fr', xl: '1fr' }} gap={6}>

        {/* ── New Inspection Form ── */}
        <FormCard title="New Inspection Record">
          <VStack spacing={4} align="stretch">

            {/* STEP 1 — Pick Phase 1 item */}
            <FormControl isRequired>
              <FormLabel fontSize="sm" color="gray.600">Received Item (from Phase 1)</FormLabel>
              <Select variant="filled"
                placeholder={pendingItems.length === 0
                  ? 'No pending items — go to Phase 1 first'
                  : 'Select received item to inspect...'}
                value={form.receipt_item_id}
                onChange={e => handleSelectReceiptItem(e.target.value)}
                isDisabled={pendingItems.length === 0}
              >
                {pendingItems.map(item => (
                  <option key={item.id} value={item.id}>
                    {item.instrument_name}
                    {item.is_set ? ` (Set — ${item.set_composition_count} pcs)` : ' (Single)'}
                    {' — '}Rcpt: {item.receipt_no} | {item.department_name} | {item.condition}
                  </option>
                ))}
              </Select>
            </FormControl>

            {/* STEP 2 — Selected item detail card */}
            {selectedItem && (
              <Box p={4} bg="medical.50" borderRadius="lg" border="1px solid" borderColor="medical.200">
                <Text fontSize="xs" fontWeight="bold" color="medical.700" mb={2}>Selected Item Details</Text>
                <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap={2}>
                  <Box>
                    <Text fontSize="xs" color="gray.500">Instrument</Text>
                    <Text fontSize="sm" fontWeight="bold">{selectedItem.instrument_name}</Text>
                  </Box>
                  <Box>
                    <Text fontSize="xs" color="gray.500">Type</Text>
                    <Badge colorScheme={selectedItem.is_set ? 'purple' : 'blue'} fontSize="xs">
                      {selectedItem.is_set
                        ? `Set — ${selectedItem.set_composition_count} pcs`
                        : 'Single Instrument'}
                    </Badge>
                  </Box>
                  <Box>
                    <Text fontSize="xs" color="gray.500">From Department</Text>
                    <Text fontSize="sm">{selectedItem.department_name}</Text>
                  </Box>
                  <Box>
                    <Text fontSize="xs" color="gray.500">Received Condition</Text>
                    <StatusBadge status={selectedItem.condition} />
                  </Box>
                  <Box>
                    <Text fontSize="xs" color="gray.500">Receipt No.</Text>
                    <Text fontSize="sm" fontFamily="mono">{selectedItem.receipt_no}</Text>
                  </Box>
                  <Box>
                    <Text fontSize="xs" color="gray.500">Qty Received</Text>
                    <Text fontSize="sm">{selectedItem.quantity}</Text>
                  </Box>
                </Grid>
              </Box>
            )}

            {/* STEP 3 — Inspection toggles */}
            <Box p={4} bg="gray.50" borderRadius="lg" border="1px solid" borderColor="gray.200">
              <Text fontWeight="bold" fontSize="sm" color="medical.700" mb={3}>Inspection Checks</Text>
              <VStack spacing={3} align="stretch">
                {selectedItem?.is_set && (
                  <Flex justify="space-between" align="center">
                    <Box>
                      <Text fontSize="sm" fontWeight="medium">Set Complete?</Text>
                      <Text fontSize="xs" color="gray.500">
                        All {selectedItem.set_composition_count} pieces present
                      </Text>
                    </Box>
                    <Switch colorScheme="green" isChecked={form.is_set_complete}
                      onChange={e => set('is_set_complete', e.target.checked)} />
                  </Flex>
                )}
                <Flex justify="space-between" align="center">
                  <Box>
                    <Text fontSize="sm" fontWeight="medium">Instrument Damaged?</Text>
                    <Text fontSize="xs" color="gray.500">Any damage or defect observed</Text>
                  </Box>
                  <Switch colorScheme="red" isChecked={form.is_damaged}
                    onChange={e => set('is_damaged', e.target.checked)} />
                </Flex>
                <Flex justify="space-between" align="center">
                  <Box>
                    <Text fontSize="sm" fontWeight="medium">Chemical Indicator Placed?</Text>
                    <Text fontSize="xs" color="gray.500">Strip placed inside package before sealing</Text>
                  </Box>
                  <Switch colorScheme="blue" isChecked={form.chemical_indicator_placed}
                    onChange={e => set('chemical_indicator_placed', e.target.checked)} />
                </Flex>
              </VStack>
            </Box>

            {form.is_damaged && (
              <FormControl isRequired>
                <FormLabel fontSize="sm" color="gray.600">Damage Notes</FormLabel>
                <Textarea variant="filled" rows={2}
                  placeholder="Describe the damage (e.g. needle holder tip bent)..."
                  value={form.damage_notes}
                  onChange={e => set('damage_notes', e.target.value)} />
              </FormControl>
            )}

            <Button colorScheme="medical" size="lg"
              isLoading={saving}
              isDisabled={!form.receipt_item_id}
              onClick={submit}>
              Save Inspection & Generate Package Label
            </Button>
          </VStack>
        </FormCard>

        {/* ── Inspections Table ── */}
        <Box>
          <HStack justify="space-between" mb={4}>
            <Text fontSize="lg" fontWeight="bold" color="medical.700">Inspection Records</Text>
            <Badge colorScheme="gray" borderRadius="full" px={3}>
              {inspections.length} records
            </Badge>
          </HStack>
          {rejectedItems.length > 0 && (
            <Alert status="warning" borderRadius="xl" mt={4} mb={4}>
              <AlertIcon />
              <Box>
                <Text fontWeight="bold">{rejectedItems.length} item(s) rejected at inspection — damaged or incomplete sets</Text>
                <Text fontSize="sm">These items will not proceed to sterilization. Notify the originating department.</Text>
              </Box>
            </Alert>
          )}
          <DataTable
            columns={columns}
            rows={inspections}
            emptyMsg="No inspections yet"
          />
        </Box>
      </Grid>

      {/* ── Edit Modal ─────────────────────────────────────────────────────── */}
      <Modal isOpen={isOpen} onClose={handleClose} size="lg">
        <ModalOverlay />
        <ModalContent borderRadius="xl">
          <ModalHeader>
            <Text color="medical.700">Edit Inspection Record</Text>
            {editingRecord && (
              <Text fontSize="sm" fontWeight="normal" color="gray.500" mt={1}>
                {editingRecord.inspection_no} — {editingRecord.instrument_name}
              </Text>
            )}
          </ModalHeader>

          <ModalBody>
            <VStack spacing={4} align="stretch">

              {/* Read-only info — cannot change */}
              <Box p={3} bg="gray.50" borderRadius="lg" border="1px solid" borderColor="gray.200">
                <Text fontSize="xs" fontWeight="bold" color="gray.500" mb={2} textTransform="uppercase">
                  Read-only — Cannot be changed
                </Text>
                <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap={3}>
                  <Box>
                    <Text fontSize="xs" color="gray.400">Inspection No.</Text>
                    <Text fontSize="sm" fontWeight="bold" fontFamily="mono">
                      {editingRecord?.inspection_no}
                    </Text>
                  </Box>
                  <Box>
                    <Text fontSize="xs" color="gray.400">Package Label</Text>
                    <Text fontSize="sm" fontWeight="bold" fontFamily="mono">
                      {editingRecord?.package_label}
                    </Text>
                  </Box>
                  <Box>
                    <Text fontSize="xs" color="gray.400">Instrument</Text>
                    <Text fontSize="sm">{editingRecord?.instrument_name}</Text>
                  </Box>
                  <Box>
                    <Text fontSize="xs" color="gray.400">Receipt No.</Text>
                    <Text fontSize="sm" fontFamily="mono">{editingRecord?.receipt_no}</Text>
                  </Box>
                </Grid>
              </Box>

              <Divider />

              {/* Editable fields */}
              <Text fontSize="sm" fontWeight="bold" color="medical.700">
                Editable Fields
              </Text>

              <Box p={4} bg="gray.50" borderRadius="lg" border="1px solid" borderColor="gray.200">
                <VStack spacing={3} align="stretch">

                  {/* Set complete — only for sets */}
                  {editingRecord?.is_set && (
                    <Flex justify="space-between" align="center">
                      <Box>
                        <Text fontSize="sm" fontWeight="medium">Set Complete?</Text>
                        <Text fontSize="xs" color="gray.500">All pieces present in tray</Text>
                      </Box>
                      <Switch colorScheme="green"
                        isChecked={editForm.is_set_complete}
                        onChange={e => setEdit('is_set_complete', e.target.checked)} />
                    </Flex>
                  )}

                  <Flex justify="space-between" align="center">
                    <Box>
                      <Text fontSize="sm" fontWeight="medium">Instrument Damaged?</Text>
                      <Text fontSize="xs" color="gray.500">Any damage or defect observed</Text>
                    </Box>
                    <Switch colorScheme="red"
                      isChecked={editForm.is_damaged}
                      onChange={e => setEdit('is_damaged', e.target.checked)} />
                  </Flex>

                  <Flex justify="space-between" align="center">
                    <Box>
                      <Text fontSize="sm" fontWeight="medium">Chemical Indicator Placed?</Text>
                      <Text fontSize="xs" color="gray.500">Strip placed inside package</Text>
                    </Box>
                    <Switch colorScheme="blue"
                      isChecked={editForm.chemical_indicator_placed}
                      onChange={e => setEdit('chemical_indicator_placed', e.target.checked)} />
                  </Flex>
                </VStack>
              </Box>

              {/* Damage notes — shown whenever is_damaged is true in edit form */}
              <FormControl isRequired={editForm.is_damaged}>
                <FormLabel fontSize="sm" color="gray.600">Damage Notes</FormLabel>
                <Textarea variant="filled" rows={3}
                  placeholder={editForm.is_damaged
                    ? "Describe the damage..."
                    : "Optional notes about this inspection"}
                  value={editForm.damage_notes}
                  onChange={e => setEdit('damage_notes', e.target.value)} />
              </FormControl>

              {/* Warning if already has package label and marking as damaged */}
              {editForm.is_damaged && editingRecord?.package_label && (
                <Alert status="warning" borderRadius="lg" fontSize="sm">
                  <AlertIcon />
                  This package already has a label ({editingRecord.package_label}).
                  Marking as damaged will prevent it from proceeding to sterilization.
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