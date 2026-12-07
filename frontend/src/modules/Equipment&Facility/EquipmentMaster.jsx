// EquipmentMaster.jsx
import React, { useState, useEffect, useMemo, useRef } from "react";
import Select from "react-select";
import {
  Box,
  Container,
  Heading,
  FormControl,
  FormLabel,
  Input,
  Button,
  Card,
  CardHeader,
  CardBody,
  Stack,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  useToast,
  Badge,
  InputGroup,
  InputLeftElement,
  IconButton,
  HStack,
  Flex,
  Icon,
  Textarea,
  Collapse,
  SimpleGrid,
  useDisclosure,
  useBreakpointValue,
  Spinner,
  Text,
  Switch,
  Center,
} from "@chakra-ui/react";
import {
  FiPlus,
  FiSearch,
  FiEdit,
  FiTrash2,
  FiActivity,
  FiChevronDown,
  FiChevronUp,
} from "react-icons/fi";
import { categoryAPI, ManufacturerAPI, equipmentAPI } from "../../utils/api";

const defaultFormData = {
  equipmentId: "",
  equipmentNameId: "",
  name: "",
  category: "",
  manufacturer: "",
  model: "",
  serialNumber: "",
  purchaseDate: "",
  warrantyExpiry: "",
  manufacturedDate: "",
  amcVendor: "",
  amcStartDate: "",
  amcEndDate: "",
  amcCost: "",
  amcContact: "",
  currentStatus: "Available",
  cost: "",
  description: "",
  isActive: true,
  createdby: "admin",
  updatedby: "admin",
};

