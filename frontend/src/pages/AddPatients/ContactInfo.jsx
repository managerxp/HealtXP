import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { usePatientForm } from "../../context/PatientFormContext";
import {
  Box,
  Heading,
  FormControl,
  FormLabel,
  Input,
  Select,
  SimpleGrid,
  Flex,
  Button,
  FormErrorMessage,
  Text,
} from "@chakra-ui/react";
import { FaArrowLeft, FaArrowRight } from "react-icons/fa";
import { validateContactInfo } from "../../utils/validation";

function ContactInfo() {
  const { formData, handleInputChange, errors, setErrors } = usePatientForm();
  const navigate = useNavigate();
  const [showGeneralError, setShowGeneralError] = useState(false);

  const handleNext = () => {
    const newErrors = validateContactInfo(formData);
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      setShowGeneralError(true);
      return;
    }
    setShowGeneralError(false);
    navigate("/add-patient/address");
  };

  const contactTypes = ["Primary", "Secondary", "Emergency"];

  const inputStyle = {
    h: "36px",
    fontSize: "14px",
    color: "#2c3e50",
    borderColor: "#cedae7",
    borderRadius: "6px",
    bg: "white",
    _hover: { borderColor: "#d0d5dd" },
    _focus: { borderColor: "#1763ce", boxShadow: "0 0 0 1px #1763ce" },
  };

  const labelStyle = {
    fontSize: "12px",
    fontWeight: "500",
    color: "#5f6b7a",
    mb: "4px",
  };

  return (
    <Box>
      <Box mb="18px">
        <Text fontSize="15px" fontWeight="650" color="#233b59" mb="12px">
          Contact & Communication Details
        </Text>

        <SimpleGrid columns={{ base: 1, md: 2, xl: 3 }} spacing="14px">
          <FormControl isInvalid={!!errors.EmailID} isRequired>
            <FormLabel sx={labelStyle}>Email Address</FormLabel>
            <Input
              type="email"
              name="EmailID"
              value={formData.EmailID}
              onChange={handleInputChange}
              placeholder="e.g. patient@example.com"
              {...inputStyle}
            />
            <FormErrorMessage fontSize="11px">{errors.EmailID}</FormErrorMessage>
          </FormControl>

          <FormControl isInvalid={!!errors.PhoneNumber} isRequired>
            <FormLabel sx={labelStyle}>Primary Phone Number</FormLabel>
            <Input
              type="tel"
              name="PhoneNumber"
              value={formData.PhoneNumber}
              onChange={handleInputChange}
              placeholder="e.g. +91 98765 43210"
              {...inputStyle}
            />
            <FormErrorMessage fontSize="11px">
              {errors.PhoneNumber}
            </FormErrorMessage>
          </FormControl>

          <FormControl>
            <FormLabel sx={labelStyle}>Emergency Contact Name</FormLabel>
            <Input
              name="EmergencyContactName"
              value={formData.EmergencyContactName}
              onChange={handleInputChange}
              placeholder="e.g. Jane Doe"
              {...inputStyle}
            />
          </FormControl>

          <FormControl isInvalid={!!errors.EmergencyContactNo} isRequired>
            <FormLabel sx={labelStyle}>Emergency Contact Phone</FormLabel>
            <Input
              type="tel"
              name="EmergencyContactNo"
              value={formData.EmergencyContactNo}
              onChange={handleInputChange}
              placeholder="e.g. +91 98765 43211"
              {...inputStyle}
            />
            <FormErrorMessage fontSize="11px">
              {errors.EmergencyContactNo}
            </FormErrorMessage>
          </FormControl>

          <FormControl>
            <FormLabel sx={labelStyle}>Guardian / Caregiver Name</FormLabel>
            <Input
              name="GuardianName"
              value={formData.GuardianName}
              onChange={handleInputChange}
              placeholder="Enter guardian name"
              {...inputStyle}
            />
          </FormControl>

          <FormControl>
            <FormLabel sx={labelStyle}>Guardian Contact Number</FormLabel>
            <Input
              type="tel"
              name="GuardianContactNo"
              value={formData.GuardianContactNo}
              onChange={handleInputChange}
              placeholder="Enter guardian phone number"
              {...inputStyle}
            />
          </FormControl>

          <FormControl>
            <FormLabel sx={labelStyle}>Attender Name</FormLabel>
            <Input
              name="AttenderName"
              value={formData.AttenderName}
              onChange={handleInputChange}
              placeholder="Enter attender name"
              {...inputStyle}
            />
          </FormControl>

          <FormControl isInvalid={!!errors.AttenderPhNo} isRequired>
            <FormLabel sx={labelStyle}>Attender Phone Number</FormLabel>
            <Input
              type="tel"
              name="AttenderPhNo"
              value={formData.AttenderPhNo}
              onChange={handleInputChange}
              placeholder="Enter attender phone number"
              {...inputStyle}
            />
            <FormErrorMessage fontSize="11px">
              {errors.AttenderPhNo}
            </FormErrorMessage>
          </FormControl>

          <FormControl>
            <FormLabel sx={labelStyle}>Contact Priority Type</FormLabel>
            <Select
              name="ContactType"
              value={formData.ContactType}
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
        borderTop="1px solid #e8ecf1"
      >
        <Button
          as={Link}
          to="/add-patient/basic"
          variant="outline"
          borderColor="#d0d5dd"
          color="#5f6b7a"
          size="sm"
          h="32px"
          px="14px"
          borderRadius="6px"
          fontSize="12px"
          fontWeight="500"
          leftIcon={<FaArrowLeft fontSize="10px" />}
          _hover={{ bg: "#f5f7fa" }}
          transition="background 0.1s"
        >
          Previous
        </Button>

        {showGeneralError && (
          <Text fontSize="11px" color="#dc2626" fontWeight="500">
            ⚠️ Please fill in all required contact fields
          </Text>
        )}

        <Button
          bg="#1a73e8"
          color="white"
          size="sm"
          h="32px"
          px="16px"
          borderRadius="6px"
          fontSize="12px"
          fontWeight="500"
          rightIcon={<FaArrowRight fontSize="10px" />}
          _hover={{ bg: "#1557b0" }}
          _active={{ bg: "#0d47a1" }}
          transition="background 0.1s"
          onClick={handleNext}
        >
          Continue to Address
        </Button>
      </Flex>
    </Box>
  );
}

export default ContactInfo;
