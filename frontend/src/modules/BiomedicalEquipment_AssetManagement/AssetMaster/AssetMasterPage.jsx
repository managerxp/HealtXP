import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  Box, Button, Heading, VStack, FormControl, FormLabel, Input,
  Textarea, Text, useToast, Container, Flex, Badge, Card, CardBody,
  CardHeader, Grid, Tabs, TabList, TabPanels, Tab, TabPanel,
  Progress, Alert, AlertIcon, Spinner, Center, Icon, Tooltip,
  NumberInput, NumberInputField, NumberInputStepper,
  NumberIncrementStepper, NumberDecrementStepper,
  HStack, Divider, SimpleGrid, IconButton, Stack,
  useColorModeValue, Breadcrumb, BreadcrumbItem, BreadcrumbLink,
  AlertDescription, Stat, StatLabel, StatNumber, StatHelpText,
  Accordion, AccordionItem, AccordionButton, AccordionPanel,
  AccordionIcon, Wrap, WrapItem, Avatar, Tag, TagLabel,
  TagLeftIcon, TagRightIcon, Step, StepIndicator,
  StepStatus, StepIcon, StepNumber, StepTitle, StepDescription,
  Stepper, StepSeparator
} from "@chakra-ui/react";

import ReactSelect from "react-select";
import {
  FiSave, FiRefreshCw, FiAlertCircle, FiCheckCircle, FiInfo,
  FiTool, FiShoppingCart, FiShield, FiPackage, FiCalendar,
  FiDollarSign, FiHash, FiChevronRight, FiArrowLeft, FiTruck,
  FiBriefcase, FiFileText, FiTag, FiCpu, FiHardDrive,
  FiMonitor, FiServer, FiDatabase, FiCloud, FiWifi,
  FiBattery, FiPower, FiSettings, FiUser, FiHome,
  FiMapPin, FiBarChart2, FiTrendingUp, FiClock,
  FiShield as FiShieldIcon, FiLayers
} from "react-icons/fi";

import {
  itemMasterAPI,
  vendormasterAPI,
  assetCategoryAPI,
  assetMasterAPI,
  itemsSubcategoryMasterAPI
} from "../../../utils/api";

/* ------------------ Reusable Components ------------------ */

const InputField = React.memo(({ label, children, isRequired = false, icon, tooltip, helperText }) => {
  const borderColor = useColorModeValue("gray.200", "gray.600");
  const bgColor = useColorModeValue("white", "gray.800");

  return (
    <FormControl isRequired={isRequired}>
      <Flex align="center" mb={2}>
        {icon && <Icon as={icon} mr={2} color="blue.500" size="sm" />}
        <FormLabel mb={0} fontSize="sm" fontWeight="600" color="gray.700">
          {label} {isRequired && <Text as="span" color="red.500">*</Text>}
        </FormLabel>
        {tooltip && (
          <Tooltip label={tooltip} placement="top-start" hasArrow>
            <Box ml={1} cursor="help">
              <FiInfo size={14} color="#718096" />
            </Box>
          </Tooltip>
        )}
      </Flex>
      <Box
        bg={bgColor}
        border="1px solid"
        borderColor={borderColor}
        borderRadius="lg"
        p={2}
        _hover={{ borderColor: "blue.300" }}
        _focusWithin={{ borderColor: "blue.500", boxShadow: "0 0 0 1px #3182ce" }}
      >
        {children}
      </Box>
      {helperText && (
        <Text fontSize="xs" color="gray.500" mt={1}>
          {helperText}
        </Text>
      )}
    </FormControl>
  );
});

