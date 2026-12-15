import React, { useState, useEffect } from "react";
import {
  Box,
  Container,
  Heading,
  FormControl,
  FormLabel,
  Select,
  Alert,
  AlertIcon,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  TableContainer,
  Input,
  Button,
  HStack,
  VStack,
  Badge,
  Spinner,
  Text,
  useToast,
} from "@chakra-ui/react";

const SchemeServiceMapping = () => {
  const [schemes, setSchemes] = useState([]);
  const [services, setServices] = useState([]);
  const [serviceTypes, setServiceTypes] = useState([]);
  const [selectedScheme, setSelectedScheme] = useState(null);
  const [servicePrices, setServicePrices] = useState({});
  const [categoryPercentages, setCategoryPercentages] = useState({});
  const [discountPercentage, setDiscountPercentage] = useState("");
  const [loading, setLoading] = useState({
    schemes: false,
    services: false,
    submitting: false,
  });
  const [error, setError] = useState(null);
  const toast = useToast();

  const API_BASE_URL = import.meta.env.VITE_API_URL;

  // Fetch all schemes without filtering
  useEffect(() => {
    fetchSchemes();
    fetchServiceTypes();
  }, []);

  const fetchSchemes = async () => {
    try {
      setLoading((prev) => ({ ...prev, schemes: true }));
      setError(null);
      const response = await fetch(`${API_BASE_URL}/scheme-master`);
      const data = await response.json();

      if (data.success) {
        // Get all schemes
        setSchemes(data.data);
      } else {
        setError("Failed to fetch schemes");
      }
    } catch (err) {
      setError("Error fetching schemes: " + err.message);
      console.error("Error fetching schemes:", err);
    } finally {
      setLoading((prev) => ({ ...prev, schemes: false }));
    }
  };

  // Fetch service types
  const fetchServiceTypes = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/revised-service-map/service-types`);
      const data = await response.json();

      if (data.data) {
        setServiceTypes(data.data);
        // Initialize percentages with empty values
        const initialPercentages = {};
        data.data.forEach((type) => {
          initialPercentages[type] = "";
        });
        setCategoryPercentages(initialPercentages);
      }
    } catch (err) {
      console.error("Error fetching service types:", err);
    }
  };

  // Fetch services
  const fetchServices = async (schemeId) => {
    try {
      setLoading((prev) => ({ ...prev, services: true }));
      setError(null);
      const response = await fetch(`${API_BASE_URL}/revised-service-map`);
      const data = await response.json();

      if (data.data) {
        setServices(data.data);
        
        // Fetch existing tariff prices first, then initialize empty values for non-existing ones
        if (schemeId) {
          await fetchExistingTariffs(schemeId, data.data);
        }
      } else {
        setError("Failed to fetch services");
      }
    } catch (err) {
      setError("Error fetching services: " + err.message);
      console.error("Error fetching services:", err);
    } finally {
      setLoading((prev) => ({ ...prev, services: false }));
    }
  };

  // Fetch existing tariff prices for a scheme
  const fetchExistingTariffs = async (schemeId, servicesList) => {
    try {
      const response = await fetch(`${API_BASE_URL}/scheme-tariff`);
      const data = await response.json();
      
      if (data.success && data.data) {
        // Filter for current scheme and populate prices
        const prices = {};
        
        // First, initialize all services with empty strings
        servicesList.forEach((service) => {
          prices[service.service_id] = "";
        });
        
        // Then, override with existing tariff prices
        data.data.forEach((tariff) => {
          if (tariff.scheme_id === schemeId) {
            prices[tariff.service_id] = tariff.tariff_price.toString();
          }
        });
        
        setServicePrices(prices);
      }
    } catch (err) {
      console.error("Error fetching existing tariffs:", err);
    }
  };

  // Fetch existing category percentages for a scheme
  const fetchExistingCategoryPercentages = async (schemeId) => {
    try {
      const response = await fetch(`${API_BASE_URL}/scheme-group-price`);
      const data = await response.json();
      
      if (data.success && data.data) {
        // Filter for current scheme and populate percentages
        const existingPercentages = {};
        data.data.forEach((groupPrice) => {
          if (groupPrice.scheme_id === schemeId) {
            existingPercentages[groupPrice.group_name] = groupPrice.group_price_percentage;
          }
        });
        setCategoryPercentages((prev) => ({ ...prev, ...existingPercentages }));
      }
    } catch (err) {
      console.error("Error fetching existing category percentages:", err);
    }
  };

  // Fetch existing discount percentage for a scheme
  const fetchExistingDiscountPercentage = async (schemeId) => {
    try {
      const response = await fetch(`${API_BASE_URL}/scheme-percentage-discount`);
      const data = await response.json();
      
      if (data.success && data.data) {
        // Find discount for current scheme
        const existingDiscount = data.data.find((discount) => discount.scheme_id === schemeId);
        if (existingDiscount) {
          setDiscountPercentage(existingDiscount.discount_percentage.toString());
        }
      }
    } catch (err) {
      console.error("Error fetching existing discount percentage:", err);
    }
  };

  // Handle scheme selection
  const handleSchemeSelect = (e) => {
    const schemeId = e.target.value;
    if (!schemeId) {
      handleClear();
      return;
    }

    const scheme = schemes.find((s) => s.scheme_id === parseInt(schemeId));
    setSelectedScheme(scheme);
    setServicePrices({});
    setDiscountPercentage("");
    setError(null);

    if (scheme) {
      const schemeType = scheme.scheme_type.toLowerCase();
      
      // Fetch data based on scheme type
      if (schemeType === "tariff") {
        fetchServices(scheme.scheme_id);
      } else if (schemeType === "category") {
        // Initialize category percentages and fetch existing
        const initialPercentages = {};
        serviceTypes.forEach((type) => {
          initialPercentages[type] = "";
        });
        setCategoryPercentages(initialPercentages);
        fetchExistingCategoryPercentages(scheme.scheme_id);
      } else if (schemeType === "percentage") {
        fetchExistingDiscountPercentage(scheme.scheme_id);
      }
    }
  };

  // Handle price change
  const handlePriceChange = (serviceId, value) => {
    // Allow empty string or valid numbers
    if (value === "" || (!isNaN(value) && parseFloat(value) >= 0)) {
      setServicePrices((prev) => ({
        ...prev,
        [serviceId]: value,
      }));
    }
  };

  // Handle percentage change
  const handlePercentageChange = (serviceType, value) => {
    // Allow empty string or valid numbers between 0-100
    if (value === "") {
      setCategoryPercentages((prev) => ({
        ...prev,
        [serviceType]: value,
      }));
    } else {
      const percentage = parseFloat(value);
      if (!isNaN(percentage) && percentage >= 0 && percentage <= 100) {
        setCategoryPercentages((prev) => ({
          ...prev,
          [serviceType]: value,
        }));
        setError(null);
      }
    }
  };

  // Handle save tariff prices
  const handleSaveTariffs = async () => {
    if (!selectedScheme) {
      setError("Please select a scheme");
      return;
    }

    const tariffData = [];
    for (const serviceId in servicePrices) {
      const price = servicePrices[serviceId];
      if (price && price.trim() !== "") {
        tariffData.push({
          scheme_id: selectedScheme.scheme_id,
          service_id: parseInt(serviceId),
          tariff_price: parseFloat(price),
          currency: "INR",
          created_by: 1,
        });
      }
    }

    if (tariffData.length === 0) {
      setError("Please enter at least one price");
      return;
    }

    try {
      setLoading((prev) => ({ ...prev, submitting: true }));
      setError(null);

      const responses = await Promise.all(
        tariffData.map((tariff) =>
          fetch(`${API_BASE_URL}/scheme-tariff`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify(tariff),
          })
        )
      );

      const allSuccess = responses.every((res) => res.ok);

      if (allSuccess) {
        toast({
          title: "Success",
          description: `Successfully saved ${tariffData.length} tariff price(s)`,
          status: "success",
          duration: 5000,
          isClosable: true,
        });
        setServicePrices({});
      } else {
        setError("Failed to save some tariffs");
      }
    } catch (err) {
      setError("Error saving tariffs: " + err.message);
      console.error("Error saving tariffs:", err);
    } finally {
      setLoading((prev) => ({ ...prev, submitting: false }));
    }
  };

  // Handle save category percentages
  const handleSaveCategoryPercentages = async () => {
    if (!selectedScheme) {
      setError("Please select a scheme");
      return;
    }

    const percentageData = [];
    for (const serviceType in categoryPercentages) {
      const percentage = categoryPercentages[serviceType];
      if (percentage && percentage.trim() !== "") {
        percentageData.push({
          scheme_id: selectedScheme.scheme_id,
          group_name: serviceType,
          group_price_percentage: parseFloat(percentage),
          created_by: 1,
        });
      }
    }

    if (percentageData.length === 0) {
      setError("Please enter at least one percentage");
      return;
    }

    try {
      setLoading((prev) => ({ ...prev, submitting: true }));
      setError(null);

      const responses = await Promise.all(
        percentageData.map((data) =>
          fetch(`${API_BASE_URL}/scheme-group-price`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify(data),
          })
        )
      );

      const allSuccess = responses.every((res) => res.ok);

      if (allSuccess) {
        toast({
          title: "Success",
          description: `Successfully saved ${percentageData.length} category percentage(s)`,
          status: "success",
          duration: 5000,
          isClosable: true,
        });
        const initialPercentages = {};
        serviceTypes.forEach((type) => {
          initialPercentages[type] = "";
        });
        setCategoryPercentages(initialPercentages);
      } else {
        setError("Failed to save some percentages");
      }
    } catch (err) {
      setError("Error saving percentages: " + err.message);
      console.error("Error saving percentages:", err);
    } finally {
      setLoading((prev) => ({ ...prev, submitting: false }));
    }
  };

  // Handle save discount percentage
  const handleSaveDiscountPercentage = async () => {
    if (!selectedScheme) {
      setError("Please select a scheme");
      return;
    }

    if (!discountPercentage || discountPercentage.trim() === "") {
      setError("Please enter a discount percentage");
      return;
    }

    const percentage = parseFloat(discountPercentage);
    if (isNaN(percentage) || percentage < 0 || percentage > 100) {
      setError("Discount percentage must be a valid number between 0 and 100");
      return;
    }

    try {
      setLoading((prev) => ({ ...prev, submitting: true }));
      setError(null);

      const response = await fetch(`${API_BASE_URL}/scheme-percentage-discount`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          scheme_id: selectedScheme.scheme_id,
          discount_percentage: percentage,
          created_by: 1,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        toast({
          title: "Success",
          description: `Successfully saved discount percentage: ${percentage}%`,
          status: "success",
          duration: 5000,
          isClosable: true,
        });
        setDiscountPercentage("");
      } else {
        setError(data.message || "Failed to save discount percentage");
      }
    } catch (err) {
      setError("Error saving discount percentage: " + err.message);
      console.error("Error saving discount percentage:", err);
    } finally {
      setLoading((prev) => ({ ...prev, submitting: false }));
    }
  };

  const handleClear = () => {
    setSelectedScheme(null);
    setServicePrices({});
    setServices([]);
    setDiscountPercentage("");
    setError(null);
    const initialPercentages = {};
    serviceTypes.forEach((type) => {
      initialPercentages[type] = "";
    });
    setCategoryPercentages(initialPercentages);
  };

  return (
    <Box minH="100vh" bg="gray.50" py={8}>
      <Container maxW="1200px">
        <VStack spacing={8} align="stretch">
          {/* Header */}
          <Heading as="h1" size="xl" color="gray.800">
            Scheme Service Management
          </Heading>

          {/* Scheme Selection */}
          <FormControl>
            <FormLabel fontWeight="600" fontSize="md">
              Select Tariff Scheme:
            </FormLabel>
            <Select
              placeholder="-- Select a Scheme --"
              value={selectedScheme?.scheme_id || ""}
              onChange={handleSchemeSelect}
              isDisabled={loading.schemes}
              bg="white"
              size="lg"
            >
              {schemes.map((scheme) => (
                <option key={scheme.scheme_id} value={scheme.scheme_id}>
                  {scheme.scheme_name} ({scheme.schemme_code || scheme.scheme_code})
                </option>
              ))}
            </Select>
          </FormControl>

          {/* Error Alert */}
          {error && (
            <Alert status="error" borderRadius="md">
              <AlertIcon />
              {error}
            </Alert>
          )}

          {/* Show TARIFF content if scheme type is tariff */}
          {selectedScheme && selectedScheme.scheme_type.toLowerCase() === "tariff" && (
            <VStack spacing={6} align="stretch">
              <Heading as="h3" size="md" color="gray.700">
                Services for {selectedScheme.scheme_name}
              </Heading>

              {loading.services ? (
                <VStack spacing={4} py={10}>
                  <Spinner size="lg" color="blue.500" />
                  <Text color="gray.600">Loading services...</Text>
                </VStack>
              ) : services.length > 0 ? (
                <>

                      <TableContainer border="1px solid" borderColor="gray.200" borderRadius="md" overflowX="auto">
                        <Table variant="striped" colorScheme="gray">
                          <Thead bg="gray.100">
                            <Tr>
                              <Th>Service ID</Th>
                              <Th>Service Name</Th>
                              <Th>Service Type</Th>
                              <Th>Default Price</Th>
                              <Th>Tariff Price (INR)</Th>
                            </Tr>
                          </Thead>
                          <Tbody>
                            {services.map((service) => (
                              <Tr key={service.service_id} bg={servicePrices[service.service_id] ? "green.50" : "white"}>
                                <Td fontWeight="500">{service.service_id}</Td>
                                <Td>{service.service_name}</Td>
                                <Td>
                                  <Badge colorScheme="blue" variant="subtle">
                                    {service.service_type}
                                  </Badge>
                                </Td>
                                <Td>₹ {parseFloat(service.price || 0).toFixed(2)}</Td>
                                <Td>
                                  <HStack spacing={2}>
                                    <Input
                                      type="number"
                                      placeholder="Enter price"
                                      value={servicePrices[service.service_id] || ""}
                                      onChange={(e) =>
                                        handlePriceChange(service.service_id, e.target.value)
                                      }
                                      min="0"
                                      step="0.01"
                                      size="sm"
                                      bg="white"
                                      width="180px"
                                    />
                                    {servicePrices[service.service_id] && (
                                      <Badge colorScheme="green" variant="solid" fontSize="sm">
                                        Defined
                                      </Badge>
                                    )}
                                  </HStack>
                                </Td>
                              </Tr>
                            ))}
                          </Tbody>
                        </Table>
                      </TableContainer>

                      <HStack spacing={4} justify="flex-end">
                        <Button
                          colorScheme="blue"
                          size="md"
                          onClick={handleSaveTariffs}
                          isLoading={loading.submitting}
                          loadingText="Saving..."
                        >
                          Save Tariff Prices
                        </Button>
                      </HStack>
                    </>
                  ) : (
                    <Alert status="info" borderRadius="md">
                      <AlertIcon />
                      No services available
                    </Alert>
                  )}
            </VStack>
          )}

          {/* Show CATEGORY content if scheme type is category */}
          {selectedScheme && selectedScheme.scheme_type.toLowerCase() === "category" && (
            <VStack spacing={6} align="stretch">
              <Heading as="h3" size="md" color="gray.700">
                Service Category Percentages for {selectedScheme.scheme_name}
              </Heading>

              {serviceTypes.length > 0 ? (
                <>

                      <TableContainer border="1px solid" borderColor="gray.200" borderRadius="md">
                        <Table variant="striped" colorScheme="gray">
                          <Thead bg="gray.100">
                            <Tr>
                              <Th>Service Category</Th>
                              <Th>Discount Percentage (%)</Th>
                            </Tr>
                          </Thead>
                          <Tbody>
                            {serviceTypes.map((type) => (
                              <Tr key={type} bg={categoryPercentages[type] ? "purple.50" : "white"}>
                                <Td fontWeight="500">
                                  <Badge colorScheme="purple" variant="subtle" fontSize="md" p={2}>
                                    {type}
                                  </Badge>
                                </Td>
                                <Td>
                                  <HStack spacing={2}>
                                    <Input
                                      type="number"
                                      placeholder="Enter percentage (0-100)"
                                      value={categoryPercentages[type] || ""}
                                      onChange={(e) =>
                                        handlePercentageChange(type, e.target.value)
                                      }
                                      min="0"
                                      max="100"
                                      step="0.01"
                                      size="sm"
                                      bg="white"
                                      w="180px"
                                    />
                                    {categoryPercentages[type] && (
                                      <Badge colorScheme="purple" variant="solid" fontSize="sm">
                                        Defined
                                      </Badge>
                                    )}
                                  </HStack>
                                </Td>
                              </Tr>
                            ))}
                          </Tbody>
                        </Table>
                      </TableContainer>

                      <HStack spacing={4} justify="flex-end">
                        <Button
                          colorScheme="green"
                          size="md"
                          onClick={handleSaveCategoryPercentages}
                          isLoading={loading.submitting}
                          loadingText="Saving..."
                        >
                          Save Category Percentages
                        </Button>
                      </HStack>
                    </>
                  ) : (
                    <Alert status="info" borderRadius="md">
                      <AlertIcon />
                      No service categories available
                    </Alert>
                  )}
            </VStack>
          )}

          {/* Show PERCENTAGE content if scheme type is percentage */}
          {selectedScheme && selectedScheme.scheme_type.toLowerCase() === "percentage" && (
            <VStack spacing={6} align="stretch">
              <Heading as="h3" size="md" color="gray.700">
                Discount Percentage for {selectedScheme.scheme_name}
              </Heading>

              <Box bg={discountPercentage ? "orange.50" : "white"} p={6} borderRadius="md" border="1px solid" borderColor={discountPercentage ? "orange.300" : "gray.200"}>
                <VStack spacing={4} align="stretch">
                  {discountPercentage && (
                    <Badge colorScheme="orange" variant="solid" fontSize="sm" alignSelf="flex-start">
                      Already Defined: {discountPercentage}%
                    </Badge>
                  )}
                  
                  <FormControl>
                    <FormLabel fontWeight="600">
                      Enter Discount Percentage (0-100%)
                    </FormLabel>
                    <Input
                      type="number"
                      placeholder="Enter discount percentage"
                      value={discountPercentage}
                      onChange={(e) => {
                        const value = e.target.value;
                        if (value === "" || (!isNaN(value) && parseFloat(value) >= 0 && parseFloat(value) <= 100)) {
                          setDiscountPercentage(value);
                          setError(null);
                        }
                      }}
                      min="0"
                      max="100"
                      step="0.01"
                      size="lg"
                      bg="white"
                      fontSize="lg"
                      p={3}
                    />
                  </FormControl>

                  {discountPercentage && (
                    <Box bg="blue.50" p={4} borderRadius="md" borderLeft="1px" borderColor="blue.500">
                      <Text fontSize="lg" fontWeight="600" color="blue.800">
                        Discount Amount: {discountPercentage}%
                      </Text>
                    </Box>
                  )}

                  <HStack spacing={4} justify="flex-end">
                    <Button
                      colorScheme="orange"
                      size="md"
                      onClick={handleSaveDiscountPercentage}
                      isLoading={loading.submitting}
                      loadingText="Saving..."
                      isDisabled={!discountPercentage}
                    >
                      Save Discount Percentage
                    </Button>
                  </HStack>
                </VStack>
              </Box>
            </VStack>
          )}

          {/* Loading State for Schemes */}
          {loading.schemes && (
            <VStack spacing={4} py={20}>
              <Spinner size="lg" color="blue.500" />
              <Text color="gray.600">Loading schemes...</Text>
            </VStack>
          )}

          {/* Clear Button */}
          {selectedScheme && (
            <HStack spacing={4} justify="flex-start">
              <Button
                colorScheme="gray"
                size="md"
                onClick={handleClear}
                isDisabled={loading.submitting}
              >
                Clear Selection
              </Button>
            </HStack>
          )}

          {/* Empty State - No Schemes */}
          {!loading.schemes && schemes.length === 0 && (
            <Alert status="info" borderRadius="md">
              <AlertIcon />
              No tariff schemes available
            </Alert>
          )}
        </VStack>
      </Container>
    </Box>
  );
};

export default SchemeServiceMapping;