import React, { useState, useEffect } from "react";
import {
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalFooter, ModalBody,
  ModalCloseButton, Button, FormControl, FormLabel, Input,
  NumberInput, NumberInputField, NumberInputStepper, NumberIncrementStepper,
  NumberDecrementStepper, Switch, VStack, useToast, FormErrorMessage,
  HStack, Text, Alert, AlertIcon, Flex
} from "@chakra-ui/react";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { FaPercentage } from "react-icons/fa";

const DiscountModal = ({ isOpen, onClose, mode = "create", discountData = null, onSave }) => {
  const toast = useToast();
  const [formData, setFormData] = useState({
    discount_code: "",
    discount_name: "",
    discount_type: "PERCENT", // Hardcoded to PERCENT
    discount_value: "",
    valid_from: new Date(),
    valid_to: null,
    is_active: true,
  });
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (mode === "edit" && discountData) {
        setFormData({
          discount_code: discountData.discount_code || "",
          discount_name: discountData.discount_name || "",
          discount_type: "PERCENT",
          discount_value: discountData.discount_value || "",
          valid_from: discountData.valid_from ? new Date(discountData.valid_from) : new Date(),
          valid_to: discountData.valid_to ? new Date(discountData.valid_to) : null,
          is_active: discountData.is_active !== undefined ? discountData.is_active : true,
        });
      } else {
        setFormData({
          discount_code: "",
          discount_name: "",
          discount_type: "PERCENT",
          discount_value: "",
          valid_from: new Date(),
          valid_to: null,
          is_active: true,
        });
      }
      setErrors({});
    }
  }, [isOpen, mode, discountData]);

  const validateForm = () => {
    const newErrors = {};

    if (!formData.discount_code.trim()) {
      newErrors.discount_code = "Discount code is required";
    } else if (formData.discount_code.length > 50) {
      newErrors.discount_code = "Discount code must be 50 characters or less";
    }

    if (!formData.discount_name.trim()) {
      newErrors.discount_name = "Discount name is required";
    } else if (formData.discount_name.length > 150) {
      newErrors.discount_name = "Discount name must be 150 characters or less";
    }

    if (!formData.discount_value || parseFloat(formData.discount_value) <= 0) {
      newErrors.discount_value = "Discount value must be greater than 0";
    } else if (parseFloat(formData.discount_value) > 100) {
      newErrors.discount_value = "Percentage discount cannot exceed 100%";
    }

    if (!formData.valid_from) {
      newErrors.valid_from = "Valid from date is required";
    }

    if (formData.valid_to && formData.valid_to <= formData.valid_from) {
      newErrors.valid_to = "Valid to must be after valid from";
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
      const dataToSave = {
        ...formData,
        discount_type: "PERCENT", // Ensure PERCENT is sent to API
        discount_value: parseFloat(formData.discount_value),
        valid_from: formData.valid_from.toLocaleDateString("en-CA"),
        valid_to: formData.valid_to ? formData.valid_to.toLocaleDateString("en-CA") : null,
      };

      await onSave(dataToSave, mode);
      toast({
        title: `Discount ${mode === "create" ? "created" : "updated"} successfully.`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });
      onClose();
    } catch (error) {
      toast({
        title: `Failed to ${mode === "create" ? "create" : "update"} discount.`,
        description: error.response?.data?.error || "An error occurred",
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

    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  const handleNumberChange = (value) => {
    setFormData((prev) => ({ ...prev, discount_value: value }));
    if (errors.discount_value) {
      setErrors((prev) => ({ ...prev, discount_value: "" }));
    }
  };

  const handleDateChange = (date, field) => {
    setFormData((prev) => ({ ...prev, [field]: date }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: "" }));
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="lg">
      <ModalOverlay backdropFilter="blur(4px)" bg="rgba(0,0,0,0.1)" />
      <ModalContent borderRadius="8px" border="1px solid #e8ecf1" overflow="hidden">
        <ModalHeader bg="white" borderBottom="1px solid #e8ecf1" py="16px" px="20px">
          <Text fontSize="14px" fontWeight="600" color="#2c3e50">
            {mode === "create" ? "Create New Discount" : "Edit Discount"}
          </Text>
        </ModalHeader>
        <ModalCloseButton />

        <form onSubmit={handleSubmit}>
          <ModalBody p="24px" bg="#F8FAFC">
            <VStack spacing="16px" align="stretch">
              <FormControl isRequired isInvalid={errors.discount_code}>
                <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" mb="4px">Discount Code</FormLabel>
                <Input
                  name="discount_code"
                  placeholder="e.g., WELCOME10"
                  value={formData.discount_code}
                  onChange={handleChange}
                  maxLength={50}
                  size="sm"
                  bg="white"
                  borderColor="#e8ecf1"
                  borderRadius="6px"
                  fontSize="12px"
                  _placeholder={{ color: "#b0b8c4" }}
                  _hover={{ borderColor: "#d0d5dd" }}
                  _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                />
                <FormErrorMessage fontSize="11px">{errors.discount_code}</FormErrorMessage>
              </FormControl>

              <FormControl isRequired isInvalid={errors.discount_name}>
                <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" mb="4px">Discount Name</FormLabel>
                <Input
                  name="discount_name"
                  placeholder="Enter discount name"
                  value={formData.discount_name}
                  onChange={handleChange}
                  maxLength={150}
                  size="sm"
                  bg="white"
                  borderColor="#e8ecf1"
                  borderRadius="6px"
                  fontSize="12px"
                  _placeholder={{ color: "#b0b8c4" }}
                  _hover={{ borderColor: "#d0d5dd" }}
                  _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                />
                <FormErrorMessage fontSize="11px">{errors.discount_name}</FormErrorMessage>
              </FormControl>

              <FormControl isRequired isInvalid={errors.discount_value}>
                <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" mb="4px">Discount Value (%)</FormLabel>
                <HStack spacing="12px">
                  <NumberInput
                    min={0}
                    max={100}
                    precision={2}
                    step={0.01}
                    value={formData.discount_value}
                    onChange={handleNumberChange}
                    size="sm"
                    w="140px"
                  >
                    <NumberInputField
                      placeholder="0.00"
                      bg="white"
                      borderColor="#e8ecf1"
                      borderRadius="6px"
                      fontSize="12px"
                      _placeholder={{ color: "#b0b8c4" }}
                      _hover={{ borderColor: "#d0d5dd" }}
                      _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                    />
                    <NumberInputStepper>
                      <NumberIncrementStepper />
                      <NumberDecrementStepper />
                    </NumberInputStepper>
                  </NumberInput>

                  <Flex bg="#f0fdf4" borderRadius="6px" px="10px" py="6px" align="center" border="1px solid #bbf7d0">
                    <FaPercentage size={10} color="#0d9488" />
                    <Text fontSize="12px" fontWeight="600" color="#0d9488" ml="4px">
                      {formData.discount_value || "0"}%
                    </Text>
                  </Flex>
                </HStack>
                <FormErrorMessage fontSize="11px">{errors.discount_value}</FormErrorMessage>
              </FormControl>

              <HStack width="100%" spacing="16px">
                <FormControl isRequired isInvalid={errors.valid_from} flex={1}>
                  <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" mb="4px">Valid From</FormLabel>
                  <DatePicker
                    selected={formData.valid_from}
                    onChange={(date) => handleDateChange(date, "valid_from")}
                    dateFormat="dd/MM/yyyy"
                    customInput={
                      <Input 
                        size="sm" 
                        bg="white" 
                        borderColor="#e8ecf1" 
                        borderRadius="6px" 
                        fontSize="12px"
                        _hover={{ borderColor: "#d0d5dd" }}
                        _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                      />
                    }
                    minDate={new Date()}
                  />
                  <FormErrorMessage fontSize="11px">{errors.valid_from}</FormErrorMessage>
                </FormControl>

                <FormControl isInvalid={errors.valid_to} flex={1}>
                  <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" mb="4px">Valid To (Optional)</FormLabel>
                  <DatePicker
                    selected={formData.valid_to}
                    onChange={(date) => handleDateChange(date, "valid_to")}
                    dateFormat="dd/MM/yyyy"
                    customInput={
                      <Input 
                        size="sm" 
                        bg="white" 
                        borderColor="#e8ecf1" 
                        borderRadius="6px" 
                        fontSize="12px"
                        _placeholder={{ color: "#b0b8c4" }}
                        _hover={{ borderColor: "#d0d5dd" }}
                        _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                      />
                    }
                    minDate={formData.valid_from}
                    isClearable
                    placeholderText="No end date"
                  />
                  <FormErrorMessage fontSize="11px">{errors.valid_to}</FormErrorMessage>
                </FormControl>
              </HStack>

              <FormControl display="flex" alignItems="center" mt="8px" bg="white" border="1px solid #e8ecf1" borderRadius="6px" p="12px" justifyContent="space-between">
                <FormLabel htmlFor="is_active" mb="0" fontSize="12px" color="#2c3e50" fontWeight="500">Active Status</FormLabel>
                <Switch id="is_active" name="is_active" isChecked={formData.is_active} onChange={handleChange} colorScheme="green" />
              </FormControl>

              {parseFloat(formData.discount_value) > 50 && (
                <Alert status="warning" bg="#fffbeb" border="1px solid #fef3c7" borderRadius="6px" py="8px">
                  <AlertIcon color="#d97706" boxSize={3} />
                  <Text fontSize="11px" color="#5f6b7a">High percentage discount ({formData.discount_value}%). Consider business impact.</Text>
                </Alert>
              )}
            </VStack>
          </ModalBody>

          <ModalFooter bg="white" borderTop="1px solid #e8ecf1">
            <Button variant="ghost" mr="8px" onClick={onClose} size="sm" h="32px" px="14px" borderRadius="6px" fontSize="12px" color="#5f6b7a" _hover={{ bg: "#f5f7fa" }}>
              Cancel
            </Button>
            <Button
              bg="#1a73e8"
              color="white"
              type="submit"
              isLoading={isSubmitting}
              loadingText={mode === "create" ? "Creating..." : "Saving..."}
              size="sm"
              h="32px"
              px="16px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              _hover={{ bg: "#1557b0" }}
            >
              {mode === "create" ? "Create Discount" : "Save Changes"}
            </Button>
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  );
};

export default DiscountModal;