import React, { useEffect } from "react";
import { Outlet, useLocation, useNavigate, Link } from "react-router-dom";
import {
  Box,
  Heading,
  HStack,
  Text,
  Flex,
  Icon,
  Button,
} from "@chakra-ui/react";
import {
  FaArrowLeft,
  FaUser,
  FaPhoneAlt,
  FaMapMarkerAlt,
  FaIdCard,
  FaNotesMedical,
  FaCheck,
} from "react-icons/fa";
import { usePatientForm } from "../../context/PatientFormContext";

const AddPatient = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { formData } = usePatientForm();

  // Redirect /add-patient -> /add-patient/basic
  useEffect(() => {
    if (location.pathname === "/add-patient") {
      navigate("/add-patient/basic");
    }
  }, [location.pathname, navigate]);

  const steps = [
    {
      id: "basic",
      label: "Basic Info",
      path: "/add-patient/basic",
      icon: FaUser,
    },
    {
      id: "contact",
      label: "Contact",
      path: "/add-patient/contact",
      icon: FaPhoneAlt,
      disabled: formData?.is_main_profile === false,
      badge: formData?.is_main_profile === false ? "Inherited" : null,
    },
    {
      id: "address",
      label: "Address",
      path: "/add-patient/address",
      icon: FaMapMarkerAlt,
      disabled: formData?.is_main_profile === false,
      badge: formData?.is_main_profile === false ? "Inherited" : null,
    },
    {
      id: "identification",
      label: "Identification",
      path: "/add-patient/identification",
      icon: FaIdCard,
    },
    {
      id: "medical",
      label: "Medical Info",
      path: "/add-patient/medical",
      icon: FaNotesMedical,
    },
  ];

  const currentStepIndex = steps.findIndex((step) =>
    location.pathname.startsWith(step.path)
  );

  return (
    <Box>
      {/* ── Header ── */}
      <Flex
        justify="space-between"
        align="center"
        mb="20px"
        pb="16px"
        borderBottom="1px solid #e8ecf1"
      >
        <Box>
          <Flex align="center" gap="10px" mb="4px">
            <Heading
              fontSize="18px"
              fontWeight="600"
              color="#2c3e50"
              lineHeight="1.2"
            >
              Add New Patient
            </Heading>
            <Flex
              bg="#e8f0fe"
              borderRadius="6px"
              px="8px"
              py="2px"
              align="center"
              h="20px"
            >
              <Text fontSize="11px" fontWeight="600" color="#1a73e8">
                Step {Math.max(1, currentStepIndex + 1)} of {steps.length}
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="12px" color="#7f8c9b">
            Register a patient record with demographic, contact, identification, and medical data
          </Text>
        </Box>

        <Button
          as={Link}
          to="/patients"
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
          Back to Registry
        </Button>
      </Flex>

      {/* ── Stepper Navigation ── */}
      <Box
        bg="white"
        border="1px solid #e8ecf1"
        borderRadius="8px"
        p="12px 16px"
        mb="20px"
        overflowX="auto"
      >
        <Flex align="center" justify="space-between" minW="620px">
          {steps.map((step, index) => {
            const isCurrent = currentStepIndex === index;
            const isCompleted = currentStepIndex > index;
            const isStepDisabled = step.disabled;

            return (
              <React.Fragment key={step.id}>
                <Flex
                  align="center"
                  gap="8px"
                  cursor={isStepDisabled ? "not-allowed" : "pointer"}
                  opacity={isStepDisabled ? 0.6 : 1}
                  onClick={() => {
                    if (!isStepDisabled) {
                      navigate(step.path);
                    }
                  }}
                  py="4px"
                  px="8px"
                  borderRadius="6px"
                  bg={isCurrent ? "#e8f0fe" : "transparent"}
                  transition="all 0.15s ease"
                  _hover={{
                    bg: isStepDisabled
                      ? "transparent"
                      : isCurrent
                      ? "#e8f0fe"
                      : "#f8f9fb",
                  }}
                >
                  <Flex
                    w="24px"
                    h="24px"
                    borderRadius="50%"
                    align="center"
                    justify="center"
                    fontSize="10px"
                    fontWeight="600"
                    bg={
                      isCurrent
                        ? "#1a73e8"
                        : isCompleted
                        ? "#27ae60"
                        : "#f0f2f5"
                    }
                    color={isCurrent || isCompleted ? "white" : "#7f8c9b"}
                    flexShrink={0}
                  >
                    {isCompleted ? (
                      <Icon as={FaCheck} fontSize="9px" />
                    ) : (
                      index + 1
                    )}
                  </Flex>

                  <Box>
                    <Flex align="center" gap="6px">
                      <Text
                        fontSize="12px"
                        fontWeight={isCurrent ? "600" : "500"}
                        color={
                          isCurrent
                            ? "#1a73e8"
                            : isCompleted
                            ? "#2c3e50"
                            : "#7f8c9b"
                        }
                        whiteSpace="nowrap"
                        lineHeight="1.2"
                      >
                        {step.label}
                      </Text>
                      {step.badge && (
                        <Text
                          fontSize="9px"
                          fontWeight="600"
                          bg="#f3e8ff"
                          color="#7c3aed"
                          px="5px"
                          py="1px"
                          borderRadius="4px"
                        >
                          {step.badge}
                        </Text>
                      )}
                    </Flex>
                  </Box>
                </Flex>

                {index < steps.length - 1 && (
                  <Box
                    flex="1"
                    h="1px"
                    mx="8px"
                    bg={currentStepIndex > index ? "#27ae60" : "#e8ecf1"}
                    transition="background 0.2s"
                  />
                )}
              </React.Fragment>
            );
          })}
        </Flex>
      </Box>

      {/* ── Step Content Card ── */}
      <Box
        bg="white"
        border="1px solid #e8ecf1"
        borderRadius="8px"
        p={{ base: "16px", md: "24px" }}
      >
        <Outlet />
      </Box>
    </Box>
  );
};

export default AddPatient;
