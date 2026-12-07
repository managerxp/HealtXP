// ServiceChargeModal.jsx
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
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
  Textarea,
} from "@chakra-ui/react";
import DatePicker from "react-datepicker";
import "../react-datepicker.css";
import { useAuth } from "../../../context/AuthContext";
import OverlaySpinner from "../../../components/ui/OverlaySpinner/OverlaySpinner";
import axios from "axios";

// Mock patient types
const patientTypes = [
  { value: "OPD", label: "OPD" },
  { value: "IPD", label: "IPD" },
  { value: "Corporate", label: "Corporate" },
  { value: "Insurance", label: "Insurance" },
  { value: "Scheme", label: "Scheme" },
];

// Mock currencies
const currencies = [
  { value: "INR", label: "INR (₹)" },
  { value: "USD", label: "USD ($)" },
  { value: "EUR", label: "EUR (€)" },
  { value: "GBP", label: "GBP (£)" },
];

const ServiceChargeModal = ({
  isOpen,
  onClose,
  mode = "create",
  serviceCharge = null,
  services = [], // Pass services from parent
  onSave,
}) => {
  const toast = useToast();
  const { user } = useAuth();
  const [formData, setFormData] = useState({
    service_id: "",
    patient_type: "",
    rate: "",
    currency: "INR",
    effective_from: new Date(),
    effective_to: null,
    is_active: true,
    tax_id: "",
  });
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loading, setLoading] = useState(false);
  const [taxes, setTaxes] = useState([]);

  //get all taxes from tax master
  const getAllTaxes = async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${import.meta.env.VITE_API_URL}/tax`);
      setTaxes(response.data.data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    getAllTaxes();
  }, []);

  // Initialize form when modal opens
  useEffect(() => {
    if (isOpen) {
      if (mode === "edit" && serviceCharge) {
        setFormData({
          service_id: serviceCharge.service_id || "",
          patient_type: serviceCharge.patient_type || "",
          rate: serviceCharge.rate || "",
          currency: serviceCharge.currency || "INR",
          effective_from: serviceCharge.effective_from
            ? new Date(serviceCharge.effective_from)
            : new Date(),
          effective_to: serviceCharge.effective_to
            ? new Date(serviceCharge.effective_to)
            : null,
          is_active:
            serviceCharge.is_active !== undefined
              ? serviceCharge.is_active
              : true,
          updated_by: user?.id,
          remarks: null,
          tax_id: serviceCharge.tax_id || "",
        });
      } else {
        setFormData({
          service_id: "",
          patient_type: "",
          rate: "",
          currency: "INR",
          effective_from: new Date(),
          effective_to: null,
          is_active: true,
          created_by: user?.id,
          tax_id: "",
        });
      }
      setErrors({});
    }
  }, [isOpen, mode, serviceCharge]);

  const validateForm = () => {
    const newErrors = {};

    if (!formData.service_id) {
      newErrors.service_id = "Service is required";
    }

    if (!formData.patient_type) {
      newErrors.patient_type = "Patient type is required";
    }

    if (!formData.rate || formData.rate <= 0) {
      newErrors.rate = "Rate must be greater than 0";
    }

    if (!formData.effective_from) {
      newErrors.effective_from = "Effective from date is required";
    }

    if (!formData.tax_id) {
      newErrors.tax_id = "Tax is required";
    }

    if (
      formData.effective_to &&
      formData.effective_to <= formData.effective_from
    ) {
      newErrors.effective_to = "Effective to must be after effective from";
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
      // Format dates for API
      const dataToSave = {
        ...formData,
        effective_from: formData.effective_from.toLocaleDateString("en-CA"),
        effective_to: formData.effective_to
          ? formData.effective_to.toLocaleDateString("en-CA")
          : null,
      };

      await onSave(dataToSave, mode);
      toast({
        title: `Service charge ${
          mode === "create" ? "created" : "updated"
        } successfully.`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });
      onClose();
    } catch (error) {
      toast({
        title: `Failed to ${
          mode === "create" ? "create" : "update"
        } service charge.`,
        description: error.response.data.message,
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

    // Clear error when user starts typing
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

  const handleNumberChange = (value) => {
    setFormData((prev) => ({
      ...prev,
      rate: value,
    }));

    if (errors.rate) {
      setErrors((prev) => ({ ...prev, rate: "" }));
    }
  };

  const handleDateChange = (date, field) => {
    setFormData((prev) => ({
      ...prev,
      [field]: date,
    }));

    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: "" }));
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: formData.currency,
      minimumFractionDigits: 2,
    }).format(value || 0);
  };

  if (isSubmitting || loading) return <OverlaySpinner />;

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="lg">
      <ModalOverlay />
      <ModalContent>
        <ModalHeader>
          {mode === "create" ? "Create Service Charge" : "Edit Service Charge"}
        </ModalHeader>
        <ModalCloseButton />

        <form onSubmit={handleSubmit}>
          <ModalBody>
            <VStack spacing={4}>
              <FormControl
                isDisabled={mode === "edit"}
                isRequired
                isInvalid={errors.service_id}
              >
                <FormLabel>Service</FormLabel>
                <Select
                  placeholder="Select service"
                  value={formData.service_id}
                  onChange={(e) =>
                    handleSelectChange("service_id", e.target.value)
                  }
                >
                  {services.map((service) => (
                    <option key={service.service_id} value={service.service_id}>
                      {service.service_code} - {service.service_name}
                    </option>
                  ))}
                </Select>
                <FormErrorMessage>{errors.service_id}</FormErrorMessage>
              </FormControl>

              <HStack width="100%" spacing={4}>
                <FormControl
                  isDisabled={mode === "edit"}
                  isRequired
                  isInvalid={errors.patient_type}
                  flex={1}
                >
                  <FormLabel>Patient Type</FormLabel>
                  <Select
                    placeholder="Select patient type"
                    value={formData.patient_type}
                    onChange={(e) =>
                      handleSelectChange("patient_type", e.target.value)
                    }
                  >
                    {patientTypes.map((type) => (
                      <option key={type.value} value={type.value}>
                        {type.label}
                      </option>
                    ))}
                  </Select>
                  <FormErrorMessage>{errors.patient_type}</FormErrorMessage>
                </FormControl>

                <FormControl isDisabled={mode === "edit"} flex={1}>
                  <FormLabel>Currency</FormLabel>
                  <Select
                    value={formData.currency}
                    onChange={(e) =>
                      handleSelectChange("currency", e.target.value)
                    }
                  >
                    {currencies.map((currency) => (
                      <option key={currency.value} value={currency.value}>
                        {currency.label}
                      </option>
                    ))}
                  </Select>
                </FormControl>
              </HStack>

              <FormControl isRequired isInvalid={errors.rate}>
                <FormLabel>Rate</FormLabel>
                <HStack>
                  <NumberInput
                    min={0}
                    precision={2}
                    step={0.01}
                    value={formData.rate}
                    onChange={handleNumberChange}
                    width="100%"
                  >
                    <NumberInputField placeholder="Enter rate" />
                    <NumberInputStepper>
                      <NumberIncrementStepper />
                      <NumberDecrementStepper />
                    </NumberInputStepper>
                  </NumberInput>
                  <Input
                    value={formatCurrency(formData.rate)}
                    readOnly
                    width="150px"
                    bg="gray.50"
                  />
                </HStack>
                <FormErrorMessage>{errors.rate}</FormErrorMessage>
              </FormControl>

              <FormControl isRequired isInvalid={errors.tax_id}>
                <FormLabel>Select Tax</FormLabel>
                <Select
                  placeholder="Select Tax"
                  value={formData.tax_id}
                  onChange={(e) => handleSelectChange("tax_id", e.target.value)}
                >
                  {taxes.map((tax) => (
                    <option key={tax.tax_id} value={tax.tax_id}>
                      {tax.tax_code} - {tax.tax_name}({tax.tax_percent})
                    </option>
                  ))}
                </Select>
                <FormErrorMessage>{errors.service_id}</FormErrorMessage>
              </FormControl>

              <HStack width="100%" spacing={4}>
                <FormControl isRequired isInvalid={errors.effective_from}>
                  <FormLabel>Effective From</FormLabel>
                  <DatePicker
                    selected={formData.effective_from}
                    onChange={(date) =>
                      handleDateChange(date, "effective_from")
                    }
                    dateFormat="dd/MM/yyyy"
                    className="chakra-input css-1l4j2co"
                    minDate={new Date()}
                  />
                  <FormErrorMessage>{errors.effective_from}</FormErrorMessage>
                </FormControl>

                <FormControl isInvalid={errors.effective_to}>
                  <FormLabel>Effective To (Optional)</FormLabel>
                  <DatePicker
                    selected={formData.effective_to}
                    onChange={(date) => handleDateChange(date, "effective_to")}
                    dateFormat="dd/MM/yyyy"
                    className="chakra-input css-1l4j2co"
                    minDate={formData.effective_from}
                    isClearable
                  />
                  <FormErrorMessage>{errors.effective_to}</FormErrorMessage>
                </FormControl>
              </HStack>

              {mode === "edit" && (
                <FormControl>
                  <FormLabel fontWeight="semibold" color="gray.700">
                    Remarks(rate change)
                  </FormLabel>
                  <Textarea
                    value={formData.special_instructions}
                    onChange={(e) => handleChange(e)}
                    name="remarks"
                    placeholder="Add Remarks Only on changing Rate"
                    bg="white"
                    borderColor="gray.300"
                    focusBorderColor="blue.500"
                    rows={3}
                  />
                </FormControl>
              )}

              <FormControl display="flex" alignItems="center">
                <FormLabel htmlFor="is_active" mb="0">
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

          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={onClose}>
              Cancel
            </Button>
            <Button
              colorScheme="blue"
              type="submit"
              isLoading={isSubmitting}
              loadingText={mode === "create" ? "Creating..." : "Saving..."}
            >
              {mode === "create" ? "Create Charge" : "Save Changes"}
            </Button>
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  );
};

export default ServiceChargeModal;
