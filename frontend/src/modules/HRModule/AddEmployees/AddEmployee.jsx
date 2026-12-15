import React, { useEffect } from "react";
import { Outlet, useLocation, useNavigate, useParams, Link } from "react-router-dom";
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
  FaUserTie,
  FaPhoneAlt,
  FaMapMarkerAlt,
  FaUniversity,
  FaCheck,
} from "react-icons/fa";
import { useEmployeeForm } from "../../../context/EmployeeFormContext.jsx";

const AddEmployee = () => {
  const { role } = useParams();
  const navigate = useNavigate();
  const { loadingRoles } = useEmployeeForm();
  const location = useLocation();

  // Redirect /add-employee -> /add-employee/basic
  useEffect(() => {
    if (location.pathname === "/add-employee") {
      navigate("/add-employee/basic");
    }
  }, [location.pathname, navigate]);

  const steps = [
    {
      id: "basic",
      label: "Basic Info",
      path: "/add-employee/basic",
      icon: FaUserTie,
    },
    {
      id: "contact",
      label: "Contact",
      path: "/add-employee/contact",
      icon: FaPhoneAlt,
    },
    {
      id: "address",
      label: "Address",
      path: "/add-employee/address",
      icon: FaMapMarkerAlt,
    },
    {
      id: "bank-details",
      label: "Bank Details",
      path: "/add-employee/bank-details",
      icon: FaUniversity,
    },
  ];

  const currentStepIndex = steps.findIndex((step) =>
    location.pathname.startsWith(step.path)
  );

  if (loadingRoles) {
    return (
      <Flex justify="center" align="center" h="400px">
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
      </Flex>
    );
  }

  return (
    <Box>
      {/* ── Header ── */}
      <Flex
        justify="space-between"
        align="center"
        mb="20px"
        pb="16px"
        borderBottom="1px solid #EFEFEF"
      >
        <Box>
          <Flex align="center" gap="10px" mb="4px">
            <Heading
              fontSize="18px"
              fontWeight="600"
              color="#161616"
              lineHeight="1.2"
            >
              Add New {role === "doctor" ? "Doctor" : "Staff Member"}
            </Heading>
            <Flex
              bg="#F0EEFE"
              borderRadius="6px"
              px="8px"
              py="2px"
              align="center"
              h="20px"
            >
              <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                Step {Math.max(1, currentStepIndex + 1)} of {steps.length}
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="13px" color="var(--hx-muted)">
            Register an employee record with employment details, roles, credentials, and banking data
          </Text>
        </Box>

        <Button
          as={Link}
          to="/employees"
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
          Back to Directory
        </Button>
      </Flex>

      {/* ── Stepper Navigation ── */}
      <Box
        bg="white"
        border="1px solid #EFEFEF"
        borderRadius="8px"
        p="12px 16px"
        mb="20px"
        overflowX="auto"
      >
        <Flex align="center" justify="space-between" minW="550px">
          {steps.map((step, index) => {
            const isCurrent = currentStepIndex === index;
            const isCompleted = currentStepIndex > index;

            return (
              <React.Fragment key={step.id}>
                <Flex
                  align="center"
                  gap="8px"
                  cursor="pointer"
                  onClick={() => navigate(step.path)}
                  py="4px"
                  px="8px"
                  borderRadius="6px"
                  bg={isCurrent ? "#F0EEFE" : "transparent"}
                  transition="all 0.15s ease"
                  _hover={{
                    bg: isCurrent ? "#F0EEFE" : "#F1F1F1",
                  }}
                >
                  <Flex
                    w="24px"
                    h="24px"
                    borderRadius="50%"
                    align="center"
                    justify="center"
                    fontSize="13px"
                    fontWeight="600"
                    bg={
                      isCurrent
                        ? "#111111"
                        : isCompleted
                        ? "#27ae60"
                        : "#f0f2f5"
                    }
                    color={isCurrent || isCompleted ? "white" : "#6B6B75"}
                    flexShrink={0}
                  >
                    {isCompleted ? (
                      <Icon as={FaCheck} fontSize="13px" />
                    ) : (
                      index + 1
                    )}
                  </Flex>

                  <Text
                    fontSize="13px"
                    fontWeight={isCurrent ? "600" : "500"}
                    color={
                      isCurrent
                        ? "#111111"
                        : isCompleted
                        ? "#161616"
                        : "#6B6B75"
                    }
                    whiteSpace="nowrap"
                    lineHeight="1.2"
                  >
                    {step.label}
                  </Text>
                </Flex>

                {index < steps.length - 1 && (
                  <Box
                    flex="1"
                    h="1px"
                    mx="8px"
                    bg={currentStepIndex > index ? "#27ae60" : "#EFEFEF"}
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
        border="1px solid #EFEFEF"
        borderRadius="8px"
        p={{ base: "16px", md: "24px" }}
      >
        <Outlet />
      </Box>
    </Box>
  );
};

export default AddEmployee;
