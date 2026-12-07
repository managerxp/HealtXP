import React, { useEffect, useState } from "react";
import {
  Box,
  VStack,
  Grid,
  Card,
  CardHeader,
  CardBody,
  Heading,
  FormControl,
  FormLabel,
  Input,
  Textarea,
  Button,
  Switch,
  HStack,
  useToast,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  IconButton,
  Badge,
  Link,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  InputGroup,
  InputLeftElement,
  Select,
  Flex,
  Text,
  useDisclosure,
  Tag,
  TagLabel,
  TagCloseButton,
} from "@chakra-ui/react";
import {
  EditIcon,
  DeleteIcon,
  ViewIcon,
  SearchIcon,
  AddIcon,
} from "@chakra-ui/icons";
import ReactSelect from "react-select";
import OverlaySpinner from "../../components/ui/OverlaySpinner/OverlaySpinner";
import {
  patientAPI,
  schemeMasterAPI,
  patientSchemeMappingAPI,
} from "../../utils/api";

const formatDateDisplay = (date) => {
  if (!date) return "—";

  // If already in DD/MM/YYYY format
  if (date.includes("/")) return date;

  // If in YYYY-MM-DD or ISO
  const cleanDate = date.split("T")[0]; // removes time if present
  const [yyyy, mm, dd] = cleanDate.split("-");

  return `${dd}/${mm}/${yyyy}`;
};

const formatDateForInput = (dateString) => {
  if (!dateString) return "";

  if (dateString.includes("/")) {
    const [dd, mm, yyyy] = dateString.split("/");
    return `${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`;
  }
  return dateString.split("T")[0];
};

const ITEMS_PER_PAGE = 10;