const SectionCard = React.memo(({ title, subtitle, icon, children, badge }) => {
  const headerBg = useColorModeValue("blue.50", "blue.900");
  const borderColor = useColorModeValue("blue.200", "blue.700");

  return (
    <Card
      border="1px solid"
      borderColor={borderColor}
      borderRadius="xl"
      boxShadow="sm"
      overflow="hidden"
      transition="all 0.2s"
      _hover={{ transform: "translateY(-2px)", boxShadow: "lg" }}
    >
      <CardHeader bg={headerBg} py={4}>
        <Flex align="center" justify="space-between">
          <Flex align="center">
            <Icon as={icon} mr={3} color="blue.500" size="20px" />
            <Box>
              <Heading size="md" color="gray.800">{title}</Heading>
              {subtitle && (
                <Text fontSize="sm" color="gray.600" mt={1}>
                  {subtitle}
                </Text>
              )}
            </Box>
          </Flex>
          {badge && (
            <Badge colorScheme="blue" variant="subtle" px={3} py={1} borderRadius="full">
              {badge}
            </Badge>
          )}
        </Flex>
      </CardHeader>
      <CardBody p={6}>
        <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
          {children}
        </SimpleGrid>
      </CardBody>
    </Card>
  );
});

const StatusBadge = ({ status, label }) => {
  const colorSchemes = {
    required: "red",
    optional: "gray",
    completed: "green",
    pending: "orange",
    success: "green",
    warning: "orange",
    error: "red",
    info: "blue"
  };

  return (
    <Badge
      colorScheme={colorSchemes[status] || "gray"}
      variant="subtle"
      px={3}
      py={1}
      borderRadius="full"
      fontSize="xs"
      fontWeight="600"
    >
      {label}
    </Badge>
  );
};

const StepperProgress = ({ steps, activeStep }) => {
  return (
    <Stepper index={activeStep} size="sm" colorScheme="blue" mb={8}>
      {steps.map((step, index) => (
        <Step key={index}>
          <StepIndicator>
            <StepStatus
              complete={<StepIcon />}
              incomplete={<StepNumber />}
              active={<StepNumber />}
            />
          </StepIndicator>
          <Box flexShrink="0">
            <StepTitle fontSize="sm">{step.title}</StepTitle>
            <StepDescription fontSize="xs">{step.description}</StepDescription>
          </Box>
          <StepSeparator />
        </Step>
      ))}
    </Stepper>
  );
};

