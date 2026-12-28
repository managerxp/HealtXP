import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
  Box,
  Button,
  Container,
  Heading,
  Text,
  VStack,
  Spinner,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  Flex,
  Icon,
} from "@chakra-ui/react";
import { FaHeartbeat } from "react-icons/fa";
import FeedbackForm from "./components/feedback/FeedbackForm";
import { feedbackApi } from "../../utils/api";

export default function FeedbackPage() {
  const { token } = useParams();
  const [state, setState] = useState("loading"); // loading | ready | submitted | error
  const [formData, setFormData] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!token) {
      setState("error");
      setErrorMsg("Missing feedback token.");
      return;
    }
    feedbackApi
      .getForm(token)
      .then((res) => {
        setFormData(res.data.data);
        setState("ready");
      })
      .catch((err) => {
        const msg =
          err.response?.data?.message || err.message || "Something went wrong";
        setErrorMsg(msg);
        setState("error");
      });
  }, [token]);

  const getErrorDetails = () => {
    if (errorMsg.includes("expired")) {
      return {
        icon: "⏰",
        title: "Link Expired",
        description:
          "This feedback link has expired. Feedback links are valid for 7 days after your visit.",
      };
    }
    if (errorMsg.includes("already")) {
      return {
        icon: "✅",
        title: "Already Submitted",
        description:
          "Feedback for this visit has already been submitted. Thank you for your response!",
      };
    }
    return {
      icon: "❌",
      title: "Invalid Link",
      description: errorMsg,
    };
  };

  const errorDetails = getErrorDetails();

  return (
    <Box
      minH="100vh"
      bg="blue.50"
      py={{ base: 6, md: 8 }}
      px={{ base: 4, md: 6 }}
    >
      <Container maxW="container.md">
        <VStack spacing={8}>
          {/* Header */}
          <VStack spacing={4} textAlign="center">
            <Flex
              w={16}
              h={16}
              rounded="full"
              bg="blue.600"
              align="center"
              justify="center"
              boxShadow="lg"
            >
              <Icon as={FaHeartbeat} w={8} h={8} color="white" />
            </Flex>
            <Box>
              <Heading
                size="xl"
                fontWeight="normal"
                color="blue.800"
                letterSpacing="tight"
                fontFamily="serif"
              >
                Patient Feedback
              </Heading>
              <Text color="gray.600" fontSize="sm" mt={1}>
                {formData?.hospitalName ? `${formData.hospitalName}: your opinion matters to us` : "Your opinion matters to us"}
              </Text>
            </Box>
          </VStack>

          {/* Content */}
          {state === "loading" && (
            <Flex justify="center" py={12}>
              <Spinner size="xl" color="blue.500" thickness="3px" />
            </Flex>
          )}

          {state === "error" && (
            <Alert
              status="error"
              variant="subtle"
              flexDirection="column"
              alignItems="center"
              justifyContent="center"
              textAlign="center"
              borderRadius="xl"
              boxShadow="lg"
              p={8}
              bg="white"
              borderWidth="1px"
              borderColor="red.100"
            >
              <Box fontSize="3rem" mb={3}>
                {errorDetails.icon}
              </Box>
              <AlertTitle fontSize="xl" mt={3} mb={2} fontFamily="serif">
                {errorDetails.title}
              </AlertTitle>
              <AlertDescription maxWidth="sm" color="gray.600">
                {errorDetails.description}
              </AlertDescription>
            </Alert>
          )}

          {state === "ready" && formData && (
            <Box w="100%">
              <FeedbackForm
                formData={formData}
                token={token}
                onSuccess={() => setState("submitted")}
              />
            </Box>
          )}

          {state === "submitted" && (
            <Alert
              status="success"
              variant="subtle"
              flexDirection="column"
              alignItems="center"
              justifyContent="center"
              textAlign="center"
              borderRadius="xl"
              boxShadow="lg"
              p={10}
              bg="white"
              borderWidth="1px"
              borderColor="green.100"
            >
              <Flex
                w={20}
                h={20}
                rounded="full"
                bg="green.50"
                align="center"
                justify="center"
                mb={4}
              >
                <Text fontSize="3rem">✅</Text>
              </Flex>
              <AlertTitle
                fontSize="2xl"
                mb={3}
                fontFamily="serif"
                color="blue.800"
              >
                Thank You!
              </AlertTitle>
              <AlertDescription fontSize="md" color="gray.600" maxW="sm">
                Your feedback has been recorded. We truly appreciate you taking
                the time to help us improve our services.
              </AlertDescription>
              {/* offered whatever the rating: Google does not allow asking only happy patients */}
              {formData?.reviewUrl && (
                <Button as="a" href={formData.reviewUrl} target="_blank" rel="noopener noreferrer" mt={6} colorScheme="blue">
                  Review us on Google
                </Button>
              )}
              <Box
                mt={6}
                p={4}
                bg="blue.50"
                borderRadius="lg"
                fontSize="sm"
                color="blue.700"
                w="100%"
              >
                🏥 &nbsp;We hope to see you again at our hospital.
                <br />
                Take care and stay healthy!
              </Box>
            </Alert>
          )}

          {/* Footer */}
          <Text fontSize="sm" color="gray.400" textAlign="center" pt={4}>
            Patient Feedback, HealthXP
          </Text>
        </VStack>
      </Container>
    </Box>
  );
}
