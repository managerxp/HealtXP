import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useEmployeeForm } from "../../../context/EmployeeFormContext";
import {
  Box,
  Heading,
  FormControl,
  FormLabel,
  Input,
  SimpleGrid,
  useToast,
  Button,
  Flex,
  HStack,
  FormErrorMessage,
  Text,
} from "@chakra-ui/react";
import { employeeAPI } from "../../../utils/api";
import { FaArrowLeft, FaCheck, FaUndo, FaUniversity } from "react-icons/fa";
import {
  validateEmployeeAddressInfo,
  validateEmployeeBasicInfo,
  validateEmployeeContactInfo,
  validateEmployeeBankDetails,
} from "../../../utils/validation";

export function EmpBankDetailsInfo() {
  const { formData, handleInputChange, resetForm, errors, setErrors } =
    useEmployeeForm();
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const toast = useToast();

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    setLoading(true);

    const allErrors = {
      ...validateEmployeeBasicInfo(formData),
      ...validateEmployeeContactInfo(formData),
      ...validateEmployeeAddressInfo(formData),
      ...validateEmployeeBankDetails(formData),
    };

    if (Object.keys(allErrors).length > 0) {
      setErrors(allErrors);
      toast({
        title: "Incomplete Form",
        description: "Please fill in all required fields before submitting.",
        status: "error",
        duration: 4000,
        isClosable: true,
      });
      setLoading(false);
      return;
    }

    try {
      const submitData = new FormData();

      const payload = {
        ...formData,
        role: Array.isArray(formData.role)
          ? formData.role.map((r) => r.value).join(",")
          : formData.role || "",
      };

      Object.keys(payload).forEach((key) => {
        if (
          key !== "photoUrl" &&
          key !== "signatureUrl" &&
          payload[key] !== null &&
          payload[key] !== undefined &&
          payload[key] !== ""
        ) {
          submitData.append(key, payload[key]);
        }
      });

      if (payload.photoUrl) {
        submitData.append("photo", payload.photoUrl);
      }

      if (payload.signatureUrl) {
        submitData.append("signature", payload.signatureUrl);
      }

      const response = await employeeAPI.createEmployee(submitData);
      const createdEmp =
        response?.data?.data ||
        response?.data?.employee ||
        response?.data;
      const newEmpId = createdEmp?.employee_id;
      const login = response?.data?.credentials;

      toast({
        title: "Employee Registered",
        description: login?.email
          ? `Sign-in: ${login.email}. Temporary password: ${login.password} (shown only now).`
          : "Employee record created successfully.",
        status: "success",
        duration: login?.email ? null : 3500, // stays until closed, so the password can be copied
        isClosable: true,
      });

      resetForm();
      navigate(
        newEmpId ? `/tab-access/create?employee_id=${newEmpId}` : "/tab-access/create"
      );
    } catch (error) {
      console.error("Error creating Employee:", error);
      toast({
        title: "Registration Failed",
        description:
          error.response?.data?.message ||
          "Failed to add employee. Please try again.",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const inputStyle = {
    h: "34px",
    fontSize: "14px",
    color: "#161616",
    borderColor: "#EFEFEF",
    borderRadius: "6px",
    bg: "white",
    _hover: { borderColor: "#d0d5dd" },
    _focus: { borderColor: "#111111", boxShadow: "none" },
  };

  const labelStyle = {
    fontSize: "13px",
    fontWeight: "500",
    color: "#5f6b7a",
    mb: "4px",
  };

  return (
    <Box>
      <Box mb="24px">
        <Text fontSize="13px" fontWeight="600" color="#161616" mb="16px">
          Salary Disbursement & Banking Information
        </Text>

        <SimpleGrid columns={{ base: 1, md: 2 }} spacing="16px">
          {/* Account Holder Name */}
          <FormControl isInvalid={!!errors.accountHolderName} isRequired>
            <FormLabel sx={labelStyle}>Account Holder Name</FormLabel>
            <Input
              name="accountHolderName"
              value={formData.accountHolderName}
              onChange={handleInputChange}
              placeholder="Full name as in bank records"
              {...inputStyle}
            />
            <FormErrorMessage fontSize="13px">
              {errors.accountHolderName}
            </FormErrorMessage>
          </FormControl>

          {/* Bank Name */}
          <FormControl isInvalid={!!errors.bankName} isRequired>
            <FormLabel sx={labelStyle}>Bank Name</FormLabel>
            <Input
              name="bankName"
              value={formData.bankName}
              onChange={handleInputChange}
              placeholder="e.g. State Bank of India, HDFC Bank"
              {...inputStyle}
            />
            <FormErrorMessage fontSize="13px">
              {errors.bankName}
            </FormErrorMessage>
          </FormControl>

          {/* Account Number */}
          <FormControl isInvalid={!!errors.accountNumber} isRequired>
            <FormLabel sx={labelStyle}>Account Number</FormLabel>
            <Input
              name="accountNumber"
              value={formData.accountNumber}
              onChange={handleInputChange}
              placeholder="Enter bank account number"
              {...inputStyle}
            />
            <FormErrorMessage fontSize="13px">
              {errors.accountNumber}
            </FormErrorMessage>
          </FormControl>

          {/* IFSC Code */}
          <FormControl isInvalid={!!errors.ifscCode} isRequired>
            <FormLabel sx={labelStyle}>IFSC / SWIFT Code</FormLabel>
            <Input
              name="ifscCode"
              value={formData.ifscCode}
              onChange={handleInputChange}
              placeholder="e.g. SBIN0001234"
              {...inputStyle}
            />
            <FormErrorMessage fontSize="13px">
              {errors.ifscCode}
            </FormErrorMessage>
          </FormControl>

          {/* Branch Name */}
          <FormControl isInvalid={!!errors.branchName} isRequired>
            <FormLabel sx={labelStyle}>Branch Name</FormLabel>
            <Input
              name="branchName"
              value={formData.branchName}
              onChange={handleInputChange}
              placeholder="e.g. Main Branch, Jubilee Hills"
              {...inputStyle}
            />
            <FormErrorMessage fontSize="13px">
              {errors.branchName}
            </FormErrorMessage>
          </FormControl>
        </SimpleGrid>
      </Box>

      {/* ── Footer Navigation ── */}
      <Flex
        justify="space-between"
        align="center"
        pt="16px"
        borderTop="1px solid #EFEFEF"
      >
        <HStack spacing="8px">
          <Button
            as={Link}
            to="/add-employee/address"
            variant="outline"
            borderColor="#d0d5dd"
            color="#5f6b7a"
            size="sm"
            h="32px"
            px="14px"
            borderRadius="6px"
            fontSize="13px"
            fontWeight="500"
            leftIcon={<FaArrowLeft fontSize="13px" />}
            _hover={{ bg: "#f5f7fa" }}
            transition="background 0.1s"
          >
            Previous
          </Button>

          <Button
            type="button"
            variant="outline"
            borderColor="#d0d5dd"
            color="#5f6b7a"
            size="sm"
            h="32px"
            px="12px"
            borderRadius="6px"
            fontSize="13px"
            fontWeight="500"
            leftIcon={<FaUndo fontSize="13px" />}
            onClick={resetForm}
            isDisabled={loading}
            _hover={{ bg: "#f5f7fa" }}
          >
            Reset
          </Button>
        </HStack>

        <Button
          bg="#111111"
          color="white"
          size="sm"
          h="32px"
          px="18px"
          borderRadius="6px"
          fontSize="13px"
          fontWeight="500"
          rightIcon={<FaCheck fontSize="13px" />}
          isLoading={loading}
          loadingText="Registering Employee…"
          _hover={{ bg: "#262629" }}
          _active={{ bg: "#111111" }}
          transition="background 0.1s"
          onClick={handleSubmit}
        >
          Complete Registration
        </Button>
      </Flex>
    </Box>
  );
}
