// src/pages/Phase5Inventory.jsx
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
  Badge,
  Alert,
  AlertIcon,
  Tooltip,
  IconButton,
  HStack,
} from "@chakra-ui/react";
import {
  PhaseHeader,
  DataTable,
  FormCard,
  StatusBadge,
  LoadingSpinner,
} from "./components/SharedComponents";
import { fmtDateOnly } from "./utils/helpers";
import { CSSDAPI, CSSDMastersAPI } from "../../utils/api";
import { EditIcon } from "@chakra-ui/icons";
export default function Phase5Inventory() {
  const toast = useToast();
  const [batches, setBatches] = useState([]);
  const [instruments, setInstruments] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    batch_id: "",
    instrument_id: "",
    qty_sterilized: 1,
    sterilized_on: new Date().toLocaleDateString("en-CA"),
    storage_location: "",
  });
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState(null);

  useEffect(() => {
    Promise.all([
      CSSDAPI.getBatches(),
      CSSDMastersAPI.getInstruments(),
      CSSDAPI.getInventory(),
    ])
      .then(([b, i, inv]) => {
        setBatches(b.data.filter((x) => x.status === "Completed"));
        setInstruments(i.data);
        setInventory(inv.data);
      })
      .finally(() => setLoading(false));
  }, []);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async () => {
    if (!form.batch_id || !form.instrument_id || !form.storage_location) {
      return toast({ title: "All fields are required", status: "warning" });
    }
    setSaving(true);
    try {
      if (isEditing) {
        // let res = 
        await CSSDAPI.updateInventory(editingId, form);
        // console.log(res.data);
        toast({ title: "Inventory Edited!", status: "success" });
        setEditingId(null);
        setIsEditing(false);
      } else {
        await CSSDAPI.createInventoryEntry(form);
        toast({ title: "Inventory entry created!", status: "success" });
      }

      const inv = await CSSDAPI.getInventory();
      setInventory(inv.data);

      setForm({
        batch_id: "",
        instrument_id: "",
        qty_sterilized: 1,
        sterilized_on: new Date().toLocaleDateString("en-CA"),
        storage_location: "",
      });
    } catch (e) {
      toast({ title: e.message, status: "error" });
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (i) => {
    // console.log(i);
    setForm({
      batch_id: i.batch_id || "",
      instrument_id: i.instrument_id || "",
      qty_sterilized: i.qty_sterilized || 1,
      sterilized_on: i.sterilized_on
        ? new Date(i.sterilized_on).toLocaleDateString("en-CA")
        : new Date().toLocaleDateString("en-CA"),
      storage_location: i.storage_location || "",
    });

    setIsEditing(true);
    setEditingId(i.id);
  };

  const cancelEdit = () => {
    setForm({
      batch_id: "",
      instrument_id: "",
      qty_sterilized: 1,
      sterilized_on: new Date().toLocaleDateString("en-CA"),
      storage_location: "",
    });
    setIsEditing(false);
    setEditingId(null);
  };

  if (loading) return <LoadingSpinner />;

  const expiringSoon = inventory.filter(
    (i) => i.display_status === "Expiring Soon",
  );

  const columns = [
    { key: "sterile_lot_no", label: "Sterile Lot No." },
    { key: "batch_no", label: "Batch No." },
    { key: "instrument_name", label: "Instrument" },
    { key: "qty_sterilized", label: "Qty Sterilized" },
    { key: "qty_available", label: "Qty Available" },
    {
      key: "sterilized_on",
      label: "Sterilized On",
      render: (r) => fmtDateOnly(r.sterilized_on),
    },
    {
      key: "expiry_date",
      label: "Expiry Date",
      render: (r) => fmtDateOnly(r.expiry_date),
    },
    { key: "storage_location", label: "Location" },
    {
      key: "display_status",
      label: "Status",
      render: (r) => <StatusBadge status={r.display_status} />,
    },
    {
      key: "actions",
      label: "",
      render: (r) => (
        <Tooltip
          hasArrow
          label="Cannot Edit Issued Item"
          bg="red.600"
          isDisabled={
            r.status !== "Issued" && r.qty_available === r.qty_sterilized
          }
        >
          <IconButton
            isDisabled={
              r.status === "Issued" || r.qty_available !== r.qty_sterilized
            }
            icon={<EditIcon />}
            size="xs"
            variant="ghost"
            colorScheme="medical"
            onClick={() => openEdit(r)}
          />
        </Tooltip>
      ),
    },
  ];

  return (
    <Box>
      <PhaseHeader
        title="Storage & Sterile Inventory Management"
        description="Track sterile stock, expiry dates, and storage locations in real-time"
      />

      {expiringSoon.length > 0 && (
        <Alert status="warning" borderRadius="xl" mb={4}>
          <AlertIcon />
          <Text>
            {expiringSoon.length} lot(s) expiring within 30 days. Review and
            take action.
          </Text>
        </Alert>
      )}

      <Grid templateColumns={{ base: "1fr", xl: "1fr" }} gap={6}>
        <FormCard title="Add Sterile Inventory Entry">
          <VStack spacing={4} align="stretch">
            <FormControl isRequired>
              <FormLabel fontSize="sm" color="gray.600">
                Sterilization Batch (Passed)
              </FormLabel>
              <Select
                variant="filled"
                placeholder="Select batch..."
                value={form.batch_id}
                onChange={(e) => set("batch_id", e.target.value)}
              >
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.batch_no} — {b.method}
                  </option>
                ))}
              </Select>
            </FormControl>
            <FormControl isRequired>
              <FormLabel fontSize="sm" color="gray.600">
                Instrument / Set
              </FormLabel>
              <Select
                variant="filled"
                placeholder="Select..."
                value={form.instrument_id}
                onChange={(e) => set("instrument_id", e.target.value)}
              >
                {instruments.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name} (Shelf life: {i.shelf_life_days}d)
                  </option>
                ))}
              </Select>
            </FormControl>
            <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap={3}>
              <FormControl isRequired>
                <FormLabel fontSize="sm" color="gray.600">
                  Qty Sterilized
                </FormLabel>
                <Input
                  variant="filled"
                  type="number"
                  min={1}
                  value={form.qty_sterilized}
                  onChange={(e) =>
                    set("qty_sterilized", Number(e.target.value))
                  }
                />
              </FormControl>
              <FormControl isRequired>
                <FormLabel fontSize="sm" color="gray.600">
                  Sterilized On
                </FormLabel>
                <Input
                  variant="filled"
                  type="date"
                  value={form.sterilized_on}
                  onChange={(e) => set("sterilized_on", e.target.value)}
                />
              </FormControl>
            </Grid>
            <FormControl isRequired>
              <FormLabel fontSize="sm" color="gray.600">
                Storage Location
              </FormLabel>
              <Input
                variant="filled"
                placeholder="e.g. Shelf A-3, Cabinet B"
                value={form.storage_location}
                onChange={(e) => set("storage_location", e.target.value)}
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
                size="lg"
                isLoading={saving}
                onClick={submit}
              >
                {isEditing ? "Edit" : "Add to Sterile Inventory"}
              </Button>
            </HStack>
          </VStack>
        </FormCard>

        <Box>
          <Text fontSize="lg" fontWeight="bold" color="medical.700" mb={4}>
            Sterile Inventory Stock
          </Text>
          <DataTable
            columns={columns}
            rows={inventory}
            emptyMsg="No inventory records"
          />
        </Box>
      </Grid>
    </Box>
  );
}
