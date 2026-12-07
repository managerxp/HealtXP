import { useState } from "react";
import {
  Box,
  Heading,
  VStack,
  HStack,
  FormControl,
  FormLabel,
  Input,
  Select,
  Checkbox,
  Button,
  Card,
  CardBody,
  SimpleGrid,
  useToast,
  Text,
  Divider,
} from "@chakra-ui/react";
import { useEffect } from "react";
import axios from "axios";
import OverlaySpinner from "../../components/ui/OverlaySpinner/OverlaySpinner";

const ServiceItemMapping = () => {
  const toast = useToast();
  const [formData, setFormData] = useState({
    tax_id: "",
    patient_type: "",
    service_name: "",
    service_type: "",
    service_ref_id: "",
    price: "",
    currency: "INR",
    is_active: true,
  });

  const [services, setServices] = useState([]);
  const [taxes, setTaxes] = useState([]);
  const [loading, setLoading] = useState(false);

  //get services based on service type
  const getServicesByType = async (service_type) => {
    setLoading(true);
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/service-map/by-type`,
        {
          params: { service_type },
        },
      );

      let serviceOptions = response.data.map((service) => ({
        value: service[`${service_type}_id`],
        label:
          service.test_name || service.therapy_name || service.procedure_name,
      }));
      setServices(serviceOptions);
    } catch (error) {
      console.error("Failed to fetch services by type", error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!formData.service_type) return;
    getServicesByType(formData.service_type);
  }, [formData.service_type]);

  //get all taxes from tax master
  const getAllTaxes = async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${import.meta.env.VITE_API_URL}/tax`);

      const taxOptions = response.data.data.map((tax) => ({
        value: tax.tax_id,
        label: `${tax.tax_name} - ${tax.tax_percent}%`,
      }));

      setTaxes(taxOptions);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    getAllTaxes();
  }, []);

  const patientTypeOptions = [
    { value: "OPD", label: "OPD" },
    { value: "IPD", label: "IPD" },
    { value: "Emergency", label: "Emergency" },
  ];

  const serviceTypeOptions = [
    { value: "test", label: "Diagnostic Test" },
    { value: "therapy", label: "Therapy" },
    { value: "procedure", label: "Procedure" },
    { value: "consultation", label: "Consultation" },
    { value: "medication", label: "Medication" },
    { value: "accommodation", label: "Accommodation" },
    { value: "equipment", label: "Medical Equipment" },
    { value: "other", label: "Other" },
  ];

  const currencyOptions = [
    { value: "INR", label: "INR" },
    { value: "USD", label: "USD" },
    { value: "EUR", label: "EUR" },
    { value: "GBP", label: "GBP" },
  ];

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));

    // Reset service_ref_id when service_type changes
    if (name === "service_type") {
      setFormData((prev) => ({
        ...prev,
        service_type: value,
        service_ref_id: "",
      }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    // Validate required fields
    if (
      !formData.tax_id ||
      !formData.patient_type ||
      !formData.service_name ||
      !formData.service_type ||
      !formData.service_ref_id ||
      !formData.price
    ) {
      toast({
        title: "Validation Error",
        description: "Please fill all required fields",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    try {
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}/service-map`,
        formData,
      );
      console.log("New Pricing Item Added:", response.data);

      // setPricingItems((prev) => [...prev, newItem]);

      toast({
        title: "Success",
        description: "Pricing item added successfully",
        status: "success",
        duration: 3000,
        isClosable: true,
      });
      resetForm();
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      tax_id: "",
      patient_type: "",
      service_name: "",
      service_type: "",
      service_ref_id: "",
      price: "",
      currency: "INR",
      is_active: true,
    });
  };

  if (loading) return <OverlaySpinner />;

  return (
    <Box p={6} bg="gray.50" minH="100vh">
      <Heading mb={8} color="gray.700">
        Pricing Configuration
      </Heading>

      <SimpleGrid columns={{ base: 1, lg: 1 }} spacing={8}>
        {/* Left Column - Form */}
        <Card>
          <CardBody>
            <Heading size="md" mb={6} color="gray.600">
              Add New Pricing Item
            </Heading>

            <form onSubmit={handleSubmit}>
              <VStack spacing={6} align="stretch">
                {/* Service Name */}
                <FormControl isRequired>
                  <FormLabel>Service Name</FormLabel>
                  <Input
                    name="service_name"
                    value={formData.service_name}
                    onChange={handleChange}
                    placeholder="Enter service name"
                  />
                </FormControl>

                {/* Service Type */}
                <FormControl isRequired>
                  <FormLabel>Service Type</FormLabel>
                  <Select
                    name="service_type"
                    value={formData.service_type}
                    onChange={handleChange}
                    placeholder="Select service type"
                  >
                    {serviceTypeOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </Select>
                </FormControl>

                {/* Service Reference ID */}
                <FormControl isRequired>
                  <FormLabel>Service Reference</FormLabel>
                  <Select
                    name="service_ref_id"
                    value={formData.service_ref_id}
                    onChange={handleChange}
                    placeholder="Select service reference"
                    isDisabled={!formData.service_type}
                  >
                    {services.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label} (ID: {option.value})
                      </option>
                    ))}
                  </Select>
                  {!formData.service_type && (
                    <Text fontSize="sm" color="gray.500" mt={1}>
                      Please select a service type first
                    </Text>
                  )}
                </FormControl>

                {/* Tax Selection */}
                <FormControl isRequired>
                  <FormLabel>Tax</FormLabel>
                  <Select
                    name="tax_id"
                    value={formData.tax_id}
                    onChange={handleChange}
                    placeholder="Select tax"
                  >
                    {taxes.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </Select>
                </FormControl>

                {/* Patient Type */}
                <FormControl isRequired>
                  <FormLabel>Patient Type</FormLabel>
                  <Select
                    name="patient_type"
                    value={formData.patient_type}
                    onChange={handleChange}
                    placeholder="Select patient type"
                  >
                    {patientTypeOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </Select>
                </FormControl>

                {/* Price and Currency */}
                <HStack spacing={4}>
                  <FormControl isRequired flex={2}>
                    <FormLabel>Price</FormLabel>
                    <Input
                      name="price"
                      type="number"
                      step="0.01"
                      value={formData.price}
                      onChange={handleChange}
                      placeholder="0.00"
                    />
                  </FormControl>
                  <FormControl flex={1}>
                    <FormLabel>Currency</FormLabel>
                    <Select
                      name="currency"
                      value={formData.currency}
                      onChange={handleChange}
                    >
                      {currencyOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </Select>
                  </FormControl>
                </HStack>

                {/* Active Status */}
                <FormControl>
                  <Checkbox
                    name="is_active"
                    isChecked={formData.is_active}
                    onChange={handleChange}
                    colorScheme="medical"
                  >
                    Active
                  </Checkbox>
                </FormControl>

                {/* Submit Button */}
                <Button type="submit" colorScheme="medical" size="lg" mt={4}>
                  Add Service Item
                </Button>
              </VStack>
            </form>
          </CardBody>
        </Card>

        {/* Right Column - List of Pricing Items */}
        {/* <Card>
          <CardBody>
            <Heading size="md" mb={6} color="medical.600">
              Current Pricing Items ({pricingItems.length})
            </Heading>

            <VStack spacing={4} align="stretch">
              {pricingItems.map((item) => (
                <Card
                  key={item.id}
                  variant="outline"
                  bg={item.is_active ? "white" : "gray.100"}
                >
                  <CardBody>
                    <VStack align="stretch" spacing={3}>
                      <HStack justify="space-between">
                        <Heading
                          size="sm"
                          color={item.is_active ? "medical.700" : "gray.500"}
                        >
                          {item.service_name}
                        </Heading>
                        <Checkbox
                          isChecked={item.is_active}
                          onChange={() => toggleItemStatus(item.id)}
                          colorScheme="medical"
                        >
                          Active
                        </Checkbox>
                      </HStack>

                      <SimpleGrid columns={2} spacing={4}>
                        <Box>
                          <Text fontSize="sm" color="gray.600">
                            Service Type
                          </Text>
                          <Text fontWeight="medium">{item.service_type}</Text>
                        </Box>
                        <Box>
                          <Text fontSize="sm" color="gray.600">
                            Service Ref
                          </Text>
                          <Text fontWeight="medium">
                            {item.service_ref_name}
                          </Text>
                        </Box>
                        <Box>
                          <Text fontSize="sm" color="gray.600">
                            Patient Type
                          </Text>
                          <Text fontWeight="medium">{item.patient_type}</Text>
                        </Box>
                        <Box>
                          <Text fontSize="sm" color="gray.600">
                            Tax
                          </Text>
                          <Text fontWeight="medium">{item.tax_name}</Text>
                        </Box>
                      </SimpleGrid>

                      <Divider />

                      <HStack justify="space-between">
                        <Box>
                          <Text fontSize="sm" color="gray.600">
                            Price
                          </Text>
                          <Text
                            fontSize="xl"
                            fontWeight="bold"
                            color="medical.600"
                          >
                            {item.currency} {item.price}
                          </Text>
                        </Box>
                        <Box>
                          <Text fontSize="sm" color="gray.600">
                            Status
                          </Text>
                          <Text
                            fontWeight="medium"
                            color={item.is_active ? "green.600" : "red.600"}
                          >
                            {item.is_active ? "Active" : "Inactive"}
                          </Text>
                        </Box>
                      </HStack>
                    </VStack>
                  </CardBody>
                </Card>
              ))}

              {pricingItems.length === 0 && (
                <Box textAlign="center" py={10}>
                  <Text color="gray.500">No pricing items added yet</Text>
                </Box>
              )}
            </VStack>
          </CardBody>
        </Card> */}
      </SimpleGrid>
    </Box>
  );
};

export default ServiceItemMapping;
