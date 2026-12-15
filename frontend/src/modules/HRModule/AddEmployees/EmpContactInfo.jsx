import React, { useState } from "react";
import { useEmployeeForm } from "../../../context/EmployeeFormContext";
import {
  Box,
  Heading,
  FormControl,
  FormLabel,
  Input,
  Select,
  SimpleGrid,
  Text,
  Button,
  Flex,
  FormErrorMessage,
} from "@chakra-ui/react";
import { Link, useNavigate } from "react-router-dom";
import { validateEmployeeContactInfo } from "../../../utils/validation";
import { FaArrowLeft, FaArrowRight } from "react-icons/fa";

export function EmpContactInfo() {
  const { formData, handleInputChange, errors, setErrors } = useEmployeeForm();
  const [showGeneralError, setShowGeneralError] = useState(false);
  const navigate = useNavigate();

  const contactTypes = ["Primary", "Secondary", "Emergency"];

  const handleNext = () => {
    const newErrors = validateEmployeeContactInfo(formData);
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      setShowGeneralError(true);
      return;
    }
    setShowGeneralError(false);
    navigate("/add-employee/address");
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
          Contact & Communication Details
        </Text>

        <SimpleGrid columns={{ base: 1, md: 2 }} spacing="16px">
          {/* Phone Number */}
          <FormControl isInvalid={!!errors.phoneNumber} isRequired>
            <FormLabel sx={labelStyle}>Primary Phone Number</FormLabel>
            <Input
              type="tel"
              name="phoneNumber"
              value={formData.phoneNumber}
              onChange={handleInputChange}
              placeholder="e.g. +91 98765 43210"
              {...inputStyle}
            />
            <FormErrorMessage fontSize="13px">
              {errors.phoneNumber}
            </FormErrorMessage>
          </FormControl>

          {/* Email Address */}
          <FormControl isInvalid={!!errors.emailId} isRequired>
            <FormLabel sx={labelStyle}>Official / Primary Email</FormLabel>
            <Input
              type="email"
              name="emailId"
              value={formData.emailId}
              onChange={handleInputChange}
              placeholder="e.g. employee@hospital.org"
              {...inputStyle}
            />
            <FormErrorMessage fontSize="13px">
              {errors.emailId}
            </FormErrorMessage>
          </FormControl>

          {/* Emergency Contact Name */}
          <FormControl>
            <FormLabel sx={labelStyle}>Emergency Contact Name</FormLabel>
            <Input
              name="emergencyContactName"
              value={formData.emergencyContactName}
              onChange={handleInputChange}
              placeholder="e.g. Anita Varghese"
              {...inputStyle}
            />
          </FormControl>

          {/* Emergency Contact Phone */}
          <FormControl isInvalid={!!errors.emergencyContactNo} isRequired>
            <FormLabel sx={labelStyle}>Emergency Contact Phone</FormLabel>
            <Input
              type="tel"
              name="emergencyContactNo"
              value={formData.emergencyContactNo}
              onChange={handleInputChange}
              placeholder="e.g. +91 98765 43211"
              {...inputStyle}
            />
            <FormErrorMessage fontSize="13px">
              {errors.emergencyContactNo}
            </FormErrorMessage>
          </FormControl>

          {/* Guardian Name */}
          <FormControl>
            <FormLabel sx={labelStyle}>Guardian / Next of Kin Name</FormLabel>
            <Input
              name="guardianName"
              value={formData.guardianName}
              onChange={handleInputChange}
              placeholder="Enter guardian name"
              {...inputStyle}
            />
          </FormControl>

          {/* Guardian Contact No */}
          <FormControl>
            <FormLabel sx={labelStyle}>Guardian Contact Number</FormLabel>
            <Input
              type="tel"
              name="guardianContactNo"
              value={formData.guardianContactNo}
              onChange={handleInputChange}
              placeholder="Enter guardian phone number"
              {...inputStyle}
            />
          </FormControl>

          {/* Contact Type */}
          <FormControl>
            <FormLabel sx={labelStyle}>Contact Priority Type</FormLabel>
            <Select
              name="contactType"
              value={formData.contactType}
              onChange={handleInputChange}
              {...inputStyle}
            >
              {contactTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </Select>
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
        <Button
          as={Link}
          to="/add-employee/basic"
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

        {showGeneralError && (
          <Text fontSize="13px" color="var(--hx-danger)" fontWeight="500">
            ⚠️ Please fill in all required contact fields
          </Text>
        )}

        <Button
          bg="#111111"
          color="white"
          size="sm"
          h="32px"
          px="16px"
          borderRadius="6px"
          fontSize="13px"
          fontWeight="500"
          rightIcon={<FaArrowRight fontSize="13px" />}
          _hover={{ bg: "#262629" }}
          _active={{ bg: "#111111" }}
          transition="background 0.1s"
          onClick={handleNext}
        >
          Continue to Address
        </Button>
      </Flex>
    </Box>
  );
}