const EquipmentMaster = () => {
  const [formData, setFormData] = useState(defaultFormData);
  const [editingEquipmentId, setEditingEquipmentId] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);

  // Lists & loading states
  const [equipmentCategories, setEquipmentCategories] = useState([]);
  const [manufacturers, setManufacturers] = useState([]);
  const [equipments, setEquipments] = useState([]);
  const [equipmentNames, setEquipmentNames] = useState([]);

  const [loadingCategory, setLoadingCategory] = useState(false);
  const [loadingEquipmentNames, setLoadingEquipmentNames] = useState(false);
  const [loadingManufacturer, setLoadingManufacturer] = useState(false);

  // Bulk form states
  const [uploadMode, setUploadMode] = useState("single"); // "single" | "bulk"
  const [excelFile, setExcelFile] = useState(null);
  const fileInputRef = useRef(null);
  const [excelFormData, setExcelFormData] = useState({
    category: "",
    name: "",
    equipmentNameId: "",
    manufacturer: "",
    currentStatus: "Available",
    createdby: "Admin",
  });

  const [loadingEquipmentNamesBulk, setLoadingEquipmentNamesBulk] = useState(false);

  // UI states
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);
  const [actionLoading, setActionLoading] = useState(false);
  const [deleteLoadingId, setDeleteLoadingId] = useState(null);

  const toast = useToast();
  const { isOpen, onToggle, onClose, onOpen } = useDisclosure({ defaultIsOpen: true });
  const isMobile = useBreakpointValue({ base: true, md: false });

  const statusOptions = ["Available", "In Use", "Maintenance", "Out of Service", "Reserved"];

  // Fetch initial lists
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setLoadingCategory(true);
        setLoadingManufacturer(true);

        const [categoriesRes, manufacturersRes, equipmentsRes] = await Promise.all([
          categoryAPI.getAllCategories(),
          ManufacturerAPI.getAllManufacturers(),
          equipmentAPI.getAllEquipments(),
        ]);

        setEquipmentCategories(categoriesRes.data || []);
        setManufacturers(manufacturersRes.data || []);
        setEquipments(equipmentsRes.data || []);
      } catch (err) {
        console.error("Fetch error:", err);
        toast({
          title: "Error fetching data",
          description: err?.message || "Failed to fetch initial data",
          status: "error",
          duration: 4000,
          isClosable: true,
        });
      } finally {
        setLoading(false);
        setLoadingCategory(false);
        setLoadingManufacturer(false);
      }
    };

    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reset page when searching
  useEffect(() => setCurrentPage(1), [searchTerm]);

  // Input change helpers
  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({ ...prev, [name]: type === "checkbox" ? checked : value }));
  };

  const handleSelectChange = (name, selectedOption) => {
    setFormData((prev) => ({ ...prev, [name]: selectedOption ? selectedOption.value : "" }));
  };

  // --- SINGLE ENTRY: Category change (fetch equipment names) ---
  const handleCategoryChangeSingle = async (selectedOption) => {
    handleSelectChange("category", selectedOption);
    if (selectedOption) {
      setLoadingEquipmentNames(true);
      try {
        const namesRes = await equipmentAPI.getEquipmentNamesByCategory(selectedOption.value);
        setEquipmentNames(namesRes.data || []);
      } catch (err) {
        console.error(err);
        toast({
          title: "Failed to fetch equipment names",
          description: err?.message || "Try again",
          status: "error",
          duration: 3000,
          isClosable: true,
        });
      } finally {
        setLoadingEquipmentNames(false);
      }
    } else {
      setEquipmentNames([]);
      setFormData((prev) => ({ ...prev, equipmentNameId: "", name: "", equipmentId: "" }));
    }
  };

  // --- SINGLE ENTRY: Equipment Name selection -> generate equipmentId ---
  const handleEquipmentNameSelectionSingle = async (selectedOption) => {
    if (!selectedOption) {
      setFormData((prev) => ({ ...prev, name: "", equipmentNameId: "", equipmentId: "" }));
      return;
    }
    setLoadingEquipmentNames(true);
    try {
      const equipmentsRes = await equipmentAPI.getEquipmentsByequipmentId(selectedOption.value);
      const existingEquipments = equipmentsRes.data || [];
      const prefix = selectedOption.prefix || "";
      let nextNumber = 1;
      if (existingEquipments.length > 0) {
        const ids = existingEquipments
          .map((e) => e.equipment_id)
          .filter((id) => id && id.startsWith(prefix))
          .map((id) => {
            const parts = id.split("-");
            return parseInt(parts[1], 10);
          })
          .filter((n) => !isNaN(n));
        if (ids.length > 0) nextNumber = Math.max(...ids) + 1;
      }
      const newEquipmentId = `${prefix}-${String(nextNumber).padStart(3, "0")}`;
      setFormData((prev) => ({
        ...prev,
        name: selectedOption.label,
        equipmentNameId: selectedOption.value,
        equipmentId: newEquipmentId,
      }));
    } catch (err) {
      console.error(err);
      toast({
        title: "Failed to fetch equipments",
        description: err?.message || "Try again",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoadingEquipmentNames(false);
    }
  };

  // --- BULK: Category change ---
  const handleCategoryChangeBulk = async (selectedOption) => {
    if (!selectedOption) {
      setExcelFormData((prev) => ({ ...prev, category: "", equipmentNameId: "", name: "" }));
      setEquipmentNames([]); // keep it empty
      return;
    }

    setExcelFormData((prev) => ({ ...prev, category: selectedOption.value, equipmentNameId: "", name: "" }));
    setLoadingEquipmentNamesBulk(true);
    try {
      const namesRes = await equipmentAPI.getEquipmentNamesByCategory(selectedOption.value);
      setEquipmentNames(namesRes.data || []);
    } catch (err) {
      console.error(err);
      toast({ title: "Failed to fetch equipment names", description: err?.message, status: "error", duration: 3000, isClosable: true });
    } finally {
      setLoadingEquipmentNamesBulk(false);
    }
  };

  // --- BULK: Equipment name select (store id+name in excelFormData) ---
  const handleEquipmentNameSelectionBulk = (selectedOption) => {
    setExcelFormData((prev) => ({
      ...prev,
      equipmentNameId: selectedOption ? selectedOption.value : "",
      name: selectedOption ? selectedOption.label : "",
    }));
  };

  // Reset form
  const resetForm = () => {
    setFormData(defaultFormData);
    setEditingEquipmentId(null);
    onClose();
    setEquipmentNames([]);
  };

  // Add / Update single equipment
  const handleSubmit = async (e) => {
    e.preventDefault();
    const requiredFields = ["equipmentId", "name", "category", "manufacturer", "model"];
    for (let field of requiredFields) {
      if (!formData[field]) {
        return toast({
          title: "Please fill all required fields",
          status: "error",
          duration: 3000,
          isClosable: true,
        });
      }
    }

    try {
      setActionLoading(true);
      if (editingEquipmentId) {
        const res = await equipmentAPI.updateEquipment(editingEquipmentId, formData);
        setEquipments((prev) => prev.map((eq) => (eq.id === editingEquipmentId ? res.data : eq)));
        toast({ title: "Equipment updated successfully", status: "success", duration: 3000, isClosable: true });
      } else {
        const res = await equipmentAPI.addEquipment(formData);
        setEquipments((prev) => [...prev, res.data]);
        toast({ title: "Equipment added successfully", status: "success", duration: 3000, isClosable: true });
      }
      resetForm();
    } catch (err) {
      console.error("save error:", err);
      toast({ title: "API Error", description: err?.message || "Failed to save", status: "error", duration: 4000, isClosable: true });
    } finally {
      setActionLoading(false);
    }
  };

  // Delete equipment
  const handleDelete = async (id) => {
    try {
      setDeleteLoadingId(id);
      await equipmentAPI.deleteEquipment(id);
      setEquipments((prev) => prev.filter((e) => e.id !== id));
      toast({ title: "Equipment deleted successfully", status: "success", duration: 3000, isClosable: true });
      if (editingEquipmentId === id) resetForm();
    } catch (err) {
      console.error("delete error:", err);
      toast({ title: "Delete failed", description: err?.message || "Failed to delete", status: "error", duration: 3000, isClosable: true });
    } finally {
      setDeleteLoadingId(null);
    }
  };

  // Edit existing equipment (populate single form)
  const handleEdit = async (record) => {
    setEditingEquipmentId(record.id);
    onOpen();

    // find category object to fetch equipment names
    const categoryObj = equipmentCategories.find((c) => c.category_id === record.category_id);
    if (categoryObj) {
      setLoadingEquipmentNames(true);
      try {
        const res = await equipmentAPI.getEquipmentNamesByCategory(categoryObj.category_id);
        setEquipmentNames(res.data || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingEquipmentNames(false);
      }
    }

    const manufacturerObj = manufacturers.find((m) => m.manufacturer_id == record.manufacturer);
    setFormData({
      equipmentId: record.equipment_id || "",
      equipmentNameId: record.equipment_name_id || "",
      name: record.name || "",
      category: record.category_id || "",
      manufacturer: manufacturerObj ? manufacturerObj.manufacturer_id : "",
      model: record.model || "",
      serialNumber: record.serial_number || "",
      purchaseDate: record.purchase_date?.split?.("T")[0] || "",
      warrantyExpiry: record.warranty_expiry?.split?.("T")[0] || "",
      manufacturedDate: record.manufactured_date?.split?.("T")[0] || "",
      amcVendor: record.amc_vendor || "",
      amcStartDate: record.amc_start_date?.split?.("T")[0] || "",
      amcEndDate: record.amc_end_date?.split?.("T")[0] || "",
      amcCost: record.amc_cost || "",
      amcContact: record.amc_contact || "",
      currentStatus: record.current_status || "Available",
      cost: record.cost || "",
      description: record.description || "",
      isActive: record.is_active ?? true,
    });
  };

  // Bulk upload handler
  const handleBulkUpload = async () => {
    if (!excelFile) {
      toast({
        title: "Please select an Excel file",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    if (
      !excelFormData.category ||
      !excelFormData.equipmentNameId ||
      !excelFormData.manufacturer
    ) {
      toast({
        title: "Select category, equipment name and manufacturer",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    const uploadForm = new FormData();
    uploadForm.append("file", excelFile);
    uploadForm.append("category", excelFormData.category);
    uploadForm.append("name", excelFormData.name || "");
    uploadForm.append("equipmentNameId", excelFormData.equipmentNameId);
    uploadForm.append("manufacturer", excelFormData.manufacturer);
    uploadForm.append("currentStatus", excelFormData.currentStatus || "");
    uploadForm.append("createdby", excelFormData.createdby || "");

    try {
      setActionLoading(true);

      // Log each key-value pair (for development)
      for (const [key, value] of uploadForm.entries()) {
        console.log(`${key}:`, value);
      }

      const response = await equipmentAPI.bulkUpload(uploadForm);

      toast({
        title: response.data?.message || "Bulk upload successful",
        status: "success",
        duration: 4000,
        isClosable: true,
      });

      // ✅ Refresh or append uploaded equipments
      if (
        response.data?.insertedEquipments &&
        Array.isArray(response.data.insertedEquipments)
      ) {
        setEquipments((prev) => [...prev, ...response.data.insertedEquipments]);
      } else {
        const allRes = await equipmentAPI.getAllEquipments();
        setEquipments(allRes.data || []);
      }

      // ✅ Clear fields & file after upload
      setExcelFile(null);
      setExcelFormData({
        category: "",
        equipmentNameId: "",
        manufacturer: "",
        currentStatus: "",
        createdby: "",
        name: "",
      });

      if (fileInputRef?.current) {
        fileInputRef.current.value = ""; // reset the actual input visually
      }
    } catch (error) {
      console.error("Bulk upload error:", error);
      toast({
        title: "Error uploading file",
        description:
          error.response?.data?.error ||
          error.message ||
          "Server error, please try again later.",
        status: "error",
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setActionLoading(false);
    }
  };


  // Filtering and pagination
  const filteredEquipments = useMemo(() => {
    return equipments.filter((e) => {
      const q = searchTerm.toLowerCase();
      return (
        (e.name || "").toLowerCase().includes(q) ||
        (e.equipment_id || "").toLowerCase().includes(q) ||
        ((e.category_name || "") + "").toLowerCase().includes(q) ||
        ((e.model || "") + "").toLowerCase().includes(q) ||
        ((e.serial_number || "") + "").toLowerCase().includes(q) ||
        ((e.current_status || "") + "").toLowerCase().includes(q)
      );
    });
  }, [equipments, searchTerm]);

  const totalPages = Math.ceil(filteredEquipments.length / itemsPerPage);
  const paginatedEquipments = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredEquipments.slice(start, start + itemsPerPage);
  }, [filteredEquipments, currentPage, itemsPerPage]);

  const handlePageChange = (page) => {
    if (page >= 1 && page <= totalPages) setCurrentPage(page);
  };

  const getStatusColor = (status) =>
  ({
    Available: "green",
    "In Use": "blue",
    Maintenance: "orange",
    "Out of Service": "red",
    Reserved: "purple",
  }[status] || "gray");

  // If global loading
  if (loading) {
    return (
      <Center minH="60vh">
        <Spinner size="xl" />
      </Center>
    );
  }

  return (
    <Box bg="gray.50" minH="100vh" py={4}>
      <Container maxW="container.xl" px={{ base: 4, md: 8 }}>
        <Flex justify="space-between" align="center" mb={4}>
          <Heading as="h1" size="xl" display="flex" alignItems="center">
            <Icon as={FiActivity} mr={3} color="blue.500" /> Equipment Master
          </Heading>

          <Flex align="center" gap={4}>
            <HStack spacing={2}>
              <Button size="sm" onClick={() => setUploadMode("single")} colorScheme={uploadMode === "single" ? "blue" : "gray"}>
                Single Entry
              </Button>
              <Button size="sm" onClick={() => setUploadMode("bulk")} colorScheme={uploadMode === "bulk" ? "blue" : "gray"}>
                Bulk Upload
              </Button>
            </HStack>

            <Flex align="center" gap={2}>
              <FormLabel mb="0" fontWeight="bold" fontSize="sm" color="gray.600">
                Bulk Upload
              </FormLabel>
              <Switch
                colorScheme="blue"
                size="lg"
                isChecked={uploadMode === "bulk"}
                onChange={(e) => setUploadMode(e.target.checked ? "bulk" : "single")}
              />
            </Flex>
          </Flex>
        </Flex>

        {/* Single Entry Form Card */}
        {uploadMode === "single" && (
          <Card shadow="md" borderWidth="1px" borderColor="gray.200" mb={6}>
            <CardHeader bg="blue.50" py={3}>
              <Flex justify="space-between" align="center">
                <Heading as="h2" size="sm" color="blue.700" display="flex" alignItems="center">
                  <Icon as={FiPlus} mr={2} /> {editingEquipmentId ? "Edit Equipment" : "Add Equipment"}
                </Heading>
                <IconButton icon={isOpen ? <FiChevronUp /> : <FiChevronDown />} size="sm" variant="ghost" onClick={onToggle} aria-label="Collapse form" />
              </Flex>
            </CardHeader>

            <Collapse in={isOpen} animateOpacity>
              <CardBody>
                <form onSubmit={handleSubmit}>
                  <Stack spacing={4}>
                    <SimpleGrid columns={{ base: 1, md: 3 }} spacing={3}>
                      {/* Category */}
                      <FormControl isRequired>
                        <FormLabel>Category</FormLabel>
                        <div style={{ position: "relative" }}>
                          <Select
                            value={equipmentCategories.map((c) => ({ value: c.category_id, label: c.name })).find((opt) => opt?.value === formData.category) || null}
                            onChange={handleCategoryChangeSingle}
                            options={equipmentCategories.map((c) => ({ value: c.category_id, label: c.name }))}
                            placeholder="Select Category"
                            isClearable
                            isSearchable
                            isLoading={loadingCategory}
                            menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                            menuPosition="fixed"
                            styles={{ menuPortal: (base) => ({ ...base, zIndex: 9999 }), menu: (base) => ({ ...base, maxHeight: 200, overflowY: "auto" }) }}
                          />
                          {loadingCategory && <Spinner size="sm" position="absolute" right="10px" top="10px" />}
                        </div>
                      </FormControl>

                      {/* Equipment Name */}
                      <FormControl isRequired>
                        <FormLabel>Equipment Name</FormLabel>
                        <div style={{ position: "relative" }}>
                          <Select
                            value={equipmentNames.map((n) => ({ value: n.equipment_name_id, label: n.equipment_name, prefix: n.prefix })).find((opt) => opt?.value === formData.equipmentNameId) || null}
                            onChange={handleEquipmentNameSelectionSingle}
                            options={equipmentNames.map((n) => ({ value: n.equipment_name_id, label: n.equipment_name, prefix: n.prefix }))}
                            placeholder="Select Equipment Name"
                            isClearable
                            isSearchable
                            isLoading={loadingEquipmentNames}
                            menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                            menuPosition="fixed"
                            styles={{ menuPortal: (base) => ({ ...base, zIndex: 9999 }), menu: (base) => ({ ...base, maxHeight: 200, overflowY: "auto" }) }}
                          />
                          {loadingEquipmentNames && <Spinner size="sm" position="absolute" right="10px" top="10px" />}
                        </div>
                      </FormControl>

                      {/* Manufacturer */}
                      <FormControl isRequired>
                        <FormLabel>Manufacturer</FormLabel>
                        <div style={{ position: "relative" }}>
                          <Select
                            value={manufacturers.map((m) => ({ value: m.manufacturer_id, label: m.name })).find((opt) => opt?.value === formData.manufacturer) || null}
                            onChange={(selectedOption) => handleSelectChange("manufacturer", selectedOption)}
                            options={manufacturers.map((m) => ({ value: m.manufacturer_id, label: m.name }))}
                            placeholder="Select Manufacturer"
                            isClearable
                            isSearchable
                            isLoading={loadingManufacturer}
                            menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                            menuPosition="fixed"
                            styles={{ menuPortal: (base) => ({ ...base, zIndex: 9999 }), menu: (base) => ({ ...base, maxHeight: 200, overflowY: "auto" }) }}
                          />
                          {loadingManufacturer && <Spinner size="sm" position="absolute" right="10px" top="10px" />}
                        </div>
                      </FormControl>
                    </SimpleGrid>

                    {/* Equipment ID, Model, Serial */}
                    <SimpleGrid columns={{ base: 1, md: 3 }} spacing={3}>
                      <FormControl isRequired>
                        <FormLabel>Equipment ID</FormLabel>
                        <Input name="equipmentId" value={formData.equipmentId} placeholder="Auto-generated" isReadOnly />
                      </FormControl>

                      <FormControl isRequired>
                        <FormLabel>Model</FormLabel>
                        <Input name="model" value={formData.model} onChange={handleInputChange} placeholder="Enter Model" />
                      </FormControl>

                      <FormControl isRequired>
                        <FormLabel>Serial Number</FormLabel>
                        <Input name="serialNumber" value={formData.serialNumber} onChange={handleInputChange} placeholder="Enter Serial Number" />
                      </FormControl>
                    </SimpleGrid>

                    {/* Dates */}
                    <SimpleGrid columns={{ base: 1, md: 3 }} spacing={3}>
                      <FormControl>
                        <FormLabel>Purchase Date</FormLabel>
                        <Input type="date" name="purchaseDate" value={formData.purchaseDate} onChange={handleInputChange} />
                      </FormControl>
                      <FormControl>
                        <FormLabel>Warranty Expiry</FormLabel>
                        <Input type="date" name="warrantyExpiry" value={formData.warrantyExpiry} onChange={handleInputChange} />
                      </FormControl>
                      <FormControl>
                        <FormLabel>Manufactured Date</FormLabel>
                        <Input type="date" name="manufacturedDate" value={formData.manufacturedDate} onChange={handleInputChange} />
                      </FormControl>
                    </SimpleGrid>

                    {/* AMC Info */}
                    <SimpleGrid columns={{ base: 1, md: 4 }} spacing={3}>
                      <FormControl>
                        <FormLabel>AMC Vendor</FormLabel>
                        <Input name="amcVendor" value={formData.amcVendor} onChange={handleInputChange} />
                      </FormControl>
                      <FormControl>
                        <FormLabel>AMC Start Date</FormLabel>
                        <Input type="date" name="amcStartDate" value={formData.amcStartDate} onChange={handleInputChange} />
                      </FormControl>
                      <FormControl>
                        <FormLabel>AMC End Date</FormLabel>
                        <Input type="date" name="amcEndDate" value={formData.amcEndDate} onChange={handleInputChange} />
                      </FormControl>
                      <FormControl>
                        <FormLabel>AMC Cost</FormLabel>
                        <Input name="amcCost" value={formData.amcCost} onChange={handleInputChange} />
                      </FormControl>
                    </SimpleGrid>

                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3}>
                      <FormControl>
                        <FormLabel>AMC Contact</FormLabel>
                        <Input name="amcContact" value={formData.amcContact} onChange={handleInputChange} />
                      </FormControl>
                      <FormControl>
                        <FormLabel>Cost</FormLabel>
                        <Input name="cost" value={formData.cost} onChange={handleInputChange} />
                      </FormControl>
                    </SimpleGrid>

                    <FormControl>
                      <FormLabel>Description</FormLabel>
                      <Textarea name="description" value={formData.description} onChange={handleInputChange} />
                    </FormControl>

                    <FormControl display="flex" alignItems="center">
                      <FormLabel mb="0">Active</FormLabel>
                      <Switch name="isActive" isChecked={formData.isActive} onChange={handleInputChange} />
                    </FormControl>

                    <Stack direction={{ base: "column", md: "row" }} spacing={2}>
                      <Button type="submit" colorScheme="blue" isLoading={actionLoading}>
                        {editingEquipmentId ? "Update Equipment" : "Add Equipment"}
                      </Button>
                      {editingEquipmentId && (
                        <Button variant="outline" onClick={resetForm} isDisabled={actionLoading}>
                          Cancel
                        </Button>
                      )}
                    </Stack>
                  </Stack>
                </form>
              </CardBody>
            </Collapse>
          </Card>
        )}

        {/* Bulk Upload Card */}
        {uploadMode === "bulk" && (
          <Card shadow="md" borderWidth="1px" borderColor="gray.200" mb={6}>
            <CardHeader bg="blue.50" py={3}>
              <Flex justify="space-between" align="center">
                <Heading as="h2" size="sm" color="blue.700" display="flex" alignItems="center">
                  <Icon as={FiPlus} mr={2} /> Bulk Upload Excel
                </Heading>
              </Flex>
            </CardHeader>

            <CardBody>
              <form>
                <Stack spacing={4}>
                  <SimpleGrid columns={{ base: 1, md: 3 }} spacing={3}>
                    <FormControl isRequired>
                      <FormLabel>Category</FormLabel>
                      <div style={{ position: "relative" }}>
                        <Select
                          value={equipmentCategories.map((c) => ({ value: c.category_id, label: c.name })).find((opt) => opt?.value === excelFormData.category) || null}
                          onChange={handleCategoryChangeBulk}
                          options={equipmentCategories.map((c) => ({ value: c.category_id, label: c.name }))}
                          placeholder="Select Category"
                          isClearable
                          isSearchable
                          isLoading={loadingCategory}
                          menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                          menuPosition="fixed"
                          styles={{ menuPortal: (base) => ({ ...base, zIndex: 9999 }), menu: (base) => ({ ...base, maxHeight: 200, overflowY: "auto" }) }}
                        />
                        {loadingCategory && <Spinner size="sm" position="absolute" right="10px" top="10px" />}
                      </div>
                    </FormControl>

                    <FormControl isRequired>
                      <FormLabel>Equipment Name</FormLabel>
                      <div style={{ position: "relative" }}>
                        <Select
                          value={equipmentNames.map((n) => ({ value: n.equipment_name_id, label: n.equipment_name })).find((opt) => opt?.value === excelFormData.equipmentNameId) || null}
                          onChange={handleEquipmentNameSelectionBulk}
                          options={equipmentNames.map((n) => ({ value: n.equipment_name_id, label: n.equipment_name }))}
                          placeholder="Select Equipment Name"
                          isClearable
                          isSearchable
                          isLoading={loadingEquipmentNamesBulk}
                          menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                          menuPosition="fixed"
                          styles={{ menuPortal: (base) => ({ ...base, zIndex: 9999 }), menu: (base) => ({ ...base, maxHeight: 200, overflowY: "auto" }) }}
                        />
                        {loadingEquipmentNamesBulk && <Spinner size="sm" position="absolute" right="10px" top="10px" />}
                      </div>
                    </FormControl>

                    <FormControl isRequired>
                      <FormLabel>Manufacturer</FormLabel>
                      <div style={{ position: "relative" }}>
                        <Select
                          value={manufacturers.map((m) => ({ value: m.manufacturer_id, label: m.name })).find((opt) => opt?.value === excelFormData.manufacturer) || null}
                          onChange={(selectedOption) => setExcelFormData((prev) => ({ ...prev, manufacturer: selectedOption ? selectedOption.value : "" }))}
                          options={manufacturers.map((m) => ({ value: m.manufacturer_id, label: m.name }))}
                          placeholder="Select Manufacturer"
                          isClearable
                          isSearchable
                          isLoading={loadingManufacturer}
                          menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                          menuPosition="fixed"
                          styles={{ menuPortal: (base) => ({ ...base, zIndex: 9999 }), menu: (base) => ({ ...base, maxHeight: 200, overflowY: "auto" }) }}
                        />
                        {loadingManufacturer && <Spinner size="sm" position="absolute" right="10px" top="10px" />}
                      </div>
                    </FormControl>
                  </SimpleGrid>

                  {/* Download Sample Excel (only when category, equipmentNameId and manufacturer selected) */}
                  {excelFormData.category && excelFormData.equipmentNameId && excelFormData.manufacturer && (
                    <Flex justify="flex-end" mt={2}>
                      <Button
                        size="sm"
                        colorScheme="teal"
                        variant="outline"
                        onClick={async () => {
                          const fileUrl = `${window.location.origin}/Sample_EquipmentBulkUpload.xlsx`;
                          try {
                            const response = await fetch(fileUrl, { method: "HEAD" });
                            const contentType = response.headers.get("content-type") || "";
                            const isExcel =
                              contentType.includes("spreadsheet") ||
                              contentType.includes("excel") ||
                              contentType.includes("officedocument") ||
                              fileUrl.toLowerCase().endsWith(".xlsx");

                            if (response.ok && isExcel) {
                              const link = document.createElement("a");
                              link.href = fileUrl;
                              link.download = "Sample_EquipmentBulkUpload.xlsx";
                              document.body.appendChild(link);
                              link.click();
                              document.body.removeChild(link);

                              toast({ title: "Download started", description: "Your sample Excel file is being downloaded.", status: "success", duration: 3000, isClosable: true });
                            } else {
                              toast({ title: "File not found", description: "Sample Excel file is missing or invalid.", status: "error", duration: 4000, isClosable: true });
                            }
                          } catch (err) {
                            console.error("sample download check failed", err);
                            toast({ title: "Download failed", description: "Unable to check file. Please try again later.", status: "error", duration: 4000, isClosable: true });
                          }
                        }}
                      >
                        Download Sample Excel
                      </Button>
                    </Flex>
                  )}

                  {/* Upload Input */}
                  <FormControl isRequired>
                    <FormLabel>Upload Excel File</FormLabel>
                    <Input type="file" accept=".xlsx, .xls" ref={fileInputRef} onChange={(e) => setExcelFile(e.target.files[0])} />
                    <Text fontSize="sm" color="gray.500" mt={1}>
                      Excel must include: Model, SerialNumber, PurchaseDate, WarrantyExpiry, ManufacturedDate, AMCVendor, AMCStartDate, AMCEndDate,
                      AMCCost, AMCContact, Cost, Description
                    </Text>
                  </FormControl>

                  <Button colorScheme="blue" isLoading={actionLoading} loadingText="Uploading..." onClick={handleBulkUpload}>
                    Upload Excel
                  </Button>
                </Stack>
              </form>
            </CardBody>
          </Card>
        )}

        {/* Search & Table */}
        <Box mb={4}>
          <InputGroup mb={4}>
            <InputLeftElement pointerEvents="none">
              <FiSearch color="gray.300" />
            </InputLeftElement>
            <Input
              placeholder="Search by Equipment ID, Name, Serial No, Model, Status..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              bg="white"
              _focus={{ bg: "white" }}
            />
          </InputGroup>

          <Card shadow="md" borderWidth="1px" borderColor="gray.200">
            <CardHeader bg="gray.100" py={3}>
              <Flex justify="space-between" align="center">
                <Heading as="h3" size="sm" color="blue.700">
                  Equipment List
                </Heading>
                <Text fontSize="sm" color="gray.600">
                  Showing {paginatedEquipments.length} of {filteredEquipments.length} records
                </Text>
              </Flex>
            </CardHeader>

            <CardBody overflowX="auto">
              <Table size="sm" variant="simple">
                <Thead bg="gray.50">
                  <Tr>
                    <Th>Equipment ID</Th>
                    <Th>Name</Th>
                    <Th>Model</Th>
                    <Th>Serial Number</Th>
                    <Th>Status</Th>
                    <Th>Actions</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {paginatedEquipments.length > 0 ? (
                    paginatedEquipments.map((eq) => (
                      <Tr key={eq.id}>
                        <Td>{eq.equipment_id}</Td>
                        <Td>{eq.name}</Td>
                        <Td>{eq.model}</Td>
                        <Td>{eq.serial_number}</Td>
                        <Td>
                          <Badge colorScheme={getStatusColor(eq.current_status)}>{eq.current_status}</Badge>
                        </Td>
                        <Td>
                          <HStack spacing={2}>
                            <IconButton icon={<FiEdit />} size="sm" colorScheme="yellow" onClick={() => handleEdit(eq)} aria-label="Edit" />
                            <IconButton
                              icon={deleteLoadingId === eq.id ? <Spinner size="xs" /> : <FiTrash2 />}
                              size="sm"
                              colorScheme="red"
                              onClick={() => handleDelete(eq.id)}
                              aria-label="Delete"
                              isDisabled={deleteLoadingId === eq.id}
                            />
                          </HStack>
                        </Td>
                      </Tr>
                    ))
                  ) : (
                    <Tr>
                      <Td colSpan={7} textAlign="center" py={6}>
                        <Text color="gray.500">No equipment found</Text>
                      </Td>
                    </Tr>
                  )}
                </Tbody>
              </Table>
            </CardBody>

            {/* Pagination */}
            {totalPages > 1 && (
              <Flex justify="center" align="center" py={3} gap={2}>
                <Button size="sm" onClick={() => handlePageChange(currentPage - 1)} isDisabled={currentPage === 1}>
                  Prev
                </Button>
                <Text fontSize="sm">
                  Page {currentPage} of {totalPages}
                </Text>
                <Button size="sm" onClick={() => handlePageChange(currentPage + 1)} isDisabled={currentPage === totalPages}>
                  Next
                </Button>
              </Flex>
            )}
          </Card>
        </Box>
      </Container>
    </Box>
  );
};
export default EquipmentMaster;
