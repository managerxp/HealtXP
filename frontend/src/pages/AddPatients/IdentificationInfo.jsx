import React, { useEffect, useState } from "react";
import { usePatientForm } from "../../context/PatientFormContext";
import { Link, useNavigate } from "react-router-dom";
import {
  Box,
  Heading,
  FormControl,
  FormLabel,
  Input,
  SimpleGrid,
  Button,
  Flex,
  FormErrorMessage,
  Text,
  RadioGroup,
  Radio,
  HStack,
  useToast,
  Grid,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  VStack,
  Icon,
} from "@chakra-ui/react";
import {
  FaArrowLeft,
  FaArrowRight,
  FaFileContract,
  FaUpload,
  FaCheckCircle,
} from "react-icons/fa";
import { validateIdentificationInfo } from "../../utils/validation";
import { schemeMasterAPI } from "../../utils/api";
import ReactSelect from "react-select";
import AbhaModal from "./AbhaModal";
import { SHOW_ABDM } from "../../utils/api";

function IdentificationInfo() {
  const toast = useToast();
  const {
    formData,
    setFormData,
    scheme_Document,
    handleInputChange,
    errors,
    setErrors,
  } = usePatientForm();
  const [showGeneralError, setShowGeneralError] = useState(false);
  const [schemeAvailable, setSchemeAvailable] = useState(
    formData.scheme_id ? "yes" : "no"
  );
  const [openSchemeModal, setOpenSchemeModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [abhaOpen, setAbhaOpen] = useState(false);
  const [abhaInfo, setAbhaInfo] = useState(null);
  const [schemes, setSchemes] = useState([]);
  const navigate = useNavigate();

  const handleNext = () => {
    const newErrors = validateIdentificationInfo(formData);
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      setShowGeneralError(true);
      return;
    }
    setShowGeneralError(false);
    navigate("/add-patient/medical");
  };

  const fetchSchemeData = async () => {
    setLoading(true);
    try {
      const response = await schemeMasterAPI.getAllSchemes();
      if (response.data && response.data.data) {
        setSchemes(
          response.data.data.map((s) => ({
            value: s.scheme_id,
            label: `${s.scheme_name} (${s.schemme_code || s.scheme_code || s.scheme_id})`,
          }))
        );
      }
    } catch (error) {
      console.error("Error loading schemes:", error);
      toast({
        title: "Error loading schemes",
        description: error.response?.data?.message || error.message,
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSchemeData();
  }, []);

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

  const previousPath =
    formData.is_main_profile === false
      ? "/add-patient/basic"
      : "/add-patient/address";

  return (
    <Box>
      {/* ── Government IDs ── */}
      <Box mb="18px">
        <Text fontSize="15px" fontWeight="650" color="#161616" mb="12px">
          Government & National Identity
        </Text>

        <SimpleGrid columns={{ base: 1, md: 2, xl: 3 }} spacing="14px">
          {/* Government ID */}
          <FormControl isInvalid={!!errors.GovernmentID}>
            <FormLabel sx={labelStyle}>
              Government ID (Aadhaar / National ID)
            </FormLabel>
            <Input
              name="GovernmentID"
              value={formData.GovernmentID}
              onChange={handleInputChange}
              placeholder="e.g. 12-digit Aadhaar / Unique ID"
              {...inputStyle}
            />
            <FormErrorMessage fontSize="13px">
              {errors.GovernmentID}
            </FormErrorMessage>
          </FormControl>

          {/* ABHA ID */}
          {SHOW_ABDM && (
          <FormControl>
            <FormLabel sx={labelStyle}>
              ABHA ID / National Health ID (Optional)
            </FormLabel>
            <Input
              name="ABHAID"
              value={formData.ABHAID}
              onChange={handleInputChange}
              placeholder="e.g. 14-digit ABHA Number"
              {...inputStyle}
            />
            <Button size="sm" mt="6px" variant="outline" onClick={() => setAbhaOpen(true)}>
              Create / verify ABHA
            </Button>
            {abhaInfo && (
              <Text fontSize="12px" color="green.600" mt="4px">
                Verified: {abhaInfo.name}{abhaInfo.abhaAddress ? " (" + abhaInfo.abhaAddress + ")" : ""}
              </Text>
            )}
          </FormControl>
          )}
          <AbhaModal
            isOpen={abhaOpen}
            onClose={() => setAbhaOpen(false)}
            formData={formData}
            onDone={(p) => {
                            // name, birth date and gender come from Aadhaar and replace what was typed (they are then read only); the rest only fills blanks
              const fromAadhaar = ["FirstName", "LastName", "DateOfBirth", "Gender", "Age"];
              const fill = Object.fromEntries(Object.entries(p.formFill || {}).filter(([k, v]) => v && (fromAadhaar.includes(k) || !formData[k])));
              setFormData((prev) => ({ ...prev, ...fill, ABHAID: p.abhaNumber, abhaLocked: !!p.formFill?.FirstName }));
              setAbhaInfo(p);
              toast({ title: "ABHA added: " + p.abhaNumber, status: "success", duration: 4000 });
            }}
          />

          {/* Insurance ID */}
          <FormControl>
            <FormLabel sx={labelStyle}>Insurance Policy ID (Optional)</FormLabel>
            <Input
              name="InsuranceID"
              value={formData.InsuranceID}
              onChange={handleInputChange}
              placeholder="e.g. POL-894723-X"
              {...inputStyle}
            />
          </FormControl>
        </SimpleGrid>
      </Box>

      {/* ── Health Scheme Details ── */}
      <Box
        mb="18px"
        p="16px"
        bg="#F7F7F9"
        border="1px solid #F0EEFE"
        borderRadius="8px"
      >
        <Flex justify="space-between" align="center" mb="12px">
          <HStack spacing="10px">
            <Flex
              w="28px"
              h="28px"
              borderRadius="6px"
              bg="#F0EEFE"
              color="#111111"
              align="center"
              justify="center"
            >
              <Icon as={FaFileContract} fontSize="13px" />
            </Flex>
            <Box>
              <Text fontSize="13px" fontWeight="600" color="#161616">
                Government Health Scheme
              </Text>
              <Text fontSize="13px" color="var(--hx-muted)">
                Is this patient eligible for government or subsidized healthcare schemes (e.g. PMJAY, CGHS)?
              </Text>
            </Box>
          </HStack>
        </Flex>

        <FormControl>
          <RadioGroup
            value={schemeAvailable}
            onChange={(value) => {
              setSchemeAvailable(value);
              if (value === "yes") {
                setOpenSchemeModal(true);
              } else {
                setFormData((prev) => ({
                  ...prev,
                  scheme_id: null,
                  valid_from: "",
                  valid_to: "",
                  scheme_Document: null,
                }));
              }
            }}
          >
            <HStack spacing={6}>
              <Radio value="no" colorScheme="blue" size="sm">
                <Text fontSize="13px" color="var(--hx-ink)">No Scheme</Text>
              </Radio>
              <Radio value="yes" colorScheme="blue" size="sm">
                <Text fontSize="13px" color="var(--hx-ink)">Yes, Has Health Scheme</Text>
              </Radio>
            </HStack>
          </RadioGroup>
        </FormControl>

        {formData.scheme_id && (
          <Box
            mt="12px"
            p="12px"
            bg="white"
            border="1px solid #e8ecf1"
            borderRadius="6px"
          >
            <Flex justify="space-between" align="center">
              <HStack spacing="8px">
                <Icon as={FaCheckCircle} color="#27ae60" fontSize="14px" />
                <Box>
                  <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                    {formData.scheme_id?.label || "Scheme Linked"}
                  </Text>
                  <Text fontSize="13px" color="var(--hx-muted)">
                    Validity: {formData.valid_from || "—"} to {formData.valid_to || "—"}
                  </Text>
                </Box>
              </HStack>
              <Button
                size="xs"
                variant="outline"
                borderColor="#d0d5dd"
                color="#111111"
                onClick={() => setOpenSchemeModal(true)}
              >
                Edit Scheme
              </Button>
            </Flex>
          </Box>
        )}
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
          to={previousPath}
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
            ⚠️ Please fill in all required identification fields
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
          Continue to Medical Info
        </Button>
      </Flex>

      {/* ── Health Scheme Modal ── */}
      <Modal
        isOpen={openSchemeModal}
        onClose={() => {
          setOpenSchemeModal(false);
          if (!formData.scheme_id) {
            setSchemeAvailable("no");
          }
        }}
        size="md"
        isCentered
      >
        <ModalOverlay bg="blackAlpha.200" />
        <ModalContent
          borderRadius="8px"
          boxShadow="0 8px 32px rgba(0,0,0,0.12)"
          border="1px solid #e8ecf1"
        >
          <ModalHeader
            fontSize="13px"
            fontWeight="600"
            color="#161616"
            pb="8px"
            borderBottom="1px solid #e8ecf1"
          >
            Health Scheme Details
          </ModalHeader>
          <ModalCloseButton size="sm" />

          <ModalBody py="16px">
            <VStack spacing="14px" align="stretch">
              <FormControl isRequired>
                <FormLabel sx={labelStyle}>Select Scheme</FormLabel>
                <ReactSelect
                  options={schemes}
                  value={formData.scheme_id}
                  onChange={(v) => {
                    setFormData((p) => ({ ...p, scheme_id: v }));
                  }}
                  placeholder="Select scheme..."
                  styles={{
                    control: (base) => ({
                      ...base,
                      minHeight: "34px",
                      fontSize: "14px",
                      borderColor: "#E5E5E5",
                      borderRadius: "6px",
                    }),
                    menu: (base) => ({
                      ...base,
                      fontSize: "13px",
                      zIndex: 9999,
                    }),
                  }}
                />
              </FormControl>

              <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap="10px">
                <FormControl isRequired>
                  <FormLabel sx={labelStyle}>Valid From</FormLabel>
                  <Input
                    type="date"
                    value={formData.valid_from || ""}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, valid_from: e.target.value }))
                    }
                    {...inputStyle}
                  />
                </FormControl>

                <FormControl isRequired>
                  <FormLabel sx={labelStyle}>Valid To</FormLabel>
                  <Input
                    type="date"
                    value={formData.valid_to || ""}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, valid_to: e.target.value }))
                    }
                    {...inputStyle}
                  />
                </FormControl>
              </Grid>

              <FormControl>
                <FormLabel sx={labelStyle}>Upload Scheme Document</FormLabel>
                <Input
                  type="file"
                  onChange={(e) => {
                    const file = e.target.files[0];
                    if (!file) return;
                    const allowed = [
                      "application/pdf",
                      "image/jpeg",
                      "image/png",
                    ];
                    if (!allowed.includes(file.type)) {
                      toast({
                        title: "Invalid file",
                        description: "Only PDF, JPG, and PNG formats are allowed",
                        status: "error",
                        duration: 3000,
                        isClosable: true,
                      });
                      return;
                    }
                    if (file.size > 5 * 1024 * 1024) {
                      toast({
                        title: "File too large",
                        description: "Maximum file size is 5MB",
                        status: "error",
                        duration: 3000,
                        isClosable: true,
                      });
                      return;
                    }
                    setFormData((prev) => ({
                      ...prev,
                      scheme_Document: file,
                    }));
                  }}
                  p="4px"
                  {...inputStyle}
                />
                {scheme_Document && (
                  <Text fontSize="13px" color="var(--hxp-green-ink)" mt="4px" fontWeight="500">
                    ✓ Attached: {scheme_Document.name}
                  </Text>
                )}
              </FormControl>
            </VStack>
          </ModalBody>

          <ModalFooter
            pt="8px"
            borderTop="1px solid #e8ecf1"
          >
            <Button
              variant="outline"
              borderColor="#d0d5dd"
              color="#5f6b7a"
              size="sm"
              h="30px"
              borderRadius="6px"
              fontSize="13px"
              fontWeight="500"
              mr={2}
              onClick={() => {
                setOpenSchemeModal(false);
                if (!formData.scheme_id) {
                  setSchemeAvailable("no");
                }
              }}
            >
              Cancel
            </Button>

            <Button
              bg="#111111"
              color="white"
              size="sm"
              h="30px"
              borderRadius="6px"
              fontSize="13px"
              fontWeight="500"
              _hover={{ bg: "#262629" }}
              isDisabled={!formData.scheme_id}
              onClick={() => {
                setOpenSchemeModal(false);
              }}
            >
              Save Scheme
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
}

export default IdentificationInfo;