const AssetMasterPage = () => {
  const toast = useToast();
  const bgColor = useColorModeValue("gray.50", "gray.900");
  const cardBg = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.200", "gray.600");
  const selectSingleValueColor = useColorModeValue("gray.800", "white");
  const isMounted = useRef(true);

  const [categories, setCategories] = useState([]);
  const [subCategories, setSubCategories] = useState([]);
  const [assetItems, setAssetItems] = useState([]);
  const [vendors, setVendors] = useState([]);

  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState(0);

  const [formData, setFormData] = useState({
    asset_id: "",
    asset_item_id: "",
    asset_code: "",
    asset_name: "",
    category_id: "",
    subcategory_id: "",
    vendor_id: "",
    brand: "",
    model: "",
    serial_number: "",
    asset_description: "",
    purchase_date: "",
    installation_date: "",
    purchase_cost: "",
    invoice_number: "",
    purchase_order_number: "",
    warranty_start: "",
    warranty_end: "",
    amc_start: "",
    amc_end: "",
    cmc_start: "",
    cmc_end: "",
  });

  const steps = [
    { title: "Basic Info", description: "Core asset details" },
    { title: "Specifications", description: "Technical specs" },
    { title: "Purchase Details", description: "Financial info" },
    { title: "Warranty & AMC", description: "Support coverage" },
  ];

  const chakraSelectStyle = useMemo(() => ({
    control: (base, state) => ({
      ...base,
      minHeight: "42px",
      borderRadius: "8px",
      borderColor: state.isFocused ? "#3182ce" : "#E5E5E5",
      boxShadow: state.isFocused ? "0 0 0 1px #3182ce" : "none",
      backgroundColor: cardBg,
      "&:hover": {
        borderColor: "#3182ce"
      }
    }),
    menu: (base) => ({
      ...base,
      backgroundColor: cardBg,
      border: `1px solid ${borderColor}`,
      borderRadius: "8px",
      boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.1)",
      zIndex: 9999
    }),
    option: (base, state) => ({
      ...base,
      backgroundColor: state.isSelected ? "#3182ce" : state.isFocused ? "#ebf8ff" : "transparent",
      color: state.isSelected ? "white" : "inherit",
      "&:active": {
        backgroundColor: "#3182ce"
      }
    }),
    singleValue: (base) => ({
      ...base,
      color: selectSingleValueColor,
    }),
    menuPortal: (base) => ({ ...base, zIndex: 9999 }),
  }), [cardBg, borderColor, selectSingleValueColor]);

  useEffect(() => {
    isMounted.current = true;
    loadInitialData();
    return () => { isMounted.current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!formData.category_id) {
      setSubCategories([]);
      setAssetItems([]);
      setFormData(p => ({ ...p, subcategory_id: "", asset_item_id: "", asset_id: "", asset_name: "" }));
      return;
    }

    const fetchSubCats = async () => {
      try {
        const res = await itemsSubcategoryMasterAPI.getSubCategoriesByCategory(formData.category_id);
        if (!isMounted.current) return;
        setSubCategories(res.data?.data || []);
      } catch {
        // ignore
      }
    };

    fetchSubCats();
  }, [formData.category_id]);

  useEffect(() => {
    if (!formData.category_id || !formData.subcategory_id) {
      setAssetItems([]);
      setFormData(p => ({ ...p, asset_item_id: "", asset_id: "", asset_name: "" }));
      return;
    }

    const fetchAssetItems = async () => {
      try {
        const res = await itemMasterAPI.getasset_Items_by_cateroryandsubcategory(
          formData.category_id,
          formData.subcategory_id
        );
        if (!isMounted.current) return;
        setAssetItems(res.data?.data || []);
      } catch {
        // ignore
      }
    };

    fetchAssetItems();
  }, [formData.category_id, formData.subcategory_id]);



  const loadInitialData = async () => {
    setIsLoading(true);
    try {
      const [catRes, vendorRes] = await Promise.all([
        itemsSubcategoryMasterAPI.getAllCategories(),
        vendormasterAPI.getActiveVendors(),
      ]);
      if (!isMounted.current) return;
      setCategories(catRes.data?.data || []);
      setVendors(Array.isArray(vendorRes?.data) ? vendorRes.data : []);
    } catch {
      if (!isMounted.current) return;
      showError("Failed to load initial data. Please refresh the page.");
    } finally {
      if (isMounted.current) setIsLoading(false);
    }
  };

  const showError = (msg) =>
    toast({
      title: "Validation Error",
      description: msg,
      status: "error",
      duration: 5000,
      position: "top-right",
      isClosable: true,
    });

  const showSuccess = (msg) =>
    toast({
      title: "Success",
      description: msg,
      status: "success",
      duration: 3000,
      position: "top-right",
      isClosable: true,
    });

  const validateDateRanges = () => {
    const errors = [];

    // Check installation is not before purchase
    if (formData.purchase_date && formData.installation_date) {
      if (new Date(formData.installation_date) < new Date(formData.purchase_date)) {
        errors.push("Installation date cannot be before purchase date");
      }
    }

    // Check if warranty start is before end
    if (formData.warranty_start && formData.warranty_end) {
      if (new Date(formData.warranty_start) > new Date(formData.warranty_end)) {
        errors.push("Warranty start date must be before end date");
      }
    }

    // Check if AMC start is before end
    if (formData.amc_start && formData.amc_end) {
      if (new Date(formData.amc_start) > new Date(formData.amc_end)) {
        errors.push("AMC start date must be before end date");
      }
    }

    // Check if CMC start is before end
    if (formData.cmc_start && formData.cmc_end) {
      if (new Date(formData.cmc_start) > new Date(formData.cmc_end)) {
        errors.push("CMC start date must be before end date");
      }
    }

    return errors;
  };

  const handleSave = async () => {
    setIsSubmitting(true);

    // Validation
    const requiredFields = [
      { key: "asset_code", label: "Asset Code" },
      { key: "category_id", label: "Category" },
      { key: "asset_id", label: "Asset Name" },
      { key: "vendor_id", label: "Vendor" },
      { key: "model", label: "Model" },
      { key: "serial_number", label: "Serial Number" },
    ];

    const missingField = requiredFields.find(field => {
      const value = formData[field.key];
      return !value || (typeof value === "string" && !value.trim());
    });

    if (missingField) {
      showError(`${missingField.label} is required`);
      setIsSubmitting(false);
      return;
    }

    // Validate date ranges
    const dateErrors = validateDateRanges();
    if (dateErrors.length > 0) {
      showError(dateErrors.join(", "));
      setIsSubmitting(false);
      return;
    }

    const payload = {
      ...formData,
    };

    try {
      await assetMasterAPI.add(payload);
      showSuccess("Asset created successfully");
      resetForm();
    } catch (error) {
      showError(error.response?.data?.error || "Failed to save asset");
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({
      asset_id: "",
      asset_item_id: "",
      asset_code: "",
      asset_name: "",
      category_id: "",
      subcategory_id: "",
      vendor_id: "",
      brand: "",
      model: "",
      serial_number: "",
      asset_description: "",
      purchase_date: "",
      installation_date: "",
      purchase_cost: "",
      invoice_number: "",
      purchase_order_number: "",
      warranty_start: "",
      warranty_end: "",
      amc_start: "",
      amc_end: "",
      cmc_start: "",
      cmc_end: "",
    });
    setActiveTab(0);
  };

  const handleNextTab = () => {
    if (activeTab < steps.length - 1) {
      setActiveTab(activeTab + 1);
    }
  };

  const handlePrevTab = () => {
    if (activeTab > 0) {
      setActiveTab(activeTab - 1);
    }
  };

  if (isLoading) {
    return (
      <Center h="100vh">
        <VStack spacing={4}>
          <Spinner size="xl" color="blue.500" thickness="4px" />
          <Text color="gray.600">Loading asset data...</Text>
        </VStack>
      </Center>
    );
  }

  return (
    <Box bg={bgColor} minH="100vh" py={8}>
      <Container maxW="container.xl">
        {/* Header */}
        <Box mb={8}>
          <Flex justify="space-between" align="center" mb={4}>
            <Box>
              <Breadcrumb separator={<FiChevronRight color="gray.500" />} mb={3}>
                <BreadcrumbItem>
                  <BreadcrumbLink href="/assets">Assets</BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbItem isCurrentPage>
                  <BreadcrumbLink>New Registration</BreadcrumbLink>
                </BreadcrumbItem>
              </Breadcrumb>
              <Heading size="xl" color="gray.800">New Asset Registration</Heading>
              <Text color="gray.600" mt={2}>
                Register a new asset with comprehensive details
              </Text>
            </Box>
            <HStack>
              <Button
                variant="outline"
                leftIcon={<FiRefreshCw />}
                onClick={loadInitialData}
                isLoading={isLoading}
              >
                Refresh Data
              </Button>
              <Button
                colorScheme="blue"
                leftIcon={<FiSave />}
                onClick={handleSave}
                isLoading={isSubmitting}
                loadingText="Saving..."
                size="lg"
              >
                Save Asset
              </Button>
            </HStack>
          </Flex>

          {/* Progress Steps */}
          <StepperProgress steps={steps} activeStep={activeTab} />
        </Box>

        <Grid templateColumns={{ base: "1fr", lg: "3fr 1fr" }} gap={8}>
          {/* Main Form */}
          <Box>
            <Card bg={cardBg} border="1px solid" borderColor={borderColor} borderRadius="xl" boxShadow="sm">
              <CardBody p={0}>
                <Tabs
                  index={activeTab}
                  onChange={setActiveTab}
                  variant="unstyled"
                  isLazy
                >
                  <TabList
                    bg="blue.50"
                    p={4}
                    borderBottom="1px solid"
                    borderColor={borderColor}
                  >
                    {steps.map((step, index) => (
                      <Tab
                        key={index}
                        _selected={{
                          color: "blue.600",
                          bg: "white",
                          boxShadow: "sm",
                          borderRadius: "md",
                          border: "1px solid",
                          borderColor: "blue.200"
                        }}
                        py={3}
                        px={4}
                        mr={2}
                        borderRadius="md"
                        fontWeight="600"
                      >
                        <Flex align="center">
                          <Box mr={2} fontSize="sm" fontWeight="bold" color="blue.500">
                            {index + 1}
                          </Box>
                          {step.title}
                        </Flex>
                      </Tab>
                    ))}
                  </TabList>

                  <TabPanels>
                    {/* BASIC INFO */}
                    <TabPanel p={8}>
                      <SectionCard
                        title="Asset Information"
                        subtitle="Core identification details"
                        icon={FiPackage}
                        badge="Required"
                      >
                        <InputField
                          label="Category"
                          isRequired
                          icon={FiLayers}
                          helperText="Select the asset category"
                        >
                          <ReactSelect
                            styles={chakraSelectStyle}
                            options={categories.map(c => ({
                              value: c.category_id,
                              label: c.category_name
                            }))}

                            value={
                              categories.find(c => c.category_id === formData.category_id)
                                ? {
                                  value: formData.category_id,
                                  label: categories.find(c => c.category_id === formData.category_id)?.category_name
                                }
                                : null
                            }

                            onChange={s =>
                              setFormData(p => ({
                                ...p,
                                category_id: s?.value ?? "",
                                subcategory_id: "",
                                asset_item_id: "",
                                asset_id: "",
                                asset_name: "",
                              }))
                            }

                            placeholder="Select category..."
                            menuPortalTarget={document.body}
                          />
                        </InputField>
                        <InputField
                          label="Sub-Category"
                          isRequired
                          icon={FiLayers}
                          helperText="Select the asset sub-category"
                        >
                          <ReactSelect
                            styles={chakraSelectStyle}
                            options={subCategories.map(sc => ({
                              value: sc.subcategory_id,
                              label: sc.subcategory_name
                            }))}

                            value={
                              subCategories.find(sc => sc.subcategory_id === formData.subcategory_id)
                                ? {
                                  value: formData.subcategory_id,
                                  label: subCategories.find(sc => sc.subcategory_id === formData.subcategory_id)?.subcategory_name
                                }
                                : null
                            }

                            onChange={s =>
                              setFormData(p => ({
                                ...p,
                                subcategory_id: s?.value ?? "",
                                asset_item_id: "",
                                asset_id: "",
                                asset_name: "",
                              }))
                            }
                            placeholder="Select sub-category..."
                            menuPortalTarget={document.body}
                          />
                        </InputField>


                        <InputField
                          label="Asset Name"
                          isRequired
                          icon={FiBriefcase}
                          helperText="Choose from existing asset types"
                        >
                          <ReactSelect
                            styles={chakraSelectStyle}
                            options={assetItems.map(i => ({
                              value: i.item_id,
                              label: i.item_name
                            }))}
                            value={assetItems.find(i => i.item_id === formData.asset_id)
                              ? {
                                value: formData.asset_id,
                                label: assetItems.find(i => i.item_id === formData.asset_id)?.item_name
                              }
                              : null}

                            onChange={s =>
                              setFormData(p => ({
                                ...p,
                                asset_item_id: s?.value,
                                asset_id: s?.value,
                                asset_name: s?.label
                              }))
                            }
                            placeholder="Search asset..."
                            menuPortalTarget={document.body}
                          />
                        </InputField>

                        <InputField
                          label="Asset Code"
                          isRequired
                          icon={FiHash}
                          helperText="Unique identifier for the asset"
                        >
                          <Input
                            value={formData.asset_code}
                            onChange={e => setFormData(p => ({ ...p, asset_code: e.target.value }))}
                            placeholder="e.g., AST-2024-001"
                            border="none"
                            _focus={{ boxShadow: "none" }}
                          />
                        </InputField>

                        <InputField
                          label="Vendor"
                          isRequired
                          icon={FiTruck}
                          helperText="Asset supplier or vendor"
                        >
                          <ReactSelect
                            styles={chakraSelectStyle}
                            options={vendors.map(v => ({
                              value: v.vendor_id,
                              label: v.vendor_name
                            }))}
                            value={vendors.find(v => v.vendor_id === formData.vendor_id)
                              ? {
                                value: formData.vendor_id,
                                label: vendors.find(v => v.vendor_id === formData.vendor_id)?.vendor_name
                              }
                              : null}
                            onChange={s => setFormData(p => ({ ...p, vendor_id: s?.value }))}
                            placeholder="Select vendor..."
                            menuPortalTarget={document.body}
                          />
                        </InputField>
                      </SectionCard>
                    </TabPanel>

                    {/* SPECIFICATIONS */}
                    <TabPanel p={8}>
                      <VStack spacing={8}>
                        <SectionCard
                          title="Technical Specifications"
                          subtitle="Hardware and model details"
                          icon={FiCpu}
                          badge="Required"
                        >
                          <InputField
                            label="Brand"
                            icon={FiTag}
                            helperText="Manufacturer brand name"
                          >
                            <Input
                              value={formData.brand}
                              onChange={e => setFormData(p => ({ ...p, brand: e.target.value }))}
                              placeholder="e.g., Dell, HP, Lenovo"
                              border="none"
                              _focus={{ boxShadow: "none" }}
                            />
                          </InputField>

                          <InputField
                            label="Model"
                            isRequired
                            icon={FiSettings}
                            helperText="Specific model number"
                          >
                            <Input
                              value={formData.model}
                              onChange={e => setFormData(p => ({ ...p, model: e.target.value }))}
                              placeholder="e.g., OptiPlex 7090"
                              border="none"
                              _focus={{ boxShadow: "none" }}
                            />
                          </InputField>

                          <InputField
                            label="Serial Number"
                            isRequired
                            icon={FiHash}
                            helperText="Unique serial identifier"
                          >
                            <Input
                              value={formData.serial_number}
                              onChange={e => setFormData(p => ({ ...p, serial_number: e.target.value }))}
                              placeholder="Enter serial number"
                              border="none"
                              _focus={{ boxShadow: "none" }}
                            />
                          </InputField>

                          <InputField
                            label="Description"
                            icon={FiFileText}
                            helperText="Additional notes or specifications"
                          >
                            <Textarea
                              value={formData.asset_description}
                              onChange={e => setFormData(p => ({ ...p, asset_description: e.target.value }))}
                              placeholder="Describe the asset features and specifications..."
                              border="none"
                              resize="vertical"
                              minH="120px"
                              _focus={{ boxShadow: "none" }}
                            />
                          </InputField>
                        </SectionCard>
                      </VStack>
                    </TabPanel>

                    {/* PURCHASE DETAILS */}
                    <TabPanel p={8}>
                      <SectionCard
                        title="Purchase Information"
                        subtitle="Financial and procurement details"
                        icon={FiShoppingCart}
                        badge="Optional"
                      >
                        <InputField
                          label="Purchase Date"
                          icon={FiCalendar}
                        >
                          <Input
                            type="date"
                            value={formData.purchase_date}
                            onChange={e => setFormData(p => ({ ...p, purchase_date: e.target.value }))}
                            border="none"
                            _focus={{ boxShadow: "none" }}
                          />
                        </InputField>

                        <InputField
                          label="Installation Date"
                          icon={FiCalendar}
                        >
                          <Input
                            type="date"
                            value={formData.installation_date}
                            onChange={e => setFormData(p => ({ ...p, installation_date: e.target.value }))}
                            border="none"
                            _focus={{ boxShadow: "none" }}
                          />
                        </InputField>

                        <InputField
                          label="Purchase Cost"
                          icon={FiDollarSign}
                        >
                          <NumberInput
                            value={formData.purchase_cost}
                            onChange={v => setFormData(p => ({ ...p, purchase_cost: v }))}
                            min={0}
                          >
                            <NumberInputField border="none" _focus={{ boxShadow: "none" }} />
                          </NumberInput>
                        </InputField>

                        <InputField
                          label="Invoice Number"
                          icon={FiFileText}
                        >
                          <Input
                            value={formData.invoice_number}
                            onChange={e => setFormData(p => ({ ...p, invoice_number: e.target.value }))}
                            border="none"
                            _focus={{ boxShadow: "none" }}
                          />
                        </InputField>

                        <InputField
                          label="Purchase Order Number"
                          icon={FiFileText}
                        >
                          <Input
                            value={formData.purchase_order_number}
                            onChange={e => setFormData(p => ({ ...p, purchase_order_number: e.target.value }))}
                            border="none"
                            _focus={{ boxShadow: "none" }}
                          />
                        </InputField>
                      </SectionCard>
                    </TabPanel>

                    {/* WARRANTY & AMC & CMC */}
                    <TabPanel p={8}>
                      <VStack spacing={8}>
                        <SectionCard
                          title="Warranty Details"
                          subtitle="Manufacturer warranty period"
                          icon={FiShieldIcon}
                          badge="Optional"
                        >
                          <InputField
                            label="Warranty Start"
                            icon={FiCalendar}
                          >
                            <Input
                              type="date"
                              value={formData.warranty_start}
                              onChange={e => setFormData(p => ({ ...p, warranty_start: e.target.value }))}
                              border="none"
                              _focus={{ boxShadow: "none" }}
                            />
                          </InputField>

                          <InputField
                            label="Warranty End"
                            icon={FiCalendar}
                          >
                            <Input
                              type="date"
                              value={formData.warranty_end}
                              onChange={e => setFormData(p => ({ ...p, warranty_end: e.target.value }))}
                              border="none"
                              _focus={{ boxShadow: "none" }}
                            />
                          </InputField>
                        </SectionCard>

                        <SectionCard
                          title="AMC Details"
                          subtitle="Annual Maintenance Contract"
                          icon={FiBriefcase}
                          badge="Optional"
                        >
                          <InputField
                            label="AMC Start"
                            icon={FiCalendar}
                          >
                            <Input
                              type="date"
                              value={formData.amc_start}
                              onChange={e => setFormData(p => ({ ...p, amc_start: e.target.value }))}
                              border="none"
                              _focus={{ boxShadow: "none" }}
                            />
                          </InputField>

                          <InputField
                            label="AMC End"
                            icon={FiCalendar}
                          >
                            <Input
                              type="date"
                              value={formData.amc_end}
                              onChange={e => setFormData(p => ({ ...p, amc_end: e.target.value }))}
                              border="none"
                              _focus={{ boxShadow: "none" }}
                            />
                          </InputField>
                        </SectionCard>

                        <SectionCard
                          title="CMC Details"
                          subtitle="Comprehensive Maintenance Contract"
                          icon={FiTool}
                          badge="Optional"
                        >
                          <InputField
                            label="CMC Start"
                            icon={FiCalendar}
                          >
                            <Input
                              type="date"
                              value={formData.cmc_start}
                              onChange={e => setFormData(p => ({ ...p, cmc_start: e.target.value }))}
                              border="none"
                              _focus={{ boxShadow: "none" }}
                            />
                          </InputField>

                          <InputField
                            label="CMC End"
                            icon={FiCalendar}
                          >
                            <Input
                              type="date"
                              value={formData.cmc_end}
                              onChange={e => setFormData(p => ({ ...p, cmc_end: e.target.value }))}
                              border="none"
                              _focus={{ boxShadow: "none" }}
                            />
                          </InputField>
                        </SectionCard>
                      </VStack>
                    </TabPanel>
                  </TabPanels>
                </Tabs>
              </CardBody>
            </Card>

            {/* Navigation Buttons */}
            <Flex justify="space-between" mt={6}>
              <Button
                variant="outline"
                leftIcon={<FiArrowLeft />}
                onClick={handlePrevTab}
                isDisabled={activeTab === 0}
                size="lg"
              >
                Previous
              </Button>

              <HStack>
                <Button
                  variant="ghost"
                  onClick={resetForm}
                  leftIcon={<FiRefreshCw />}
                  size="lg"
                >
                  Clear All
                </Button>

                {activeTab < steps.length - 1 ? (
                  <Button
                    colorScheme="blue"
                    rightIcon={<FiChevronRight />}
                    onClick={handleNextTab}
                    size="lg"
                  >
                    Next Step
                  </Button>
                ) : (
                  <Button
                    colorScheme="green"
                    leftIcon={<FiSave />}
                    onClick={handleSave}
                    isLoading={isSubmitting}
                    loadingText="Saving..."
                    size="lg"
                  >
                    Complete Registration
                  </Button>
                )}
              </HStack>
            </Flex>
          </Box>

          {/* Sidebar Summary */}
          <Box>
            <Card bg={cardBg} border="1px solid" borderColor={borderColor} borderRadius="xl" boxShadow="sm" position="sticky" top="24">
              <CardHeader bg="blue.50" borderBottom="1px solid" borderColor={borderColor}>
                <Heading size="md">Summary</Heading>
              </CardHeader>
              <CardBody>
                <VStack align="stretch" spacing={4}>
                  <Box>
                    <Text fontSize="sm" color="gray.600" mb={2}>Completion Progress</Text>
                    <Progress
                      value={(activeTab + 1) * 25}
                      colorScheme="blue"
                      size="sm"
                      borderRadius="full"
                    />
                    <Text fontSize="xs" color="gray.500" mt={2}>
                      Step {activeTab + 1} of {steps.length}
                    </Text>
                  </Box>

                  <Divider />

                  <Box>
                    <Text fontSize="sm" color="gray.600" mb={3}>Required Fields</Text>
                    {[
                      { label: "Asset Code", value: formData.asset_code, required: true },
                      { label: "Category", value: formData.category_id, required: true },
                      { label: "Asset Name", value: formData.asset_id, required: true },
                      { label: "Vendor", value: formData.vendor_id, required: true },
                      { label: "Model", value: formData.model, required: true },
                      { label: "Serial Number", value: formData.serial_number, required: true },
                    ].map((field, index) => (
                      <Flex key={index} justify="space-between" mb={2}>
                        <Text fontSize="sm">{field.label}</Text>
                        <StatusBadge
                          status={field.value ? "completed" : "required"}
                          label={field.value ? "✓" : "Required"}
                        />
                      </Flex>
                    ))}
                  </Box>

                  <Divider />

                  <Box>
                    <Text fontSize="sm" color="gray.600" mb={2}>Optional Fields</Text>
                    {[
                      { label: "Purchase Date", value: formData.purchase_date },
                      { label: "Installation Date", value: formData.installation_date },
                      { label: "Warranty", value: formData.warranty_start || formData.warranty_end },
                      { label: "AMC", value: formData.amc_start || formData.amc_end },
                      { label: "CMC", value: formData.cmc_start || formData.cmc_end },
                    ].map((field, index) => (
                      <Flex key={index} justify="space-between" mb={2}>
                        <Text fontSize="sm">{field.label}</Text>
                        <StatusBadge
                          status={field.value ? "completed" : "optional"}
                          label={field.value ? "✓" : "Optional"}
                        />
                      </Flex>
                    ))}
                  </Box>

                  <Divider />

                  <Box>
                    <Text fontSize="sm" color="gray.600" mb={2}>Quick Actions</Text>
                    <VStack spacing={2}>
                      <Button
                        size="sm"
                        variant="outline"
                        width="full"
                        justifyContent="flex-start"
                        leftIcon={<FiInfo />}
                        onClick={() => setActiveTab(0)}
                      >
                        View Basic Info
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        width="full"
                        justifyContent="flex-start"
                        leftIcon={<FiTool />}
                        onClick={() => setActiveTab(1)}
                      >
                        Check Specifications
                      </Button>
                    </VStack>
                  </Box>
                </VStack>
              </CardBody>
            </Card>

            {/* Help Card */}
            <Card bg="blue.50" border="1px solid" borderColor="blue.200" borderRadius="xl" mt={6}>
              <CardBody>
                <Flex align="start">
                  <Icon as={FiInfo} color="blue.500" mr={3} mt={1} />
                  <Box>
                    <Text fontSize="sm" fontWeight="600" color="blue.700">Need Help?</Text>
                    <Text fontSize="xs" color="blue.600" mt={1}>
                      Ensure all required fields (marked with *) are filled before saving.
                      Contact IT support for asset classification assistance.
                    </Text>
                  </Box>
                </Flex>
              </CardBody>
            </Card>
          </Box>
        </Grid>
      </Container>
    </Box>
  );
};

export default AssetMasterPage;