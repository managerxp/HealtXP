import React, { useEffect, useState } from "react";
import {
    Box,
    Button,
    Flex,
    Heading,
    Table,
    Thead,
    Tbody,
    Tr,
    Th,
    Td,
    Badge,
    IconButton,
    useToast,
    Modal,
    ModalOverlay,
    ModalContent,
    ModalHeader,
    ModalBody,
    ModalFooter,
    FormControl,
    FormLabel,
    Input,
    Textarea,
    Switch,
    Spinner,
    Card,
    CardBody,
    Text,
    InputGroup,
    InputLeftElement,
    Select,
    HStack,
    VStack,
    useDisclosure,
    Menu,
    MenuButton,
    MenuList,
    MenuItem,
    Portal,
    useColorModeValue,
    Divider,
    Tooltip,
    SimpleGrid,
    Grid,
    Alert,
    AlertIcon,
    Tag,
    TagLabel,
    TagLeftIcon,
    Kbd,
    Tabs,
    TabList,
    TabPanels,
    Tab,
    TabPanel,
} from "@chakra-ui/react";

import {
    FaPlus,
    FaEdit,
    FaTrash,
    FaSearch,
    FaFilter,
    FaSortAmountDown,
    FaSortAmountUp,
    FaStethoscope,
    FaBox,
    FaCheckCircle,
    FaTimesCircle,
    FaEllipsisV,
    FaCode,
    FaInfoCircle,
    FaRegCopy,
    FaSync,
    FaRegEdit,
} from "react-icons/fa";
import { MdOutlineCategory, MdLockOpen, MdLock } from "react-icons/md";
import { GiMedicalPack } from "react-icons/gi";
import { TiInputChecked } from "react-icons/ti";
import { assetCategoryAPI } from "../../../utils/api";

