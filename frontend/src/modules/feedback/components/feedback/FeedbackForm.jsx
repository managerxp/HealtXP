import React, { useState } from "react";
import {
  Box,
  VStack,
  HStack,
  Heading,
  Text,
  Textarea,
  Button,
  Alert,
  AlertIcon,
  AlertDescription,
  FormLabel,
  FormErrorMessage,
  Grid,
  GridItem,
  Badge,
  Flex,
  Wrap,
  WrapItem,
} from "@chakra-ui/react";
import StarRating from "./StarRating";
import { feedbackApi } from "../../../../utils/api";

const INITIAL = {
  doctorRating: 0,
  staffRating: 0,
  cleanlinessRating: 0,
  waitingTimeRating: 0,
  overallRating: 0,
  comments: "",
  recommend: null,
};

const RATINGS_CONFIG = [
  { key: "doctorRating", label: "Doctor / Consultant", icon: "👨‍⚕️" },
  { key: "staffRating", label: "Nursing & Support Staff", icon: "👩‍⚕️" },
  { key: "cleanlinessRating", label: "Cleanliness & Hygiene", icon: "🧹" },
  { key: "waitingTimeRating", label: "Waiting Time", icon: "⏱️" },
];

export default function FeedbackForm({ formData, token, onSuccess }) {
  const [ratings, setRatings] = useState(INITIAL);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState("");

  const setRating = (key, val) => {
    setRatings((r) => ({ ...r, [key]: val }));
    setErrors((e) => ({ ...e, [key]: "" }));
  };

  const validate = () => {
    const e = {};
    RATINGS_CONFIG.forEach(({ key, label }) => {
      if (!ratings[key]) e[key] = `Please rate ${label}`;
    });
    if (!ratings.overallRating)
      e.overallRating = "Please provide an overall rating";
    if (ratings.recommend === null)
      e.recommend = "Please indicate if you would recommend us";
    return e;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) {
      setErrors(errs);
      return;
    }

    setLoading(true);
    setApiError("");
    try {
      await feedbackApi.submit({ token, ...ratings });
      onSuccess();
    } catch (err) {
      setApiError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const InfoPill = ({ icon, label }) => (
    <Badge
      variant="subtle"
      colorScheme="whiteAlpha"
      bg="whiteAlpha.300"
      color="white"
      px={3}
      py={1}
      borderRadius="full"
      fontSize="xs"
      fontWeight="normal"
    >
      <HStack spacing={1}>
        <Text>{icon}</Text>
        <Text>{label}</Text>
      </HStack>
    </Badge>
  );

  return (
    <form onSubmit={handleSubmit} noValidate>
      <VStack spacing={6} align="stretch">
        {/* Patient Info Banner */}
        <Box
          bgGradient="linear(135deg, blue.600, blue.500)"
          borderRadius="xl"
          p={6}
          color="white"
          boxShadow="md"
        >
          <Text
            fontSize="xs"
            textTransform="uppercase"
            letterSpacing="wider"
            opacity={0.8}
            mb={2}
          >
            Feedback for
          </Text>
          <Heading size="md" fontWeight="normal" mb={3} fontFamily="serif">
            {formData.patientName}
          </Heading>
          <Wrap spacing={3}>
            <WrapItem>
              <InfoPill
                icon="🏥"
                label={
                  formData.visitType === "OPD" ? "Out-Patient" : "In-Patient"
                }
              />
            </WrapItem>
            <WrapItem>
              <InfoPill icon="🏬" label={formData.department} />
            </WrapItem>
            <WrapItem>
              <InfoPill icon="👨‍⚕️" label={formData.doctorName} />
            </WrapItem>
            {formData.visitDate && (
              <WrapItem>
                <InfoPill
                  icon="📅"
                  label={new Date(formData.visitDate).toLocaleDateString(
                    "en-IN",
                    {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    },
                  )}
                />
              </WrapItem>
            )}
          </Wrap>
        </Box>

        {/* Ratings Section */}
        <Box
          bg="white"
          borderWidth="1px"
          borderColor="gray.200"
          borderRadius="xl"
          p={6}
          boxShadow="sm"
        >
          <Heading size="sm" mb={4} fontWeight="normal" fontFamily="serif">
            Rate Your Experience
          </Heading>
          <VStack spacing={4} align="stretch">
            {RATINGS_CONFIG.map(({ key, label, icon }) => (
              <Box key={key}>
                <StarRating
                  label={`${icon} ${label}`}
                  value={ratings[key]}
                  onChange={(v) => setRating(key, v)}
                  required
                />
                {errors[key] && (
                  <FormErrorMessage fontSize="xs" mt={1}>
                    {errors[key]}
                  </FormErrorMessage>
                )}
              </Box>
            ))}
          </VStack>
        </Box>

        {/* Overall Rating */}
        <Box
          bg="white"
          borderWidth="2px"
          borderColor={ratings.overallRating ? "blue.400" : "gray.200"}
          borderRadius="xl"
          p={6}
          boxShadow="sm"
          transition="border-color 0.2s"
        >
          <Heading size="sm" mb={4} fontWeight="normal" fontFamily="serif">
            Overall Rating
          </Heading>
          <StarRating
            label="⭐ Overall Experience"
            value={ratings.overallRating}
            onChange={(v) => setRating("overallRating", v)}
            required
          />
          {errors.overallRating && (
            <FormError fontSize="xs" mt={2}>
              {errors.overallRating}
            </FormError>
          )}
        </Box>

        {/* Recommend */}
        <Box
          bg="white"
          borderWidth="1px"
          borderColor="gray.200"
          borderRadius="xl"
          p={6}
          boxShadow="sm"
        >
          <Text fontWeight="medium" mb={3} fontSize="sm">
            Would you recommend our hospital to friends & family?
            <Text as="span" color="red.500" ml={1}>
              *
            </Text>
          </Text>
          <Grid templateColumns="repeat(2, 1fr)" gap={3}>
            <GridItem>
              <Button
                variant={ratings.recommend === true ? "solid" : "outline"}
                colorScheme={ratings.recommend === true ? "green" : "gray"}
                onClick={() => {
                  setRatings((r) => ({ ...r, recommend: true }));
                  setErrors((e) => ({ ...e, recommend: "" }));
                }}
                w="100%"
                size="md"
                leftIcon={<Text>👍</Text>}
              >
                Yes, Definitely
              </Button>
            </GridItem>
            <GridItem>
              <Button
                variant={ratings.recommend === false ? "solid" : "outline"}
                colorScheme={ratings.recommend === false ? "red" : "gray"}
                onClick={() => {
                  setRatings((r) => ({ ...r, recommend: false }));
                  setErrors((e) => ({ ...e, recommend: "" }));
                }}
                w="100%"
                size="md"
                leftIcon={<Text>👎</Text>}
              >
                No
              </Button>
            </GridItem>
          </Grid>
          {errors.recommend && (
            <FormError fontSize="xs" mt={2}>
              {errors.recommend}
            </FormError>
          )}
        </Box>

        {/* Comments */}
        <Box
          bg="white"
          borderWidth="1px"
          borderColor="gray.200"
          borderRadius="xl"
          p={6}
          boxShadow="sm"
        >
          <FormLabel fontWeight="medium" mb={2} fontSize="sm">
            💬 Additional Comments
            <Text as="span" color="gray.500" fontWeight="normal" ml={1}>
              (optional)
            </Text>
          </FormLabel>
          <Textarea
            value={ratings.comments}
            onChange={(e) => setRating("comments", e.target.value)}
            placeholder="Share more about your experience — what went well, what could be improved..."
            maxLength={1000}
            rows={4}
            resize="vertical"
            focusBorderColor="blue.400"
            _hover={{ borderColor: "gray.300" }}
          />
          <Text fontSize="xs" color="gray.400" textAlign="right" mt={1}>
            {ratings.comments.length}/1000
          </Text>
        </Box>

        {apiError && (
          <Alert status="error" borderRadius="lg">
            <AlertIcon />
            <AlertDescription>{apiError}</AlertDescription>
          </Alert>
        )}

        <Button
          type="submit"
          colorScheme="blue"
          size="lg"
          isLoading={loading}
          loadingText="Submitting..."
          w="100%"
          borderRadius="xl"
          boxShadow="md"
          _hover={{ transform: "translateY(-1px)", boxShadow: "lg" }}
          transition="all 0.2s"
        >
          Submit Feedback
        </Button>
      </VStack>
    </form>
  );
}
