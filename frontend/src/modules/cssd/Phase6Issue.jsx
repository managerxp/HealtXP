// src/pages/Phase6Issue.jsx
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
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  useDisclosure,
  Textarea,
  HStack,
  IconButton,
} from "@chakra-ui/react";
import {
  PhaseHeader,
  DataTable,
  FormCard,
  StatusBadge,
  LoadingSpinner,
} from "./components/SharedComponents";
import { fmtDate } from "./utils/helpers";
import { masterDataAPI, CSSDAPI, CSSDMastersAPI } from "../../utils/api";
import { EditIcon } from "@chakra-ui/icons";
import {useAuth} from "../../context/AuthContext";

export default function Phase6Issue() {
  const toast = useToast();
  const { user } = useAuth();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [departments, setDepartments] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [instruments, setInstruments] = useState([]);
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedIssue, setSelectedIssue] = useState(null);
  const [ackBy, setAckBy] = useState("");

  const [form, setForm] = useState({
    department_id: "",
    sterile_lot_id: "",
    instrument_id: "",
    qty_issued: 1,
    notes: "",
  });
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState(null);
  
  const hospital_id = user?.hospital_id; // Assuming user object has hospital_id

  useEffect(() => {
    Promise.all([
      masterDataAPI.getAllDepartments(hospital_id),
      CSSDAPI.getInventory(),
      CSSDMastersAPI.getInstruments(),
      CSSDAPI.getIssues(),
    ])
      .then(([d, inv, i, iss]) => {
        setDepartments(d.data.departments);
        setInventory(
          inv.data.filter(
            (x) => x.status === "In Stock" && x.qty_available > 0 && x.display_status !== "Expired",
          ),
        );
        setInstruments(i.data);
        setIssues(iss.data);
      })
      .finally(() => setLoading(false));
  }, []);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const selectLot = (lotId) => {
    const lot = inventory.find((i) => String(i.id) === String(lotId));
    set("sterile_lot_id", lotId);
    if (lot) set("instrument_id", lot.instrument_id);
  };

  const submit = async () => {
    if (!form.department_id || !form.sterile_lot_id) {
      return toast({
        title: "Department and Sterile Lot are required",
        status: "warning",
      });
    }
    setSaving(true);
    try {
      if (isEditing) {
        // console.log(form);

        // let res =
        await CSSDAPI.updateIssues(editingId, form);
        // console.log(res);

        toast({ title: "Issue updated successfully!", status: "success" });
        setIsEditing(false);
        setEditingId(null);
      } else {
        await CSSDAPI.createIssue(form);
        toast({ title: "Issue created successfully!", status: "success" });
      }

      const [inv, iss] = await Promise.all([
        CSSDAPI.getInventory(),
        CSSDAPI.getIssues(),
      ]);
      setInventory(
        inv.data.filter((x) => x.status === "In Stock" && x.qty_available > 0 && x.display_status !== "Expired"),
      );
      setIssues(iss.data);
      setForm({
        department_id: "",
        sterile_lot_id: "",
        instrument_id: "",
        qty_issued: 1,
        notes: "",
      });
    } catch (e) {
      toast({ title: e.response?.data?.error, status: "error" });
    } finally {
      setSaving(false);
    }
  };

  const openAck = (issue) => {
    setSelectedIssue(issue);
    setAckBy("");
    onOpen();
  };

  const acknowledge = async () => {
    if (!ackBy)
      return toast({
        title: "Enter acknowledging staff name",
        status: "warning",
      });
    try {
      await CSSDAPI.acknowledgeIssue(selectedIssue.id, { acknowledged_by: ackBy });
      toast({ title: "Receipt acknowledged!", status: "success" });
      const iss = await CSSDAPI.getIssues();
      setIssues(iss.data);
      onClose();
    } catch (e) {
      toast({ title: e.message, status: "error" });
    }
  };

  const openEdit = (i) => {
    // console.log(i);
    setForm({
      department_id: i.department_id || "",
      sterile_lot_id: i.sterile_lot_id || "",
      instrument_id: i.instrument_id || "",
      qty_issued: i.qty_issued || 1,
      notes: i.notes || "",
    });

    setIsEditing(true);
    setEditingId(i.id);
  };

  const cancelEdit = () => {
    setForm({
      department_id: "",
      sterile_lot_id: "",
      instrument_id: "",
      qty_issued: 1,
      notes: "",
    });
    setIsEditing(false);
    setEditingId(null);
  };

  if (loading) return <LoadingSpinner />;

  const columns = [
    { key: "issue_no", label: "Issue No." },
    { key: "department_name", label: "Department" },
    { key: "sterile_lot_no", label: "Sterile Lot" },
    { key: "instrument_name", label: "Instrument" },
    { key: "qty_issued", label: "Qty" },
    { key: "issued_by", label: "Issued By" },
    {
      key: "issued_at",
      label: "Issued At",
      render: (r) => fmtDate(r.issued_at),
    },
    {
      key: "actions",
      label: "",
      render: (r) => (
        <IconButton
          icon={<EditIcon />}
          size="xs"
          variant="ghost"
          colorScheme="medical"
          onClick={() => openEdit(r)}
        />
      ),
    },
    // {
    //   key: "acknowledged_by",
    //   label: "Acknowledged By",
    //   render: (r) =>
    //     r.acknowledged_by || (
    //       <Button size="xs" colorScheme="blue" onClick={() => openAck(r)}>
    //         Acknowledge
    //       </Button>
    //     ),
    // },
  ];

  return (
    <Box>
      <PhaseHeader
        title="Issue & Distribution to Departments"
        description="Dispatch sterile items using FIFO, scan at point of issue, and record chain of custody"
      />

      <Grid templateColumns={{ base: "1fr", xl: "1fr" }} gap={6}>
        <FormCard title="Issue Sterile Items">
          <VStack spacing={4} align="stretch">
            <FormControl isRequired>
              <FormLabel fontSize="sm" color="gray.600">
                Requesting Department
              </FormLabel>
              <Select
                variant="filled"
                placeholder="Select department..."
                value={form.department_id}
                onChange={(e) => set("department_id", e.target.value)}
              >
                {departments.map((d) => (
                  <option key={d.dept_id} value={d.dept_id}>
                    {d.department}
                  </option>
                ))}
              </Select>
            </FormControl>
            <FormControl isRequired>
              <FormLabel fontSize="sm" color="gray.600">
                Sterile Lot (FIFO)
              </FormLabel>
              <Select
                variant="filled"
                placeholder="Select lot..."
                value={form.sterile_lot_id}
                onChange={(e) => selectLot(e.target.value)}
              >
                {inventory.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.sterile_lot_no} — {i.instrument_name} (Avail:{" "}
                    {i.qty_available}) exp: {i.expiry_date?.slice(0, 10)}
                  </option>
                ))}
              </Select>
            </FormControl>
            <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap={3}>
              <FormControl isRequired>
                <FormLabel fontSize="sm" color="gray.600">
                  Qty to Issue
                </FormLabel>
                <Input
                  variant="filled"
                  type="number"
                  min={1}
                  value={form.qty_issued}
                  onChange={(e) => set("qty_issued", Number(e.target.value))}
                />
              </FormControl>
              <FormControl isRequired isReadOnly>
                <FormLabel fontSize="sm" color="gray.600">
                  Issued By
                </FormLabel>
                <Input
                  variant="filled"
                  placeholder="CSSD staff name"
                  value={form.issued_by}
                  onChange={(e) => set("issued_by", e.target.value)}
                />
              </FormControl>
            </Grid>
            <FormControl>
              <FormLabel fontSize="sm" color="gray.600">
                Notes
              </FormLabel>
              <Textarea
                variant="filled"
                rows={2}
                value={form.notes}
                onChange={(e) => set("notes", e.target.value)}
              />
            </FormControl>

            <HStack justifyContent={`${isEditing ? "space-between" : "end"}`}>
              {isEditing && (
                <Button
                  colorScheme="medical"
                  size="md"
                  isLoading={saving}
                  onClick={cancelEdit}
                >
                  Cancel
                </Button>
              )}

              <Button
                colorScheme="medical"
                size="md"
                isLoading={saving}
                onClick={submit}
              >
                {isEditing ? "Edit" : "Issue Items"}
              </Button>
            </HStack>
          </VStack>
        </FormCard>

        <Box>
          <Text fontSize="lg" fontWeight="bold" color="medical.700" mb={4}>
            Issue Records
          </Text>
          <DataTable columns={columns} rows={issues} emptyMsg="No issues yet" />
        </Box>
      </Grid>

      <Modal isOpen={isOpen} onClose={onClose}>
        <ModalOverlay />
        <ModalContent borderRadius="xl">
          <ModalHeader color="medical.700">Acknowledge Receipt</ModalHeader>
          <ModalBody>
            <Text fontSize="sm" color="gray.600" mb={3}>
              Confirm receipt of{" "}
              <strong>{selectedIssue?.instrument_name}</strong> (Qty:{" "}
              {selectedIssue?.qty_issued}) from CSSD
            </Text>
            <FormControl>
              <FormLabel fontSize="sm">Acknowledged By</FormLabel>
              <Input
                variant="filled"
                placeholder="Receiving staff name / Doctor"
                value={ackBy}
                onChange={(e) => setAckBy(e.target.value)}
              />
            </FormControl>
          </ModalBody>
          <ModalFooter gap={2}>
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button colorScheme="medical" onClick={acknowledge}>
              Confirm Acknowledgement
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
}
