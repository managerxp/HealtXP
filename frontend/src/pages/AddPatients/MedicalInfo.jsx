import { useWorkspacePage } from "../../context/WorkspacePages";
import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { usePatientForm } from "../../context/PatientFormContext";
import {
  Box,
  Heading,
  FormControl,
  FormLabel,
  Textarea,
  Button,
  Text,
  Flex,
  SimpleGrid,
  useToast,
  HStack,
  Icon,
} from "@chakra-ui/react";
import { FaArrowLeft, FaCheck, FaUndo, FaNotesMedical } from "react-icons/fa";
import { patientAPI, patientSchemeMappingAPI } from "../../utils/api";
import {
  validateBasicInfo,
  validateContactInfo,
  validateAddressInfo,
  validateIdentificationInfo,
} from "../../utils/validation";

function MedicalInfo() {
  const { formData, handleInputChange, resetForm, setErrors } =
    usePatientForm();
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const canViewDirectory = useWorkspacePage("/patients");
  const canCheckIn = useWorkspacePage("/opd-checkin");
  const { state } = useLocation();
  const autoSubmitted = useRef(false);
  const toast = useToast();

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();

    const steps = [
      ["basic", validateBasicInfo], ["contact", validateContactInfo],
      ["address", validateAddressInfo], ["identification", validateIdentificationInfo],
    ];
    const results = steps.map(([path, validate]) => [path, validate(formData)]);
    const incomplete = results.find(([, errors]) => Object.keys(errors).length);
    if (incomplete) {
      setErrors(Object.assign({}, ...results.map(([, errors]) => errors)));
      navigate("/add-patient/" + incomplete[0]);
      toast({
        title: "Incomplete Form",
        description: "Please fill in all required fields before submitting.",
        status: "error",
        duration: 4000,
        isClosable: true,
      });
      return;
    }

    setLoading(true);

    try {
      const submitData = new FormData();

      Object.keys(formData).forEach((key) => {
        if (
          key !== "photo" &&
          key !== "scheme_Document" &&
          key !== "scheme_id" &&
          key !== "valid_from" &&
          key !== "valid_to" &&
          formData[key] !== null &&
          formData[key] !== undefined &&
          formData[key] !== ""
        ) {
          submitData.append(key, formData[key]);
        }
      });

      if (formData.photo) {
        submitData.append("photo", formData.photo);
      }

      const response = await patientAPI.createPatient(submitData);
      const newPatientId = response.data.data.patient_id;

      if (formData.scheme_id) {
        const schemeData = new FormData();
        schemeData.append("patient_id", newPatientId);
        schemeData.append("scheme_id", formData.scheme_id.value);
        schemeData.append("valid_from", formData.valid_from);
        if (formData.valid_to) schemeData.append("valid_to", formData.valid_to);

        if (formData.scheme_Document instanceof File) {
          schemeData.append("document", formData.scheme_Document);
        }

        await patientSchemeMappingAPI.addMapping(schemeData);
      }

      toast({
        title: "Patient Registered",
        description: "Patient record created successfully in registry.",
        status: "success",
        duration: 3000,
        isClosable: true,
      });

      resetForm();
      if (canCheckIn) navigate(`/opd-checkin?patient=${newPatientId}`);
      else navigate(canViewDirectory ? "/patients" : "/add-patient/basic");
    } catch (error) {
      console.error("Error creating patient:", error);
      toast({
        title: "Registration Failed",
        description:
          error.response?.data?.message ||
          "Failed to add patient record. Please try again.",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  // "Register now" on the contact step lands here and saves without the optional steps.
  useEffect(() => {
    if (!state?.submitNow || autoSubmitted.current) return;
    autoSubmitted.current = true;
    handleSubmit();
  }, []);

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
          Medical History & Clinical Notes
        </Text>

        <SimpleGrid columns={{ base: 1, md: 2 }} spacing="16px">
          <FormControl gridColumn={{ base: "1", md: "span 2" }}>
            <FormLabel sx={labelStyle}>Known Allergies</FormLabel>
            <Textarea
              name="Allergies"
              value={formData.Allergies || ""}
              onChange={handleInputChange}
              placeholder="List any known food, drug, latex, or environmental allergies (e.g. Penicillin, Peanuts, Pollen)..."
              rows={4}
              fontSize="14px"
              color="#161616"
              borderColor="#e8ecf1"
              borderRadius="6px"
              bg="white"
              _hover={{ borderColor: "#d0d5dd" }}
              _focus={{ borderColor: "#A39AF5", boxShadow: "0 0 0 1px #A39AF5" }}
            />
            <Text fontSize="13px" color="var(--hx-muted)" mt="6px">
              Leave blank if no known allergies or medical restrictions apply.
            </Text>
          </FormControl>
        </SimpleGrid>
      </Box>

      {/* ── Footer Navigation ── */}
      <Flex
        wrap="wrap" gap={2}
        justify="space-between"
        align="center"
        pt="16px"
        borderTop="1px solid #e8ecf1"
      >
        <HStack spacing="8px">
          <Button
            as={Link}
            to="/add-patient/identification"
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
          loadingText="Registering Patient…"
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

export default MedicalInfo;