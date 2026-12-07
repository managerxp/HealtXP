// src/pages/Phase3Sterilization.jsx
import React, { useEffect, useState } from "react";
import {
  Box, Grid, VStack, HStack, Button, Input, Select, FormControl,
  FormLabel, Text, useToast, Badge, Alert, AlertIcon, Checkbox,
  Flex, Divider, Textarea, IconButton, Modal, ModalOverlay,
  ModalContent, ModalHeader, ModalBody, ModalFooter, useDisclosure,
  Tooltip, Spinner,
} from "@chakra-ui/react";
import { EditIcon } from "@chakra-ui/icons";
import { CSSDAPI, CSSDMastersAPI } from "../../utils/api";
import {
  PhaseHeader, DataTable, FormCard, StatusBadge, LoadingSpinner,
} from "./components/SharedComponents";
import { fmtDate } from "./utils/helpers";
const METHODS = ["Autoclave", "ETO", "Dry Heat", "Plasma"];

const METHOD_DEFAULTS = {
  Autoclave:  { temperature_celsius: 134, pressure_kpa: 205, duration_minutes: 18 },
  ETO:        { temperature_celsius: 55,  pressure_kpa: 101, duration_minutes: 180 },
  "Dry Heat": { temperature_celsius: 160, pressure_kpa: "",  duration_minutes: 120 },
  Plasma:     { temperature_celsius: 50,  pressure_kpa: "",  duration_minutes: 50  },
};

