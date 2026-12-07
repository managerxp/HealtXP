// ServicePackageModal.jsx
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
  Textarea,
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
  Badge,
} from "@chakra-ui/react";
import DatePicker from "react-datepicker";
import "../react-datepicker.css";
import { useAuth } from "../../../context/AuthContext";

const ServicePackageModal = ({
  isOpen,
  onClose,
  mode = "create",
  packageData = null,
  onSave,
  setSelectedPackage,
}) => {
  const { employeeId } = useAuth();
  const toast = useToast();
  const [formData, setFormData] = useState({
    package_code: "",
    package_name: "",
    description: "",
    total_cost: "",
    valid_from: new Date(),
    valid_to: null,
    is_active: true,
  });
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Initialize form when modal opens
  useEffect(() => {
    if (isOpen) {
      if (mode === "edit" && packageData) {
        setFormData({
          package_code: packageData.package_code || "",
          package_name: packageData.package_name || "",
          description: packageData.description || "",
          total_cost: packageData.total_cost || "",
          valid_from: packageData.valid_from
            ? new Date(packageData.valid_from)
            : new Date(),
          valid_to: packageData.valid_to
            ? new Date(packageData.valid_to)
            : null,
          is_active:
            packageData.is_active !== undefined ? packageData.is_active : true,
        });
      } else {
        setFormData({
          package_code: "",
          package_name: "",
          description: "",
          total_cost: "",
          valid_from: new Date(),
          valid_to: null,
          is_active: true,
          created_by: employeeId ? employeeId : null,
        });
      }
      setErrors({});
    }
  }, [isOpen, mode, packageData]);

  const validateForm = () => {
    const newErrors = {};

    if (!formData.package_code.trim()) {
      newErrors.package_code = "Package code is required";
    } else if (formData.package_code.length > 50) {
      newErrors.package_code = "Package code must be 50 characters or less";
    }

    if (!formData.package_name.trim()) {
      newErrors.package_name = "Package name is required";
    } else if (formData.package_name.length > 150) {
      newErrors.package_name = "Package name must be 150 characters or less";
    }

    if (!formData.total_cost || parseFloat(formData.total_cost) <= 0) {
      newErrors.total_cost = "Total cost must be greater than 0";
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
      // Format dates for API
      const dataToSave = {
        ...formData,
        total_cost: parseFloat(formData.total_cost),
        valid_from: formData.valid_from.toLocaleDateString("en-CA"),
        valid_to: formData.valid_to
          ? formData.valid_to.toLocaleDateString("en-CA")
          : null,
      };

      await onSave(dataToSave, mode);
      toast({
        title: `Package ${
          mode === "create" ? "created" : "updated"
        } successfully.`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });
      onClose();
    } catch (error) {
      toast({
        title: `Failed to ${mode === "create" ? "create" : "update"} package.`,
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

  const handleNumberChange = (value, name = "total_cost") => {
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

  const formatCurrency = (value) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 2,
    }).format(value || 0);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="lg">
      <ModalOverlay />
      <ModalContent>
        <ModalHeader>
          {mode === "create"
            ? "Create New Service Package"
            : "Edit Service Package"}
        </ModalHeader>
        <ModalCloseButton />

        <form onSubmit={handleSubmit}>
          <ModalBody>
            <VStack spacing={4}>
              <FormControl isRequired isInvalid={errors.package_code}>
                <FormLabel>Package Code</FormLabel>
                <Input
                  name="package_code"
                  placeholder="Enter unique package code (e.g., PKG-001)"
                  value={formData.package_code}
                  onChange={handleChange}
                  maxLength={50}
                />
                <FormErrorMessage>{errors.package_code}</FormErrorMessage>
                <Badge colorScheme="blue" mt={1} fontSize="xs">
                  Must be unique
                </Badge>
              </FormControl>

              <FormControl isRequired isInvalid={errors.package_name}>
                <FormLabel>Package Name</FormLabel>
                <Input
                  name="package_name"
                  placeholder="Enter package name"
                  value={formData.package_name}
                  onChange={handleChange}
                  maxLength={150}
                />
                <FormErrorMessage>{errors.package_name}</FormErrorMessage>
              </FormControl>

              <FormControl>
                <FormLabel>Description</FormLabel>
                <Textarea
                  name="description"
                  placeholder="Enter package description"
                  value={formData.description}
                  onChange={handleChange}
                  rows={3}
                />
              </FormControl>

              <FormControl isRequired isInvalid={errors.total_cost}>
                <FormLabel>Total Package Cost</FormLabel>
                <HStack>
                  <NumberInput
                    min={0}
                    precision={2}
                    step={0.01}
                    value={formData.total_cost}
                    onChange={(value) =>
                      handleNumberChange(value, "total_cost")
                    }
                    width="100%"
                  >
                    <NumberInputField placeholder="Enter total cost" />
                    <NumberInputStepper>
                      <NumberIncrementStepper />
                      <NumberDecrementStepper />
                    </NumberInputStepper>
                  </NumberInput>
                  <Input
                    value={formatCurrency(formData.total_cost)}
                    readOnly
                    width="200px"
                    bg="gray.50"
                    fontWeight="bold"
                  />
                </HStack>
                <FormErrorMessage>{errors.total_cost}</FormErrorMessage>
              </FormControl>

              <HStack width="100%" spacing={4}>
                <FormControl isRequired isInvalid={errors.valid_from}>
                  <FormLabel>Valid From</FormLabel>
                  <DatePicker
                    selected={formData.valid_from}
                    onChange={(date) => handleDateChange(date, "valid_from")}
                    dateFormat="dd/MM/yyyy"
                    className="chakra-input css-1l4j2co"
                    minDate={new Date()}
                  />
                  <FormErrorMessage>{errors.valid_from}</FormErrorMessage>
                </FormControl>

                <FormControl isInvalid={errors.valid_to}>
                  <FormLabel>Valid To (Optional)</FormLabel>
                  <DatePicker
                    selected={formData.valid_to}
                    onChange={(date) => handleDateChange(date, "valid_to")}
                    dateFormat="dd/MM/yyyy"
                    className="chakra-input css-1l4j2co"
                    minDate={formData.valid_from}
                    isClearable
                    placeholderText="No end date"
                  />
                  <FormErrorMessage>{errors.valid_to}</FormErrorMessage>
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
              {mode === "create" ? "Create Package" : "Save Changes"}
            </Button>
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  );
};

export default ServicePackageModal;
