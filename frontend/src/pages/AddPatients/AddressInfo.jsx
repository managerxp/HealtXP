import React, { useState, useEffect } from "react";
import { usePatientForm } from "../../context/PatientFormContext";
import { Link, useNavigate } from "react-router-dom";
import {
  Box,
  Heading,
  FormControl,
  FormLabel,
  Input,
  Select,
  Button,
  Text,
  Flex,
  SimpleGrid,
  FormErrorMessage,
  VStack,
} from "@chakra-ui/react";
import { FaArrowLeft, FaArrowRight } from "react-icons/fa";
import { validateAddressInfo } from "../../utils/validation";
import axios from "axios";
import AddressSearch from "./AddressSearch";

function AddressInfo() {
  const { formData, setFormData, handleInputChange, errors, setErrors } = usePatientForm();
  const [pinNote, setPinNote] = useState("");
  const navigate = useNavigate();
  const [showGeneralError, setShowGeneralError] = useState(false);
  const [countries, setCountries] = useState([]);
  const [loading, setLoading] = useState(false);

  const handleNext = () => {
    const newErrors = validateAddressInfo(formData);
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      setShowGeneralError(true);
      return;
    }
    setShowGeneralError(false);
    navigate("/add-patient/identification");
  };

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

  // Indian PIN code -> city, district, state (free India Post lookup; only the 6 digits leave this page)
  const handlePin = async (e) => {
    handleInputChange(e);
    const pin = e.target.value.trim();
    setPinNote("");
    if (!/^\d{6}$/.test(pin) || (formData.Country && formData.Country !== "India")) return;
    try {
      const { data } = await axios.get(`https://api.postalpincode.in/pincode/${pin}`, { timeout: 6000 });
      const office = data?.[0]?.Status === "Success" ? data[0].PostOffice?.[0] : null;
      if (!office) return setPinNote("PIN code not found. Please type the city and state.");
      const known = (v) => (v && v !== "NA" ? v : "");
      setFormData((prev) => ({
        ...prev,
        City: known(office.Block) || known(office.District) || prev.City,
        District: known(office.District) || prev.District,
        State: known(office.State) || prev.State,
        Country: countries.includes("India") ? "India" : prev.Country,
      }));
      setErrors((prev) => ({ ...prev, City: "", State: "", District: "", Country: "" }));
      setPinNote("City, district and state filled from the PIN code. Please check them.");
    } catch {
      setPinNote("Could not look up the PIN code. Please type the city and state.");
    }
  };

  const addressTypes = ["Home", "Work", "Other"];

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

  if (loading && countries.length === 0) {
    return (
      <Flex justify="center" align="center" h="300px">
        <VStack spacing={3}>
          <Box
            w="24px"
            h="24px"
            border="2.5px solid #e8ecf1"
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
      <Box mb="18px">
        <Text fontSize="15px" fontWeight="650" color="#161616" mb="12px">
          Residential & Postal Address
        </Text>

        <AddressSearch
          countries={countries}
          onPick={(a) => {
            setFormData((prev) => ({ ...prev, ...a }));
            setErrors({});
            setPinNote("");
          }}
        />

        <SimpleGrid columns={{ base: 1, md: 2, xl: 3 }} spacing="14px">
          {/* Country */}
          <FormControl isInvalid={!!errors.Country} isRequired>
            <FormLabel sx={labelStyle}>Country</FormLabel>
            <Select
              name="Country"
              value={formData.Country}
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
            <FormErrorMessage fontSize="13px">{errors.Country}</FormErrorMessage>
          </FormControl>

          {/* Postal Code */}
          <FormControl isInvalid={!!errors.PostalCode} isRequired>
            <FormLabel sx={labelStyle}>Postal / ZIP Code</FormLabel>
            <Input
              name="PostalCode"
              value={formData.PostalCode}
              onChange={handlePin}
              inputMode="numeric"
              maxLength={6}
              placeholder="e.g. 500001"
              {...inputStyle}
            />
            <FormErrorMessage fontSize="13px">
              {errors.PostalCode}
            </FormErrorMessage>
            {pinNote && !errors.PostalCode && (
              <Text fontSize="13px" color="var(--hx-ink-2)" mt="4px">{pinNote}</Text>
            )}
          </FormControl>

          {/* Address Line 1 */}
          <FormControl isInvalid={!!errors.AddressLine1} isRequired>
            <FormLabel sx={labelStyle}>Address (house no, street)</FormLabel>
            <Input
              name="AddressLine1"
              value={formData.AddressLine1}
              onChange={handleInputChange}
              placeholder="House/flat no, street name"
              {...inputStyle}
            />
            <FormErrorMessage fontSize="13px">
              {errors.AddressLine1}
            </FormErrorMessage>
          </FormControl>

          {/* Address Line 2 */}
          <FormControl>
            <FormLabel sx={labelStyle}>Address Line 2</FormLabel>
            <Input
              name="AddressLine2"
              value={formData.AddressLine2}
              onChange={handleInputChange}
              placeholder="Apartment, suite, unit (optional)"
              {...inputStyle}
            />
          </FormControl>

          {/* Landmark */}
          <FormControl isInvalid={!!errors.Landmark}>
            <FormLabel sx={labelStyle}>Landmark (optional)</FormLabel>
            <Input
              name="Landmark"
              value={formData.Landmark}
              onChange={handleInputChange}
              placeholder="Nearby landmark"
              {...inputStyle}
            />
            <FormErrorMessage fontSize="13px">
              {errors.Landmark}
            </FormErrorMessage>
          </FormControl>

          {/* City */}
          <FormControl isInvalid={!!errors.City} isRequired>
            <FormLabel sx={labelStyle}>City</FormLabel>
            <Input
              name="City"
              value={formData.City}
              onChange={handleInputChange}
              placeholder="City / Town"
              {...inputStyle}
            />
            <FormErrorMessage fontSize="13px">{errors.City}</FormErrorMessage>
          </FormControl>

          {/* District */}
          <FormControl isInvalid={!!errors.District}>
            <FormLabel sx={labelStyle}>District</FormLabel>
            <Input
              name="District"
              value={formData.District}
              onChange={handleInputChange}
              placeholder="District"
              {...inputStyle}
            />
            <FormErrorMessage fontSize="13px">
              {errors.District}
            </FormErrorMessage>
          </FormControl>

          {/* State */}
          <FormControl isInvalid={!!errors.State} isRequired>
            <FormLabel sx={labelStyle}>State / Province</FormLabel>
            <Input
              name="State"
              value={formData.State}
              onChange={handleInputChange}
              placeholder="State / Region"
              {...inputStyle}
            />
            <FormErrorMessage fontSize="13px">{errors.State}</FormErrorMessage>
          </FormControl>

          {/* Address Type */}
          <FormControl>
            <FormLabel sx={labelStyle}>Address Type</FormLabel>
            <Select
              name="AddressType"
              value={formData.AddressType}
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
        borderTop="1px solid #e8ecf1"
      >
        <Button
          as={Link}
          to="/add-patient/contact"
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
          Continue to Identification
        </Button>
      </Flex>
    </Box>
  );
}

export default AddressInfo;
