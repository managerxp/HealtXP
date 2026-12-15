// ServiceModal.jsx
import React, { useEffect, useState } from "react";
import {
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  Button,
  FormControl,
  FormLabel,
  Input,
  Select,
  Switch,
  VStack,
  useToast,
  FormErrorMessage,
  HStack,
  Box,
  Text,
  Badge,
  Radio,
  RadioGroup,
  Stack,
  InputGroup,
  InputLeftElement,
  InputRightAddon,
  SimpleGrid,
  Checkbox,
  Divider,
  Icon,
  Tooltip,
} from "@chakra-ui/react";
import { SearchIcon } from "@chakra-ui/icons";
import { Bed, Layers, CheckSquare, Sparkles } from "lucide-react";
import axios from "axios";
import { useAuth } from "../../../context/AuthContext";
import OverlaySpinner from "../../../components/ui/OverlaySpinner/OverlaySpinner";
import MultiSelect from "../../../components/ui/MultiSelect/MultiSelect";

// Units of measure
const unitsOfMeasure = [
  { value: "per_hour", label: "Per Hour (Bed / Hourly Service)" },
  { value: "per_day", label: "Per Day" },
  { value: "per_test", label: "Per Test" },
  { value: "per_session", label: "Per Session" },
  { value: "per_month", label: "Per Month" },
  { value: "per_unit", label: "Per Unit" },
];

