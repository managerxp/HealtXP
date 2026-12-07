import React, { useState } from "react";
import {
  Box,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  HStack,
  IconButton,
  useDisclosure,
  Container,
  Heading,
  Badge,
  Tag,
  TagLabel,
  Text,
  Input,
  InputGroup,
  InputLeftElement,
  Select,
  Flex,
  Spacer,
  Tooltip,
} from "@chakra-ui/react";
import { AddIcon, EditIcon, SearchIcon } from "@chakra-ui/icons";
import { Bed } from "lucide-react";
import ServiceModal from "./ServiceModal";
import axios from "axios";
import { useEffect } from "react";
import OverlaySpinner from "../../../components/ui/OverlaySpinner/OverlaySpinner";
import { masterDataAPI } from "../../../utils/api";
import Pagination from "../../../components/Pagination/Pagination";

let pageSize = 8;
const ServiceManagement = () => {
  const [currentPage, setCurrentPage] = useState(1);
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [services, setServices] = useState([]);
  const [selectedService, setSelectedService] = useState(null);
  const [modalMode, setModalMode] = useState("create");
  const [initialServiceType, setInitialServiceType] = useState("general");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [serviceTypeFilter, setServiceTypeFilter] = useState("all");

  const [categories, setCategories] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(false);

  //getAllServiceCategories
  const getAllServiceCategories = async () => {
    setLoading(true);
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/services/category`
      );
      setCategories(response.data.categories);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  //getAllServices
  const getAllServices = async () => {
    setLoading(true);
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/services`
      );

      setServices(response.data.services);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  //getAllServices
  const getDepartments = async () => {
    setLoading(true);
    try {
      const response = await masterDataAPI.getAllDepartments();
      const formattedDept = response.data.departments.map((d) => ({
        label: d.department,
        value: d.dept_id,
      }));
      setDepartments(formattedDept);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    getAllServiceCategories();
    getAllServices();
    getDepartments();
  }, []);

  const handleOpenCreateModal = () => {
    setModalMode("create");
    setInitialServiceType("general");
    setSelectedService(null);
    onOpen();
  };

  const handleOpenBedPricingModal = () => {
    setModalMode("create");
    setInitialServiceType("bed");
    setSelectedService(null);
    onOpen();
  };

  const handleOpenEditModal = (service) => {
    setModalMode("edit");
    setInitialServiceType(service.service_type === "bed" ? "bed" : "general");
    setSelectedService(service);
    onOpen();
  };

  const handleSaveService = async (data, mode) => {
    try {
      let response;
      if (mode === "create") {
        response = await axios.post(
          `${import.meta.env.VITE_API_URL}/services/service`,
          data
        );
        getAllServices();
        return response;
      } else {
        response = await axios.put(
          `${import.meta.env.VITE_API_URL}/services/${
            selectedService.service_id
          }`,
          data
        );
        getAllServices();
        setSelectedService(null);
        return response;
      }
    } catch (error) {
      console.error(error);
      throw error;
    }
  };

  // Filter services based on search term, category, status, and service_type
  const filteredServices = services.filter((service) => {
    const matchesSearch =
      service.service_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      service.service_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (service.bed_number &&
        service.bed_number.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesCategory =
      !selectedCategory || service.category_id === parseInt(selectedCategory);

    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "active" && service.is_active) ||
      (statusFilter === "inactive" && !service.is_active);

    const matchesType =
      serviceTypeFilter === "all" ||
      (serviceTypeFilter === "bed" && service.service_type === "bed") ||
      (serviceTypeFilter === "general" && service.service_type !== "bed");

    return matchesSearch && matchesCategory && matchesStatus && matchesType;
  });

  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = startIndex + pageSize;
  const paginatedServices = filteredServices.slice(startIndex, endIndex);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedCategory, statusFilter, serviceTypeFilter]);

  const getUnitLabel = (unit) => {
    const unitMap = {
      per_test: "Per Test",
      per_day: "Per Day",
      per_session: "Per Session",
      per_hour: "Per Hour",
      per_month: "Per Month",
      per_unit: "Per Unit",
    };
    return unitMap[unit] || unit;
  };

  if (loading) return <OverlaySpinner />;

  return (
    <Container maxW="container.xl" py={8}>
      <Flex direction="column" gap={6}>
        {/* Header */}
        <Flex align="center" justify="space-between" wrap="wrap" gap={4}>
          <Box>
            <Heading size="lg" mb={2}>
              Service Management
            </Heading>
            <Text color="gray.600">
              Create, price, and manage hospital services & hourly bed charges
            </Text>
          </Box>
          <HStack spacing={3}>
            <Button
              leftIcon={<Bed size={17} />}
              colorScheme="teal"
              variant="solid"
              onClick={handleOpenBedPricingModal}
              size="md"
              boxShadow="sm"
            >
              Set Bed Hourly Prices
            </Button>
            <Button
              leftIcon={<AddIcon />}
              colorScheme="blue"
              onClick={handleOpenCreateModal}
              size="md"
              boxShadow="sm"
            >
              Add New Service
            </Button>
          </HStack>
        </Flex>

        {/* Filters */}
        <Box bg="white" p={4} borderRadius="lg" boxShadow="sm">
          <Flex gap={4} wrap="wrap" align="center">
            <InputGroup maxW="280px">
              <InputLeftElement pointerEvents="none">
                <SearchIcon color="gray.400" />
              </InputLeftElement>
              <Input
                placeholder="Search by code, name, or bed..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </InputGroup>

            <Select
              placeholder="All Categories"
              maxW="200px"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
            >
              {categories.map((category) => (
                <option key={category.category_id} value={category.category_id}>
                  {category.category_name}
                </option>
              ))}
            </Select>

            <Select
              maxW="180px"
              value={serviceTypeFilter}
              onChange={(e) => setServiceTypeFilter(e.target.value)}
            >
              <option value="all">All Service Types</option>
              <option value="general">General Services</option>
              <option value="bed">Bed Services (Hourly)</option>
            </Select>

            <Select
              maxW="140px"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>

            <Spacer />

            <Text color="gray.600" fontSize="sm">
              <strong>{filteredServices.length}</strong> services found
            </Text>
          </Flex>
        </Box>

        {/* Services Table */}
        <Box bg="white" borderRadius="lg" boxShadow="sm" overflow="hidden">
          <Box overflowX="auto">
            <Table variant="simple" size="sm">
              <Thead bg="gray.50">
                <Tr>
                  <Th py={3}>ID</Th>
                  <Th>Service Code</Th>
                  <Th>Service Name</Th>
                  <Th>Type / Bed Target</Th>
                  <Th>Category</Th>
                  <Th>Hourly / Unit Rate</Th>
                  <Th>Status</Th>
                  <Th textAlign="center">Actions</Th>
                </Tr>
              </Thead>
              <Tbody>
                {paginatedServices.length > 0 ? (
                  paginatedServices.map((service) => {
                    const isBed = service.service_type === "bed" || !!service.bed_id;
                    return (
                      <Tr key={service.service_id} _hover={{ bg: "gray.50" }}>
                        <Td fontWeight="medium">{service.service_id}</Td>
                        <Td>
                          <Tag
                            colorScheme={isBed ? "teal" : "blue"}
                            borderRadius="full"
                            size="sm"
                          >
                            <TagLabel fontWeight="bold">
                              {service.service_code}
                            </TagLabel>
                          </Tag>
                        </Td>
                        <Td fontWeight="medium" fontSize="13px">
                          {service.service_name}
                        </Td>
                        <Td>
                          {isBed ? (
                            <HStack spacing={1}>
                              <Badge
                                colorScheme="teal"
                                variant="solid"
                                px={2}
                                py={0.5}
                                borderRadius="4px"
                                fontSize="11px"
                              >
                                Bed {service.bed_number || service.bed_type || "Rate"}
                              </Badge>
                            </HStack>
                          ) : (
                            <Badge colorScheme="gray" variant="subtle" fontSize="11px">
                              General
                            </Badge>
                          )}
                        </Td>
                        <Td>
                          <Badge colorScheme="purple" variant="subtle" fontSize="11px">
                            {service.category_name}
                          </Badge>
                        </Td>
                        <Td>
                          {isBed ? (
                            <Badge
                              colorScheme="green"
                              variant="outline"
                              fontSize="11.5px"
                              px={2}
                              py={0.5}
                              borderRadius="4px"
                              fontWeight="600"
                            >
                              ₹{parseFloat(service.hourly_rate || 0).toFixed(2)} / hr
                            </Badge>
                          ) : (
                            <Text fontSize="xs" color="gray.600">
                              {getUnitLabel(service.unit_of_measure)}
                            </Text>
                          )}
                        </Td>
                        <Td>
                          <Badge
                            colorScheme={service.is_active ? "green" : "red"}
                            borderRadius="full"
                            px={2.5}
                            py={0.5}
                            fontSize="10.5px"
                          >
                            {service.is_active ? "Active" : "Inactive"}
                          </Badge>
                        </Td>
                        <Td textAlign="center">
                          <Tooltip
                            isDisabled={selectedService !== null}
                            label="Edit service"
                            placement="top"
                          >
                            <IconButton
                              icon={<EditIcon />}
                              size="sm"
                              variant="ghost"
                              colorScheme="blue"
                              onClick={() => handleOpenEditModal(service)}
                              aria-label="Edit service"
                            />
                          </Tooltip>
                        </Td>
                      </Tr>
                    );
                  })
                ) : (
                  <Tr>
                    <Td colSpan={8} textAlign="center" py={8}>
                      <Text color="gray.500">
                        No services found. Try adjusting your filters.
                      </Text>
                    </Td>
                  </Tr>
                )}
              </Tbody>
            </Table>
          </Box>
        </Box>

        {/* Pagination */}
        <Pagination
          totalItems={filteredServices.length}
          currentPage={currentPage}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
        />
      </Flex>

      {/* Service Modal */}
      <ServiceModal
        isOpen={isOpen}
        onClose={onClose}
        mode={modalMode}
        service={selectedService}
        onSave={handleSaveService}
        categories={categories}
        departments={departments}
        initialServiceType={initialServiceType}
        onRefresh={getAllServices}
      />
    </Container>
  );
};

export default ServiceManagement;
