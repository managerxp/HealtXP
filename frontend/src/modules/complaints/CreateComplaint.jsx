import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box, Button, FormControl, FormLabel, Input, Select, Textarea,
  VStack, Heading, useToast, Divider, Text, Badge, HStack,
  SimpleGrid, Image, IconButton, Icon, Container, 
  Card, Flex, Progress, Tag, TagLabel,
  InputGroup, InputLeftElement,
  useColorModeValue, Modal, ModalOverlay, ModalContent,
  ModalBody, ModalFooter, ModalCloseButton, useDisclosure,
} from "@chakra-ui/react";
import { 
  FaTrash, FaExclamationTriangle, FaCheckCircle,
  FaClipboardList, FaHome, FaUpload,
  FaArrowRight, FaInfoCircle
} from "react-icons/fa";
import { motion, AnimatePresence } from "framer-motion";
import { complaintAPI } from "../../utils/api";
import {
  COMPLAINT_CATEGORIES as CATEGORIES,
  COMPLAINT_PRIORITIES as PRIORITIES,
  HOUSEKEEPING_AREA_TYPES as AREA_TYPES,
  HOUSEKEEPING_ISSUE_TYPES as ISSUE_TYPES,
  HOUSEKEEPING_SEVERITIES as SEVERITIES,
} from "./complaintConstants";

const MAX_IMAGES = 5;
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

const MotionBox = motion(Box);
const MotionCard = motion(Card);

