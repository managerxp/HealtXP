// src/pages/MasterData.jsx
import React, { useEffect, useState } from "react";
import {
  Box,
  Grid,
  VStack,
  HStack,
  Button,
  Input,
  Select,
  FormControl,
  FormLabel,
  Text,
  Flex,
  Switch,
  Tabs,
  TabList,
  Tab,
  TabPanels,
  TabPanel,
  useToast,
  IconButton,
  Badge,
  Divider,
  Textarea,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  useDisclosure,
  Alert,
  AlertIcon,
  Tooltip,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
  Icon,
  ModalCloseButton,
} from "@chakra-ui/react";
import {
  AddIcon,
  EditIcon,
  DeleteIcon,
  InfoOutlineIcon,
} from "@chakra-ui/icons";
import {
  PhaseHeader,
  DataTable,
  FormCard,
  StatusBadge,
  LoadingSpinner,
} from "./components/SharedComponents";
import { CSSDMastersAPI, shiftsAPI } from "../../utils/api";
import { FaMapMarkerAlt } from "react-icons/fa";
import PreviousWorkLocations from "../../components/PreviousWorkLocations/PreviousWorkLocations";

// ─── Department Form ──────────────────────────────────────────────────────────
// function DepartmentTab() {
//   const toast = useToast();
//   const { isOpen, onOpen, onClose } = useDisclosure();
//   const [departments, setDepartments] = useState([]);
//   const [loading, setLoading] = useState(true);
//   const [saving, setSaving] = useState(false);
//   const [editing, setEditing] = useState(null);
//   const [form, setForm] = useState({ name: "", code: "", active: true });

//   const load = () =>
//     api
//       .getDepartments()
//       .then(setDepartments)
//       .finally(() => setLoading(false));
//   useEffect(() => {
//     load();
//   }, []);

//   const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

//   const openAdd = () => {
//     setEditing(null);
//     setForm({ name: "", code: "", active: true });
//     onOpen();
//   };
//   const openEdit = (dept) => {
//     setEditing(dept);
//     setForm({ name: dept.name, code: dept.code || "", active: dept.active });
//     onOpen();
//   };

//   const submit = async () => {
//     if (!form.name.trim())
//       return toast({ title: "Department name is required", status: "warning" });
//     setSaving(true);
//     try {
//       if (editing) {
//         await api.updateDepartment(editing.id, form);
//         toast({ title: "Department updated!", status: "success" });
//       } else {
//         await api.createDepartment(form);
//         toast({ title: "Department added!", status: "success" });
//       }
//       load();
//       onClose();
//     } catch (e) {
//       toast({ title: e.message, status: "error" });
//     } finally {
//       setSaving(false);
//     }
//   };

//   const columns = [
//     { key: "name", label: "Department Name" },
//     {
//       key: "code",
//       label: "Code",
//       render: (r) => r.code || <Text color="gray.400">—</Text>,
//     },
//     {
//       key: "active",
//       label: "Status",
//       render: (r) => (
//         <Badge
//           colorScheme={r.active ? "green" : "gray"}
//           borderRadius="full"
//           px={3}
//         >
//           {r.active ? "Active" : "Inactive"}
//         </Badge>
//       ),
//     },
//     {
//       key: "actions",
//       label: "",
//       render: (r) => (
//         <Tooltip label="Edit">
//           <IconButton
//             icon={<EditIcon />}
//             size="xs"
//             variant="ghost"
//             colorScheme="medical"
//             onClick={() => openEdit(r)}
//           />
//         </Tooltip>
//       ),
//     },
//   ];

//   if (loading) return <LoadingSpinner />;

//   return (
//     <Box>
//       <Flex justify="space-between" align="center" mb={5}>
//         <Box>
//           <Text fontSize="lg" fontWeight="bold" color="medical.700">
//             Departments
//           </Text>
//           <Text fontSize="sm" color="gray.500">
//             Hospital wards, OTs, and clinics that send/receive instruments
//           </Text>
//         </Box>
//         <Button
//           leftIcon={<AddIcon />}
//           colorScheme="medical"
//           size="sm"
//           onClick={openAdd}
//         >
//           Add Department
//         </Button>
//       </Flex>

//       <DataTable
//         columns={columns}
//         rows={departments}
//         emptyMsg="No departments yet"
//       />

