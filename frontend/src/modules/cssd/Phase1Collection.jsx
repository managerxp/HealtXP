// src/pages/Phase1Collection.jsx
import React, { useEffect, useState } from "react";
import {
  Box,
  Grid,
  VStack,
  HStack,
  Button,
  Input,
  Select,
  Textarea,
  Text,
  Flex,
  IconButton,
  Alert,
  AlertIcon,
  useToast,
  Divider,
  FormControl,
  FormLabel,
  Tooltip,
} from "@chakra-ui/react";
import { AddIcon, DeleteIcon, EditIcon } from "@chakra-ui/icons";
import {
  PhaseHeader,
  DataTable,
  FormCard,
  StatusBadge,
  LoadingSpinner,
} from "./components/SharedComponents";
import { fmtDate } from "./utils/helpers";
import { CSSDAPI, masterDataAPI, CSSDMastersAPI } from "../../utils/api";
import { useAuth } from "../../context/AuthContext";
const emptyItem = {
  instrument_id: "",
  barcode_rfid: "",
  quantity: 1,
  condition: "Soiled",
  notes: "",
};

export default function Phase1Collection() {
  const toast = useToast();
  const { user } = useAuth();

  const [departments, setDepartments] = useState([]);
  const [instruments, setInstruments] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingRecieptId, setEditingRecieptId] = useState(null);

  const [form, setForm] = useState({
    department_id: "",
    notes: "",
    items: [{ ...emptyItem }],
  });
  const hospital_id = user?.hospital_id;

  useEffect(() => {
    Promise.all([
      masterDataAPI.getAllDepartments(hospital_id),
      CSSDMastersAPI.getInstruments(),
      CSSDAPI.getReceipts(),
    ])
      .then(([d, i, r]) => {
        setDepartments(d.data.departments);
        setInstruments(i.data);
        setReceipts(r.data);
      })
      .finally(() => setLoading(false));
  }, []);

  const setField = (key, val) => setForm((f) => ({ ...f, [key]: val }));

  const setItem = (idx, key, val) =>
    setForm((f) => {
      const items = [...f.items];
      items[idx] = { ...items[idx], [key]: val };
      return { ...f, items };
    });

  const addItem = () =>
    setForm((f) => ({ ...f, items: [...f.items, { ...emptyItem }] }));

  const removeItem = (idx) =>
    setForm((f) => ({ ...f, items: f.items.filter((_, i) => i !== idx) }));

  const submit = async () => {
    if (!form.department_id) {
      return toast({
        title: "Department is required",
        status: "warning",
      });
    }
    if (form.items.some((i) => !i.instrument_id)) {
      return toast({
        title: "Select instrument for all items",
        status: "warning",
      });
    }
    setSaving(true);
    try {
      if (isEditing) {
        // console.log(form);
        // const response =
        await CSSDAPI.updateReceipt(editingRecieptId, form);
        // console.log(response);
        setIsEditing(false);
        setEditingRecieptId(null);
        toast({ title: "Receipt Edited successfully!", status: "success" });
      } else {
        await CSSDAPI.createReceipt(form);
        toast({ title: "Receipt created successfully!", status: "success" });
      }

      const r = await CSSDAPI.getReceipts();
      setReceipts(r.data);
      setForm({
        department_id: "",
        notes: "",
        items: [{ ...emptyItem }],
      });
    } catch (e) {
      toast({ title: e.message, status: "error" });
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (s) => {
    // console.log(s);
    setEditingRecieptId(s.id);
    setIsEditing(true);
    setForm({
      department_id: s.department_id || "",
      notes: s.notes || "",
      items: (s.receipt_items || []).length
        ? s.receipt_items.map((item) => ({
            instrument_id: item.instrument_id || "",
            barcode_rfid: item.barcode_rfid || "",
            quantity: item.quantity || 1,
            condition: item.condition || "Soiled",
            notes: item.notes || "",
          }))
        : [{ ...emptyItem }],
    });
  };

  const cancelEdit = () => {
    setIsEditing(false);
    setEditingRecieptId(null);
    setForm({
      department_id: "",
      notes: "",
      items: [{ ...emptyItem }],
    });
  };

  if (loading) return <LoadingSpinner />;

  const columns = [
    { key: "receipt_no", label: "Receipt No." },
    { key: "department_name", label: "Department" },
    { key: "item_count", label: "Items" },
    { key: "received_by", label: "Received By" },
    {
      key: "received_at",
      label: "Date & Time",
      render: (r) => fmtDate(r.received_at),
    },
    {
      key: "actions",
      label: "",
      render: (r) => (
        <Tooltip
          hasArrow
          label="Cannot Edit Inspected Receipts"
          bg="red.600"
          isDisabled={!r.is_inspected}
        >
          <IconButton
            isDisabled={r.is_inspected}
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
        title="Instrument Collection & Receipt"
        description="Receive soiled instruments from wards/OT and create a digital receipt with barcode/RFID tracking"
      />

      <Grid templateColumns={{ base: "1fr", xl: "1fr" }} gap={6}>
        {/* Form */}
        <FormCard title="New Receipt">
          <VStack spacing={4} align="stretch">
            <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap={4}>
              <FormControl isRequired>
                <FormLabel fontSize="sm" color="gray.600">
                  Department
                </FormLabel>
                <Select
                  placeholder="Select department"
                  variant="outline"
                  value={form.department_id}
                  onChange={(e) => setField("department_id", e.target.value)}
                >
                  {departments.map((d) => (
                    <option key={d.dept_id} value={d.dept_id}>
                      {d.department}
                    </option>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <FormControl>
              <FormLabel fontSize="sm" color="gray.600">
                Notes
              </FormLabel>
              <Textarea
                variant="outline"
                rows={2}
                placeholder="Optional notes..."
                value={form.notes}
                onChange={(e) => setField("notes", e.target.value)}
              />
            </FormControl>

            <Divider />

            <Flex justify="space-between" align="center">
              <Text fontWeight="bold" color="#1A202C">
                Instrument Items
              </Text>
              {!isEditing && (
                <Button
                  size="sm"
                  leftIcon={<AddIcon />}
                  onClick={addItem}
                  variant="outline"
                >
                  Add Item
                </Button>
              )}
            </Flex>

            {form.items.map((item, idx) => (
              <Box
                key={idx}
                p={4}
                border="1px solid"
                borderColor="gray.200"
                borderRadius="lg"
                bg="gray.50"
              >
                <Flex justify="space-between" mb={2}>
                  <Text fontSize="sm" fontWeight="bold" color="medical.600">
                    Item {idx + 1}
                  </Text>
                  {form.items.length > 1 && (
                    <IconButton
                      icon={<DeleteIcon />}
                      size="xs"
                      colorScheme="red"
                      variant="ghost"
                      onClick={() => removeItem(idx)}
                    />
                  )}
                </Flex>
                <Grid
                  templateColumns={{
                    base: "1fr",
                    md: "repeat(2,1fr)",
                    lg: "repeat(3,1fr)",
                  }}
                  gap={3}
                >
                  <FormControl isRequired>
                    <FormLabel fontSize="sm" color="gray.500">
                      Instrument / Set
                    </FormLabel>
                    <Select
                      size="sm"
                      variant="filled"
                      placeholder="Select..."
                      value={item.instrument_id}
                      onChange={(e) =>
                        setItem(idx, "instrument_id", e.target.value)
                      }
                    >
                      {instruments.map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.name}
                        </option>
                      ))}
                    </Select>
                  </FormControl>
                  <FormControl>
                    <FormLabel fontSize="sm" color="gray.500">
                      Barcode / RFID
                    </FormLabel>
                    <Input
                      size="sm"
                      variant="filled"
                      placeholder="Scan or type..."
                      value={item.barcode_rfid}
                      onChange={(e) =>
                        setItem(idx, "barcode_rfid", e.target.value)
                      }
                    />
                  </FormControl>
                  <FormControl>
                    <FormLabel fontSize="sm" color="gray.500">
                      Quantity
                    </FormLabel>
                    <Input
                      size="sm"
                      type="number"
                      min={1}
                      variant="filled"
                      value={item.quantity}
                      onChange={(e) =>
                        setItem(idx, "quantity", Number(e.target.value))
                      }
                    />
                  </FormControl>
                  <FormControl>
                    <FormLabel fontSize="sm" color="gray.500">
                      Condition
                    </FormLabel>
                    <Select
                      size="sm"
                      variant="filled"
                      value={item.condition}
                      onChange={(e) =>
                        setItem(idx, "condition", e.target.value)
                      }
                    >
                      <option>Soiled</option>
                      <option>Damaged</option>
                      <option>Good</option>
                    </Select>
                  </FormControl>
                  <FormControl>
                    <FormLabel fontSize="sm" color="gray.500">
                      Item Notes
                    </FormLabel>
                    <Input
                      size="sm"
                      variant="filled"
                      placeholder="Optional..."
                      value={item.notes}
                      onChange={(e) => setItem(idx, "notes", e.target.value)}
                    />
                  </FormControl>
                </Grid>
              </Box>
            ))}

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
                {isEditing ? "Edit" : "Create"} Receipt
              </Button>
            </HStack>
          </VStack>
        </FormCard>

        {/* Recent Receipts */}
        <Box>
          <Text fontSize="lg" fontWeight="bold" color="#1A202C" mb={4}>
            Recent Receipts
          </Text>
          <DataTable
            columns={columns}
            rows={receipts}
            emptyMsg="No receipts yet"
          />
        </Box>
      </Grid>
    </Box>
  );
}