export default function Phase3Sterilization() {
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();

  const [sterilizers, setSterilizers]           = useState([]);
  const [batches, setBatches]                   = useState([]);
  const [pendingPackages, setPendingPackages]   = useState([]);
  const [selectedPackages, setSelectedPackages] = useState([]);
  const [loading, setLoading]                   = useState(true);
  const [saving, setSaving]                     = useState(false);

  // ── Edit state ──────────────────────────────────────────────────────────────
  const [editingBatch, setEditingBatch]       = useState(null);
  const [editForm, setEditForm]               = useState({});
  const [batchPackages, setBatchPackages]     = useState([]);
  const [loadingPackages, setLoadingPackages] = useState(false);

  const [form, setForm] = useState({
    sterilizer_id: "", method: "Autoclave",
    temperature_celsius: 134, pressure_kpa: 205, duration_minutes: 18,
    cycle_start: "", cycle_end: "",
    cycle_result: "Pass", notes: "",
  });

  // ── Load ────────────────────────────────────────────────────────────────────
  const loadData = () => {
    Promise.all([
      CSSDMastersAPI.getSterilizers(),
      CSSDAPI.getBatches(),
      CSSDAPI.getPendingPackages(),
    ])
      .then(([s, b, p]) => {
        setSterilizers(s?.data);
        setBatches(b?.data);
        setPendingPackages(p.data?.data);
      })
      .catch((e) => toast({ title: e.message, status: "error" }))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, []);

  const set     = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const setEdit = (k, v) => setEditForm(f => ({ ...f, [k]: v }));

  const selectMethod = (method) => {
    const def = METHOD_DEFAULTS[method] || {};
    setForm(f => ({ ...f, method, ...def, sterilizer_id: "" }));
    setSelectedPackages([]);
  };

  const togglePackage = (pkgId) =>
    setSelectedPackages(prev =>
      prev.includes(pkgId) ? prev.filter(id => id !== pkgId) : [...prev, pkgId]
    );

  const selectAll = () => setSelectedPackages(pendingPackages.map(p => p.id));
  const clearAll  = () => setSelectedPackages([]);

  // ── Submit new batch ────────────────────────────────────────────────────────
  const submit = async () => {
    if (!form.sterilizer_id)
      return toast({ title: "Select a sterilizer unit", status: "warning" });
    if (!form.cycle_start)
      return toast({ title: "Cycle Start time is required", status: "warning" });
    if (selectedPackages.length === 0)
      return toast({ title: "Select at least one package to load into this batch", status: "warning" });

    setSaving(true);
    try {
      await CSSDAPI.createBatch({ ...form, package_ids: selectedPackages });
      toast({ title: `Batch created with ${selectedPackages.length} package(s)!`, status: "success" });
      setForm({
        sterilizer_id: "", method: "Autoclave",
        temperature_celsius: 134, pressure_kpa: 205, duration_minutes: 18,
        cycle_start: "", cycle_end: "", cycle_result: "Pass", notes: "",
      });
      setSelectedPackages([]);
      loadData();
    } catch (e) {
      //console.error("Error creating batch:", e.data);  
      toast({ title: e.message, status: "error" });
    } finally { setSaving(false); }
  };

  // ── Open edit modal — also fetches packages inside this batch ──────────────
  const openEdit = async (batch) => {
    setEditingBatch(batch);
    setEditForm({
      cycle_result:        batch.cycle_result,
      cycle_start:         batch.cycle_start
                             ? new Date(batch.cycle_start).toISOString().slice(0, 16)
                             : "",
      cycle_end:           batch.cycle_end
                             ? new Date(batch.cycle_end).toISOString().slice(0, 16)
                             : "",
      temperature_celsius: batch.temperature_celsius ?? "",
      pressure_kpa:        batch.pressure_kpa ?? "",
      duration_minutes:    batch.duration_minutes ?? "",
      notes:               batch.notes || "",
    });
    setBatchPackages([]);
    setLoadingPackages(true);
    onOpen();
    try {
      const res = await CSSDAPI.getBatchById(batch.id);
      // getBatchById returns { ...batch, packages: [...] }
      setBatchPackages(res?.data?.packages || res?.packages || []);
    } catch (e) {
      setBatchPackages([]);
    } finally {
      setLoadingPackages(false);
    }
  };

  // ── Submit edit ─────────────────────────────────────────────────────────────
  const submitEdit = async () => {
    if (!editForm.cycle_start)
      return toast({ title: "Cycle Start is required", status: "warning" });

    setSaving(true);
    try {
      await CSSDAPI.updateBatch(editingBatch.id, editForm);
      toast({ title: "Batch updated successfully!", status: "success" });
      handleClose();
      loadData();
    } catch (e) {
      toast({ title: e.message, status: "error" });
    } finally { setSaving(false); }
  };

  const handleClose = () => {
    setEditingBatch(null);
    setEditForm({});
    setBatchPackages([]);
    onClose();
  };

  if (loading) return <LoadingSpinner />;

  // ── Table columns ───────────────────────────────────────────────────────────
  const batchColumns = [
    { key: "batch_no",            label: "Batch No." },
    { key: "sterilizer_name",     label: "Sterilizer" },
    { key: "method",              label: "Method" },
    { key: "temperature_celsius", label: "Temp (°C)" },
    { key: "duration_minutes",    label: "Duration (min)" },
    { key: "package_count",       label: "Packages" },
    { key: "cycle_result",        label: "Result",  render: r => <StatusBadge status={r.cycle_result} /> },
    { key: "status",              label: "Status",  render: r => <StatusBadge status={r.status} /> },
    { key: "operated_by",         label: "Operator" },
    { key: "created_at",          label: "Created", render: r => fmtDate(r.created_at) },
    {
      key: "actions", label: "",
      render: r => {
        // Block edit if validation (Phase 4) indicator test already done on this batch
        if (r.indicator_tested) {
          return (
            <Tooltip label="Cannot edit — Phase 4 indicator test already recorded for this batch">
              <IconButton icon={<EditIcon />} size="xs" isDisabled
                variant="ghost" colorScheme="gray" />
            </Tooltip>
          );
        }
        // Block edit if batch is recalled
        if (r.status === "Recalled") {
          return (
            <Tooltip label="Cannot edit — batch has been recalled">
              <IconButton icon={<EditIcon />} size="xs" isDisabled
                variant="ghost" colorScheme="gray" />
            </Tooltip>
          );
        }
        return (
          <Tooltip label="Edit batch parameters">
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
        title="Sterilization Process"
        description="Load inspected & packaged items from Phase 2 into sterilizer batches and log cycle parameters"
      />

      {pendingPackages.length > 0 ? (
        <Alert status="warning" borderRadius="xl" mb={5}>
          <AlertIcon />
          <Text fontWeight="medium">
            {pendingPackages.length} packaged item(s) from Phase 2 are ready and
            waiting to be loaded into a sterilizer
          </Text>
        </Alert>
      ) : (
        <Alert status="info" borderRadius="xl" mb={5}>
          <AlertIcon />
          No packages pending sterilization — complete Phase 2 inspections first
        </Alert>
      )}

      <Grid templateColumns={{ base: "1fr", xl: "1fr" }} gap={6}>

        {/* ── New Batch Form ────────────────────────────────────── */}
        <FormCard title="New Sterilization Batch">
          <VStack spacing={4} align="stretch">

            {/* STEP 1 — Method */}
            <FormControl isRequired>
              <FormLabel fontSize="sm" color="gray.600">Sterilization Method</FormLabel>
              <HStack wrap="wrap">
                {METHODS.map(m => (
                  <Button key={m} size="sm"
                    colorScheme={form.method === m ? "medical" : "gray"}
                    variant={form.method === m ? "solid" : "outline"}
                    onClick={() => selectMethod(m)}>
                    {m}
                  </Button>
                ))}
              </HStack>
            </FormControl>

            {/* STEP 2 — Sterilizer unit */}
            <FormControl isRequired>
              <FormLabel fontSize="sm" color="gray.600">Sterilizer Unit</FormLabel>
              <Select variant="filled" placeholder="Select sterilizer unit..."
                value={form.sterilizer_id}
                onChange={e => set("sterilizer_id", e.target.value)}>
                {sterilizers
                  .filter(s => s.method === form.method && s.active)
                  .map(s => (
                    <option key={s.id} value={s.id}>
                      {s.name} — {s.location}
                    </option>
                  ))}
              </Select>
            </FormControl>

            {/* STEP 3 — Select packages */}
            <Box>
              <Flex justify="space-between" align="center" mb={2}>
                <FormLabel fontSize="sm" color="gray.600" mb={0}>
                  Packages to Load (from Phase 2)
                  {selectedPackages.length > 0 && (
                    <Badge ml={2} colorScheme="medical" borderRadius="full">
                      {selectedPackages.length} selected
                    </Badge>
                  )}
                </FormLabel>
                <HStack spacing={2}>
                  <Button size="xs" variant="outline" onClick={selectAll}
                    isDisabled={pendingPackages.length === 0}>
                    Select All
                  </Button>
                  <Button size="xs" variant="ghost" colorScheme="red"
                    onClick={clearAll} isDisabled={selectedPackages.length === 0}>
                    Clear
                  </Button>
                </HStack>
              </Flex>

              {pendingPackages.length === 0 ? (
                <Box p={4} bg="gray.50" borderRadius="lg" textAlign="center">
                  <Text fontSize="sm" color="gray.400">No packages ready</Text>
                  <Text fontSize="xs" color="gray.400" mt={1}>Complete Phase 2 inspection first</Text>
                </Box>
              ) : (
                <VStack spacing={2} align="stretch" maxH="220px" overflowY="auto"
                  p={2} bg="gray.50" borderRadius="lg" border="1px solid" borderColor="gray.200">
                  {pendingPackages.map(pkg => (
                    <Flex key={pkg.id} p={3} bg="white" borderRadius="lg" align="center"
                      border="2px solid"
                      borderColor={selectedPackages.includes(pkg.id) ? "medical.400" : "gray.200"}
                      cursor="pointer" onClick={() => togglePackage(pkg.id)}
                      transition="all 0.15s"
                      _hover={{ borderColor: "medical.300", bg: "medical.50" }}>
                      <Checkbox isChecked={selectedPackages.includes(pkg.id)}
                        colorScheme="medical" mr={3}
                        onChange={() => togglePackage(pkg.id)}
                        onClick={e => e.stopPropagation()} />
                      <Box flex={1}>
                        <Text fontSize="sm" fontWeight="bold">{pkg.instrument_name}</Text>
                        <HStack spacing={2} mt={1}>
                          <Text fontSize="xs" color="gray.500" fontFamily="mono">{pkg.package_label}</Text>
                          <Text fontSize="xs" color="gray.400">·</Text>
                          <Text fontSize="xs" color="gray.500">{pkg.department_name}</Text>
                          <Text fontSize="xs" color="gray.400">·</Text>
                          <Text fontSize="xs" color="gray.500">Rcpt: {pkg.receipt_no}</Text>
                        </HStack>
                      </Box>
                      <Badge colorScheme="green" fontSize="xs">Ready</Badge>
                    </Flex>
                  ))}
                </VStack>
              )}
            </Box>

            <Divider />

            {/* STEP 4 — Cycle parameters */}
            <Text fontSize="sm" fontWeight="bold" color="medical.700">Cycle Parameters</Text>
            <Grid templateColumns={{ base: "1fr", md: "repeat(3,1fr)" }} gap={3}>
              <FormControl>
                <FormLabel fontSize="xs" color="gray.500">Temp (°C)</FormLabel>
                <Input variant="filled" type="number" value={form.temperature_celsius}
                  onChange={e => set("temperature_celsius", e.target.value)} />
              </FormControl>
              <FormControl>
                <FormLabel fontSize="xs" color="gray.500">Pressure (kPa)</FormLabel>
                <Input variant="filled" type="number" value={form.pressure_kpa}
                  onChange={e => set("pressure_kpa", e.target.value)} />
              </FormControl>
              <FormControl>
                <FormLabel fontSize="xs" color="gray.500">Duration (min)</FormLabel>
                <Input variant="filled" type="number" value={form.duration_minutes}
                  onChange={e => set("duration_minutes", e.target.value)} />
              </FormControl>
            </Grid>

            <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap={3}>
              <FormControl isRequired>
                <FormLabel fontSize="xs" color="gray.500">Cycle Start</FormLabel>
                <Input variant="filled" type="datetime-local" value={form.cycle_start}
                  onChange={e => set("cycle_start", e.target.value)} />
              </FormControl>
              <FormControl>
                <FormLabel fontSize="xs" color="gray.500">Cycle End</FormLabel>
                <Input variant="filled" type="datetime-local" value={form.cycle_end}
                  onChange={e => set("cycle_end", e.target.value)} />
              </FormControl>
            </Grid>

            <FormControl>
              <FormLabel fontSize="xs" color="gray.500">Cycle Result</FormLabel>
              <Select variant="filled" value={form.cycle_result}
                onChange={e => set("cycle_result", e.target.value)}>
                <option>Pass</option>
                <option>Fail</option>
                <option>Pending</option>
              </Select>
            </FormControl>

            <FormControl>
              <FormLabel fontSize="xs" color="gray.500">Notes</FormLabel>
              <Textarea variant="filled" rows={2} placeholder="Optional notes..."
                value={form.notes} onChange={e => set("notes", e.target.value)} />
            </FormControl>

            <Button colorScheme="medical" size="lg" isLoading={saving} onClick={submit}>
              Create Sterilization Batch ({selectedPackages.length} packages)
            </Button>
          </VStack>
        </FormCard>

        {/* ── Batches Table ──────────────────────────────────────── */}
        <Box>
          <HStack justify="space-between" mb={4}>
            <Text fontSize="lg" fontWeight="bold" color="medical.700">Sterilization Batches</Text>
            <Badge colorScheme="gray" borderRadius="full" px={3}>
              {batches.length} batches
            </Badge>
          </HStack>
          <DataTable columns={batchColumns} rows={batches} emptyMsg="No batches yet" />
        </Box>
      </Grid>

      {/* ── Edit Modal ──────────────────────────────────────────────────────── */}
      <Modal isOpen={isOpen} onClose={handleClose} size="lg">
        <ModalOverlay />
        <ModalContent borderRadius="xl">
          <ModalHeader>
            <Text color="medical.700">Edit Sterilization Batch</Text>
            {editingBatch && (
              <Text fontSize="sm" fontWeight="normal" color="gray.500" mt={1}>
                {editingBatch.batch_no} — {editingBatch.method} — {editingBatch.sterilizer_name}
              </Text>
            )}
          </ModalHeader>

          <ModalBody>
            <VStack spacing={4} align="stretch">

              {/* Read-only locked fields */}
              <Box p={3} bg="gray.50" borderRadius="lg" border="1px solid" borderColor="gray.200">
                <Text fontSize="xs" fontWeight="bold" color="gray.500" mb={2} textTransform="uppercase">
                  Locked — Cannot be changed
                </Text>
                <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap={3}>
                  <Box>
                    <Text fontSize="xs" color="gray.400">Batch No.</Text>
                    <Text fontSize="sm" fontWeight="bold" fontFamily="mono">
                      {editingBatch?.batch_no}
                    </Text>
                  </Box>
                  <Box>
                    <Text fontSize="xs" color="gray.400">Sterilizer</Text>
                    <Text fontSize="sm">{editingBatch?.sterilizer_name}</Text>
                  </Box>
                  <Box>
                    <Text fontSize="xs" color="gray.400">Method</Text>
                    <Badge colorScheme="orange" fontSize="xs">{editingBatch?.method}</Badge>
                  </Box>
                  <Box>
                    <Text fontSize="xs" color="gray.400">Packages Loaded</Text>
                    <Text fontSize="sm" fontWeight="bold">{editingBatch?.package_count} packages</Text>
                  </Box>
                </Grid>

                {/* Package list inside this batch */}
                <Box mt={3}>
                  <Text fontSize="xs" fontWeight="bold" color="gray.500" mb={2} textTransform="uppercase">
                    Packages in this Batch
                  </Text>
                  {loadingPackages ? (
                    <Flex justify="center" py={3}>
                      <Text fontSize="xs" color="gray.400">Loading packages...</Text>
                    </Flex>
                  ) : batchPackages.length === 0 ? (
                    <Text fontSize="xs" color="gray.400" py={2}>No package details available</Text>
                  ) : (
                    <VStack spacing={2} align="stretch" maxH="180px" overflowY="auto">
                      {batchPackages.map((pkg, idx) => (
                        <Flex key={pkg.id || idx}
                          p={2} bg="white" borderRadius="md"
                          border="1px solid" borderColor="gray.200"
                          align="center" justify="space-between">
                          <HStack spacing={3}>
                            <Badge colorScheme="medical" fontSize="xs" borderRadius="full" px={2}>
                              #{idx + 1}
                            </Badge>
                            <Box>
                              <Text fontSize="sm" fontWeight="bold">{pkg.instrument_name}</Text>
                              <Text fontSize="xs" color="gray.500" fontFamily="mono">
                                {pkg.package_label}
                              </Text>
                            </Box>
                          </HStack>
                          <Badge colorScheme="green" fontSize="xs">Loaded</Badge>
                        </Flex>
                      ))}
                    </VStack>
                  )}
                </Box>
              </Box>

              <Divider />

              {/* Editable: Cycle result */}
              <FormControl>
                <FormLabel fontSize="sm" color="gray.600">Cycle Result</FormLabel>
                <Select variant="filled" value={editForm.cycle_result}
                  onChange={e => setEdit("cycle_result", e.target.value)}>
                  <option>Pass</option>
                  <option>Fail</option>
                  <option>Pending</option>
                </Select>
              </FormControl>

              {/* Editable: Cycle times */}
              <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap={3}>
                <FormControl isRequired>
                  <FormLabel fontSize="sm" color="gray.600">Cycle Start</FormLabel>
                  <Input variant="filled" type="datetime-local"
                    value={editForm.cycle_start}
                    onChange={e => setEdit("cycle_start", e.target.value)} />
                </FormControl>
                <FormControl>
                  <FormLabel fontSize="sm" color="gray.600">Cycle End</FormLabel>
                  <Input variant="filled" type="datetime-local"
                    value={editForm.cycle_end}
                    onChange={e => setEdit("cycle_end", e.target.value)} />
                </FormControl>
              </Grid>

              {/* Editable: Cycle parameters */}
              <Text fontSize="sm" fontWeight="bold" color="medical.700">Cycle Parameters</Text>
              <Grid templateColumns={{ base: "1fr", md: "repeat(3,1fr)" }} gap={3}>
                <FormControl>
                  <FormLabel fontSize="xs" color="gray.500">Temp (°C)</FormLabel>
                  <Input variant="filled" type="number"
                    value={editForm.temperature_celsius}
                    onChange={e => setEdit("temperature_celsius", e.target.value)} />
                </FormControl>
                <FormControl>
                  <FormLabel fontSize="xs" color="gray.500">Pressure (kPa)</FormLabel>
                  <Input variant="filled" type="number"
                    value={editForm.pressure_kpa}
                    onChange={e => setEdit("pressure_kpa", e.target.value)} />
                </FormControl>
                <FormControl>
                  <FormLabel fontSize="xs" color="gray.500">Duration (min)</FormLabel>
                  <Input variant="filled" type="number"
                    value={editForm.duration_minutes}
                    onChange={e => setEdit("duration_minutes", e.target.value)} />
                </FormControl>
              </Grid>

              {/* Editable: Notes */}
              <FormControl>
                <FormLabel fontSize="sm" color="gray.600">Notes</FormLabel>
                <Textarea variant="filled" rows={3}
                  placeholder="Optional notes about this batch..."
                  value={editForm.notes}
                  onChange={e => setEdit("notes", e.target.value)} />
              </FormControl>

              {/* Warning if result changed to Fail */}
              {editForm.cycle_result === "Fail" && editingBatch?.cycle_result !== "Fail" && (
                <Alert status="error" borderRadius="lg" fontSize="sm">
                  <AlertIcon />
                  Changing result to Fail will mark this batch as Failed.
                  Go to Phase 7 to initiate a recall if needed.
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