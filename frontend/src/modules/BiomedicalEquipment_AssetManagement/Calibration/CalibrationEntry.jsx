import React, { useEffect, useState, useRef } from "react";
import {
  Box,
  Card,
  CardBody,
  CardHeader,
  Heading,
  FormControl,
  FormLabel,
  Input,
  Select,
  Textarea,
  Button,
  Grid,
  GridItem,
  Stack,
  useToast,
  Flex,
  Text,
  VStack,
  HStack,
  Icon,
  Badge,
  Divider,
  useColorModeValue,
  Alert,
  AlertIcon,
} from "@chakra-ui/react";
import SelectReact from "react-select";
import {
  FiCalendar,
  FiCheckCircle,
  FiXCircle,
  FiTool,
  FiUser,
  FiBriefcase,
  FiDatabase,
  FiSave,
  FiAlertCircle,
} from "react-icons/fi";
import { assetMasterAPI, employeeAPI, vendormasterAPI, calibrationAPI } from "../../../utils/api";
import { useAuth } from "../../../context/AuthContext";
const CalibrationEntry = () => {
  const toast = useToast();
const {user} = useAuth();
  const [assets, setAssets] = useState([]);
  const [engineers, setEngineers] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Add a reset key for react-select
  const [resetKey, setResetKey] = useState(0);

  const [form, setForm] = useState({
    asset_id: "",
    calibration_date: "",
    next_calibration_date: "",
    calibration_type: "Internal",
    performed_by_type: "Engineer",
    performed_by_id: "",
    calibration_result: "Pass",
    remarks: "",
  });
 const hospital_id = user?.hospital_id;
  const [errors, setErrors] = useState({});
  const [selectedAsset, setSelectedAsset] = useState(null);

  // Ref for react-select
  const selectRef = useRef(null);

  // Colors (Chakra tokens — valid for Chakra component props like borderColor)
  const cardBg = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.100", "gray.700");
  const primaryColor = useColorModeValue("blue.500", "blue.300");
  const errorColor = useColorModeValue("red.500", "red.300");

  // CSS variable versions — required for react-select styles and boxShadow strings
  const rsBorderColor = useColorModeValue("var(--chakra-colors-gray-100)", "var(--chakra-colors-gray-700)");
  const rsPrimaryColor = useColorModeValue("var(--chakra-colors-blue-500)", "var(--chakra-colors-blue-300)");
  const rsErrorColor = useColorModeValue("var(--chakra-colors-red-500)", "var(--chakra-colors-red-300)");

  /* ================= LOAD MASTER DATA ================= */
  useEffect(() => {
    let isMounted = true;
    const loadData = async () => {
      setLoading(true);
      try {
        const [assetsRes, engineersRes, vendorsRes] = await Promise.all([
          assetMasterAPI.getAll(),
          employeeAPI.getAllEmployees(hospital_id),
          vendormasterAPI.getActiveVendors(),
        ]);
        if (!isMounted) return;
        setAssets(assetsRes.data?.data || []);
        setEngineers(engineersRes.data?.employees || []);
        setVendors(vendorsRes?.data || []);
      } catch (error) {
        if (!isMounted) return;
        toast({
          title: "Failed to load data",
          description: error?.response?.data?.error || "Please try again",
          status: "error",
          duration: 3000,
          isClosable: true,
          position: "top-right",
        });
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    loadData();
    return () => { isMounted = false; };
  }, []);

  /* ================= VALIDATE FORM ================= */
  const validateForm = () => {
    const newErrors = {};

    if (!form.asset_id) newErrors.asset_id = "Asset selection is required";
    if (!form.calibration_date) newErrors.calibration_date = "Calibration date is required";
    if (!form.next_calibration_date) newErrors.next_calibration_date = "Next calibration date is required";
    if (form.calibration_date && form.next_calibration_date) {
      const calDate = new Date(form.calibration_date);
      const nextDate = new Date(form.next_calibration_date);
      if (nextDate <= calDate) {
        newErrors.next_calibration_date = "Next calibration must be after calibration date";
      }
    }
    if (!form.performed_by_id) newErrors.performed_by_id = "Please select who performed the calibration";

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  /* ================= HANDLE ASSET SELECTION ================= */
  const handleAssetSelect = (option) => {
    setForm({ ...form, asset_id: option?.value || "" });
    const asset = option ? assets.find(a => a.asset_id === option.value) : null;
    setSelectedAsset(asset);
  };

  /* ================= HANDLE SUBMIT ================= */
  const handleSubmit = async () => {
    if (!validateForm()) {
      toast({
        title: "Validation Error",
        description: "Please fill all required fields correctly",
        status: "warning",
        duration: 3000,
        position: "top-right",
      });
      return;
    }

    setSubmitting(true);

    try {
      const res = await calibrationAPI.createEntry({
        ...form,
      });

      // ✅ Ensure response is successful
      if (res?.status !== 201 && res?.status !== 200) {
        throw new Error("Unexpected response");
      }

      toast({
        title: "Calibration Record Saved",
        description: "Calibration entry has been successfully recorded",
        status: "success",
        duration: 3000,
        position: "top-right",
      });

      // Call resetForm after successful submission
      resetForm();

    } catch (error) {
      toast({
        title: "Failed to save calibration",
        description:
          error?.response?.data?.error ||
          error?.response?.data?.message ||
          "Please try again",
        status: "error",
        duration: 3000,
        position: "top-right",
      });
    } finally {
      setSubmitting(false);
    }
  };

  /* ================= RESET FORM ================= */
  const resetForm = () => {
    // Reset form state
    setForm({
      asset_id: "",
      calibration_date: "",
      next_calibration_date: "",
      calibration_type: "Internal",
      performed_by_type: "Engineer",
      performed_by_id: "",
      calibration_result: "Pass",
      remarks: "",
    });

    setSelectedAsset(null);
    setErrors({});

    // Force react-select to reset by incrementing key
    setResetKey(prev => prev + 1);

    // Clear react-select value safely
    try {
      if (selectRef.current && selectRef.current.select && typeof selectRef.current.select.clearValue === 'function') {
        selectRef.current.select.clearValue();
      }
    } catch (error) {
      console.warn("Error clearing react-select:", error);
      // If there's an error, we'll just rely on the key reset
    }
  };

  /* ================= RENDER ================= */
  const today = new Date().toLocaleDateString("en-CA");

  // Get current selected value for react-select
  const getSelectedOption = () => {
    if (!form.asset_id) return null;
    const asset = assets.find(a => a.asset_id === form.asset_id);
    return asset ? {
      value: asset.asset_id,
      label: `${asset.asset_name} (${asset.asset_code})`,
      data: asset,
    } : null;
  };

  return (
    <Box p={{ base: 4, md: 6 }}>
      <VStack spacing={6} align="stretch">
        {/* Header */}
        <Box>
          <Heading size="lg" mb={2} color="gray.700">
            Calibration Entry
          </Heading>
          <Text color="gray.500">
            Record new calibration details for assets. All fields are required.
          </Text>
        </Box>

        {/* Form Card */}
        <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="lg">
          <CardHeader borderBottom="1px" borderColor={borderColor}>
            <Flex justify="space-between" align="center">
              <HStack spacing={3}>
                <Box p={2} bg="blue.50" borderRadius="md">
                  <FiTool size={20} color={primaryColor} />
                </Box>
                <VStack align="start" spacing={0}>
                  <Heading size="md">New Calibration Record</Heading>
                  <Text fontSize="sm" color="gray.500">
                    Fill all fields to complete calibration entry
                  </Text>
                </VStack>
              </HStack>
              <Badge
                colorScheme={form.calibration_result === "Pass" ? "green" : "red"}
                px={3}
                py={1}
                borderRadius="full"
                fontSize="sm"
              >
                {form.calibration_result === "Pass" ? "PASS" : "FAIL"}
              </Badge>
            </Flex>
          </CardHeader>

          <CardBody>
            <Stack spacing={8}>
              {/* Asset Selection */}
              <Box>
                <FormLabel fontWeight="600" fontSize="sm" color="gray.700" mb={3}>
                  <HStack spacing={2}>
                    <FiDatabase />
                    <Text>Select Asset *</Text>
                  </HStack>
                </FormLabel>

                {/* Using key to force reset */}
                <SelectReact
                  key={`asset-select-${resetKey}`}
                  ref={selectRef}
                  options={assets.map(a => ({
                    value: a.asset_id,
                    label: `${a.asset_name} (${a.asset_code})`,
                    data: a,
                  }))}
                  value={getSelectedOption()}
                  onChange={handleAssetSelect}
                  placeholder="Search and select asset..."
                  isLoading={loading}
                  isDisabled={loading}
                  styles={{
                    control: (base, state) => ({
                      ...base,
                      borderColor: errors.asset_id ? rsErrorColor : rsBorderColor,
                      '&:hover': {
                        borderColor: errors.asset_id ? rsErrorColor : rsPrimaryColor,
                      },
                      minHeight: '42px',
                      boxShadow: state.isFocused ? `0 0 0 1px ${rsPrimaryColor}` : 'none',
                    }),
                  }}
                  isClearable={true}
                />

                {errors.asset_id && (
                  <Text fontSize="sm" color={errorColor} mt={2}>
                    <Flex align="center" gap={2}>
                      <FiAlertCircle />
                      {errors.asset_id}
                    </Flex>
                  </Text>
                )}

                {/* Asset Details Card */}
                {selectedAsset && (
                  <Card mt={4} bg="blue.50" border="1px" borderColor="blue.100">
                    <CardBody py={3}>
                      <Grid templateColumns={{ base: "1fr", md: "repeat(3, 1fr)" }} gap={3}>
                        <VStack align="start" spacing={1}>
                          <Text fontSize="sm" color="gray.600">Asset Name</Text>
                          <Text fontWeight="500">{selectedAsset.asset_name}</Text>
                        </VStack>
                        <VStack align="start" spacing={1}>
                          <Text fontSize="sm" color="gray.600">Asset Code</Text>
                          <Text fontWeight="500">{selectedAsset.asset_code}</Text>
                        </VStack>
                        <VStack align="start" spacing={1}>
                          <Text fontSize="sm" color="gray.600">Category</Text>
                          <Text fontWeight="500">{selectedAsset.category_name}</Text>
                        </VStack>
                      </Grid>
                    </CardBody>
                  </Card>
                )}
              </Box>

              <Divider />

              {/* Calibration Dates */}
              <Box>
                <Heading size="sm" mb={4} color="gray.700">Calibration Dates</Heading>
                <Grid templateColumns={{ base: "1fr", md: "repeat(2, 1fr)" }} gap={6}>
                  <GridItem>
                    <FormControl isInvalid={!!errors.calibration_date}>
                      <FormLabel fontWeight="500" fontSize="sm" color="gray.700">
                        <HStack spacing={2}>
                          <FiCalendar />
                          <Text>Calibration Date *</Text>
                        </HStack>
                      </FormLabel>
                      <Input
                        type="date"
                        value={form.calibration_date}
                        onChange={(e) => setForm({ ...form, calibration_date: e.target.value })}
                        max={today}
                        bg="white"
                        borderColor={errors.calibration_date ? errorColor : borderColor}
                        _hover={{ borderColor: primaryColor }}
                        _focus={{ borderColor: primaryColor, boxShadow: `0 0 0 1px ${rsPrimaryColor}` }}
                      />
                      {errors.calibration_date && (
                        <Text fontSize="sm" color={errorColor} mt={2}>
                          <Flex align="center" gap={2}>
                            <FiAlertCircle />
                            {errors.calibration_date}
                          </Flex>
                        </Text>
                      )}
                    </FormControl>
                  </GridItem>

                  <GridItem>
                    <FormControl isInvalid={!!errors.next_calibration_date}>
                      <FormLabel fontWeight="500" fontSize="sm" color="gray.700">
                        <HStack spacing={2}>
                          <FiCalendar />
                          <Text>Next Calibration Due *</Text>
                        </HStack>
                      </FormLabel>
                      <Input
                        type="date"
                        value={form.next_calibration_date}
                        onChange={(e) => setForm({ ...form, next_calibration_date: e.target.value })}
                        min={form.calibration_date || today}
                        bg="white"
                        borderColor={errors.next_calibration_date ? errorColor : borderColor}
                        _hover={{ borderColor: primaryColor }}
                        _focus={{ borderColor: primaryColor, boxShadow: `0 0 0 1px ${rsPrimaryColor}` }}
                      />
                      {errors.next_calibration_date && (
                        <Text fontSize="sm" color={errorColor} mt={2}>
                          <Flex align="center" gap={2}>
                            <FiAlertCircle />
                            {errors.next_calibration_date}
                          </Flex>
                        </Text>
                      )}
                    </FormControl>
                  </GridItem>
                </Grid>
              </Box>

              <Divider />

              {/* Calibration Details */}
              <Box>
                <Heading size="sm" mb={4} color="gray.700">Calibration Details</Heading>
                <Grid templateColumns={{ base: "1fr", md: "repeat(2, 1fr)" }} gap={6}>
                  {/* Calibration Type */}
                  <GridItem>
                    <FormControl>
                      <FormLabel fontWeight="500" fontSize="sm" color="gray.700">
                        Calibration Type
                      </FormLabel>
                      <Select
                        value={form.calibration_type}
                        onChange={(e) => setForm({ ...form, calibration_type: e.target.value })}
                        bg="white"
                        borderColor={borderColor}
                        _hover={{ borderColor: primaryColor }}
                        _focus={{ borderColor: primaryColor, boxShadow: `0 0 0 1px ${rsPrimaryColor}` }}
                      >
                        <option value="Internal">Internal Calibration</option>
                        <option value="External">External Calibration</option>
                      </Select>
                    </FormControl>
                  </GridItem>

                  {/* Calibration Result */}
                  <GridItem>
                    <FormControl>
                      <FormLabel fontWeight="500" fontSize="sm" color="gray.700">
                        Calibration Result
                      </FormLabel>
                      <Select
                        value={form.calibration_result}
                        onChange={(e) => setForm({ ...form, calibration_result: e.target.value })}
                        bg="white"
                        borderColor={borderColor}
                        _hover={{ borderColor: primaryColor }}
                        _focus={{ borderColor: primaryColor, boxShadow: `0 0 0 1px ${rsPrimaryColor}` }}
                      >
                        <option value="Pass">Pass</option>
                        <option value="Fail">Fail</option>
                      </Select>
                    </FormControl>
                  </GridItem>
                </Grid>
              </Box>

              <Divider />

              {/* Performed By */}
              <Box>
                <Heading size="sm" mb={4} color="gray.700">Performed By</Heading>
                <Stack spacing={4}>
                  {/* Performer Type */}
                  <FormControl>
                    <FormLabel fontWeight="500" fontSize="sm" color="gray.700">
                      <HStack spacing={2}>
                        {form.performed_by_type === "Engineer" ? <FiUser /> : <FiBriefcase />}
                        <Text>Performed By Type</Text>
                      </HStack>
                    </FormLabel>
                    <Select
                      value={form.performed_by_type}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          performed_by_type: e.target.value,
                          performed_by_id: "",
                        })
                      }
                      bg="white"
                      borderColor={borderColor}
                      _hover={{ borderColor: primaryColor }}
                      _focus={{ borderColor: primaryColor, boxShadow: `0 0 0 1px ${rsPrimaryColor}` }}
                    >
                      <option value="Engineer">Internal Engineer</option>
                      <option value="Vendor">External Vendor</option>
                    </Select>
                  </FormControl>

                  {/* Person/Vendor Selection */}
                  <FormControl isInvalid={!!errors.performed_by_id}>
                    <FormLabel fontWeight="500" fontSize="sm" color="gray.700">
                      Select {form.performed_by_type === "Engineer" ? "Engineer" : "Vendor"} *
                    </FormLabel>
                    <Select
                      value={form.performed_by_id}
                      onChange={(e) => setForm({ ...form, performed_by_id: e.target.value })}
                      placeholder={`Select ${form.performed_by_type === "Engineer" ? "an engineer" : "a vendor"}`}
                      bg="white"
                      borderColor={errors.performed_by_id ? errorColor : borderColor}
                      _hover={{ borderColor: primaryColor }}
                      _focus={{ borderColor: primaryColor, boxShadow: `0 0 0 1px ${rsPrimaryColor}` }}
                    >
                      <option value="">Select {form.performed_by_type === "Engineer" ? "Engineer" : "Vendor"}</option>
                      {(form.performed_by_type === "Vendor" ? vendors : engineers).map(p => (
                        <option
                          key={form.performed_by_type === "Vendor" ? p.vendor_id : p.employee_id}
                          value={form.performed_by_type === "Vendor" ? p.vendor_id : p.employee_id}
                        >
                          {form.performed_by_type === "Vendor"
                            ? `${p.vendor_name}${p.supplier_code ? ` (${p.supplier_code})` : ''}`
                            : `${p.first_name} ${p.last_name}${p.employee_id ? ` (${p.employee_id})` : ''}`}
                        </option>
                      ))}
                    </Select>
                    {errors.performed_by_id && (
                      <Text fontSize="sm" color={errorColor} mt={2}>
                        <Flex align="center" gap={2}>
                          <FiAlertCircle />
                          {errors.performed_by_id}
                        </Flex>
                      </Text>
                    )}
                  </FormControl>
                </Stack>
              </Box>

              <Divider />

              {/* Remarks */}
              <Box>
                <FormControl>
                  <FormLabel fontWeight="500" fontSize="sm" color="gray.700">
                    Remarks (Optional)
                  </FormLabel>
                  <Textarea
                    value={form.remarks}
                    onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                    placeholder="Enter any additional remarks or notes about this calibration..."
                    size="sm"
                    bg="white"
                    borderColor={borderColor}
                    _hover={{ borderColor: primaryColor }}
                    _focus={{ borderColor: primaryColor, boxShadow: `0 0 0 1px ${rsPrimaryColor}` }}
                    rows={4}
                  />
                </FormControl>
              </Box>

              {/* Validation Alert */}
              {Object.keys(errors).length > 0 && (
                <Alert status="warning" borderRadius="md">
                  <AlertIcon />
                  <Box>
                    <Text fontWeight="500">Please fix the following errors:</Text>
                    <Text fontSize="sm" mt={1}>
                      {Object.values(errors).join(', ')}
                    </Text>
                  </Box>
                </Alert>
              )}

              {/* Action Buttons */}
              <Flex justify="space-between" pt={2}>
                <Button
                  variant="outline"
                  onClick={resetForm}
                  isDisabled={submitting || loading}
                  leftIcon={<FiXCircle />}
                >
                  Clear Form
                </Button>

                <Button
                  colorScheme="blue"
                  onClick={handleSubmit}
                  isLoading={submitting}
                  loadingText="Saving..."
                  leftIcon={<FiSave />}
                  size="lg"
                  px={8}
                  isDisabled={loading}
                >
                  Save Calibration Record
                </Button>
              </Flex>
            </Stack>
          </CardBody>
        </Card>
      </VStack>
    </Box>
  );
};

export default CalibrationEntry;