import React, { useState, useEffect } from "react";
import { Navigate } from "react-router-dom";
import {
  Box, Container, VStack, HStack, Heading, Text, Input, Button,
  Alert, AlertIcon, Flex, Icon, Divider, Badge, FormControl, FormLabel,
  InputGroup, InputLeftElement, useToast, Image
} from "@chakra-ui/react";
import { FiMail, FiLock } from "react-icons/fi";
import { FaUserMd } from "react-icons/fa";
import { useAuth } from "../context/AuthContext";
import Logo from "../assets/white_logo.png"; 
import ColorLogo from "../assets/VGHIMS_Logo.png";

const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const { login, isAuthenticated, user } = useAuth();
  const toast = useToast();

  useEffect(() => {
    // Pre-fill admin credentials for demo
    setEmail("");
    setPassword("");
  }, []);

  const isSuperAdmin = user?.role?.toLowerCase() === "super admin";

  if (isAuthenticated) {
    return (
      <Navigate to={isSuperAdmin ? "/admin-dashboard" : "/dashboard"} replace />
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    try {
      const result = await login(email, password);
      if (result.success) {
        toast({
          title: "Login Successful",
          description: "Welcome to EMR Dashboard",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      } else {
        setError(result.error);
      }
    } catch (error) {
      console.error("Login error:", error);
      setError(
        error.response?.data?.message ||
          error.message ||
          "Something went wrong. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Flex minH="100vh" bg="#F8FAFC">
      {/* Left Branding Panel - Hidden on mobile */}
      <Flex 
        display={{ base: "none", lg: "flex" }} 
        w="50%" 
        bg="#1a73e8" 
        direction="column" 
        justify="center" 
        px="48px"
        position="relative"
        overflow="hidden"
      >
        {/* Decorative Background Elements */}
        <Box position="absolute" top="-50px" left="-50px" w="300px" h="300px" borderRadius="50%" bg="whiteAlpha.100" />
        <Box position="absolute" bottom="-100px" right="-100px" w="400px" h="400px" borderRadius="50%" bg="whiteAlpha.100" />
        
        <VStack align="start" spacing="24px" position="relative" zIndex="1" color="white">
          <HStack spacing="12px">
            {/* Slightly increased logo size here (52px) */}
            <Image src={Logo} alt="VGHIMS EMR Logo" htmlWidth="52px" htmlHeight="52px" objectFit="contain" />
            <Heading as="h1" size="2xl" fontWeight="700" letterSpacing="-0.5px">
              VGHIMS 
            </Heading>
          </HStack>
          
          <Text fontSize="md" color="whiteAlpha.800" maxW="400px">
            Comprehensive HIMS System. Secure, efficient, and built for modern healthcare professionals.
          </Text>
          
          <Badge 
            bg="whiteAlpha.200" 
            color="white" 
            px="12px" 
            py="6px" 
            borderRadius="6px" 
            textTransform="uppercase" 
            fontSize="11px" 
            fontWeight="600"
            letterSpacing="0.05em"
          >
            Hospital Staff Portal
          </Badge>

          <Box mt="40px">
            <Text fontSize="11px" color="whiteAlpha.600" letterSpacing="0.05em">
              © 2026 VGHIMS  System
            </Text>
          </Box>
        </VStack>
      </Flex>

      {/* Right Login Form Panel */}
      <Flex 
        w={{ base: "100%", lg: "50%" }} 
        align="center" 
        justify="center" 
        p="24px"
      >
        <Container maxW="400px" p={0}>
          <VStack spacing="24px" align="stretch">
            {/* Mobile Logo (Visible only on small screens) */}
            <VStack spacing="8px" align="center" display={{ base: "flex", lg: "none" }} mb="16px">
              {/* Slightly increased logo size here (44px) and fixed src to use Logo import */}
              <Image src={ColorLogo} alt="VGHIMS EMR ColorLogo" htmlWidth="44px" htmlHeight="44px" objectFit="contain" />
              <Heading fontSize="20px" fontWeight="700" color="#2c3e50">VGHIMS </Heading>
            </VStack>

            {/* Form Header */}
            <VStack spacing="8px" align="start">
              <HStack spacing="10px">
                <Icon as={FaUserMd} boxSize={6} color="#1a73e8" />
                <Heading fontSize="20px" fontWeight="600" color="#2c3e50">
                  Hospital Staff Login
                </Heading>
              </HStack>
              <Text fontSize="13px" color="#7f8c9b">
                Sign in to access the EMR dashboard
              </Text>
            </VStack>

            {error && (
              <Alert status="error" borderRadius="6px" py="10px" px="12px" bg="#fef2f2" border="1px solid #fed7d7">
                <AlertIcon color="#dc2626" boxSize={4} />
                <Text fontSize="12px" color="#dc2626">{error}</Text>
              </Alert>
            )}

            {/* Login Form */}
            <Box as="form" onSubmit={handleSubmit} w="full">
              <VStack spacing="20px" align="stretch">
                <FormControl isRequired>
                  <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" mb="6px">
                    Email Address
                  </FormLabel>
                  <InputGroup size="md">
                    <InputLeftElement pointerEvents="none">
                      <Icon as={FiMail} color="#b0b8c4" size={14} />
                    </InputLeftElement>
                    <Input
                      type="email"
                      placeholder="e.g., doctor@hospital.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      bg="white"
                      border="1px solid"
                      borderColor="#e8ecf1"
                      borderRadius="6px"
                      fontSize="13px"
                      color="#2c3e50"
                      h="42px"
                      _placeholder={{ color: "#b0b8c4" }}
                      _hover={{ borderColor: "#d0d5dd" }}
                      _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8", bg: "white" }}
                    />
                  </InputGroup>
                </FormControl>

                <FormControl isRequired>
                  <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" mb="6px">
                    Password
                  </FormLabel>
                  <InputGroup size="md">
                    <InputLeftElement pointerEvents="none">
                      <Icon as={FiLock} color="#b0b8c4" size={14} />
                    </InputLeftElement>
                    <Input
                      type="password"
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      bg="white"
                      border="1px solid"
                      borderColor="#e8ecf1"
                      borderRadius="6px"
                      fontSize="13px"
                      color="#2c3e50"
                      h="42px"
                      _placeholder={{ color: "#b0b8c4" }}
                      _hover={{ borderColor: "#d0d5dd" }}
                      _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8", bg: "white" }}
                    />
                  </InputGroup>
                </FormControl>

                <Button
                  type="submit"
                  size="md"
                  w="full"
                  bg="#1a73e8"
                  color="white"
                  h="42px"
                  borderRadius="6px"
                  fontSize="13px"
                  fontWeight="600"
                  _hover={{ bg: "#1557b0" }}
                  _active={{ bg: "#0d47a1" }}
                  transition="background 0.2s ease"
                  isLoading={isLoading}
                  loadingText="Signing in..."
                  mt="8px"
                >
                  Sign In
                </Button>
              </VStack>
            </Box>

            <Divider borderColor="#e8ecf1" />

            <Text fontSize="11px" color="#b0b8c4" textAlign="center">
              Secure & Professional Healthcare Management
            </Text>
          </VStack>
        </Container>
      </Flex>
    </Flex>
  );
};

export default Login;