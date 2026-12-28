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

  const handleNext = (registerNow) => {
    const newErrors = validateContactInfo(formData);
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      setShowGeneralError(true);
      return;
    }
    setShowGeneralError(false);
    if (registerNow === true) navigate("/add-patient/medical", { state: { submitNow: true } });
    else navigate("/add-patient/address");
  };

  const contactTypes = ["Primary", "Secondary", "Emergency"];

  const inputStyle = {
    h: "36px",
    fontSize: "14px",
    color: "#161616",
    borderColor: "#E5E5E5",
    borderRadius: "6px",
    bg: "white",
    _hover: { borderColor: "#d0d5dd" },
    _focus: { borderColor: "#A39AF5", boxShadow: "0 0 0 1px #A39AF5" },
  };

  const labelStyle = {
    fontSize: "13px",
    fontWeight: "500",
    color: "#5f6b7a",
    mb: "4px",
  };

  return (
    <Box>
      <Box mb="18px">
        <Text fontSize="15px" fontWeight="650" color="#161616" mb="12px">
          Contact & Communication Details
        </Text>

        <SimpleGrid columns={{ base: 1, md: 2, xl: 3 }} spacing="14px">
          <FormControl isInvalid={!!errors.EmailID}>
            <FormLabel sx={labelStyle}>Email Address (optional)</FormLabel>
            <Input
              type="email"
              name="EmailID"
              value={formData.EmailID}
              onChange={handleInputChange}
              placeholder="name@domain.com"
              {...inputStyle}
            />
            <FormErrorMessage fontSize="13px">{errors.EmailID}</FormErrorMessage>
          </FormControl>

          <FormControl isInvalid={!!errors.PhoneNumber} isRequired>
            <FormLabel sx={labelStyle}>Mobile Number (WhatsApp)</FormLabel>
            <Input
              type="tel"
              name="PhoneNumber"
              value={formData.PhoneNumber}
              onChange={handleInputChange}
              placeholder="98765 43210"
              {...inputStyle}
            />
            <FormErrorMessage fontSize="13px">
              {errors.PhoneNumber}
            </FormErrorMessage>
          </FormControl>

          <FormControl isInvalid={!!errors.PrivacyConsent} gridColumn="1 / -1">
            <Flex align="center" gap="10px">
              <input
                id="privacy-consent"
                type="checkbox"
                checked={!!formData.PrivacyConsent}
                onChange={(e) => handleInputChange({ target: { name: "PrivacyConsent", value: e.target.checked } })}
                style={{ width: 16, height: 16 }}
              />
              <FormLabel htmlFor="privacy-consent" m="0" fontSize="13px" color="var(--hx-ink)">
                The patient (or their guardian, if under 18) has read the{" "}
                <a href="/privacy" target="_blank" rel="noreferrer" style={{ textDecoration: "underline" }}>privacy notice</a>{" "}
                and agrees to their details being used for their care and records. *
              </FormLabel>
            </Flex>
            <FormErrorMessage fontSize="13px">{errors.PrivacyConsent}</FormErrorMessage>
          </FormControl>

          <FormControl display="flex" alignItems="center" gap="10px" gridColumn={{ base: "1", md: "span 2" }}>
            <input
              id="whatsapp-opt-in"
              type="checkbox"
              checked={formData.WhatsAppOptIn !== false}
              onChange={(e) => handleInputChange({ target: { name: "WhatsAppOptIn", value: e.target.checked } })}
              style={{ width: 16, height: 16 }}
            />
            <FormLabel htmlFor="whatsapp-opt-in" m="0" fontSize="13px" color="var(--hx-ink)">
              Send lab reports and appointment updates to this number on WhatsApp
            </FormLabel>
          </FormControl>

          <FormControl>
            <FormLabel sx={labelStyle}>Emergency Contact Name</FormLabel>
            <Input
              name="EmergencyContactName"
              value={formData.EmergencyContactName}
              onChange={handleInputChange}
              placeholder="e.g. Sunita Pillai"
              {...inputStyle}
            />
          </FormControl>

          <FormControl isInvalid={!!errors.EmergencyContactNo}>
            <FormLabel sx={labelStyle}>Emergency Contact Phone</FormLabel>
            <Input
              type="tel"
              name="EmergencyContactNo"
              value={formData.EmergencyContactNo}
              onChange={handleInputChange}
              placeholder="e.g. +91 98765 43211"
              {...inputStyle}
            />
            <FormErrorMessage fontSize="13px">
              {errors.EmergencyContactNo}
            </FormErrorMessage>
          </FormControl>

          <FormControl isInvalid={!!errors.GuardianName}>
            <FormLabel sx={labelStyle}>Guardian / Caregiver Name</FormLabel>
            <Input
              name="GuardianName"
              value={formData.GuardianName}
              onChange={handleInputChange}
              placeholder="Enter guardian name"
              {...inputStyle}
            />
            <FormErrorMessage fontSize="13px">{errors.GuardianName}</FormErrorMessage>
          </FormControl>

          <FormControl isInvalid={!!errors.GuardianContactNo}>
            <FormLabel sx={labelStyle}>Guardian Contact Number</FormLabel>
            <Input
              type="tel"
              name="GuardianContactNo"
              value={formData.GuardianContactNo}
              onChange={handleInputChange}
              placeholder="Enter guardian phone number"
              {...inputStyle}
            />
            <FormErrorMessage fontSize="13px">{errors.GuardianContactNo}</FormErrorMessage>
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

          <FormControl isInvalid={!!errors.AttenderPhNo}>
            <FormLabel sx={labelStyle}>Attender Phone Number</FormLabel>
            <Input
              type="tel"
              name="AttenderPhNo"
              value={formData.AttenderPhNo}
              onChange={handleInputChange}
              placeholder="Enter attender phone number"
              {...inputStyle}
            />
            <FormErrorMessage fontSize="13px">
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
          onClick={() => handleNext()}
        >
          Continue to Address
        </Button>
        <Button size="sm" h="32px" px="16px" borderRadius="6px" fontSize="13px" variant="outline" onClick={() => handleNext(true)}>
          Register now, skip the rest
        </Button>
      </Flex>
    </Box>
  );
}

export default ContactInfo;