//       <Modal isOpen={isOpen} onClose={onClose} size="md">
//         <ModalOverlay />
//         <ModalContent borderRadius="xl">
//           <ModalHeader color="medical.700">
//             {editing ? "Edit Department" : "Add New Department"}
//           </ModalHeader>
//           <ModalBody>
//             <VStack spacing={4} align="stretch">
//               <FormControl isRequired>
//                 <FormLabel fontSize="sm" color="gray.600">
//                   Department Name
//                 </FormLabel>
//                 <Input
//                   variant="filled"
//                   placeholder="e.g. OT Block A, ICU, Emergency"
//                   value={form.name}
//                   onChange={(e) => set("name", e.target.value)}
//                 />
//               </FormControl>

//               <FormControl>
//                 <FormLabel fontSize="sm" color="gray.600">
//                   Short Code
//                 </FormLabel>
//                 <Input
//                   variant="filled"
//                   placeholder="e.g. OTA, ICU, EMR"
//                   maxLength={20}
//                   value={form.code}
//                   onChange={(e) => set("code", e.target.value.toUpperCase())}
//                 />
//                 <Text fontSize="xs" color="gray.400" mt={1}>
//                   Optional short identifier used in reports
//                 </Text>
//               </FormControl>

//               <Flex
//                 justify="space-between"
//                 align="center"
//                 p={3}
//                 bg="gray.50"
//                 borderRadius="lg"
//               >
//                 <Box>
//                   <Text fontSize="sm" fontWeight="medium">
//                     Active
//                   </Text>
//                   <Text fontSize="xs" color="gray.500">
//                     Inactive departments won't appear in dropdowns
//                   </Text>
//                 </Box>
//                 <Switch
//                   colorScheme="green"
//                   isChecked={form.active}
//                   onChange={(e) => set("active", e.target.checked)}
//                 />
//               </Flex>
//             </VStack>
//           </ModalBody>
//           <ModalFooter gap={2}>
//             <Button variant="outline" onClick={onClose}>
//               Cancel
//             </Button>
//             <Button colorScheme="medical" isLoading={saving} onClick={submit}>
//               {editing ? "Update" : "Add Department"}
//             </Button>
//           </ModalFooter>
//         </ModalContent>
//       </Modal>
//     </Box>
//   );
// }

