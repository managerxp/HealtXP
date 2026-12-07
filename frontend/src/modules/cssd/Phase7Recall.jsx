// src/pages/Phase7Recall.jsx
import React, { useEffect, useState } from "react";
import {
  Box,
  Grid,
  VStack,
  Button,
  Input,
  Select,
  FormControl,
  FormLabel,
  Text,
  useToast,
  Textarea,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Alert,
  AlertIcon,
  Badge,
  HStack,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  useDisclosure,
} from "@chakra-ui/react";
import {
  PhaseHeader,
  DataTable,
  FormCard,
  StatusBadge,
  LoadingSpinner,
} from "./components/SharedComponents";
import { fmtDate } from "./utils/helpers";
import { CSSDAPI } from "../../utils/api";
export default function Phase7Recall() {
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [batches, setBatches] = useState([]);
  const [recalls, setRecalls] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedRecall, setSelectedRecall] = useState(null);
  const [resolution, setResolution] = useState({ notes: "" });

  const [form, setForm] = useState({
    batch_id: "",
    recall_reason: "",
  });

  useEffect(() => {
    Promise.all([
      CSSDAPI.getBatches(),
      CSSDAPI.getRecalls(),
      CSSDAPI.getAuditLogs(),
    ])
      .then(([b, r, al]) => {
        setBatches(
          b.data.filter((x) => ["Completed", "Failed"].includes(x.status)),
        );
        setRecalls(r.data);
        setAuditLogs(al.data);
      })
      .finally(() => setLoading(false));
  }, []);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async () => {
    if (!form.batch_id || !form.recall_reason) {
      return toast({ title: "Batch and recall reason are required", status: "warning" });
    }
    setSaving(true);
    try {
      await CSSDAPI.createRecall(form);
      toast({
        title: "⚠️ Recall initiated! Departments have been notified.",
        status: "warning",
        duration: 6000,
      });
      const r = await CSSDAPI.getRecalls();
      setRecalls(r.data);
      setForm({
        batch_id: "",
        recall_reason: "",
      });
    } catch (e) {
      toast({ title: e.message, status: "error" });
    } finally {
      setSaving(false);
    }
  };

  const openResolve = (recall) => {
    setSelectedRecall(recall);
    setResolution({ notes: "" });
    onOpen();
  };

  const resolveRecall = async () => {
    if (!resolution.notes) {
      return toast({
        title: "Resolution notes are required",
        status: "warning",
      });
    }
    try {
      await CSSDAPI.resolveRecall(selectedRecall.id, {
        resolution_notes: resolution.notes,
      });
      toast({ title: "Recall resolved!", status: "success" });
      const r = await CSSDAPI.getRecalls();
      setRecalls(r.data);
      onClose();
    } catch (e) {
      toast({ title: e.message, status: "error" });
    }
  };

  if (loading) return <LoadingSpinner />;

  const openRecalls = recalls.filter((r) => r.status !== "Resolved");

  const recallColumns = [
    { key: "recall_no", label: "Recall No." },
    { key: "batch_no", label: "Batch No." },
    { key: "recall_reason", label: "Reason" },
    { key: "items_recalled", label: "Items Recalled" },
    { key: "depts_notified", label: "Depts Notified" },
    { key: "initiated_by", label: "Initiated By" },
    {
      key: "initiated_at",
      label: "Initiated At",
      render: (r) => fmtDate(r.initiated_at),
    },
    {
      key: "status",
      label: "Status",
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: "action",
      label: "",
      render: (r) =>
        r.status !== "Resolved" ? (
          <Button size="xs" colorScheme="green" onClick={() => openResolve(r)}>
            Resolve
          </Button>
        ) : (
          <Text fontSize="xs" color="gray.400">
            Closed
          </Text>
        ),
    },
  ];

  const auditColumns = [
    {
      key: "performed_at",
      label: "Timestamp",
      render: (r) => fmtDate(r.performed_at),
    },
    {
      key: "action_type",
      label: "Action",
      render: (r) => (
        <Badge colorScheme="blue" fontSize="xs">
          {r.action_type}
        </Badge>
      ),
    },
    { key: "entity_type", label: "Entity" },
    { key: "entity_ref", label: "Reference" },
    { key: "performed_by", label: "Performed By" },
  ];

  return (
    <Box>
      <PhaseHeader title="Recall, Compliance & Audit"
        description="Initiate batch recalls, notify departments, maintain full audit records for NABH & ISO 15189" />

      {openRecalls.length > 0 && (
        <Alert status="error" borderRadius="xl" mb={4}>
          <AlertIcon />
          <Text fontWeight="bold">
            {openRecalls.length} open recall(s) require resolution!
          </Text>
        </Alert>
      )}

      <Tabs colorScheme="medical" variant="enclosed">
        <TabList mb={4}>
          <Tab fontWeight="semibold">
            Initiate Recall{" "}
            {openRecalls.length > 0 && (
              <Badge ml={2} colorScheme="red">
                {openRecalls.length}
              </Badge>
            )}
          </Tab>
          <Tab fontWeight="semibold">Recall History</Tab>
          <Tab fontWeight="semibold">Audit Log</Tab>
        </TabList>

        <TabPanels>
          {/* Tab 1: Create Recall */}
          <TabPanel px={0}>
            <Grid templateColumns={{ base: "1fr", xl: "1fr" }} gap={6}>
              <FormCard title="Initiate Recall">
                <VStack spacing={4} align="stretch">
                  <Alert status="warning" borderRadius="lg" fontSize="sm">
                    <AlertIcon />
                    Recall will notify all departments that received items from
                    the failed batch and quarantine remaining stock.
                  </Alert>
                  <FormControl isRequired>
                    <FormLabel fontSize="sm" color="gray.600">
                      Batch to Recall
                    </FormLabel>
                    <Select
                      variant="filled"
                      placeholder="Select batch..."
                      value={form.batch_id}
                      onChange={(e) => set("batch_id", e.target.value)}
                    >
                      {batches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.batch_no} — {b.method} ({b.status})
                        </option>
                      ))}
                    </Select>
                  </FormControl>
                  <FormControl isRequired>
                    <FormLabel fontSize="sm" color="gray.600">
                      Recall Reason
                    </FormLabel>
                    <Textarea
                      variant="filled"
                      rows={3}
                      placeholder="e.g. Failed Biological Indicator Test — spore test positive"
                      value={form.recall_reason}
                      onChange={(e) => set("recall_reason", e.target.value)}
                    />
                  </FormControl>
                  <Button
                    colorScheme="red"
                    size="lg"
                    isLoading={saving}
                    onClick={submit}
                  >
                    🔔 Initiate Recall
                  </Button>
                </VStack>
              </FormCard>
              <Box>
                <Text fontSize="lg" fontWeight="bold" color="red.600" mb={4}>
                  Open Recalls
                </Text>
                <DataTable
                  columns={recallColumns.filter(
                    (c) => c.key !== "action" || true,
                  )}
                  rows={openRecalls}
                  emptyMsg="No open recalls — all clear ✅"
                />
              </Box>
            </Grid>
          </TabPanel>

          {/* Tab 2: Recall History */}
          <TabPanel px={0}>
            <Text fontSize="lg" fontWeight="bold" color="medical.700" mb={4}>
              All Recall Events
            </Text>
            <DataTable
              columns={recallColumns}
              rows={recalls}
              emptyMsg="No recalls on record"
            />
          </TabPanel>

          {/* Tab 3: Audit Log */}
          <TabPanel px={0}>
            <Text fontSize="lg" fontWeight="bold" color="medical.700" mb={4}>
              System Audit Trail — NABH / ISO 15189 Compliance
            </Text>
            <DataTable
              columns={auditColumns}
              rows={auditLogs}
              emptyMsg="No audit records yet"
            />
          </TabPanel>
        </TabPanels>
      </Tabs>

      {/* Resolve Modal */}
      <Modal isOpen={isOpen} onClose={onClose}>
        <ModalOverlay />
        <ModalContent borderRadius="xl">
          <ModalHeader color="green.600">
            Resolve Recall — {selectedRecall?.recall_no}
          </ModalHeader>
          <ModalBody>
            <VStack spacing={4} align="stretch">
              <Text fontSize="sm" color="gray.600">
                Batch: <strong>{selectedRecall?.batch_no}</strong>
                <br />
                Reason: {selectedRecall?.recall_reason}
              </Text>
              <FormControl isRequired>
                <FormLabel fontSize="sm">Resolution Notes</FormLabel>
                <Textarea
                  variant="filled"
                  rows={3}
                  placeholder="Describe how the recall was resolved..."
                  value={resolution.notes}
                  onChange={(e) =>
                    setResolution((r) => ({ ...r, notes: e.target.value }))
                  }
                />
              </FormControl>
            </VStack>
          </ModalBody>
          <ModalFooter gap={2}>
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button colorScheme="green" onClick={resolveRecall}>
              Mark as Resolved
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
}