const AssetCategoryMaster = () => {
    const toast = useToast();

    // Modal states
    const { isOpen: isModalOpen, onOpen: openModal, onClose: closeModal } = useDisclosure();
    const { isOpen: isDeleteModalOpen, onOpen: openDeleteModal, onClose: closeDeleteModal } = useDisclosure();

    // Main states
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [filter, setFilter] = useState("all");
    const [sortOrder, setSortOrder] = useState("asc");
    const [isEdit, setIsEdit] = useState(false);
    const [categoryToDelete, setCategoryToDelete] = useState(null);
    const [codeLocked, setCodeLocked] = useState(true); // Auto-code locked by default
    const [activeTab, setActiveTab] = useState(0); // For tabbed modal

    // Color modes
    const bgColor = useColorModeValue("gray.50", "gray.900");
    const cardBg = useColorModeValue("white", "gray.800");
    const borderColor = useColorModeValue("gray.200", "gray.700");
    const textColor = useColorModeValue("gray.700", "gray.200");
    const mutedTextColor = useColorModeValue("gray.600", "gray.400");
    const inputBg = useColorModeValue("white", "gray.700");
    const theadBg = useColorModeValue("gray.50", "gray.700");
    const hoverBg = useColorModeValue("gray.50", "gray.700");
    const accentColor = useColorModeValue("blue.500", "blue.300");
    const successColor = useColorModeValue("green.600", "green.300");

    // Form data
    const [formData, setFormData] = useState({
        category_name: "",
        category_code: "",
        description: "",
        is_biomedical: true,
        is_active: true,
    });

    // Enhanced code generation with better logic
    const generateCategoryCode = (name, existingCodes = []) => {
        if (!name || name.trim() === "") return "";
        
        const words = name.trim()
            .replace(/[^\w\s]/g, '') // Remove special characters
            .split(/\s+/)
            .filter(word => word.length > 0);

        let code = "";
        
        if (words.length >= 3) {
            // Take first letter of first three words
            code = words.slice(0, 3)
                .map(word => word[0])
                .join('')
                .toUpperCase();
        } else if (words.length === 2) {
            // First letter of first word + first letter of second word + second letter of first word
            code = (words[0][0] + words[1][0] + (words[0][1] || words[0][0])).toUpperCase();
        } else if (words.length === 1) {
            const word = words[0];
            if (word.length >= 3) {
                code = word.substring(0, 3).toUpperCase();
            } else {
                code = (word + 'XX').substring(0, 3).toUpperCase();
            }
        }

        // Ensure unique code
        if (existingCodes.length > 0) {
            let counter = 1;
            let finalCode = code;
            const baseCode = code;
            
            while (existingCodes.includes(finalCode)) {
                if (counter <= 9) {
                    finalCode = baseCode.substring(0, 2) + counter.toString();
                } else {
                    finalCode = baseCode.substring(0, 1) + counter.toString().padStart(2, '0');
                }
                counter++;
            }
            return finalCode;
        }

        return code;
    };

    // Load categories
    const loadCategories = async () => {
        try {
            setLoading(true);
            const res = await assetCategoryAPI.getAll();
            setCategories(res?.data || []);
        } catch (err) {
            toast({
                title: "Unable to load categories",
                status: "error",
                position: "top-right",
                duration: 3000,
            });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadCategories();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Modal handlers
    const openAddModal = () => {
        setIsEdit(false);
        setCodeLocked(true); // Locked by default for new entries
        setActiveTab(0);
        
        const existingCodes = categories.map(cat => cat.category_code);
        const generatedCode = generateCategoryCode("", existingCodes);
        
        setFormData({
            category_name: "",
            category_code: generatedCode,
            description: "",
            is_biomedical: true,
            is_active: true,
        });
        openModal();
    };

    const openEditModal = (cat) => {
        setIsEdit(true);
        setCodeLocked(true); // Locked by default for editing
        setActiveTab(0);
        setFormData({
            ...cat,
        });
        openModal();
    };

    // Handle name change with auto-code generation
    const handleNameChange = (name) => {
        if (codeLocked) {
            const existingCodes = categories
                .filter(cat => isEdit ? cat.category_id !== formData.category_id : true)
                .map(cat => cat.category_code);
            
            const generatedCode = generateCategoryCode(name, existingCodes);
            
            setFormData(prev => ({
                ...prev,
                category_name: name,
                category_code: generatedCode,
            }));
        } else {
            setFormData(prev => ({
                ...prev,
                category_name: name,
            }));
        }
    };

    // Handle manual code change
    const handleCodeChange = (code) => {
        const cleanCode = code.replace(/[^A-Za-z0-9]/g, '').toUpperCase().substring(0, 6);
        setFormData(prev => ({
            ...prev,
            category_code: cleanCode,
        }));
    };

    // Toggle code lock
    const toggleCodeLock = () => {
        setCodeLocked(!codeLocked);
    };

    // Regenerate code
    const regenerateCode = () => {
        const existingCodes = categories
            .filter(cat => isEdit ? cat.category_id !== formData.category_id : true)
            .map(cat => cat.category_code);
        
        const generatedCode = generateCategoryCode(formData.category_name, existingCodes);
        setFormData(prev => ({
            ...prev,
            category_code: generatedCode,
        }));
    };

    // Validate code
    const validateCode = () => {
        const code = formData.category_code;
        if (!code || code.trim() === "") {
            return { isValid: false, message: "Code is required" };
        }
        if (code.length < 2 || code.length > 6) {
            return { isValid: false, message: "Code must be 2-6 characters" };
        }
        
        // Check for duplicates
        const isDuplicate = categories.some(cat => 
            cat.category_code === code && 
            (isEdit ? cat.category_id !== formData.category_id : true)
        );
        
        if (isDuplicate) {
            return { isValid: false, message: "This code is already in use" };
        }
        
        return { isValid: true, message: "✓ Valid code" };
    };

    // Save handler
    const handleSave = async () => {
        const validation = validateCode();
        if (!validation.isValid) {
            return toast({
                title: "Invalid Code",
                description: validation.message,
                status: "warning",
                duration: 3000,
            });
        }

        if (!formData.category_name || !formData.category_name.trim()) {
            return toast({
                title: "Category name is required",
                status: "warning",
                duration: 2000,
            });
        }

        const payload = {
            ...formData,
            category_code: formData.category_code.toUpperCase(),
        };

        try {
            if (isEdit) {
                await assetCategoryAPI.update(payload.category_id, payload);
                toast({
                    title: "Updated successfully",
                    status: "success",
                    duration: 2000,
                });
            } else {
                await assetCategoryAPI.add(payload);
                toast({
                    title: "Created successfully",
                    status: "success",
                    duration: 2000,
                });
            }

            closeModal();
            loadCategories();
        } catch (err) {
            toast({
                title: "Operation failed",
                description: err?.response?.data?.error || "Please try again",
                status: "error",
                duration: 3000,
            });
        }
    };

    // Toggle status
    const toggleStatus = async (category_id, status) => {
        try {
            await assetCategoryAPI.toggleStatus(category_id, {
                is_active: !status,
            });
            toast({
                title: status ? "Deactivated" : "Activated",
                status: "success",
                duration: 2000,
            });
            loadCategories();
        } catch (err) {
            toast({
                title: "Update failed",
                status: "error",
                duration: 3000,
            });
        }
    };

    // Delete handlers
    const handleDeleteClick = (cat) => {
        setCategoryToDelete(cat);
        openDeleteModal();
    };

    const handleDelete = async () => {
        try {
            await assetCategoryAPI.delete(categoryToDelete.category_id);
            toast({
                title: "Deleted",
                status: "info",
                duration: 2000,
            });
            closeDeleteModal();
            loadCategories();
        } catch (err) {
            toast({
                title: "Delete failed",
                status: "error",
                duration: 3000,
            });
        }
    };

    // Filtering and sorting
    const filteredCategories = categories
        .filter((cat) => {
            if (filter === "active") return cat.is_active;
            if (filter === "inactive") return !cat.is_active;
            if (filter === "biomedical") return cat.is_biomedical;
            if (filter === "general") return !cat.is_biomedical;
            return true;
        })
        .filter(
            (cat) =>
                cat.category_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                (cat.category_code && cat.category_code.toLowerCase().includes(searchTerm.toLowerCase())) ||
                (cat.description && cat.description.toLowerCase().includes(searchTerm.toLowerCase()))
        )
        .sort((a, b) => {
            if (sortOrder === "asc") {
                return a.category_name.localeCompare(b.category_name);
            }
            return b.category_name.localeCompare(a.category_name);
        });

    // Stats
    const stats = {
        total: categories.length,
        active: categories.filter((c) => c.is_active).length,
        biomedical: categories.filter((c) => c.is_biomedical).length,
        general: categories.filter((c) => !c.is_biomedical).length,
    };

    // Validation state for UI
    const codeValidation = validateCode();

    return (
        <Box minH="100vh" bg={bgColor} p={{ base: 4, md: 6 }}>
            {/* Header */}
            <Flex justify="space-between" align="center" mb={6}>
                <VStack align="start" spacing={1}>
                    <Flex align="center" gap={3}>
                        <Box color={accentColor}>
                            <MdOutlineCategory size={28} />
                        </Box>
                        <Box>
                            <Heading size="lg" fontWeight="semibold" color={textColor}>
                                Asset Categories
                            </Heading>
                            <Text color={mutedTextColor} fontSize="sm">
                                Manage your asset categories and codes
                            </Text>
                        </Box>
                    </Flex>
                </VStack>

                <Button
                    leftIcon={<FaPlus />}
                    colorScheme="blue"
                    size="md"
                    onClick={openAddModal}
                    borderRadius="md"
                    boxShadow="sm"
                >
                    New Category
                </Button>
            </Flex>

            {/* Stats Cards */}
            <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4} mb={6}>
                <Card 
                    bg={cardBg} 
                    border="1px" 
                    borderColor={borderColor} 
                    borderRadius="lg"
                    boxShadow="sm"
                    _hover={{ boxShadow: "md", transform: "translateY(-2px)", transition: "all 0.2s" }}
                >
                    <CardBody py={3}>
                        <Text fontSize="sm" color={mutedTextColor} fontWeight="medium" mb={1}>
                            Total Categories
                        </Text>
                        <Text fontSize="2xl" fontWeight="bold" color={textColor}>
                            {stats.total}
                        </Text>
                    </CardBody>
                </Card>

                <Card 
                    bg={cardBg} 
                    border="1px" 
                    borderColor={borderColor} 
                    borderRadius="lg"
                    boxShadow="sm"
                >
                    <CardBody py={3}>
                        <Text fontSize="sm" color={mutedTextColor} fontWeight="medium" mb={1}>
                            Active
                        </Text>
                        <Text fontSize="2xl" fontWeight="bold" color="green.600">
                            {stats.active}
                        </Text>
                    </CardBody>
                </Card>

                <Card 
                    bg={cardBg} 
                    border="1px" 
                    borderColor={borderColor} 
                    borderRadius="lg"
                    boxShadow="sm"
                >
                    <CardBody py={3}>
                        <Text fontSize="sm" color={mutedTextColor} fontWeight="medium" mb={1}>
                            Biomedical
                        </Text>
                        <Text fontSize="2xl" fontWeight="bold" color="red.600">
                            {stats.biomedical}
                        </Text>
                    </CardBody>
                </Card>

                <Card 
                    bg={cardBg} 
                    border="1px" 
                    borderColor={borderColor} 
                    borderRadius="lg"
                    boxShadow="sm"
                >
                    <CardBody py={3}>
                        <Text fontSize="sm" color={mutedTextColor} fontWeight="medium" mb={1}>
                            General
                        </Text>
                        <Text fontSize="2xl" fontWeight="bold" color="blue.600">
                            {stats.general}
                        </Text>
                    </CardBody>
                </Card>
            </SimpleGrid>

            {/* Controls */}
            <Card 
                bg={cardBg} 
                border="1px" 
                borderColor={borderColor} 
                borderRadius="lg" 
                mb={6}
                boxShadow="sm"
            >
                <CardBody>
                    <Grid templateColumns={{ base: "1fr", md: "2fr 1fr 1fr auto" }} gap={3} alignItems="center">
                        <InputGroup size="md">
                            <InputLeftElement pointerEvents="none">
                                <FaSearch color="gray.400" />
                            </InputLeftElement>
                            <Input
                                placeholder="Search by name, code, or description..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                borderRadius="md"
                                bg={inputBg}
                                boxShadow="sm"
                            />
                        </InputGroup>

                        <Select
                            value={filter}
                            onChange={(e) => setFilter(e.target.value)}
                            size="md"
                            borderRadius="md"
                            bg={inputBg}
                            boxShadow="sm"
                        >
                            <option value="all">All Categories</option>
                            <option value="active">Active Only</option>
                            <option value="inactive">Inactive Only</option>
                            <option value="biomedical">Biomedical</option>
                            <option value="general">General</option>
                        </Select>

                        <Button
                            leftIcon={sortOrder === "asc" ? <FaSortAmountUp /> : <FaSortAmountDown />}
                            onClick={() => setSortOrder(sortOrder === "asc" ? "desc" : "asc")}
                            size="md"
                            variant="outline"
                            borderRadius="md"
                            boxShadow="sm"
                        >
                            {sortOrder === "asc" ? "A → Z" : "Z → A"}
                        </Button>

                        <Button
                            leftIcon={<FaFilter />}
                            onClick={() => {
                                setFilter("all");
                                setSearchTerm("");
                            }}
                            size="md"
                            variant="ghost"
                            isDisabled={filter === "all" && !searchTerm}
                        >
                            Clear
                        </Button>
                    </Grid>
                </CardBody>
            </Card>

            {/* Categories Table */}
            <Card 
                bg={cardBg} 
                border="1px" 
                borderColor={borderColor} 
                borderRadius="lg" 
                overflow="hidden"
                boxShadow="sm"
            >
                {loading ? (
                    <Box textAlign="center" py={20}>
                        <Spinner size="xl" color="blue.500" thickness="3px" />
                        <Text mt={4} color={textColor}>
                            Loading categories...
                        </Text>
                    </Box>
                ) : filteredCategories.length === 0 ? (
                    <Box textAlign="center" py={20}>
                        <Box fontSize="4xl" color="gray.300" mb={4}>
                            <MdOutlineCategory />
                        </Box>
                        <Text color={textColor} fontSize="lg" mb={2}>
                            No categories found
                        </Text>
                        <Text color={mutedTextColor} mb={4}>
                            {searchTerm || filter !== "all"
                                ? "Try adjusting your search or filters"
                                : "Get started by creating your first category"}
                        </Text>
                        {!searchTerm && filter === "all" && (
                            <Button colorScheme="blue" variant="outline" onClick={openAddModal}>
                                Create Your First Category
                            </Button>
                        )}
                    </Box>
                ) : (
                    <Box overflowX="auto">
                        <Table variant="simple" size="md">
                            <Thead bg={theadBg}>
                                <Tr>
                                    <Th color={textColor} fontWeight="semibold" py={4}>Category</Th>
                                    <Th color={textColor} fontWeight="semibold">Code</Th>
                                    <Th color={textColor} fontWeight="semibold">Type</Th>
                                    <Th color={textColor} fontWeight="semibold">Status</Th>
                                    <Th color={textColor} fontWeight="semibold" textAlign="right">Actions</Th>
                                </Tr>
                            </Thead>
                            <Tbody>
                                {filteredCategories.map((cat) => (
                                    <Tr
                                        key={cat.category_id}
                                        borderBottom="1px"
                                        borderColor={borderColor}
                                        _hover={{ bg: hoverBg }}
                                        transition="background 0.2s"
                                    >
                                        <Td py={4}>
                                            <VStack align="start" spacing={1}>
                                                <Text fontWeight="medium" color={textColor}>
                                                    {cat.category_name}
                                                </Text>
                                                {cat.description && (
                                                    <Text fontSize="sm" color={mutedTextColor} noOfLines={1}>
                                                        {cat.description}
                                                    </Text>
                                                )}
                                            </VStack>
                                        </Td>
                                        <Td>
                                            <Tag
                                                size="md"
                                                borderRadius="full"
                                                variant="subtle"
                                                colorScheme="blue"
                                                fontWeight="bold"
                                                fontSize="sm"
                                                py={1.5}
                                                px={3}
                                            >
                                                <TagLeftIcon as={FaCode} />
                                                <TagLabel>{cat.category_code || "N/A"}</TagLabel>
                                            </Tag>
                                        </Td>
                                        <Td>
                                            <Tag
                                                size="md"
                                                borderRadius="full"
                                                variant="subtle"
                                                colorScheme={cat.is_biomedical ? "red" : "blue"}
                                                fontWeight="medium"
                                                py={1.5}
                                                px={3}
                                            >
                                                <TagLeftIcon as={cat.is_biomedical ? GiMedicalPack : FaBox} />
                                                <TagLabel>
                                                    {cat.is_biomedical ? "Biomedical" : "General"}
                                                </TagLabel>
                                            </Tag>
                                        </Td>
                                        <Td>
                                            <Badge
                                                px={3}
                                                py={1.5}
                                                borderRadius="full"
                                                bg={cat.is_active ? "green.50" : "red.50"}
                                                color={cat.is_active ? "green.700" : "red.700"}
                                                cursor="pointer"
                                                onClick={() => toggleStatus(cat.category_id, cat.is_active)}
                                                _hover={{ opacity: 0.8 }}
                                                fontWeight="medium"
                                                display="inline-flex"
                                                alignItems="center"
                                                gap={2}
                                                transition="all 0.2s"
                                            >
                                                {cat.is_active ? <FaCheckCircle /> : <FaTimesCircle />}
                                                {cat.is_active ? "Active" : "Inactive"}
                                            </Badge>
                                        </Td>
                                        <Td textAlign="right">
                                            <HStack spacing={2} justify="flex-end">
                                                <Tooltip label="Edit" placement="top">
                                                    <IconButton
                                                        aria-label="Edit"
                                                        icon={<FaEdit />}
                                                        size="sm"
                                                        variant="ghost"
                                                        color="blue.500"
                                                        onClick={() => openEditModal(cat)}
                                                        _hover={{ bg: "blue.50" }}
                                                    />
                                                </Tooltip>

                                                <Menu placement="bottom-end">
                                                    <MenuButton
                                                        as={IconButton}
                                                        aria-label="Options"
                                                        icon={<FaEllipsisV />}
                                                        size="sm"
                                                        variant="ghost"
                                                        _hover={{ bg: "gray.100" }}
                                                    />
                                                    <Portal>
                                                        <MenuList minW="150px" boxShadow="lg">
                                                            <MenuItem
                                                                icon={<FaEdit />}
                                                                onClick={() => openEditModal(cat)}
                                                            >
                                                                Edit
                                                            </MenuItem>
                                                            <MenuItem
                                                                icon={<FaRegCopy />}
                                                                onClick={() => {
                                                                    navigator.clipboard.writeText(cat.category_code);
                                                                    toast({
                                                                        title: "Code copied!",
                                                                        status: "success",
                                                                        duration: 1500,
                                                                    });
                                                                }}
                                                            >
                                                                Copy Code
                                                            </MenuItem>
                                                            <Divider />
                                                            <MenuItem
                                                                icon={<FaTrash />}
                                                                color="red.500"
                                                                onClick={() => handleDeleteClick(cat)}
                                                            >
                                                                Delete
                                                            </MenuItem>
                                                        </MenuList>
                                                    </Portal>
                                                </Menu>
                                            </HStack>
                                        </Td>
                                    </Tr>
                                ))}
                            </Tbody>
                        </Table>
                    </Box>
                )}
            </Card>

            {/* Add/Edit Modal */}
            <Modal isOpen={isModalOpen} onClose={closeModal} size="lg" isCentered>
                <ModalOverlay backdropFilter="blur(2px)" />
                <ModalContent borderRadius="xl" maxW="500px">
                    <ModalHeader borderBottom="1px" borderColor={borderColor} py={4}>
                        <Flex align="center" gap={3}>
                            {isEdit ? <FaEdit color={accentColor} /> : <FaPlus color={accentColor} />}
                            <Text fontSize="lg" fontWeight="bold">
                                {isEdit ? "Edit Category" : "Create New Category"}
                            </Text>
                        </Flex>
                    </ModalHeader>

                    <Tabs index={activeTab} onChange={setActiveTab} colorScheme="blue" isLazy>
                        <TabList px={6} pt={4}>
                            <Tab>Basic Info</Tab>
                            <Tab>Advanced</Tab>
                        </TabList>

                        <TabPanels>
                            {/* Basic Info Tab */}
                            <TabPanel py={6}>
                                <VStack spacing={5} align="stretch">
                                    <FormControl isRequired>
                                        <FormLabel fontWeight="medium" color={textColor} mb={2}>
                                            Category Name
                                        </FormLabel>
                                        <Input
                                            placeholder="e.g., Medical Equipment, Office Furniture"
                                            value={formData.category_name}
                                            onChange={(e) => handleNameChange(e.target.value)}
                                            borderRadius="md"
                                            size="lg"
                                            autoFocus
                                        />
                                        <Text fontSize="sm" color="gray.500" mt={2}>
                                            Enter a descriptive name for the category
                                        </Text>
                                    </FormControl>

                                    <FormControl>
                                        <Flex justify="space-between" align="center" mb={2}>
                                            <FormLabel fontWeight="medium" color={textColor} mb={0}>
                                                Category Code
                                            </FormLabel>
                                            <HStack spacing={2}>
                                                <Tooltip label={codeLocked ? "Unlock to edit manually" : "Lock auto-generation"}>
                                                    <IconButton
                                                        aria-label={codeLocked ? "Unlock code" : "Lock code"}
                                                        icon={codeLocked ? <MdLock /> : <MdLockOpen />}
                                                        size="sm"
                                                        variant="ghost"
                                                        onClick={toggleCodeLock}
                                                        color={codeLocked ? "gray.500" : accentColor}
                                                    />
                                                </Tooltip>
                                                <Tooltip label="Regenerate code">
                                                    <IconButton
                                                        aria-label="Regenerate code"
                                                        icon={<FaSync />}
                                                        size="sm"
                                                        variant="ghost"
                                                        onClick={regenerateCode}
                                                        isDisabled={!formData.category_name}
                                                    />
                                                </Tooltip>
                                            </HStack>
                                        </Flex>
                                        
                                        <InputGroup size="lg">
                                            <InputLeftElement>
                                                <FaCode color="gray.400" />
                                            </InputLeftElement>
                                            <Input
                                                value={formData.category_code}
                                                onChange={(e) => handleCodeChange(e.target.value)}
                                                borderRadius="md"
                                                fontWeight="medium"
                                                isReadOnly={codeLocked}
                                                bg={codeLocked ? "gray.50" : inputBg}
                                                borderColor={codeValidation.isValid ? "green.200" : "red.200"}
                                                _focus={{
                                                    borderColor: codeValidation.isValid ? "green.300" : "red.300",
                                                    boxShadow: `0 0 0 1px ${codeValidation.isValid ? "#68D391" : "#FC8181"}`,
                                                }}
                                                placeholder="Enter 2-6 character code"
                                            />
                                        </InputGroup>
                                        
                                        <HStack justify="space-between" mt={2}>
                                            <Text 
                                                fontSize="sm" 
                                                color={codeValidation.isValid ? "green.600" : "red.600"}
                                                fontWeight={codeValidation.isValid ? "medium" : "normal"}
                                            >
                                                {codeValidation.message}
                                            </Text>
                                            <HStack>
                                                <Kbd fontSize="xs">A-Z</Kbd>
                                                <Kbd fontSize="xs">0-9</Kbd>
                                            </HStack>
                                        </HStack>
                                        
                                        <Alert status="info" borderRadius="md" fontSize="sm" mt={3}>
                                            <AlertIcon />
                                            {codeLocked ? 
                                                "Code is auto-generated from name. Unlock to edit manually." :
                                                "Code is manually editable. Lock to enable auto-generation."}
                                        </Alert>
                                    </FormControl>

                                    <FormControl>
                                        <FormLabel fontWeight="medium" color={textColor}>
                                            Description (Optional)
                                        </FormLabel>
                                        <Textarea
                                            placeholder="Describe this category's purpose, typical assets, etc..."
                                            value={formData.description}
                                            onChange={(e) =>
                                                setFormData({ ...formData, description: e.target.value })
                                            }
                                            borderRadius="md"
                                            rows={3}
                                        />
                                    </FormControl>
                                </VStack>
                            </TabPanel>

                            {/* Advanced Tab */}
                            <TabPanel py={6}>
                                <VStack spacing={6} align="stretch">
                                    <Alert status="info" borderRadius="md" fontSize="sm">
                                        <AlertIcon />
                                        Advanced settings for category configuration
                                    </Alert>

                                    <FormControl>
                                        <FormLabel fontWeight="medium" color={textColor}>
                                            Category Type
                                        </FormLabel>
                                        <Select
                                            value={formData.is_biomedical ? "biomedical" : "general"}
                                            onChange={(e) =>
                                                setFormData({
                                                    ...formData,
                                                    is_biomedical: e.target.value === "biomedical",
                                                })
                                            }
                                            borderRadius="md"
                                            size="lg"
                                        >
                                            <option value="general">General Asset</option>
                                            <option value="biomedical">Biomedical Equipment</option>
                                        </Select>
                                        <Text fontSize="sm" color="gray.500" mt={2}>
                                            Biomedical assets require special maintenance and compliance tracking
                                        </Text>
                                    </FormControl>

                                    {isEdit && (
                                        <FormControl>
                                            <Flex align="center" justify="space-between" p={4} bg="gray.50" borderRadius="md">
                                                <Box>
                                                    <Text fontWeight="medium" color={textColor}>
                                                        Category Status
                                                    </Text>
                                                    <Text fontSize="sm" color="gray.500">
                                                        {formData.is_active ? 
                                                            "Active categories are available for new assets" :
                                                            "Inactive categories are hidden from selection"}
                                                    </Text>
                                                </Box>
                                                <Switch
                                                    colorScheme="green"
                                                    size="lg"
                                                    isChecked={formData.is_active}
                                                    onChange={(e) =>
                                                        setFormData({
                                                            ...formData,
                                                            is_active: e.target.checked,
                                                        })
                                                    }
                                                />
                                            </Flex>
                                        </FormControl>
                                    )}
                                </VStack>
                            </TabPanel>
                        </TabPanels>
                    </Tabs>

                    <ModalFooter borderTop="1px" borderColor={borderColor} py={4}>
                        <Button variant="outline" mr={3} onClick={closeModal}>
                            Cancel
                        </Button>
                        <Button 
                            colorScheme="blue" 
                            onClick={handleSave}
                            isDisabled={!formData.category_name || !formData.category_code || !codeValidation.isValid}
                            leftIcon={<TiInputChecked />}
                        >
                            {isEdit ? "Update Category" : "Create Category"}
                        </Button>
                    </ModalFooter>
                </ModalContent>
            </Modal>

            {/* Delete Modal */}
            <Modal isOpen={isDeleteModalOpen} onClose={closeDeleteModal} isCentered size="md">
                <ModalOverlay />
                <ModalContent borderRadius="lg">
                    <ModalHeader borderBottom="1px" borderColor={borderColor}>
                        <Flex align="center" gap={3}>
                            <Box color="red.500">
                                <FaTrash />
                            </Box>
                            <Text>Delete Category</Text>
                        </Flex>
                    </ModalHeader>
                    <ModalBody py={6}>
                        <VStack spacing={4} align="center">
                            <Box
                                p={4}
                                bg="red.50"
                                borderRadius="full"
                                color="red.500"
                            >
                                <FaTrash size={24} />
                            </Box>
                            <Text color={textColor} textAlign="center">
                                Are you sure you want to delete "
                                <Text as="span" fontWeight="bold" color="red.500">
                                    {categoryToDelete?.category_name}
                                </Text>"?
                            </Text>
                            {categoryToDelete && (
                                <Tag colorScheme="red" borderRadius="full">
                                    <TagLeftIcon as={FaCode} />
                                    <TagLabel>{categoryToDelete.category_code}</TagLabel>
                                </Tag>
                            )}
                            <Alert status="warning" borderRadius="md" fontSize="sm">
                                <AlertIcon />
                                Existing assets in this category will need to be reassigned.
                            </Alert>
                        </VStack>
                    </ModalBody>
                    <ModalFooter borderTop="1px" borderColor={borderColor}>
                        <Button variant="outline" mr={3} onClick={closeDeleteModal}>
                            Keep Category
                        </Button>
                        <Button colorScheme="red" onClick={handleDelete}>
                            Delete Permanently
                        </Button>
                    </ModalFooter>
                </ModalContent>
            </Modal>
        </Box>
    );
};

export default AssetCategoryMaster;