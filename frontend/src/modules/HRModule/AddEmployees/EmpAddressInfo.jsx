import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useEmployeeForm } from "../../../context/EmployeeFormContext";
import {
  Box,
  Heading,
  FormControl,
  FormLabel,
  Input,
  Select,
  SimpleGrid,
  Button,
  Flex,
  FormErrorMessage,
  Text,
  VStack,
} from "@chakra-ui/react";
import { FaArrowLeft, FaArrowRight } from "react-icons/fa";
import { validateEmployeeAddressInfo } from "../../../utils/validation";
import axios from "axios";

export function EmpAddressInfo() {
  const { formData, handleInputChange, errors, setErrors } = useEmployeeForm();
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const [countries, setCountries] = useState([]);
  const [showGeneralError, setShowGeneralError] = useState(false);

  const getCountries = async () => {
    setLoading(true);
    try {
      const response = await axios(
        `${import.meta.env.VITE_API_URL}/country-currencies/active`
      );
      setCountries(response.data.map((item) => item.country_name));
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    getCountries();
  }, []);

  const handleNext = () => {
    const newErrors = validateEmployeeAddressInfo(formData);
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      setShowGeneralError(true);
      return;
    }
    setShowGeneralError(false);
    navigate("/add-employee/bank-details");
  };

  const addressTypes = ["Home", "Work", "Other"];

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

  if (loading && countries.length === 0) {
    return (
      <Flex justify="center" align="center" h="300px">
        <VStack spacing={3}>
          <Box
            w="24px"
            h="24px"
            border="2.5px solid #EFEFEF"
            borderTopColor="#111111"
            borderRadius="50%"
            animation="spin 0.6s linear infinite"
            sx={{
              "@keyframes spin": { to: { transform: "rotate(360deg)" } },
            }}
          />
          <Text fontSize="13px" color="var(--hx-muted)">
            Loading location data…
          </Text>
        </VStack>
      </Flex>
    );
  }

  return (
    <Box>
      <Box mb="24px">
        <Text fontSize="13px" fontWeight="600" color="#161616" mb="16px">
          Residential & Location Details
        </Text>

        <SimpleGrid columns={{ base: 1, md: 2 }} spacing="16px">
          {/* Country */}
          <FormControl isInvalid={!!errors.country} isRequired>
            <FormLabel sx={labelStyle}>Country</FormLabel>
            <Select
              name="country"
              value={formData.country}
              onChange={handleInputChange}
              placeholder="Select country"
              {...inputStyle}
            >
              {countries.map((country) => (
                <option key={country} value={country}>
                  {country}
                </option>
              ))}
            </Select>
            <FormErrorMessage fontSize="13px">{errors.country}</FormErrorMessage>
          </FormControl>

          {/* Postal Code */}
          <FormControl isInvalid={!!errors.postalCode} isRequired>
            <FormLabel sx={labelStyle}>Postal / ZIP Code</FormLabel>
            <Input
              name="postalCode"
              value={formData.postalCode}
              onChange={handleInputChange}
              placeholder="e.g. 500001"
              {...inputStyle}
            />
            <FormErrorMessage fontSize="13px">
              {errors.postalCode}
            </FormErrorMessage>
          </FormControl>

          {/* Address Line 1 */}
          <FormControl isInvalid={!!errors.addressLine1} isRequired>
            <FormLabel sx={labelStyle}>Address Line 1</FormLabel>
            <Input
              name="addressLine1"
              value={formData.addressLine1}
              onChange={handleInputChange}
              placeholder="House/flat no, street name"
              {...inputStyle}
            />
            <FormErrorMessage fontSize="13px">
              {errors.addressLine1}
            </FormErrorMessage>
          </FormControl>

          {/* Address Line 2 */}
          <FormControl>
            <FormLabel sx={labelStyle}>Address Line 2</FormLabel>
            <Input
              name="addressLine2"
              value={formData.addressLine2}
              onChange={handleInputChange}
              placeholder="Apartment, suite, unit (optional)"
              {...inputStyle}
            />
          </FormControl>

          {/* Landmark */}
          <FormControl isInvalid={!!errors.landmark} isRequired>
            <FormLabel sx={labelStyle}>Landmark</FormLabel>
            <Input
              name="landmark"
              value={formData.landmark}
              onChange={handleInputChange}
              placeholder="Nearby landmark"
              {...inputStyle}
            />
            <FormErrorMessage fontSize="13px">
              {errors.landmark}
            </FormErrorMessage>
          </FormControl>

          {/* City */}
          <FormControl isInvalid={!!errors.city} isRequired>
            <FormLabel sx={labelStyle}>City</FormLabel>
            <Input
              name="city"
              value={formData.city}
              onChange={handleInputChange}
              placeholder="City / Town"
              {...inputStyle}
            />
            <FormErrorMessage fontSize="13px">{errors.city}</FormErrorMessage>
          </FormControl>

          {/* District */}
          <FormControl isInvalid={!!errors.district} isRequired>
            <FormLabel sx={labelStyle}>District</FormLabel>
            <Input
              name="district"
              value={formData.district}
              onChange={handleInputChange}
              placeholder="District"
              {...inputStyle}
            />
            <FormErrorMessage fontSize="13px">
              {errors.district}
            </FormErrorMessage>
          </FormControl>

          {/* State */}
          <FormControl isInvalid={!!errors.state} isRequired>
            <FormLabel sx={labelStyle}>State / Province</FormLabel>
            <Input
              name="state"
              value={formData.state}
              onChange={handleInputChange}
              placeholder="State / Region"
              {...inputStyle}
            />
            <FormErrorMessage fontSize="13px">{errors.state}</FormErrorMessage>
          </FormControl>

          {/* Address Type */}
          <FormControl>
            <FormLabel sx={labelStyle}>Address Type</FormLabel>
            <Select
              name="addressType"
              value={formData.addressType}
              onChange={handleInputChange}
              {...inputStyle}
            >
              {addressTypes.map((type) => (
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
          to="/add-employee/contact"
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
            ⚠️ Please fill in all required address fields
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
          Continue to Bank Details
        </Button>
      </Flex>
    </Box>
  );
}
