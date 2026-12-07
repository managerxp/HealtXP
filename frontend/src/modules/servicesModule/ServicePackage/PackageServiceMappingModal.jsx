// PackageServiceMappingModal.jsx
import React, { useState, useEffect } from "react";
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
  Select,
  Switch,
  VStack,
  HStack,
  Box,
  Text,
  Badge,
  Tag,
  TagLabel,
  TagCloseButton,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  useToast,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
  Flex,
  Heading,
  Divider,
  IconButton,
  Tooltip,
  Alert,
  AlertIcon,
} from "@chakra-ui/react";
import { AddIcon, DeleteIcon } from "@chakra-ui/icons";
import { FaBox, FaRupeeSign } from "react-icons/fa";
import axios from "axios";
import OverlaySpinner from "../../../components/ui/OverlaySpinner/OverlaySpinner";

const PackageServiceMappingModal = ({
  isOpen,
  onClose,
  packageData = null,
  onSave,
  setSelectedPackage,
}) => {
  const toast = useToast();
  const [selectedServiceId, setSelectedServiceId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [priceOverride, setPriceOverride] = useState("");
  const [isMandatory, setIsMandatory] = useState(true);
  const [mappedServices, setMappedServices] = useState([]);
  const [services, setServices] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loading, setLoading] = useState(false);

  // Initialize with existing mappings if provided
  useEffect(() => {
    if (isOpen && packageData && packageData.mappedServices) {
      setMappedServices(packageData.mappedServices);
    } else {
      setMappedServices([]);
    }
    // Reset form
    setSelectedServiceId("");
    setQuantity(1);
    setPriceOverride("");
    setIsMandatory(true);
  }, [isOpen, packageData]);

  //getAll services with rate
  const getServiceCharges = async () => {
    setLoading(true);
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/services/charge`
      );
      const formattedServices = response.data.map((s) => ({
        charge_id: s.charge_id,
        service_id: s.service_id,
        service_code: s.service_code,
        service_name: s.service_name,
        base_price: s.rate,
        patient_type: s.patient_type,
      }));
      setServices(formattedServices);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    getServiceCharges();
  }, []);

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 2,
    }).format(amount);
  };

  // Get selected service details
  const getSelectedService = () => {
    return services.find(
      (service) => service.service_id === parseInt(selectedServiceId)
    );
  };

  // Add service to mapping
  const handleAddService = () => {
    if (!selectedServiceId) {
      toast({
        title: "Please select a service",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    const service = getSelectedService();
    if (!service) return;

    // Check if service already mapped
    const alreadyMapped = mappedServices.find(
      (item) => item.service_id === parseInt(selectedServiceId)
    );
    if (alreadyMapped) {
      toast({
        title: "Service already mapped",
        description: "This service is already added to the package",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    const newMapping = {
      service_id: parseInt(selectedServiceId),
      service_code: service.service_code,
      service_name: service.service_name,
      base_price: parseFloat(service.base_price),
      quantity: parseInt(quantity),
      price_override: priceOverride ? parseFloat(priceOverride) : null,
      is_mandatory: isMandatory,
      patient_type: service.patient_type,
      isNewMap: true,
    };

    setMappedServices([...mappedServices, newMapping]);

    // Reset form
    setSelectedServiceId("");
    setQuantity(1);
    setPriceOverride("");
    setIsMandatory(true);
  };

  // Remove service from mapping
  const handleRemoveService = (serviceId) => {
    setMappedServices(
      mappedServices.filter((item) => item.service_id !== serviceId)
    );
  };

  // Update mapping details
  const handleUpdateMapping = (serviceId, field, value) => {
    setMappedServices(
      mappedServices.map((item) => {
        if (item.service_id === serviceId) {
          return { ...item, [field]: value };
        }
        return item;
      })
    );
  };

  // Calculate totals
  const calculateTotals = () => {
    let totalBaseValue = 0;
    let totalPackageValue = 0;
    let discountAmount = 0;

    mappedServices.forEach((item) => {
      const baseValue = item.base_price * item.quantity;
      const packageValue =
        (item.price_override || item.base_price) * item.quantity;

      totalBaseValue += baseValue;
      totalPackageValue += packageValue;

      if (item.price_override && item.price_override !== item.base_price) {
        discountAmount +=
          (item.base_price - item.price_override) * item.quantity;
      }
    });

    const discountPercentage =
      totalBaseValue > 0 ? (discountAmount / totalBaseValue) * 100 : 0;

    return {
      totalBaseValue,
      totalPackageValue,
      discountAmount,
      discountPercentage,
    };
  };

  const totals = calculateTotals();

  const handleSubmit = async () => {
    if (mappedServices.length === 0) {
      toast({
        title: "No services mapped",
        description: "Please add at least one service to the package",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const mappingData = {
        package_id: packageData?.package_id,
        package_code: packageData?.package_code,
        package_name: packageData?.package_name,
        services: mappedServices
          .filter((s) => s.isNewMap)
          .map((item) => ({
            service_id: item.service_id,
            quantity: item.quantity,
            price_override: item.price_override,
            is_mandatory: item.is_mandatory,
            patient_type: item.patient_type,
          })),
        totals: totals,
      };

      // console.log(mappingData);

      const response = await onSave(mappingData);
      toast({
        title: "Services mapped successfully",
        description: `${mappedServices.length} services added to package`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });
      if (response.data.success) {
        setSelectedPackage(null);
        onClose();
      }
    } catch (error) {
      toast({
        title: "Failed to map services",
        description: error.response.data.error,
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!packageData) return null;

  if (loading || isSubmitting) return <OverlaySpinner />;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="full"
      scrollBehavior="inside"
    >
      <ModalOverlay />
      <ModalContent maxH="90vh">
        <ModalHeader bg="blue.50" borderBottomWidth="1px">
          <Flex align="center" justify="space-between">
            <Box>
              <Heading size="lg">Map Services to Package</Heading>
              <Text color="gray.600" mt={1}>
                {packageData.package_code} - {packageData.package_name}
              </Text>
            </Box>
            <Badge colorScheme="blue" fontSize="sm" px={4} py={2} mt={0} mr={4}>
              Package ID: {packageData.package_id}
            </Badge>
          </Flex>
        </ModalHeader>
        <ModalCloseButton />

        <ModalBody py={6}>
          <Flex gap={6} direction={"column"}>
            {/* top - Add Services Form */}
            <Box>
              {/* Package Info Card */}
              <Box
                bg="blue.50"
                p={4}
                borderRadius="lg"
                mb={6}
                borderLeft="4px solid"
                borderLeftColor="blue.500"
              >
                {/* Package Info */}
                <HStack spacing={4}>
                  <Box p={2} bg="blue.100" borderRadius="lg">
                    <FaBox color="#3182CE" size={24} />
                  </Box>
                  <Box>
                    <Text fontWeight="bold" fontSize="lg">
                      {packageData.package_name}
                    </Text>
                    <Text fontSize="sm" color="gray.600">
                      {packageData.description}
                    </Text>
                    <HStack spacing={4} mt={2}>
                      <Text fontSize="sm">
                        <strong>Package Cost:</strong>{" "}
                        {formatCurrency(packageData.total_cost)}
                      </Text>
                      <Badge
                        colorScheme={packageData.is_active ? "green" : "red"}
                      >
                        {packageData.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </HStack>
                  </Box>
                </HStack>
              </Box>

              {/* Add Service Form */}
              <Box
                bg="white"
                p={6}
                borderRadius="lg"
                borderWidth="1px"
                borderColor="gray.200"
                mb={6}
              >
                <Heading size="md" mb={4}>
                  Add Service to Package
                </Heading>

                <VStack spacing={4}>
                  <FormControl>
                    <FormLabel>Select Service</FormLabel>
                    <Select
                      placeholder="Choose a service"
                      value={selectedServiceId}
                      onChange={(e) => setSelectedServiceId(e.target.value)}
                    >
                      {services
                        .filter(
                          (service) =>
                            !mappedServices.some(
                              (item) => item.service_id === service.service_id
                            )
                        )
                        .map((service) => (
                          <option
                            key={service.charge_id}
                            value={service.service_id}
                          >
                            {service.service_code} ({service.patient_type}) -{" "}
                            {service.service_name} (
                            {formatCurrency(service.base_price)})
                          </option>
                        ))}
                    </Select>
                  </FormControl>

                  <HStack width="100%" spacing={4}>
                    <FormControl>
                      <FormLabel>Quantity</FormLabel>
                      <NumberInput
                        min={1}
                        max={99}
                        value={quantity}
                        onChange={(value) => setQuantity(value)}
                      >
                        <NumberInputField />
                        <NumberInputStepper>
                          <NumberIncrementStepper />
                          <NumberDecrementStepper />
                        </NumberInputStepper>
                      </NumberInput>
                    </FormControl>

                    <FormControl mt={selectedServiceId ? "6" : "0"}>
                      <FormLabel>Price Override (Optional)</FormLabel>
                      <NumberInput
                        min={0}
                        precision={2}
                        step={0.01}
                        value={priceOverride}
                        onChange={(value) => setPriceOverride(value)}
                      >
                        <NumberInputField placeholder="Package price" />
                      </NumberInput>
                      {selectedServiceId && (
                        <Text fontSize="xs" color="gray.500" mt={1}>
                          Base Price:{" "}
                          {formatCurrency(
                            getSelectedService()?.base_price || 0
                          )}
                        </Text>
                      )}
                    </FormControl>
                  </HStack>

                  <FormControl display="flex" alignItems="center">
                    <FormLabel htmlFor="is_mandatory" mb="0">
                      Mandatory Service
                    </FormLabel>
                    <Switch
                      id="is_mandatory"
                      isChecked={isMandatory}
                      onChange={(e) => setIsMandatory(e.target.checked)}
                      colorScheme="green"
                    />
                  </FormControl>

                  <HStack width={"100%"} justify={"end"}>
                    <Button
                      leftIcon={<AddIcon />}
                      colorScheme="blue"
                      onClick={handleAddService}
                      size="md"
                    >
                      Add Service to Package
                    </Button>
                  </HStack>
                </VStack>
              </Box>

              {/* Current Services Preview */}
              {mappedServices.length > 0 && (
                <Box bg="gray.50" p={6} borderRadius="lg">
                  <Heading size="md" mb={4}>
                    Selected Services
                  </Heading>
                  <VStack spacing={3} align="stretch">
                    {mappedServices.map((service) => (
                      <Box
                        key={service.service_id}
                        bg="white"
                        p={4}
                        borderRadius="md"
                        borderWidth="1px"
                        borderColor="gray.200"
                      >
                        <Flex justify="space-between" align="center">
                          <Box>
                            <Flex align="center" gap={2} mb={2}>
                              <Badge colorScheme="blue">
                                {service.service_code}
                              </Badge>
                              <Badge
                                colorScheme={
                                  service.is_mandatory ? "green" : "orange"
                                }
                              >
                                {service.is_mandatory
                                  ? "Mandatory"
                                  : "Optional"}
                              </Badge>
                            </Flex>
                            <HStack>
                              <Text fontWeight="medium">
                                {service.service_name}
                              </Text>
                              <Badge colorScheme="blue">
                                {service.patient_type}
                              </Badge>
                            </HStack>
                            <HStack spacing={4} mt={2}>
                              <Text fontSize="sm">
                                Quantity: <strong>{service.quantity}</strong>
                              </Text>
                              <Text fontSize="sm">
                                Base Price: {formatCurrency(service.base_price)}
                              </Text>
                              <Text fontSize="sm">
                                Package Price:{" "}
                                {formatCurrency(
                                  service.price_override || service.base_price
                                )}
                              </Text>
                            </HStack>
                          </Box>
                          <Tooltip
                            isDisabled={service.isNewMap}
                            label="Cannot Remove Old Servies"
                            placement="top"
                            offset={[-40, 0]}
                            direction="ltr"
                          >
                            <IconButton
                              icon={<DeleteIcon />}
                              isDisabled={!service.isNewMap}
                              colorScheme="red"
                              variant="ghost"
                              onClick={() =>
                                handleRemoveService(service.service_id)
                              }
                              aria-label="Remove service"
                            />
                          </Tooltip>
                        </Flex>
                      </Box>
                    ))}
                  </VStack>
                </Box>
              )}
            </Box>

            {/* middle - Preview & Summary */}
            <Box>
              {/* Summary Card */}
              <Box
                bg="white"
                p={6}
                borderRadius="lg"
                borderWidth="1px"
                borderColor="gray.200"
                mb={6}
                position="sticky"
                top="0"
              >
                <Heading size="md" mb={4}>
                  Package Summary
                </Heading>

                <VStack spacing={4} align="stretch">
                  <Box>
                    <Text fontSize="sm" color="gray.600" mb={2}>
                      Services Added
                    </Text>
                    <HStack spacing={2} flexWrap="wrap">
                      {mappedServices.length > 0 ? (
                        mappedServices.map((service) => (
                          <Tag
                            key={service.service_id}
                            colorScheme="blue"
                            size="md"
                            mb={2}
                          >
                            <TagLabel>{service.service_code}</TagLabel>
                          </Tag>
                        ))
                      ) : (
                        <Text color="gray.500" fontStyle="italic">
                          No services added yet
                        </Text>
                      )}
                    </HStack>
                  </Box>

                  <Divider />

                  {/* Financial Summary */}
                  <Box>
                    <Text fontWeight="bold" mb={3}>
                      Financial Summary
                    </Text>
                    <VStack spacing={2} align="stretch">
                      <Flex justify="space-between">
                        <Text>Base Value (Individual):</Text>
                        <Text fontWeight="medium">
                          {formatCurrency(totals.totalBaseValue)}
                        </Text>
                      </Flex>
                      <Flex justify="space-between">
                        <Text>Package Value:</Text>
                        <Text fontWeight="medium" color="green.600">
                          {formatCurrency(totals.totalPackageValue)}
                        </Text>
                      </Flex>
                      {totals.discountAmount > 0 && (
                        <Flex justify="space-between">
                          <Text>Discount Amount:</Text>
                          <Text fontWeight="medium" color="green.600">
                            -{formatCurrency(totals.discountAmount)}
                          </Text>
                        </Flex>
                      )}
                      <Divider />
                      <Flex justify="space-between">
                        <Text>Total Savings:</Text>
                        <Text fontWeight="bold" color="green.600">
                          {formatCurrency(totals.discountAmount)}
                        </Text>
                      </Flex>
                      <Flex justify="space-between">
                        <Text>Savings Percentage:</Text>
                        <Badge colorScheme="green" fontSize="md">
                          {totals.discountPercentage.toFixed(1)}%
                        </Badge>
                      </Flex>
                    </VStack>
                  </Box>

                  <Divider />

                  {/* Package Cost Comparison */}
                  <Box>
                    <Text fontWeight="bold" mb={3}>
                      Package Cost Analysis
                    </Text>
                    <VStack spacing={2} align="stretch">
                      <Flex justify="space-between">
                        <Text>Calculated Package Value:</Text>
                        <Text fontWeight="bold">
                          {formatCurrency(totals.totalPackageValue)}
                        </Text>
                      </Flex>
                      <Flex justify="space-between">
                        <Text>Defined Package Cost:</Text>
                        <Text fontWeight="bold" color="blue.600">
                          {formatCurrency(packageData.total_cost)}
                        </Text>
                      </Flex>
                      <Divider />
                      <Flex justify="space-between">
                        <Text>Difference:</Text>
                        <Text
                          fontWeight="bold"
                          color={
                            packageData.total_cost - totals.totalPackageValue >
                            0
                              ? "green.600"
                              : "red.600"
                          }
                        >
                          {formatCurrency(
                            packageData.total_cost - totals.totalPackageValue
                          )}
                        </Text>
                      </Flex>
                    </VStack>
                  </Box>

                  {packageData.total_cost - totals.totalPackageValue < 0 && (
                    <Alert status="warning" borderRadius="md">
                      <AlertIcon />
                      <Text fontSize="sm">
                        Package cost is lower than calculated value. Consider
                        adjusting prices.
                      </Text>
                    </Alert>
                  )}
                </VStack>
              </Box>
            </Box>

            {/*bottom summary Services Table */}
            {mappedServices.length > 0 && (
              <Box
                bg="white"
                p={6}
                borderRadius="lg"
                borderWidth="1px"
                borderColor="gray.200"
              >
                <Heading size="md" mb={4}>
                  Mapped Services Details
                </Heading>
                <Box overflowX="auto">
                  <Table size="sm">
                    <Thead bg="gray.50">
                      <Tr>
                        <Th>Service Code</Th>
                        <Th>Service Name</Th>
                        <Th>Qty</Th>
                        <Th>Base Price</Th>
                        <Th>Package Price</Th>
                        <Th>Total</Th>
                        <Th>Mandatory</Th>
                        <Th>Actions</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {mappedServices.map((service) => (
                        <Tr key={service.service_id}>
                          <Td>
                            <Badge colorScheme="blue">
                              {service.service_code}
                            </Badge>
                          </Td>
                          <Td fontWeight="medium">{service.service_name}</Td>
                          <Td>
                            <NumberInput
                              isDisabled={!service.isNewMap}
                              size="sm"
                              min={1}
                              max={99}
                              value={service.quantity}
                              onChange={(value) =>
                                handleUpdateMapping(
                                  service.service_id,
                                  "quantity",
                                  parseInt(value)
                                )
                              }
                              width="70px"
                            >
                              <NumberInputField />
                            </NumberInput>
                          </Td>
                          <Td>{formatCurrency(service.base_price)}</Td>
                          <Td>
                            <NumberInput
                              isDisabled={!service.isNewMap}
                              size="sm"
                              min={0}
                              precision={2}
                              step={0.01}
                              value={
                                service.price_override || service.base_price
                              }
                              onChange={(value) =>
                                handleUpdateMapping(
                                  service.service_id,
                                  "price_override",
                                  parseFloat(value)
                                )
                              }
                              width="120px"
                            >
                              <NumberInputField />
                            </NumberInput>
                          </Td>
                          <Td fontWeight="bold">
                            {formatCurrency(
                              (service.price_override || service.base_price) *
                                service.quantity
                            )}
                          </Td>
                          <Td>
                            <Switch
                              isDisabled={!service.isNewMap}
                              size="sm"
                              isChecked={service.is_mandatory}
                              onChange={(e) =>
                                handleUpdateMapping(
                                  service.service_id,
                                  "is_mandatory",
                                  e.target.checked
                                )
                              }
                              colorScheme="green"
                            />
                          </Td>
                          <Td>
                            <Tooltip
                              isDisabled={service.isNewMap}
                              label="Cannot Remove Old Servies"
                              placement="top"
                              offset={[-40, 0]}
                              direction="ltr"
                            >
                              <IconButton
                                icon={<DeleteIcon />}
                                isDisabled={!service.isNewMap}
                                size="sm"
                                colorScheme="red"
                                variant="ghost"
                                onClick={() =>
                                  handleRemoveService(service.service_id)
                                }
                                aria-label="Remove service"
                              />
                            </Tooltip>
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </Box>
              </Box>
            )}
          </Flex>
        </ModalBody>

        <ModalFooter borderTopWidth="1px" bg="gray.50">
          <Flex justify="space-between" width="100%" align="center">
            <Box>
              <Text fontSize="sm" color="gray.600">
                {mappedServices.length} services mapped • Total Value:{" "}
                <strong>{formatCurrency(totals.totalPackageValue)}</strong>
              </Text>
              {mappedServices.length > 0 && (
                <Text fontSize="xs" color="green.600">
                  Savings: {formatCurrency(totals.discountAmount)} (
                  {totals.discountPercentage.toFixed(1)}%)
                </Text>
              )}
            </Box>
            <HStack spacing={3}>
              <Button
                variant="ghost"
                onClick={() => {
                  setSelectedPackage(null);
                  onClose();
                }}
              >
                Cancel
              </Button>
              <Button
                colorScheme="blue"
                onClick={handleSubmit}
                isLoading={isSubmitting}
                loadingText="Saving..."
                leftIcon={<FaRupeeSign />}
                size="md"
              >
                Save Package Mapping ({mappedServices.length} services)
              </Button>
            </HStack>
          </Flex>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

export default PackageServiceMappingModal;