const ServiceModal = ({
  isOpen,
  onClose,
  mode = "create",
  service = null,
  onSave,
  categories = [],
  departments = [],
  initialServiceType = "general",
  onRefresh,
}) => {
  const toast = useToast();
  const { user } = useAuth();

  const [serviceType, setServiceType] = useState("general"); // 'general' | 'bed'
  const [bedPricingMode, setBedPricingMode] = useState("bed_type"); // 'bed_type' | 'individual'
  const [selectedBedType, setSelectedBedType] = useState("");
  const [selectedBedIds, setSelectedBedIds] = useState([]);
  const [hourlyRate, setHourlyRate] = useState("");
  const [bedSearch, setBedSearch] = useState("");

  const [availableBeds, setAvailableBeds] = useState([]);
  const [availableBedTypes, setAvailableBedTypes] = useState([]);
  const [loadingBeds, setLoadingBeds] = useState(false);

  const [selectedDepartments, setSelectedDepartments] = useState([]);
  const [formData, setFormData] = useState({
    service_code: "",
    service_name: "",
    category_id: "",
    unit_of_measure: "per_hour",
    is_active: true,
  });
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch beds and bed types from beds-summary
  const fetchBedsSummary = async () => {
    try {
      setLoadingBeds(true);
      const res = await axios.get(
        `${import.meta.env.VITE_API_URL}/services/beds-summary`
      );
      if (res.data?.success) {
        setAvailableBeds(res.data.beds || []);
        setAvailableBedTypes(res.data.bed_types || []);
        if (res.data.bed_types?.length > 0 && !selectedBedType) {
          setSelectedBedType(res.data.bed_types[0].bed_type);
        }
      }
    } catch (err) {
      console.error("Failed to load beds summary:", err);
    } finally {
      setLoadingBeds(false);
    }
  };

  // Initialize form when modal opens
  useEffect(() => {
    if (isOpen) {
      fetchBedsSummary();

      if (mode === "edit" && service) {
        const isBedSvc = service.service_type === "bed" || !!service.bed_id;
        setServiceType(isBedSvc ? "bed" : "general");
        setFormData({
          service_code: service.service_code || "",
          service_name: service.service_name || "",
          category_id: service.category_id || "",
          unit_of_measure: service.unit_of_measure || "per_hour",
          is_active: service.is_active !== undefined ? service.is_active : true,
          updated_by: user?.id,
        });
        setHourlyRate(service.hourly_rate ? String(service.hourly_rate) : "");
        if (service.bed_id) {
          setSelectedBedIds([service.bed_id]);
          setBedPricingMode("individual");
        }
        if (service.bed_type) {
          setSelectedBedType(service.bed_type);
        }
        setSelectedDepartments(service.selecteddepartments || []);
      } else {
        const initialType = initialServiceType === "bed" ? "bed" : "general";
        setServiceType(initialType);
        setBedPricingMode("bed_type");
        setSelectedBedIds([]);
        setHourlyRate("");

        // Find Bed Accommodation category if bed service
        const bedCat = categories.find((c) =>
          c.category_name?.toLowerCase().includes("bed")
        );

        setFormData({
          service_code: "",
          service_name: "",
          category_id: initialType === "bed" && bedCat ? bedCat.category_id : "",
          unit_of_measure: initialType === "bed" ? "per_hour" : "",
          is_active: true,
          created_by: user?.id,
        });
        setSelectedDepartments(departments.slice(0, 1) || []);
      }
      setErrors({});
    }
  }, [isOpen, mode, service, initialServiceType]);

  // When switching service type to 'bed', update defaults
  const handleServiceTypeChange = (newType) => {
    setServiceType(newType);
    if (newType === "bed") {
      const bedCat = categories.find((c) =>
        c.category_name?.toLowerCase().includes("bed")
      );
      setFormData((prev) => ({
        ...prev,
        unit_of_measure: "per_hour",
        category_id: bedCat ? bedCat.category_id : prev.category_id,
        service_name: prev.service_name || "Bed Accommodation Hourly Charge",
        service_code: prev.service_code || "BED-HR-FEE",
      }));
    }
    setErrors({});
  };

  // Toggle individual bed selection
  const handleToggleBed = (bedId) => {
    setSelectedBedIds((prev) =>
      prev.includes(bedId) ? prev.filter((id) => id !== bedId) : [...prev, bedId]
    );
  };

  // Select all / Deselect all filtered beds
  const handleSelectAllBeds = (filteredList) => {
    const allFilteredIds = filteredList.map((b) => b.bed_id);
    const allSelected = allFilteredIds.every((id) => selectedBedIds.includes(id));
    if (allSelected) {
      setSelectedBedIds((prev) =>
        prev.filter((id) => !allFilteredIds.includes(id))
      );
    } else {
      setSelectedBedIds((prev) => Array.from(new Set([...prev, ...allFilteredIds])));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (serviceType === "bed") {
      if (!hourlyRate || isNaN(parseFloat(hourlyRate)) || parseFloat(hourlyRate) < 0) {
        newErrors.hourly_rate = "Valid positive hourly price (₹/hr) is required";
      }

      if (bedPricingMode === "bed_type" && !selectedBedType) {
        newErrors.bed_type = "Please select a bed type";
      }

      if (bedPricingMode === "individual" && selectedBedIds.length === 0) {
        newErrors.bed_ids = "Please select at least one bed to assign prices";
      }

      return newErrors;
    }

    // General service validation
    if (!formData.service_code.trim()) {
      newErrors.service_code = "Service code is required";
    } else if (formData.service_code.length > 30) {
      newErrors.service_code = "Service code must be 30 characters or less";
    }

    if (!formData.service_name.trim()) {
      newErrors.service_name = "Service name is required";
    } else if (formData.service_name.length > 150) {
      newErrors.service_name = "Service name must be 150 characters or less";
    }

    if (!formData.category_id) {
      newErrors.category_id = "Category is required";
    }

    if (!formData.unit_of_measure) {
      newErrors.unit_of_measure = "Unit of measure is required";
    }

    if (selectedDepartments.length === 0) {
      newErrors.departments = "Select At least One Department";
    }

    return newErrors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationErrors = validateForm();

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      if (serviceType === "bed") {
        // Direct bed pricing submission
        const payload = {
          selection_mode: bedPricingMode,
          bed_type: selectedBedType,
          bed_ids: selectedBedIds,
          hourly_rate: parseFloat(hourlyRate),
          service_code: formData.service_code || undefined,
          service_name: formData.service_name || undefined,
          category_id: formData.category_id || undefined,
          selectedDepartments: selectedDepartments,
          created_by: user?.id,
        };

        const res = await axios.post(
          `${import.meta.env.VITE_API_URL}/services/bed-pricing`,
          payload
        );

        toast({
          title: "Bed Hourly Prices Updated",
          description:
            res.data?.message ||
            `Assigned ₹${hourlyRate}/hr to ${res.data?.affected_beds_count || 1} bed(s)`,
          status: "success",
          duration: 4000,
          isClosable: true,
        });

        if (onRefresh) onRefresh();
        onClose();
        return;
      }

      // Standard service save
      await onSave(
        { ...formData, service_type: "general", selectedDepartments },
        mode
      );

      toast({
        title: `Service ${
          mode === "create" ? "created" : "updated"
        } successfully.`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });

      setSelectedDepartments([]);
      onClose();
    } catch (error) {
      console.error("Save service error:", error);
      toast({
        title: `Failed to ${mode === "create" ? "create" : "update"} service.`,
        description: error.response?.data?.error || error.message,
        status: "error",
        duration: 4000,
        isClosable: true,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  const handleSelectChange = (name, value) => {
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  // Filtered beds for individual mode
  const filteredBeds = availableBeds.filter((b) => {
    if (!bedSearch) return true;
    const term = bedSearch.toLowerCase();
    return (
      b.bed_number?.toLowerCase().includes(term) ||
      b.bed_type?.toLowerCase().includes(term) ||
      b.ward_code?.toLowerCase().includes(term) ||
      b.room_code?.toLowerCase().includes(term)
    );
  });

  if (isSubmitting) return <OverlaySpinner />;

  return (
    <Modal isOpen={isOpen} onClose={onClose} size={serviceType === "bed" ? "xl" : "lg"}>
      <ModalOverlay />
      <ModalContent borderRadius="8px" overflow="hidden">
        <ModalHeader
          bg={serviceType === "bed" ? "#14532D" : "#161616"}
          color="white"
          py={4}
        >
          <HStack spacing={2} align="center">
            {serviceType === "bed" ? <Bed size={20} /> : <Sparkles size={20} />}
            <Text fontSize="16px" fontWeight="600">
              {mode === "create"
                ? serviceType === "bed"
                  ? "Configure Bed Hourly Pricing"
                  : "Create New Healthcare Service"
                : serviceType === "bed"
                ? "Edit Bed Service & Hourly Rate"
                : "Edit Service"}
            </Text>
          </HStack>
        </ModalHeader>
        <ModalCloseButton color="white" />

        <form onSubmit={handleSubmit}>
          <ModalBody py={5}>
            <VStack spacing={4} align="stretch">
              {/* ── 1. Service Type Selector ── */}
              <Box
                bg="#F1F1F1"
                p={3}
                borderRadius="8px"
                border="1px solid #E5E5E5"
              >
                <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink-2)" mb={2}>
                  SERVICE TYPE
                </FormLabel>
                <HStack spacing={4}>
                  <Button
                    size="sm"
                    flex="1"
                    variant={serviceType === "general" ? "solid" : "outline"}
                    colorScheme={serviceType === "general" ? "blue" : "gray"}
                    onClick={() => handleServiceTypeChange("general")}
                    fontSize="13px"
                  >
                    General / Medical Service
                  </Button>
                  <Button
                    size="sm"
                    flex="1"
                    variant={serviceType === "bed" ? "solid" : "outline"}
                    colorScheme={serviceType === "bed" ? "teal" : "gray"}
                    leftIcon={<Bed size={16} />}
                    onClick={() => handleServiceTypeChange("bed")}
                    fontSize="13px"
                  >
                    Bed Service (Hourly Price)
                  </Button>
                </HStack>
              </Box>

              {/* ── BED SERVICE CONFIGURATION ── */}
              {serviceType === "bed" ? (
                <VStack spacing={4} align="stretch">
                  {/* Bed Selection Mode */}
                  <FormControl>
                    <FormLabel fontSize="13px" fontWeight="600" color="#161616">
                      Bed Selection Method
                    </FormLabel>
                    <RadioGroup
                      value={bedPricingMode}
                      onChange={(val) => {
                        setBedPricingMode(val);
                        setErrors({});
                      }}
                    >
                      <Stack direction="row" spacing={6}>
                        <Radio value="bed_type" colorScheme="teal">
                          <Text fontSize="13px" fontWeight="500">
                            Bulk by Bed Type (e.g. ICU, General)
                          </Text>
                        </Radio>
                        <Radio value="individual" colorScheme="teal">
                          <Text fontSize="13px" fontWeight="500">
                            Select Bed(s) (Individual / Multi-Select)
                          </Text>
                        </Radio>
                      </Stack>
                    </RadioGroup>
                  </FormControl>

                  {/* Mode A: Bulk by Bed Type */}
                  {bedPricingMode === "bed_type" && (
                    <Box
                      p={3.5}
                      bg="#EAF9E7"
                      border="1px solid #99f6e4"
                      borderRadius="8px"
                    >
                      <FormControl isRequired isInvalid={errors.bed_type}>
                        <FormLabel fontSize="14px" fontWeight="600" color="var(--hxp-green-ink)">
                          Select Bed Type (Bulk Assignment)
                        </FormLabel>
                        <Select
                          bg="white"
                          value={selectedBedType}
                          onChange={(e) => setSelectedBedType(e.target.value)}
                          placeholder="Choose bed type"
                          fontSize="13px"
                        >
                          {availableBedTypes.map((t) => (
                            <option key={t.bed_type} value={t.bed_type}>
                              {t.bed_type} ({t.count} total beds) — Avg: ₹
                              {parseFloat(t.avg_hourly_rate || 0).toFixed(2)}/hr
                            </option>
                          ))}
                        </Select>
                        {selectedBedType && (
                          <HStack mt={2} spacing={2}>
                            <Badge colorScheme="teal" px={2} py={0.5} borderRadius="4px">
                              {availableBeds.filter((b) => b.bed_type === selectedBedType)
                                .length}{" "}
                              Beds will be updated
                            </Badge>
                            <Text fontSize="13px" color="var(--hxp-green-ink)">
                              All hospital beds of this type will have this hourly rate.
                            </Text>
                          </HStack>
                        )}
                        <FormErrorMessage>{errors.bed_type}</FormErrorMessage>
                      </FormControl>
                    </Box>
                  )}

                  {/* Mode B: Individual or Multi-Select Beds */}
                  {bedPricingMode === "individual" && (
                    <Box
                      p={3.5}
                      bg="#F1F1F1"
                      border="1px solid #cbd5e1"
                      borderRadius="8px"
                    >
                      <Flex justify="space-between" align="center" mb={2}>
                        <FormLabel
                          fontSize="14px"
                          fontWeight="600"
                          color="#161616"
                          mb={0}
                        >
                          Select Specific Beds ({selectedBedIds.length} selected)
                        </FormLabel>
                        <Button
                          size="xs"
                          variant="ghost"
                          colorScheme="teal"
                          onClick={() => handleSelectAllBeds(filteredBeds)}
                        >
                          {filteredBeds.every((b) =>
                            selectedBedIds.includes(b.bed_id)
                          )
                            ? "Deselect All"
                            : "Select All Visible"}
                        </Button>
                      </Flex>

                      {/* Search Bed filter */}
                      <InputGroup size="sm" mb={3}>
                        <InputLeftElement pointerEvents="none">
                          <SearchIcon color="gray.400" />
                        </InputLeftElement>
                        <Input
                          placeholder="Filter beds by number, ward, room..."
                          value={bedSearch}
                          onChange={(e) => setBedSearch(e.target.value)}
                          bg="white"
                          borderRadius="6px"
                        />
                      </InputGroup>

                      {/* Scrollable Bed Checkbox Grid */}
                      <Box
                        maxH="180px"
                        overflowY="auto"
                        p={2}
                        bg="white"
                        border="1px solid #E5E5E5"
                        borderRadius="6px"
                      >
                        {filteredBeds.length === 0 ? (
                          <Text fontSize="13px" color="gray.500" textAlign="center" py={3}>
                            No matching beds found.
                          </Text>
                        ) : (
                          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={2}>
                            {filteredBeds.map((b) => {
                              const isChecked = selectedBedIds.includes(b.bed_id);
                              return (
                                <Box
                                  key={b.bed_id}
                                  p={2}
                                  borderRadius="6px"
                                  border="1px solid"
                                  borderColor={isChecked ? "teal.400" : "#f1f5f9"}
                                  bg={isChecked ? "#EAF9E7" : "white"}
                                  cursor="pointer"
                                  onClick={() => handleToggleBed(b.bed_id)}
                                  transition="all 0.15s"
                                >
                                  <HStack spacing={2} align="center">
                                    <Checkbox
                                      colorScheme="teal"
                                      isChecked={isChecked}
                                      onChange={() => handleToggleBed(b.bed_id)}
                                    />
                                    <Box flex="1" overflow="hidden">
                                      <Text
                                        fontSize="13px"
                                        fontWeight="600"
                                        color="#0f172a"
                                        isTruncated
                                      >
                                        {b.bed_number}
                                      </Text>
                                      <HStack spacing={1} fontSize="13px" color="var(--hx-muted)">
                                        <Text>{b.bed_type}</Text>
                                        <Text>•</Text>
                                        <Text>
                                          Rate: ₹{parseFloat(b.hourly_rate || 0).toFixed(2)}/hr
                                        </Text>
                                      </HStack>
                                    </Box>
                                    <Badge
                                      fontSize="13px"
                                      colorScheme={
                                        b.status === "Available"
                                          ? "green"
                                          : b.status === "Occupied"
                                          ? "blue"
                                          : "orange"
                                      }
                                    >
                                      {b.status}
                                    </Badge>
                                  </HStack>
                                </Box>
                              );
                            })}
                          </SimpleGrid>
                        )}
                      </Box>
                      {errors.bed_ids && (
                        <Text fontSize="13px" color="red.500" mt={1}>
                          {errors.bed_ids}
                        </Text>
                      )}
                    </Box>
                  )}

                  {/* ── Hourly Price Input ── */}
                  <FormControl isRequired isInvalid={errors.hourly_rate}>
                    <FormLabel fontSize="13px" fontWeight="600" color="#14532D">
                      Hourly Rate (₹ / Hour)
                    </FormLabel>
                    <InputGroup size="md">
                      <InputLeftElement
                        pointerEvents="none"
                        color="#14532D"
                        fontWeight="bold"
                        fontSize="14px"
                      >
                        ₹
                      </InputLeftElement>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="e.g. 150.00"
                        value={hourlyRate}
                        onChange={(e) => {
                          setHourlyRate(e.target.value);
                          if (errors.hourly_rate) {
                            setErrors((prev) => ({ ...prev, hourly_rate: "" }));
                          }
                        }}
                        pl="32px"
                        fontSize="14px"
                        fontWeight="600"
                        color="#14532D"
                      />
                      <InputRightAddon fontSize="13px" color="var(--hx-muted)">
                        per hour
                      </InputRightAddon>
                    </InputGroup>
                    <Text fontSize="13px" color="var(--hx-muted)" mt={1}>
                      Stay Bill = (Discharge Date/Time − Admitted Date/Time in hours) × Hourly Rate.
                    </Text>
                    <FormErrorMessage>{errors.hourly_rate}</FormErrorMessage>
                  </FormControl>

                  {/* Service Code & Name (Optional or Auto) */}
                  <HStack spacing={3}>
                    <FormControl flex="1">
                      <FormLabel fontSize="13px" color="var(--hx-ink-2)">
                        Service Code (Auto if blank)
                      </FormLabel>
                      <Input
                        size="sm"
                        name="service_code"
                        placeholder="e.g. BED-GEN-001"
                        value={formData.service_code}
                        onChange={handleChange}
                        borderRadius="6px"
                      />
                    </FormControl>

                    <FormControl flex="2">
                      <FormLabel fontSize="13px" color="var(--hx-ink-2)">
                        Service Name
                      </FormLabel>
                      <Input
                        size="sm"
                        name="service_name"
                        placeholder="e.g. Bed Accommodation - General Ward"
                        value={formData.service_name}
                        onChange={handleChange}
                        borderRadius="6px"
                      />
                    </FormControl>
                  </HStack>
                </VStack>
              ) : (
                /* ── STANDARD MEDICAL SERVICE CONFIGURATION ── */
                <VStack spacing={4} align="stretch">
                  <FormControl isRequired isInvalid={errors.service_code}>
                    <FormLabel fontSize="13px">Service Code</FormLabel>
                    <Input
                      name="service_code"
                      placeholder="Enter unique service code"
                      value={formData.service_code}
                      onChange={handleChange}
                      maxLength={30}
                    />
                    <FormErrorMessage>{errors.service_code}</FormErrorMessage>
                  </FormControl>

                  <FormControl isRequired isInvalid={errors.service_name}>
                    <FormLabel fontSize="13px">Service Name</FormLabel>
                    <Input
                      name="service_name"
                      placeholder="Enter service name"
                      value={formData.service_name}
                      onChange={handleChange}
                      maxLength={150}
                    />
                    <FormErrorMessage>{errors.service_name}</FormErrorMessage>
                  </FormControl>

                  <FormControl isRequired isInvalid={errors.departments}>
                    <FormLabel fontSize="13px">Department</FormLabel>
                    <MultiSelect
                      name="departments"
                      options={departments}
                      value={selectedDepartments}
                      onChange={(selected) => {
                        setSelectedDepartments(selected);
                        setErrors((prev) => ({ ...prev, departments: "" }));
                      }}
                      placeholder="Select Department"
                      size="md"
                    />
                    <FormErrorMessage>{errors.departments}</FormErrorMessage>
                  </FormControl>

                  <HStack width="100%" spacing={4}>
                    <FormControl isRequired isInvalid={errors.category_id} flex="1">
                      <FormLabel fontSize="13px">Category</FormLabel>
                      <Select
                        placeholder="Select category"
                        value={formData.category_id}
                        onChange={(e) =>
                          handleSelectChange("category_id", e.target.value)
                        }
                      >
                        {categories.map((category) => (
                          <option
                            key={category.category_id}
                            value={category.category_id}
                          >
                            {category.category_name}
                          </option>
                        ))}
                      </Select>
                      <FormErrorMessage>{errors.category_id}</FormErrorMessage>
                    </FormControl>

                    <FormControl isRequired isInvalid={errors.unit_of_measure} flex="1">
                      <FormLabel fontSize="13px">Unit of Measure</FormLabel>
                      <Select
                        placeholder="Select unit"
                        value={formData.unit_of_measure}
                        onChange={(e) =>
                          handleSelectChange("unit_of_measure", e.target.value)
                        }
                      >
                        {unitsOfMeasure.map((unit) => (
                          <option key={unit.value} value={unit.value}>
                            {unit.label}
                          </option>
                        ))}
                      </Select>
                      <FormErrorMessage>{errors.unit_of_measure}</FormErrorMessage>
                    </FormControl>
                  </HStack>
                </VStack>
              )}

              {/* Active Toggle */}
              <FormControl display="flex" alignItems="center" pt={1}>
                <FormLabel htmlFor="is_active" mb="0" fontSize="13px">
                  Active Status
                </FormLabel>
                <Switch
                  id="is_active"
                  name="is_active"
                  isChecked={formData.is_active}
                  onChange={handleChange}
                  colorScheme="green"
                />
              </FormControl>
            </VStack>
          </ModalBody>

          <ModalFooter bg="#F1F1F1" borderTop="1px solid #E5E5E5" py={3}>
            <Button variant="ghost" mr={3} onClick={onClose} size="sm">
              Cancel
            </Button>
            <Button
              colorScheme={serviceType === "bed" ? "teal" : "blue"}
              type="submit"
              isLoading={isSubmitting}
              size="sm"
              px={5}
              loadingText={
                serviceType === "bed" ? "Assigning Prices..." : "Saving..."
              }
            >
              {serviceType === "bed"
                ? `Assign Hourly Price (₹${hourlyRate || "0"}/hr)`
                : mode === "create"
                ? "Create Service"
                : "Save Changes"}
            </Button>
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  );
};

export default ServiceModal;