const CreateComplaint = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const fileRef = useRef(null);
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [previewImage, setPreviewImage] = useState(null);

  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [images, setImages] = useState([]);
  const [formProgress, setFormProgress] = useState(0);

  const [form, setForm] = useState({
    title: "", description: "", category: "GENERAL", priority: "LOW",
    department_id: "",
  });

  const [housekeeping, setHousekeeping] = useState({
    area_type: "", issue_type: "", severity: "Low", location_description: "",
  });

  // Colors
  const cardBg = useColorModeValue("white", "gray.800");
  const hoverBg = useColorModeValue("gray.50", "gray.700");

  useEffect(() => {
    complaintAPI.getDepartments()
      .then((r) => setDepartments(r.data.data))
      .catch(() => {});
    
    // Calculate form completion progress
    const requiredFields = [form.title, form.description];
    const completedFields = requiredFields.filter(f => f.trim()).length;
    const progress = (completedFields / requiredFields.length) * 100;
    setFormProgress(progress);

    return () => images.forEach((img) => URL.revokeObjectURL(img.preview));
  }, [images, form.title, form.description]);

  const isHousekeeping = form.category === "HOUSEKEEPING";
  const effectivePriority = isHousekeeping && housekeeping.severity === "Infection Risk"
    ? "CRITICAL"
    : form.priority;

  const handleChange = (e) =>
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const handleHKChange = (e) =>
    setHousekeeping((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const validateFile = (file) => {
    if (file.size > MAX_FILE_SIZE) {
      toast({ title: `File ${file.name} exceeds 5MB limit`, status: "warning" });
      return false;
    }
    if (!file.type.startsWith('image/')) {
      toast({ title: `${file.name} is not an image`, status: "warning" });
      return false;
    }
    return true;
  };

  const handleFileChange = (e) => {
    const picked = Array.from(e.target.files);
    const remaining = MAX_IMAGES - images.length;
    if (remaining <= 0) {
      toast({ title: `Maximum ${MAX_IMAGES} images allowed`, status: "warning" });
      return;
    }
    
    const validFiles = picked.filter(validateFile);
    const toAdd = validFiles.slice(0, remaining).map((file) => ({
      file,
      preview: URL.createObjectURL(file),
    }));
    
    setImages((prev) => [...prev, ...toAdd]);
    e.target.value = "";
    
    if (toAdd.length > 0) {
      toast({ title: `${toAdd.length} image(s) added`, status: "success", duration: 2000 });
    }
  };

  const removeImage = (index) => {
    setImages((prev) => {
      URL.revokeObjectURL(prev[index].preview);
      return prev.filter((_, i) => i !== index);
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.description.trim()) {
      toast({ title: "Title and description are required", status: "warning" });
      return;
    }

    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("title", form.title);
      fd.append("description", form.description);
      fd.append("category", form.category);
      fd.append("priority", effectivePriority);
      if (form.department_id) fd.append("department_id", form.department_id);
      if (isHousekeeping) fd.append("housekeeping", JSON.stringify(housekeeping));
      images.forEach(({ file }) => fd.append("images", file));

      await complaintAPI.create(fd);
      toast({ 
        title: "Complaint raised successfully!", 
        description: "Our team will review it shortly.",
        status: "success", 
        duration: 5000,
        isClosable: true,
      });
      navigate("/complaints/my");
    } catch (err) {
      toast({
        title: "Failed to raise complaint",
        description: err.response?.data?.message || "Server error",
        status: "error",
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box minH="100vh" bg="gray.50" py={8}>
      <Container maxW="800px">
        <MotionCard
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          bg={cardBg}
          boxShadow="xl"
          borderRadius="2xl"
          overflow="hidden"
        >
          <Box bgGradient="linear(to-r, blue.600, blue.700)" px={6} py={4}>
            <Flex justify="space-between" align="center">
              <HStack>
                <Icon as={FaClipboardList} color="white" boxSize={6} />
                <Heading size="lg" color="white">Raise a Complaint</Heading>
              </HStack>
              <Badge colorScheme="whiteAlpha" variant="solid" px={3} py={1} borderRadius="full">
                {formProgress === 100 ? "Ready to submit" : `${Math.round(formProgress)}% complete`}
              </Badge>
            </Flex>
          </Box>

          <Box p={6}>
            <Progress value={formProgress} size="sm" colorScheme="blue" mb={6} borderRadius="full" />
            
            <form onSubmit={handleSubmit}>
              <VStack spacing={6} align="stretch">
                <FormControl isRequired>
                  <FormLabel fontWeight="semibold">Title</FormLabel>
                  <InputGroup>
                    <InputLeftElement pointerEvents="none">
                      <Icon as={FaExclamationTriangle} color="gray.400" />
                    </InputLeftElement>
                    <Input
                      name="title"
                      value={form.title}
                      onChange={handleChange}
                      placeholder="e.g., Broken AC in Conference Room"
                      size="lg"
                      borderRadius="lg"
                      _focus={{ borderColor: "blue.400", boxShadow: "0 0 0 1px blue.400" }}
                    />
                  </InputGroup>
                </FormControl>

                <FormControl isRequired>
                  <FormLabel fontWeight="semibold">Description</FormLabel>
                  <Textarea
                    name="description"
                    value={form.description}
                    onChange={handleChange}
                    placeholder="Please provide detailed information about the issue..."
                    rows={5}
                    borderRadius="lg"
                    _focus={{ borderColor: "blue.400", boxShadow: "0 0 0 1px blue.400" }}
                  />
                </FormControl>

                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                  <FormControl>
                    <FormLabel fontWeight="semibold">Category</FormLabel>
                    <Select 
                      name="category" 
                      value={form.category} 
                      onChange={handleChange}
                      size="lg"
                      borderRadius="lg"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c.charAt(0) + c.slice(1).toLowerCase()}
                        </option>
                      ))}
                    </Select>
                  </FormControl>

                  <FormControl>
                    <FormLabel fontWeight="semibold">
                      Priority
                      {isHousekeeping && housekeeping.severity === "Infection Risk" && (
                        <Tag ml={2} colorScheme="red" size="sm">
                          <TagLabel>Auto-CRITICAL</TagLabel>
                        </Tag>
                      )}
                    </FormLabel>
                    <Select
                      name="priority"
                      value={effectivePriority}
                      onChange={handleChange}
                      isDisabled={isHousekeeping && housekeeping.severity === "Infection Risk"}
                      size="lg"
                      borderRadius="lg"
                    >
                      {PRIORITIES.map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </Select>
                  </FormControl>
                </SimpleGrid>

                <FormControl>
                  <FormLabel fontWeight="semibold">Department</FormLabel>
                  <Select
                    name="department_id"
                    value={form.department_id}
                    onChange={handleChange}
                    placeholder="Select department (optional)"
                    size="lg"
                    borderRadius="lg"
                  >
                    {departments.map((d) => (
                      <option key={d.dept_id} value={d.dept_id}>{d.department}</option>
                    ))}
                  </Select>
                </FormControl>

                <AnimatePresence>
                  {isHousekeeping && (
                    <MotionBox
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.3 }}
                    >
                      <Box bg="orange.50" p={4} borderRadius="lg" border="1px solid" borderColor="orange.200">
                        <Flex align="center" gap={2} mb={4}>
                          <Icon as={FaHome} color="orange.600" />
                          <Text fontWeight="bold" color="orange.800">Housekeeping Details</Text>
                        </Flex>
                        <VStack spacing={4}>
                          <FormControl>
                            <FormLabel>Area Type</FormLabel>
                            <Select 
                              name="area_type" 
                              value={housekeeping.area_type} 
                              onChange={handleHKChange} 
                              placeholder="Select area"
                              borderRadius="lg"
                            >
                              {AREA_TYPES.map((a) => <option key={a} value={a}>{a}</option>)}
                            </Select>
                          </FormControl>

                          <FormControl>
                            <FormLabel>Issue Type</FormLabel>
                            <Select 
                              name="issue_type" 
                              value={housekeeping.issue_type} 
                              onChange={handleHKChange} 
                              placeholder="Select issue"
                              borderRadius="lg"
                            >
                              {ISSUE_TYPES.map((i) => <option key={i} value={i}>{i}</option>)}
                            </Select>
                          </FormControl>

                          <FormControl>
                            <FormLabel>Severity</FormLabel>
                            <Select 
                              name="severity" 
                              value={housekeeping.severity} 
                              onChange={handleHKChange}
                              borderRadius="lg"
                            >
                              {SEVERITIES.map((s) => <option key={s} value={s}>{s}</option>)}
                            </Select>
                          </FormControl>

                          <FormControl>
                            <FormLabel>Location Description</FormLabel>
                            <Input
                              name="location_description"
                              value={housekeeping.location_description}
                              onChange={handleHKChange}
                              placeholder="e.g., Ward 3, Bed 12, Room 405"
                              borderRadius="lg"
                            />
                          </FormControl>
                        </VStack>
                      </Box>
                    </MotionBox>
                  )}
                </AnimatePresence>

                {/* Image Upload Section */}
                <Box>
                  <Flex justify="space-between" align="center" mb={3}>
                    <FormLabel fontWeight="semibold" mb={0}>Attach Images</FormLabel>
                    <Text fontSize="xs" color="gray.500">
                      {images.length}/{MAX_IMAGES} used · Max 5MB each
                    </Text>
                  </Flex>
                  
                  <Box
                    border="2px dashed"
                    borderColor={images.length >= MAX_IMAGES ? "gray.300" : "blue.300"}
                    borderRadius="lg"
                    p={6}
                    textAlign="center"
                    bg={hoverBg}
                    cursor={images.length >= MAX_IMAGES ? "not-allowed" : "pointer"}
                    onClick={() => images.length < MAX_IMAGES && fileRef.current.click()}
                    _hover={{ borderColor: "blue.400", bg: "blue.50" }}
                    transition="all 0.2s"
                  >
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/*"
                      multiple
                      style={{ display: "none" }}
                      onChange={handleFileChange}
                    />
                    <VStack spacing={2}>
                      <Icon as={FaUpload} boxSize={8} color="blue.400" />
                      <Text color="blue.600" fontWeight="medium">
                        {images.length === 0 ? "Click to upload images" : `Add more images (${images.length}/${MAX_IMAGES})`}
                      </Text>
                      <Text fontSize="sm" color="gray.500">
                        Supported formats: JPG, PNG, GIF
                      </Text>
                    </VStack>
                  </Box>

                  {images.length > 0 && (
                    <SimpleGrid columns={[2, 3, 4]} spacing={3} mt={4}>
                      {images.map((img, idx) => (
                        <MotionBox
                          key={idx}
                          initial={{ scale: 0.8, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={{ duration: 0.2 }}
                          position="relative"
                          borderRadius="lg"
                          overflow="hidden"
                          cursor="pointer"
                          onClick={() => {
                            setPreviewImage(img.preview);
                            onOpen();
                          }}
                        >
                          <Image
                            src={img.preview}
                            alt={`preview-${idx}`}
                            h="120px"
                            w="100%"
                            objectFit="cover"
                            transition="transform 0.2s"
                            _hover={{ transform: "scale(1.05)" }}
                          />
                          <IconButton
                            icon={<FaTrash />}
                            size="sm"
                            colorScheme="red"
                            position="absolute"
                            top="5px"
                            right="5px"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeImage(idx);
                            }}
                            aria-label="Remove image"
                            borderRadius="full"
                            opacity={0.9}
                            _hover={{ opacity: 1 }}
                          />
                          <Badge
                            position="absolute"
                            bottom="5px"
                            left="5px"
                            colorScheme="blue"
                            fontSize="xs"
                          >
                            {idx + 1}
                          </Badge>
                        </MotionBox>
                      ))}
                    </SimpleGrid>
                  )}
                </Box>

                <Button
                  type="submit"
                  colorScheme="blue"
                  size="lg"
                  isLoading={loading}
                  loadingText="Submitting..."
                  rightIcon={<FaArrowRight />}
                  borderRadius="full"
                  _hover={{ transform: "translateY(-2px)", boxShadow: "lg" }}
                  transition="all 0.2s"
                >
                  Submit Complaint
                </Button>
              </VStack>
            </form>
          </Box>
        </MotionCard>
      </Container>

      {/* Image Preview Modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="xl" isCentered>
        <ModalOverlay backdropFilter="blur(10px)" />
        <ModalContent>
          <ModalCloseButton />
          <ModalBody p={0}>
            <Image src={previewImage} alt="Preview" w="100%" />
          </ModalBody>
          <ModalFooter>
            <Button colorScheme="blue" onClick={onClose}>
              Close
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default CreateComplaint;