const PatientSchemeMapping = () => {
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [schemes, setSchemes] = useState([]);
  const [patients, setPatients] = useState([]);
  const [mappings, setMappings] = useState([]);
  const [filteredMappings, setFilteredMappings] = useState([]);

  const [searchTerm, setSearchTerm] = useState("");
  const [patientFilter, setPatientFilter] = useState("");
  const [schemeFilter, setSchemeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);

  const [editingRow, setEditingRow] = useState(null);
  const [docFile, setDocFile] = useState(null);
  const [existingDocUrl, setExistingDocUrl] = useState(null);

  const [formData, setFormData] = useState({
    patient_id: null,
    scheme_id: null,
    valid_from: "",
    valid_to: "",
    remarks: "",
    is_active: true,
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const [schemeRes, patientRes, mappingRes] = await Promise.all([
        schemeMasterAPI.getAllSchemes(),
        patientAPI.getAllPatients(),
        patientSchemeMappingAPI.getAllMappings(),
      ]);

      setSchemes(
        schemeRes.data.data.map((s) => ({
          value: s.scheme_id,
          label: `${s.scheme_name} (${s.schemme_code})`,
        })),
      );

      setPatients(
        patientRes.data.patients.map((p) => ({
          value: p.patient_id,
          label: `${p.first_name} ${p.last_name ?? ""}`.trim(),
          id: p.patient_id,
        })),
      );

      setMappings(mappingRes.data || []);
      setFilteredMappings(mappingRes.data || []);
    } catch (error) {
      toast({
        title: "Error loading data",
        description: error.response?.data?.message || error.message,
        status: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Apply filters whenever dependencies change
  useEffect(() => {
    let filtered = [...mappings];

    // Search by patient name
    if (searchTerm) {
      filtered = filtered.filter((mapping) =>
        mapping.patient_name.toLowerCase().includes(searchTerm.toLowerCase()),
      );
    }

    // Filter by selected patient
    if (patientFilter) {
      filtered = filtered.filter(
        (mapping) => mapping.patient_id === parseInt(patientFilter),
      );
    }

    // Filter by selected scheme
    if (schemeFilter) {
      filtered = filtered.filter(
        (mapping) => mapping.scheme_id === parseInt(schemeFilter),
      );
    }

    // Filter by status
    if (statusFilter !== "all") {
      const isActive = statusFilter === "active";
      filtered = filtered.filter((mapping) => mapping.is_active === isActive);
    }

    setFilteredMappings(filtered);
    setCurrentPage(1); // Reset to first page when filters change
  }, [searchTerm, patientFilter, schemeFilter, statusFilter, mappings]);

  // Calculate pagination values
  const totalPages = Math.ceil(filteredMappings.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;
  const paginatedMappings = filteredMappings.slice(startIndex, endIndex);

  const handleEdit = (row) => {
    setEditingRow(row);
    setExistingDocUrl(row.document_url || null);

    setFormData({
      patient_id: patients.find((p) => p.value === row.patient_id),
      scheme_id: {
        value: row.scheme_id,
        label: `${row.scheme_name} (${row.schemme_code})`,
      },
      valid_from: formatDateForInput(row.valid_from),
      valid_to: formatDateForInput(row.valid_to),
      remarks: row.remarks || "",
      is_active: row.is_active,
    });

    onOpen();
  };

  const handleNewMapping = () => {
    setEditingRow(null);
    setFormData({
      patient_id: null,
      scheme_id: null,
      valid_from: "",
      valid_to: "",
      remarks: "",
      is_active: true,
    });
    setDocFile(null);
    setExistingDocUrl(null);
    onOpen();
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this mapping?")) return;
    try {
      await patientSchemeMappingAPI.deleteMapping(id);
      toast({ title: "Mapping deleted", status: "success" });
      fetchData();
    } catch (error) {
      toast({
        title: "Delete failed",
        description: error.response?.data?.message || error.message,
        status: "error",
      });
    }
  };

  const handleToggleStatus = async (row) => {
    try {
      await patientSchemeMappingAPI.updateStatus(
        row.patient_scheme_id,
        !row.is_active,
      );
      toast({ title: "Status updated", status: "success" });
      fetchData();
    } catch (error) {
      toast({
        title: "Status update failed",
        description: error.response?.data?.message || error.message,
        status: "error",
      });
    }
  };

  const handleSubmit = async () => {
    if (!formData.patient_id || !formData.scheme_id || !formData.valid_from) {
      return toast({
        title: "Please fill all required fields",
        status: "warning",
      });
    }

    const payload = new FormData();
    payload.append("patient_id", formData.patient_id.value);
    payload.append("scheme_id", formData.scheme_id.value);
    payload.append("valid_from", formData.valid_from);
    if (formData.valid_to) payload.append("valid_to", formData.valid_to);
    payload.append("remarks", formData.remarks);
    payload.append("is_active", formData.is_active);
    if (docFile) payload.append("document", docFile);

    try {
      setSaving(true);

      if (editingRow) {
        await patientSchemeMappingAPI.updateMapping(
          editingRow.patient_scheme_id,
          payload,
        );
        toast({ title: "Mapping updated", status: "success" });
      } else {
        await patientSchemeMappingAPI.addMapping(payload);
        toast({ title: "Mapping created", status: "success" });
      }

      onClose();
      fetchData();
    } catch (error) {
      toast({
        title: "Save failed",
        description: error.response?.data?.message || error.message,
        status: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleClearFilters = () => {
    setSearchTerm("");
    setPatientFilter("");
    setSchemeFilter("");
    setStatusFilter("all");
  };

  // Calculate active filters count
  const activeFiltersCount = [
    searchTerm,
    patientFilter,
    schemeFilter,
    statusFilter !== "all",
  ].filter(Boolean).length;

  if (loading) return <OverlaySpinner />;

  return (
    <Box p={6}>
      <VStack spacing={8} align="stretch">
        <Flex justify="space-between" align="center">
          <Heading size="lg">Patient Scheme Mapping</Heading>
          <Button
            leftIcon={<AddIcon />}
            colorScheme="medical"
            onClick={handleNewMapping}
          >
            New Mapping
          </Button>
        </Flex>

        {/* Search and Filter Card */}
        <Card>
          <CardHeader>
            <Heading size="md">Search & Filter</Heading>
          </CardHeader>
          <CardBody>
            <VStack spacing={4} align="stretch">
              <Grid
                templateColumns={{ base: "1fr", md: "1fr 1fr 1fr 1fr" }}
                gap={4}
              >
                <FormControl>
                  <FormLabel>Search Patient Name</FormLabel>
                  <InputGroup>
                    <InputLeftElement pointerEvents="none">
                      <SearchIcon color="gray.300" />
                    </InputLeftElement>
                    <Input
                      placeholder="Search by patient name..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                    />
                  </InputGroup>
                </FormControl>

                <FormControl>
                  <FormLabel>Patient</FormLabel>
                  <Select
                    placeholder="All Patients"
                    value={patientFilter}
                    onChange={(e) => setPatientFilter(e.target.value)}
                  >
                    {patients.map((patient) => (
                      <option key={patient.value} value={patient.value}>
                        {patient.label} ({patient.id})
                      </option>
                    ))}
                  </Select>
                </FormControl>

                <FormControl>
                  <FormLabel>Scheme</FormLabel>
                  <Select
                    placeholder="All Schemes"
                    value={schemeFilter}
                    onChange={(e) => setSchemeFilter(e.target.value)}
                  >
                    {schemes.map((scheme) => (
                      <option key={scheme.value} value={scheme.value}>
                        {scheme.label}
                      </option>
                    ))}
                  </Select>
                </FormControl>

                <FormControl>
                  <FormLabel>Status</FormLabel>
                  <Select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    <option value="all">All Status</option>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </Select>
                </FormControl>
              </Grid>

              <Flex justify="space-between" align="center">
                <Flex align="center" gap={2}>
                  <Text fontSize="sm" color="gray.600">
                    Showing {filteredMappings.length} of {mappings.length}{" "}
                    mappings
                  </Text>
                  {activeFiltersCount > 0 && (
                    <Tag size="sm" colorScheme="blue" borderRadius="full">
                      <TagLabel>{activeFiltersCount} filter(s) active</TagLabel>
                      <TagCloseButton onClick={handleClearFilters} />
                    </Tag>
                  )}
                </Flex>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleClearFilters}
                  isDisabled={activeFiltersCount === 0}
                >
                  Clear Filters
                </Button>
              </Flex>
            </VStack>
          </CardBody>
        </Card>

        {/* Mappings Table Card */}
        <Card>
          <CardHeader>
            <Heading size="md">Mapped Schemes</Heading>
          </CardHeader>
          <CardBody>
            <Table variant="simple">
              <Thead>
                <Tr>
                  <Th>Patient</Th>
                  <Th>Patient ID</Th>
                  <Th>Scheme</Th>
                  <Th>Validity</Th>
                  <Th>Status</Th>
                  <Th>Document</Th>
                  <Th>Actions</Th>
                </Tr>
              </Thead>
              <Tbody>
                {paginatedMappings.length === 0 ? (
                  <Tr>
                    <Td colSpan={7} textAlign="center" py={10} color="gray.500">
                      No scheme mappings found
                    </Td>
                  </Tr>
                ) : (
                  paginatedMappings.map((row) => (
                    <Tr key={row.patient_scheme_id}>
                      <Td fontWeight="medium">{row.patient_name}</Td>
                      <Td>{row.patient_id}</Td>
                      <Td>{row.scheme_name}</Td>
                      <Td>
                        <VStack align="start" spacing={0}>
                          <Text fontSize="sm">
                            From: {formatDateDisplay(row.valid_from)}
                          </Text>
                          <Text fontSize="sm">
                            To: {formatDateDisplay(row.valid_to) || "—"}
                          </Text>
                        </VStack>
                      </Td>
                      <Td>
                        <Badge
                          colorScheme={row.is_active ? "green" : "red"}
                          borderRadius="full"
                          px={3}
                          py={1}
                        >
                          {row.is_active ? "Active" : "Inactive"}
                        </Badge>
                      </Td>
                      <Td>
                        {row.document_url ? (
                          <Link href={row.document_url} isExternal>
                            <IconButton
                              size="sm"
                              icon={<ViewIcon />}
                              aria-label="View Document"
                              colorScheme="blue"
                              variant="ghost"
                            />
                          </Link>
                        ) : (
                          "—"
                        )}
                      </Td>
                      <Td>
                        <HStack spacing={2}>
                          <IconButton
                            icon={<EditIcon />}
                            size="sm"
                            colorScheme="blue"
                            onClick={() => handleEdit(row)}
                            aria-label="Edit mapping"
                          />
                          <IconButton
                            icon={<DeleteIcon />}
                            size="sm"
                            colorScheme="red"
                            onClick={() => handleDelete(row.patient_scheme_id)}
                            aria-label="Delete mapping"
                          />
                          <Switch
                            size="sm"
                            isChecked={row.is_active}
                            onChange={() => handleToggleStatus(row)}
                            aria-label="Toggle status"
                          />
                        </HStack>
                      </Td>
                    </Tr>
                  ))
                )}
              </Tbody>
            </Table>

            {/* Pagination */}
            {totalPages > 1 && (
              <Flex
                justify="space-between"
                align="center"
                mt={6}
                pt={4}
                borderTop="1px solid"
                borderColor="gray.200"
              >
                <Text fontSize="sm" color="gray.600">
                  Page {currentPage} of {totalPages} • Showing{" "}
                  {paginatedMappings.length} mappings
                </Text>
                <HStack spacing={2}>
                  <Button
                    size="sm"
                    onClick={() =>
                      setCurrentPage((prev) => Math.max(1, prev - 1))
                    }
                    isDisabled={currentPage === 1}
                  >
                    Previous
                  </Button>
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    let pageNum;
                    if (totalPages <= 5) {
                      pageNum = i + 1;
                    } else if (currentPage <= 3) {
                      pageNum = i + 1;
                    } else if (currentPage >= totalPages - 2) {
                      pageNum = totalPages - 4 + i;
                    } else {
                      pageNum = currentPage - 2 + i;
                    }

                    return (
                      <Button
                        key={pageNum}
                        size="sm"
                        colorScheme={
                          currentPage === pageNum ? "medical" : "gray"
                        }
                        variant={currentPage === pageNum ? "solid" : "outline"}
                        onClick={() => setCurrentPage(pageNum)}
                      >
                        {pageNum}
                      </Button>
                    );
                  })}
                  <Button
                    size="sm"
                    onClick={() =>
                      setCurrentPage((prev) => Math.min(totalPages, prev + 1))
                    }
                    isDisabled={currentPage === totalPages}
                  >
                    Next
                  </Button>
                </HStack>
              </Flex>
            )}
          </CardBody>
        </Card>
      </VStack>

      {/* Modal for Create/Edit */}
      <Modal isOpen={isOpen} onClose={onClose} size="xl">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>
            {editingRow ? "Edit Mapping" : "Create New Mapping"}
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack spacing={5}>
              <Grid
                templateColumns={{ base: "1fr", md: "1fr 1fr" }}
                gap={4}
                w="100%"
              >
                <FormControl isRequired>
                  <FormLabel>Patient</FormLabel>
                  <ReactSelect
                    options={patients}
                    value={formData.patient_id}
                    onChange={(v) =>
                      setFormData((p) => ({ ...p, patient_id: v }))
                    }
                    placeholder="Select patient..."
                  />
                </FormControl>

                <FormControl isRequired>
                  <FormLabel>Scheme</FormLabel>
                  <ReactSelect
                    options={schemes}
                    value={formData.scheme_id}
                    onChange={(v) =>
                      setFormData((p) => ({ ...p, scheme_id: v }))
                    }
                    placeholder="Select scheme..."
                  />
                </FormControl>
              </Grid>

              <Grid
                templateColumns={{ base: "1fr", md: "1fr 1fr" }}
                gap={4}
                w="100%"
              >
                <FormControl isRequired>
                  <FormLabel>Valid From</FormLabel>
                  <Input
                    type="date"
                    value={formData.valid_from}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, valid_from: e.target.value }))
                    }
                  />
                </FormControl>

                <FormControl>
                  <FormLabel>Valid To</FormLabel>
                  <Input
                    type="date"
                    value={formData.valid_to}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, valid_to: e.target.value }))
                    }
                  />
                </FormControl>
              </Grid>

              <FormControl>
                <FormLabel>Upload Document</FormLabel>
                <Input
                  type="file"
                  onChange={(e) => {
                    const file = e.target.files[0];
                    if (!file) return;
                    const allowed = [
                      "application/pdf",
                      "image/jpeg",
                      "image/png",
                    ];
                    if (!allowed.includes(file.type)) {
                      toast({
                        title: "Only PDF, JPG, PNG allowed",
                        status: "error",
                      });
                      return;
                    }
                    if (file.size > 5 * 1024 * 1024) {
                      toast({ title: "Max file size is 5MB", status: "error" });
                      return;
                    }
                    setDocFile(file);
                  }}
                />
                {editingRow && existingDocUrl && (
                  <Link
                    href={existingDocUrl}
                    isExternal
                    color="blue.500"
                    fontSize="sm"
                    mt={2}
                    display="block"
                  >
                    View Current Document
                  </Link>
                )}
                {docFile && (
                  <Text fontSize="sm" color="green.500" mt={1}>
                    New file selected: {docFile.name}
                  </Text>
                )}
              </FormControl>

              <FormControl>
                <FormLabel>Remarks</FormLabel>
                <Textarea
                  value={formData.remarks}
                  onChange={(e) =>
                    setFormData((p) => ({ ...p, remarks: e.target.value }))
                  }
                  placeholder="Enter any remarks..."
                />
              </FormControl>

              <FormControl>
                <Flex justify="space-between" align="center">
                  <FormLabel mb={0}>Active</FormLabel>
                  <Switch
                    isChecked={formData.is_active}
                    onChange={(e) =>
                      setFormData((p) => ({
                        ...p,
                        is_active: e.target.checked,
                      }))
                    }
                  />
                </Flex>
              </FormControl>
            </VStack>
          </ModalBody>

          <ModalFooter>
            <Button variant="outline" mr={3} onClick={onClose}>
              Cancel
            </Button>
            <Button
              colorScheme="medical"
              onClick={handleSubmit}
              isLoading={saving}
            >
              {editingRow ? "Update Mapping" : "Create Mapping"}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default PatientSchemeMapping;