// ─── Instrument Form ──────────────────────────────────────────────────────────
function InstrumentTab() {
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [instruments, setInstruments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name: "",
    code: "",
    is_set: false,
    set_composition_count: 1,
    shelf_life_days: 180,
    active: true,
  });

  const load = async () => {
    try {
      const res = await CSSDMastersAPI.getInstruments();
      // console.log(res.data);
      setInstruments(res.data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const openAdd = () => {
    setEditing(null);
    setForm({
      name: "",
      code: "",
      is_set: false,
      set_composition_count: 1,
      shelf_life_days: 180,
      active: true,
    });
    onOpen();
  };
  const openEdit = (inst) => {
    setEditing(inst);
    setForm({
      name: inst.name,
      code: inst.code || "",
      is_set: inst.is_set,
      set_composition_count: inst.set_composition_count,
      shelf_life_days: inst.shelf_life_days,
      active: inst.active,
    });
    onOpen();
  };

  const submit = async () => {
    if (!form.name.trim())
      return toast({ title: "Instrument name is required", status: "warning" });
    if (form.is_set && form.set_composition_count < 2)
      return toast({
        title: "A set must have at least 2 instruments",
        status: "warning",
      });
    setSaving(true);
    try {
      if (editing) {
        await CSSDMastersAPI.updateInstrument(editing.id, form);
        toast({ title: "Instrument updated!", status: "success" });
      } else {
        await CSSDMastersAPI.createInstrument(form);
        toast({ title: "Instrument added!", status: "success" });
      }
      load();
      onClose();
    } catch (e) {
      toast({
        title: e.response?.data?.message || "Something went wrong",
        status: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: "name", label: "Instrument / Set Name" },
    {
      key: "code",
      label: "Code",
      render: (r) => r.code || <Text color="gray.400">—</Text>,
    },
    {
      key: "is_set",
      label: "Type",
      render: (r) => (
        <Badge
          colorScheme={r.is_set ? "purple" : "blue"}
          borderRadius="full"
          px={3}
        >
          {r.is_set ? "📦 Set / Tray" : "🔧 Single"}
        </Badge>
      ),
    },
    {
      key: "set_composition_count",
      label: "Piece Count",
      render: (r) =>
        r.is_set ? (
          <Tooltip label="Total instruments that must be present in this set during Phase 2 inspection">
            <Badge colorScheme="purple" fontSize="sm" px={2} cursor="help">
              {r.set_composition_count} pcs ℹ️
            </Badge>
          </Tooltip>
        ) : (
          <Text color="gray.400">—</Text>
        ),
    },
    {
      key: "shelf_life_days",
      label: "Shelf Life",
      render: (r) => (
        <Badge
          colorScheme={r.shelf_life_days <= 90 ? "orange" : "green"}
          borderRadius="full"
          px={3}
        >
          {r.shelf_life_days} days
        </Badge>
      ),
    },
    {
      key: "active",
      label: "Status",
      render: (r) => (
        <Badge
          colorScheme={r.active ? "green" : "gray"}
          borderRadius="full"
          px={3}
        >
          {r.active ? "Active" : "Inactive"}
        </Badge>
      ),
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
  ];

  if (loading) return <LoadingSpinner />;

  return (
    <Box>
      <Flex justify="space-between" align="center" mb={5}>
        <Box>
          <Text fontSize="lg" fontWeight="bold" color="medical.700">
            Instruments & Sets
          </Text>
          <Text fontSize="sm" color="gray.500">
            Single instruments (forceps, scalpels) and sets/trays (OT tray,
            suture set)
          </Text>
        </Box>
        <Button
          leftIcon={<AddIcon />}
          colorScheme="medical"
          size="sm"
          onClick={openAdd}
        >
          Add Instrument
        </Button>
      </Flex>

      {/* Legend */}
      <Flex gap={4} mb={4} flexWrap="wrap">
        <HStack spacing={2}>
          <Badge colorScheme="blue" borderRadius="full" px={2}>
            🔧 Single
          </Badge>
          <Text fontSize="xs" color="gray.500">
            One instrument (forceps, scalpel, etc.)
          </Text>
        </HStack>
        <HStack spacing={2}>
          <Badge colorScheme="purple" borderRadius="full" px={2}>
            📦 Set / Tray
          </Badge>
          <Text fontSize="xs" color="gray.500">
            Multiple instruments packed together as one unit
          </Text>
        </HStack>
      </Flex>

      <DataTable
        columns={columns}
        rows={instruments}
        emptyMsg="No instruments yet"
      />

      {/* Add/Edit Modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="lg">
        <ModalOverlay />
        <ModalContent borderRadius="xl">
          <ModalHeader color="medical.700">
            {editing ? "Edit Instrument" : "Add New Instrument / Set"}
          </ModalHeader>
          <ModalBody>
            <VStack spacing={5} align="stretch">
              {/* Name & Code */}
              <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap={4}>
                <FormControl isRequired>
                  <FormLabel fontSize="sm" color="gray.600">
                    Instrument / Set Name
                  </FormLabel>
                  <Input
                    variant="filled"
                    placeholder="e.g. Minor OT Tray, Forceps"
                    value={form.name}
                    onChange={(e) => set("name", e.target.value)}
                  />
                </FormControl>
                <FormControl>
                  <FormLabel fontSize="sm" color="gray.600">
                    Code
                  </FormLabel>
                  <Input
                    variant="filled"
                    placeholder="e.g. MOT-001"
                    value={form.code}
                    onChange={(e) => set("code", e.target.value.toUpperCase())}
                  />
                </FormControl>
              </Grid>

              {/* Is Set Toggle */}
              <Box
                p={4}
                border="2px solid"
                borderColor={form.is_set ? "purple.300" : "gray.200"}
                borderRadius="xl"
                bg={form.is_set ? "purple.50" : "gray.50"}
                transition="all 0.2s"
              >
                <Flex justify="space-between" align="flex-start">
                  <Box>
                    <HStack mb={1}>
                      <Text fontWeight="bold" fontSize="sm">
                        {form.is_set
                          ? "📦 This is a Set / Tray"
                          : "🔧 This is a Single Instrument"}
                      </Text>
                    </HStack>
                    <Text fontSize="xs" color="gray.500">
                      {form.is_set
                        ? "A set contains multiple instruments packed together (e.g. Minor OT Tray = 14 pieces)"
                        : "A single instrument is tracked individually (e.g. one forceps)"}
                    </Text>
                  </Box>
                  <Switch
                    colorScheme="purple"
                    isChecked={form.is_set}
                    onChange={(e) => set("is_set", e.target.checked)}
                    size="lg"
                  />
                </Flex>
              </Box>

              {/* Piece Count — only shown when is_set = true */}
              {form.is_set && (
                <Box
                  p={4}
                  bg="purple.50"
                  border="1px solid"
                  borderColor="purple.200"
                  borderRadius="xl"
                >
                  <FormControl isRequired>
                    <FormLabel
                      fontSize="sm"
                      color="purple.700"
                      fontWeight="bold"
                    >
                      Set Composition Count (Total Pieces)
                      <Tooltip
                        label="This is the exact number of individual instruments that must be present inside this set. During Phase 2 Inspection, the technician verifies all pieces are accounted for before packing."
                        placement="top"
                      >
                        <InfoOutlineIcon
                          ml={2}
                          color="purple.400"
                          cursor="help"
                        />
                      </Tooltip>
                    </FormLabel>

                    <NumberInput
                      min={2}
                      max={200}
                      value={form.set_composition_count}
                      onChange={(_, val) =>
                        set("set_composition_count", val || 2)
                      }
                    >
                      <NumberInputField
                        bg="white"
                        border="2px solid"
                        borderColor="purple.300"
                        _focus={{ borderColor: "purple.500" }}
                        fontSize="lg"
                        fontWeight="bold"
                      />
                      <NumberInputStepper>
                        <NumberIncrementStepper />
                        <NumberDecrementStepper />
                      </NumberInputStepper>
                    </NumberInput>

                    {/* Visual explanation */}
                    <Box
                      mt={3}
                      p={3}
                      bg="white"
                      borderRadius="lg"
                      border="1px solid"
                      borderColor="purple.100"
                    >
                      <Text
                        fontSize="xs"
                        color="purple.700"
                        fontWeight="bold"
                        mb={1}
                      >
                        💡 What does this mean?
                      </Text>
                      <Text fontSize="xs" color="gray.600">
                        "{form.name || "This set"}" will be expected to contain{" "}
                        <Text as="span" fontWeight="bold" color="purple.600">
                          {form.set_composition_count} individual instruments
                        </Text>{" "}
                        inside it. During{" "}
                        <Text as="span" fontWeight="bold">
                          Phase 2 Inspection
                        </Text>
                        , the technician counts all pieces and marks whether the
                        set is complete or not. If fewer than{" "}
                        {form.set_composition_count} pieces are found, an alert
                        is raised.
                      </Text>
                    </Box>

                    {/* Example reference */}
                    <Box mt={2} p={2} bg="purple.100" borderRadius="md">
                      <Text fontSize="xs" color="purple.700">
                        📌 Examples: Minor OT Tray = 14 pcs · Major OT Tray = 32
                        pcs · Suture Set = 8 pcs · Laparoscopy Set = 20 pcs
                      </Text>
                    </Box>
                  </FormControl>
                </Box>
              )}

              {/* Shelf Life */}
              <FormControl isRequired>
                <FormLabel fontSize="sm" color="gray.600">
                  Shelf Life (Days after Sterilization)
                  <Tooltip
                    label="After sterilization, this instrument/set remains valid for this many days. Phase 5 uses this to auto-calculate the expiry date."
                    placement="top"
                  >
                    <InfoOutlineIcon ml={2} color="gray.400" cursor="help" />
                  </Tooltip>
                </FormLabel>

                {/* Quick preset buttons */}
                <HStack mb={2} flexWrap="wrap" gap={2}>
                  {[30, 60, 90, 180, 365].map((d) => (
                    <Button
                      key={d}
                      size="xs"
                      colorScheme={
                        form.shelf_life_days === d ? "medical" : "gray"
                      }
                      variant={form.shelf_life_days === d ? "solid" : "outline"}
                      onClick={() => set("shelf_life_days", d)}
                    >
                      {d}d
                    </Button>
                  ))}
                </HStack>

                <NumberInput
                  min={1}
                  max={730}
                  value={form.shelf_life_days}
                  onChange={(_, val) => set("shelf_life_days", val || 180)}
                >
                  <NumberInputField variant="filled" />
                  <NumberInputStepper>
                    <NumberIncrementStepper />
                    <NumberDecrementStepper />
                  </NumberInputStepper>
                </NumberInput>

                <Text fontSize="xs" color="gray.400" mt={1}>
                  Typical: Metal instruments = 180 days · Optics/Endoscopes = 60
                  days · Heat-sensitive = 90 days
                </Text>
              </FormControl>

              {/* Active Toggle */}
              <Flex
                justify="space-between"
                align="center"
                p={3}
                bg="gray.50"
                borderRadius="lg"
              >
                <Box>
                  <Text fontSize="sm" fontWeight="medium">
                    Active
                  </Text>
                  <Text fontSize="xs" color="gray.500">
                    Inactive items won't appear in Phase 1 collection
                  </Text>
                </Box>
                <Switch
                  colorScheme="green"
                  isChecked={form.active}
                  onChange={(e) => set("active", e.target.checked)}
                />
              </Flex>
            </VStack>
          </ModalBody>
          <ModalFooter gap={2}>
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button colorScheme="medical" isLoading={saving} onClick={submit}>
              {editing ? "Update Instrument" : "Add Instrument"}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
}

// ─── Sterilizer Form ──────────────────────────────────────────────────────────
function SterilizerTab() {
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const {
    isOpen: openLocationModal,
    onOpen: onLocationModalOpen,
    onClose: onLocationModalClose,
  } = useDisclosure();
  const [sterilizers, setSterilizers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name: "",
    method: "Autoclave",
    active: true,
  });
  const [previousWorkLocations, setPreviousWorkLocations] = useState([]);
  const [prevLocLoading, setPrevLocLoading] = useState(false);
  const [selectedPrevLocationId, setSelectedPrevLocationId] = useState(null);

  const METHODS = [
    {
      value: "Autoclave",
      label: "Autoclave (Steam)",
      icon: "♨️",
      desc: "Metal instruments, surgical trays — 134°C / 3–18 min",
    },
    {
      value: "ETO",
      label: "ETO (Ethylene Oxide)",
      icon: "🧪",
      desc: "Heat-sensitive plastics, optics — 55°C / 90–360 min",
    },
    {
      value: "Dry Heat",
      label: "Dry Heat",
      icon: "🔥",
      desc: "Glassware, powders, oils — 160°C / 120 min",
    },
    {
      value: "Plasma",
      label: "Plasma (H₂O₂)",
      icon: "⚡",
      desc: "Delicate electronics, scopes — 50°C / 28–75 min",
    },
  ];

  const load = async () => {
    try {
      const res = await CSSDMastersAPI.getSterilizers();
      // console.log(res.data);
      setSterilizers(res.data || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
    getAllWorkLocations();
  }, []);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  //get all work_locations
  const getAllWorkLocations = async () => {
    try {
      setPrevLocLoading(true);
      const response = await shiftsAPI.getAllWorkLocations();
      // console.log(response.data.workLocations);
      setPreviousWorkLocations(response.data.workLocations);
    } catch {
      // ignore
    } finally {
      setPrevLocLoading(false);
    }
  };

  const handlePrevLocationSelect = (prevLocation) => {
    setSelectedPrevLocationId(prevLocation);
  };

  const openAdd = () => {
    setEditing(null);
    setForm({ name: "", method: "Autoclave", location: "", active: true });
    onOpen();
  };

  const openEdit = (s) => {
    // console.log(s);
    setEditing(s);
    setForm({
      name: s.name,
      method: s.method,
      active: s.active,
    });
    setSelectedPrevLocationId(
      previousWorkLocations.filter((l) => l.location_id === s.location_id)[0],
    );
    onOpen();
  };

  const submit = async () => {
    if (!form.name.trim() || !selectedPrevLocationId)
      return toast({
        title: "Name and Location are required",
        status: "warning",
      });
    setSaving(true);
    try {
      const formData = {
        ...form,
        location_id: selectedPrevLocationId.location_id,
      };
      // console.log(formData);
      if (editing) {
        await CSSDMastersAPI.updateSterilizer(editing.id, formData);
        toast({ title: "Sterilizer updated!", status: "success" });
      } else {
        await CSSDMastersAPI.createSterilizer(formData);
        toast({ title: "Sterilizer added!", status: "success" });
      }
      setSelectedPrevLocationId(null);
      load();
      onClose();
    } catch (e) {
      toast({ title: e.response?.data?.message || "Something went wrong", status: "error" });
    } finally {
      setSaving(false);
    }
  };

  const METHOD_COLORS = {
    Autoclave: "orange",
    ETO: "purple",
    "Dry Heat": "red",
    Plasma: "blue",
  };

  const columns = [
    { key: "name", label: "Sterilizer Name" },
    {
      key: "method",
      label: "Method",
      render: (r) => {
        const m = METHODS.find((x) => x.value === r.method);
        return (
          <Badge
            colorScheme={METHOD_COLORS[r.method]}
            borderRadius="full"
            px={3}
          >
            {m?.icon} {r.method}
          </Badge>
        );
      },
    },
    { key: "location", label: "Location" },
    {
      key: "active",
      label: "Status",
      render: (r) => (
        <Badge
          colorScheme={r.active ? "green" : "gray"}
          borderRadius="full"
          px={3}
        >
          {r.active ? "Active" : "Inactive"}
        </Badge>
      ),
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
  ];

  if (loading) return <LoadingSpinner />;

  return (
    <Box>
      <Flex justify="space-between" align="center" mb={5}>
        <Box>
          <Text fontSize="lg" fontWeight="bold" color="medical.700">
            Sterilizer Units
          </Text>
          <Text fontSize="sm" color="gray.500">
            Register autoclave, ETO, dry heat, and plasma sterilizer machines
          </Text>
        </Box>
        <Button
          leftIcon={<AddIcon />}
          colorScheme="medical"
          size="sm"
          onClick={openAdd}
        >
          Add Sterilizer
        </Button>
      </Flex>

      {/* Method reference cards */}
      <Grid
        templateColumns={{ base: "1fr 1fr", md: "repeat(4,1fr)" }}
        gap={3}
        mb={5}
      >
        {METHODS.map((m) => (
          <Box
            key={m.value}
            p={3}
            bg="white"
            borderRadius="lg"
            boxShadow="sm"
            border="1px solid"
            borderColor="gray.200"
          >
            <Text fontSize="lg" mb={1}>
              {m.icon}
            </Text>
            <Text fontSize="xs" fontWeight="bold" color="gray.700">
              {m.value}
            </Text>
            <Text fontSize="xs" color="gray.500" mt={1}>
              {m.desc}
            </Text>
          </Box>
        ))}
      </Grid>

      <DataTable
        columns={columns}
        rows={sterilizers}
        emptyMsg="No sterilizers yet"
      />

      <Modal isOpen={isOpen} onClose={onClose} size="lg">
        <ModalOverlay />
        <ModalContent borderRadius="xl">
          <ModalHeader color="medical.700">
            {editing ? "Edit Sterilizer" : "Add New Sterilizer"}
          </ModalHeader>
          <ModalBody>
            <VStack spacing={5} align="stretch">
              <Grid templateColumns="1fr" gap={4}>
                <FormControl isRequired>
                  <FormLabel fontSize="sm" color="gray.600">
                    Sterilizer Name
                  </FormLabel>
                  <Input
                    variant="filled"
                    placeholder="e.g. Autoclave Unit 1"
                    value={form.name}
                    onChange={(e) => set("name", e.target.value)}
                  />
                </FormControl>
              </Grid>

              <FormControl isRequired>
                <FormLabel fontSize="sm" color="gray.600">
                  Sterilization Method
                </FormLabel>
                <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap={3}>
                  {METHODS.map((m) => (
                    <Box
                      key={m.value}
                      p={3}
                      borderRadius="xl"
                      cursor="pointer"
                      border="2px solid"
                      borderColor={
                        form.method === m.value
                          ? `${METHOD_COLORS[m.value]}.400`
                          : "gray.200"
                      }
                      bg={
                        form.method === m.value
                          ? `${METHOD_COLORS[m.value]}.50`
                          : "white"
                      }
                      onClick={() => set("method", m.value)}
                      transition="all 0.15s"
                    >
                      <Text fontSize="xl" mb={1}>
                        {m.icon}
                      </Text>
                      <Text fontSize="sm" fontWeight="bold">
                        {m.label}
                      </Text>
                      <Text fontSize="xs" color="gray.500" mt={1}>
                        {m.desc}
                      </Text>
                    </Box>
                  ))}
                </Grid>
              </FormControl>

              <Flex direction="column" gap={4} mb={4} flexWrap="wrap">
                <Button onClick={onLocationModalOpen}>
                  {editing ? `Edit Location` : `Select Location`}
                </Button>

                {/* Selected work Location Preview */}
                {selectedPrevLocationId ? (
                  <Alert status="info" borderRadius="md">
                    <AlertIcon />
                    <Box>
                      <Text fontWeight="medium">Selected Location:</Text>
                      <Text fontSize="sm" mt={1}>
                        {selectedPrevLocationId?.location_text}
                      </Text>
                      <Badge colorScheme="blue" mt={1}>
                        {/* todo */}
                        {selectedPrevLocationId.location_type === "ward"
                          ? "Ward Level"
                          : "Room Level"}
                      </Badge>
                    </Box>
                  </Alert>
                ) : (
                  <Alert status="warning" borderRadius="md">
                    <AlertIcon />
                    <Box>
                      <Text color="orange.600" fontSize="sm" mt={1}>
                        Select Location
                      </Text>
                    </Box>
                  </Alert>
                )}
              </Flex>

              <Flex
                justify="space-between"
                align="center"
                p={3}
                bg="gray.50"
                borderRadius="lg"
              >
                <Box>
                  <Text fontSize="sm" fontWeight="medium">
                    Active
                  </Text>
                  <Text fontSize="xs" color="gray.500">
                    Inactive sterilizers won't appear in Phase 3
                  </Text>
                </Box>
                <Switch
                  colorScheme="green"
                  isChecked={form.active}
                  onChange={(e) => set("active", e.target.checked)}
                />
              </Flex>
            </VStack>
          </ModalBody>
          <ModalFooter gap={2}>
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button colorScheme="medical" isLoading={saving} onClick={submit}>
              {editing ? "Update Sterilizer" : "Add Sterilizer"}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* previous work locations modal */}
      <Modal
        isOpen={openLocationModal}
        onClose={onLocationModalClose}
        scrollBehavior="inside"
        motionPreset="slideInBottom"
        size="xl"
        isCentered
      >
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>
            <Flex align="center">
              <Icon as={FaMapMarkerAlt} color="blue.500" mr={2} />
              Select Location
            </Flex>
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody
            p={6}
            overflowY="auto"
            maxH="80vh"
            onWheel={(e) => e.stopPropagation()}
          >
            <PreviousWorkLocations
              workLocations={previousWorkLocations}
              isLoading={prevLocLoading}
              onPrevLocationSelect={handlePrevLocationSelect}
              selectedLocationId={selectedPrevLocationId}
            />
          </ModalBody>
          <ModalFooter>
            {/* buttons */}
            <Flex justify="end">
              <Box flex="column">
                <HStack spacing={3} mt={5}>
                  <Button
                    variant="outline"
                    onClick={() => {
                      onLocationModalClose();
                      !editing && setSelectedPrevLocationId(null);
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    colorScheme="blue"
                    onClick={(e) => {
                      e.stopPropagation();
                      onLocationModalClose();
                    }}
                    isDisabled={!selectedPrevLocationId}
                  >
                    {editing ? `Edit Location` : `Select Location`}
                  </Button>
                </HStack>
              </Box>
            </Flex>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
}

// ─── Main Export ──────────────────────────────────────────────────────────────
export default function MasterData() {
  return (
    <Box>
      <PhaseHeader
        title="Master Data Management"
        description="Configure departments, instruments/sets, and sterilizer units used across all 7 CSSD phases"
      />

      <Alert status="info" borderRadius="xl" mb={5} fontSize="sm">
        <AlertIcon />
        Master data is referenced across all phases. Changes here affect what
        appears in Phase 1 (collection), Phase 2 (inspection), Phase 3
        (sterilization), and Phase 5 (inventory expiry).
      </Alert>

      <Tabs colorScheme="medical" variant="enclosed">
        <TabList mb={5}>
          {/* <Tab fontWeight="semibold">🏢 Departments</Tab> */}
          <Tab fontWeight="semibold">🔧 Instruments & Sets</Tab>
          <Tab fontWeight="semibold">♨️ Sterilizers</Tab>
        </TabList>
        <TabPanels>
          {/* <TabPanel px={0}><DepartmentTab /></TabPanel> */}
          <TabPanel px={0}>
            <InstrumentTab />
          </TabPanel>
          <TabPanel px={0}>
            <SterilizerTab />
          </TabPanel>
        </TabPanels>
      </Tabs>
    </Box>
  );
}
