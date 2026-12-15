// TaxModal.jsx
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
  Input,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
  Switch,
  VStack,
  useToast,
  FormErrorMessage,
  HStack,
  Badge,
  Text,
} from "@chakra-ui/react";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import OverlaySpinner from "../../components/ui/OverlaySpinner/OverlaySpinner";

const TaxModal = ({
  isOpen,
  onClose,
  mode = "create",
  taxData = null,
  onSave,
}) => {
  const toast = useToast();
  const [formData, setFormData] = useState({
    tax_code: "",
    tax_name: "",
    tax_percent: "",
    is_active: true,
    effective_from: new Date(),
    effective_to: null,
  });
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Initialize form when modal opens
  useEffect(() => {
    if (isOpen) {
      if (mode === "edit" && taxData) {
        setFormData({
          tax_code: taxData.tax_code || "",
          tax_name: taxData.tax_name || "",
          tax_percent: taxData.tax_percent || "",
          is_active: taxData.is_active !== undefined ? taxData.is_active : true,
          effective_from: taxData.effective_from
            ? new Date(taxData.effective_from)
            : new Date(),
          effective_to: taxData.effective_to
            ? new Date(taxData.effective_to)
            : null,
        });
      } else {
        setFormData({
          tax_code: "",
          tax_name: "",
          tax_percent: "",
          is_active: true,
          effective_from: new Date(),
          effective_to: null,
        });
      }
      setErrors({});
    }
  }, [isOpen, mode, taxData]);

  const validateForm = () => {
    const newErrors = {};

    if (!formData.tax_code.trim()) {
      newErrors.tax_code = "Tax code is required";
    } else if (formData.tax_code.length > 30) {
      newErrors.tax_code = "Tax code must be 30 characters or less";
    }

    if (!formData.tax_name.trim()) {
      newErrors.tax_name = "Tax name is required";
    } else if (formData.tax_name.length > 100) {
      newErrors.tax_name = "Tax name must be 100 characters or less";
    }

    if (!formData.tax_percent || parseFloat(formData.tax_percent) <= 0) {
      newErrors.tax_percent = "Tax percentage must be greater than 0";
    } else if (parseFloat(formData.tax_percent) > 100) {
      newErrors.tax_percent = "Tax percentage cannot exceed 100%";
    }

    if (!formData.effective_from) {
      newErrors.effective_from = "Effective from date is required";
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
        tax_percent: parseFloat(formData.tax_percent),
        effective_from: formData.effective_from.toLocaleDateString("en-CA"),
        effective_to: formData.effective_to
          ? formData.effective_to.toLocaleDateString("en-CA")
          : null,
      };

      await onSave(dataToSave, mode);
      toast({
        title: `Tax ${mode === "create" ? "created" : "updated"} successfully.`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });
      onClose();
    } catch (error) {
      toast({
        title: `Failed to ${mode === "create" ? "create" : "update"} tax.`,
        description: error.response.data.error,
        status: "error",
        duration: 3000,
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

  const handleNumberChange = (value, name = "tax_percent") => {
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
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

  const calculateTaxAmount = (amount = 1000) => {
    const taxPercent = parseFloat(formData.tax_percent) || 0;
    return ((amount * taxPercent) / 100).toFixed(2);
  };

  if (isSubmitting) return <OverlaySpinner />;

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="lg">
      <ModalOverlay />
      <ModalContent>
        <ModalHeader>
          {mode === "create" ? "Create New Tax" : "Edit Tax"}
        </ModalHeader>
        <ModalCloseButton />

        <form onSubmit={handleSubmit}>
          <ModalBody>
            <VStack spacing={4}>
              <FormControl isRequired isInvalid={errors.tax_code}>
                <FormLabel>Tax Code</FormLabel>
                <Input
                  name="tax_code"
                  placeholder="Enter unique tax code (e.g., GST-18, VAT-5)"
                  value={formData.tax_code}
                  onChange={handleChange}
                  maxLength={30}
                />
                <FormErrorMessage>{errors.tax_code}</FormErrorMessage>
                <Badge colorScheme="blue" mt={1} fontSize="sm">
                  Must be unique
                </Badge>
              </FormControl>

              <FormControl isRequired isInvalid={errors.tax_name}>
                <FormLabel>Tax Name</FormLabel>
                <Input
                  name="tax_name"
                  placeholder="Enter tax name"
                  value={formData.tax_name}
                  onChange={handleChange}
                  maxLength={100}
                />
                <FormErrorMessage>{errors.tax_name}</FormErrorMessage>
              </FormControl>

              <FormControl isRequired isInvalid={errors.tax_percent}>
                <FormLabel>Tax Percentage</FormLabel>
                <HStack spacing={4}>
                  <NumberInput
                    min={0}
                    max={100}
                    precision={2}
                    step={0.01}
                    value={formData.tax_percent}
                    onChange={(value) =>
                      handleNumberChange(value, "tax_percent")
                    }
                    width="150px"
                  >
                    <NumberInputField placeholder="0.00" />
                    <NumberInputStepper>
                      <NumberIncrementStepper />
                      <NumberDecrementStepper />
                    </NumberInputStepper>
                  </NumberInput>
                  <Badge
                    colorScheme="green"
                    fontSize="lg"
                    px={4}
                    py={1}
                    borderRadius="full"
                  >
                    {formData.tax_percent || "0"}%
                  </Badge>
                </HStack>
                <FormErrorMessage>{errors.tax_percent}</FormErrorMessage>
                {formData.tax_percent && (
                  <Text fontSize="sm" color="gray.600" mt={1}>
                    Tax on ₹1,000: <strong>₹{calculateTaxAmount(1000)}</strong>{" "}
                    • Tax on ₹10,000:{" "}
                    <strong>₹{calculateTaxAmount(10000)}</strong>
                  </Text>
                )}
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
                    placeholderText="No end date"
                  />
                  <FormErrorMessage>{errors.effective_to}</FormErrorMessage>
                </FormControl>
              </HStack>

              <FormControl display="flex" alignItems="center" mt={4}>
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
              {mode === "create" ? "Create Tax" : "Save Changes"}
            </Button>
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  );
};

export default TaxModal;
