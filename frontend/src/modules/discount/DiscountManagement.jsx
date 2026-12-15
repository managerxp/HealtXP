import React, { useEffect, useState } from "react";
import {
  Box, Button, Table, Thead, Tbody, Tr, Th, Td, VStack, HStack,
  IconButton, useDisclosure, Container, Heading, Text, Input,
  InputGroup, InputLeftElement, Select, Flex, Tooltip, SimpleGrid
} from "@chakra-ui/react";
import { AddIcon, EditIcon, SearchIcon } from "@chakra-ui/icons";
import { FaTag, FaPercentage, FaRupeeSign, FaInfoCircle } from "react-icons/fa";
import DiscountModal from "./DiscountModal";
import Pagination from "../../components/Pagination/Pagination";
import axios from "axios";
import OverlaySpinner from "../../components/ui/OverlaySpinner/OverlaySpinner";
import { useAuth } from "../../context/AuthContext";

let pageSize = 4;

const DiscountManagement = () => {
  const { employeeId, user } = useAuth();
  const [currentPage, setCurrentPage] = useState(1);
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [discounts, setDiscounts] = useState([]);
  const [selectedDiscount, setSelectedDiscount] = useState(null);
  const [modalMode, setModalMode] = useState("create");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [validityFilter, setValidityFilter] = useState("all");
  const [loading, setLoading] = useState(false);

  const hospital_id = user?.hospital_id;

  const getAllDiscounts = async () => {
    setLoading(true);
    try {
      let response = await axios.get(`${import.meta.env.VITE_API_URL}/discount`, {
        params: { hospital_id },
      });
      setDiscounts(response.data.data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    getAllDiscounts();
  }, []);

  const handleOpenCreateModal = () => {
    setModalMode("create");
    setSelectedDiscount(null);
    onOpen();
  };

  const handleOpenEditModal = (discount) => {
    setModalMode("edit");
    setSelectedDiscount(discount);
    onOpen();
  };

  const handleSaveDiscount = async (data, mode) => {
    setLoading(true);
    try {
      let response;
      if (mode === "edit") {
        const updateDiscount = { ...data, updated_by: employeeId, hospital_id: hospital_id };
        response = await axios.put(`${import.meta.env.VITE_API_URL}/discount/${selectedDiscount.discount_id}`, updateDiscount);
        setDiscounts((prev) => prev.map((d) => d.discount_id !== selectedDiscount.discount_id ? d : { ...d, ...response.data.data }));
      } else {
        const newDiscount = { ...data, created_by: employeeId, hospital_id: hospital_id };
        response = await axios.post(`${import.meta.env.VITE_API_URL}/discount`, newDiscount);
        setDiscounts((prev) => [...prev, response.data.data]);
      }
    } catch (error) {
      console.error(error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const isCurrentlyValid = (discount) => {
    const today = new Date();
    const validFrom = new Date(discount.valid_from);
    const validTo = discount.valid_to ? new Date(discount.valid_to) : null;
    return today >= validFrom && (!validTo || today <= validTo);
  };

  const filteredDiscounts = discounts.filter((discount) => {
    const matchesSearch =
      discount.discount_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      discount.discount_name.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "active" && discount.is_active) ||
      (statusFilter === "inactive" && !discount.is_active);

    const matchesType = typeFilter === "all" || discount.discount_type === typeFilter;

    const matchesValidity =
      validityFilter === "all" ||
      (validityFilter === "valid" && isCurrentlyValid(discount) && discount.is_active) ||
      (validityFilter === "expired" && !isCurrentlyValid(discount) && discount.is_active) ||
      (validityFilter === "future" && new Date(discount.valid_from) > new Date());

    return matchesSearch && matchesStatus && matchesType && matchesValidity;
  });

  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = startIndex + pageSize;
  const paginatedDiscounts = filteredDiscounts.slice(startIndex, endIndex);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter, typeFilter, validityFilter]);

  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    return new Date(dateString).toLocaleDateString("en-GB");
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 }).format(amount);
  };

  const activeDiscounts = discounts.filter((d) => d.is_active).length;
  const validDiscounts = discounts.filter((d) => isCurrentlyValid(d) && d.is_active).length;
  const percentageDiscounts = discounts.filter((d) => d.discount_type === "PERCENT").length;
  const flatDiscounts = discounts.filter((d) => d.discount_type === "FLAT").length;

  if (loading) return <OverlaySpinner />;

  return (
    <Box bg="#F1F1F1" minH="100vh">
      <Container maxW="container.xl" px="24px" py="24px">
        <Flex direction="column" gap="16px">
          {/* Header */}
          <Flex justify="space-between" align="center" mb="4px" pb="16px" borderBottom="1px solid #EFEFEF">
            <Box>
              <Flex align="center" gap="10px" mb="4px">
                <Box bg="#F0EEFE" p="8px" borderRadius="6px"><FaTag size={16} color="#111111" /></Box>
                <Heading fontSize="18px" fontWeight="600" color="#161616">Discount Master</Heading>
              </Flex>
              <Text fontSize="13px" color="var(--hx-muted)">Manage discount codes and promotions</Text>
            </Box>
            <Button leftIcon={<AddIcon boxSize={3} />} bg="var(--hx-accent)" color="white" onClick={handleOpenCreateModal} size="sm" h="32px" px="14px" borderRadius="6px" fontSize="13px" fontWeight="500" _hover={{ bg: "var(--hx-accent-hover)" }}>
              Create Discount
            </Button>
          </Flex>

          {/* Statistics Dashboard */}
          <SimpleGrid columns={{ base: 1, md: 4 }} spacing="12px" mb="8px">
            <Box bg="white" border="1px solid #EFEFEF" borderTop="3px solid #111111" borderRadius="8px" p="14px">
              <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600">Total Discounts</Text>
              <Text fontSize="18px" fontWeight="700" color="#161616" mt="4px">{discounts.length}</Text>
              <Text fontSize="13px" color="var(--hx-placeholder)" mt="2px">Active: {activeDiscounts}</Text>
            </Box>
            <Box bg="white" border="1px solid #EFEFEF" borderTop="3px solid #166534" borderRadius="8px" p="14px">
              <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600">Percentage</Text>
              <Text fontSize="18px" fontWeight="700" color="#161616" mt="4px">{percentageDiscounts}</Text>
              <Text fontSize="13px" color="var(--hx-placeholder)" mt="2px">{discounts.length > 0 ? Math.round((percentageDiscounts / discounts.length) * 100) : 0}% of total</Text>
            </Box>
            <Box bg="white" border="1px solid #EFEFEF" borderTop="3px solid #C2410C" borderRadius="8px" p="14px">
              <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600">Flat Amount</Text>
              <Text fontSize="18px" fontWeight="700" color="#161616" mt="4px">{flatDiscounts}</Text>
              <Text fontSize="13px" color="var(--hx-placeholder)" mt="2px">{discounts.length > 0 ? Math.round((flatDiscounts / discounts.length) * 100) : 0}% of total</Text>
            </Box>
            <Box bg="white" border="1px solid #EFEFEF" borderTop="3px solid #4A3FD1" borderRadius="8px" p="14px">
              <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600">Currently Valid</Text>
              <Text fontSize="18px" fontWeight="700" color="#161616" mt="4px">{validDiscounts}</Text>
              <Text fontSize="13px" color="var(--hx-placeholder)" mt="2px">{discounts.length > 0 ? Math.round((validDiscounts / discounts.length) * 100) : 0}% of total</Text>
            </Box>
          </SimpleGrid>

          {/* Filters */}
          <Flex mb="16px" gap="12px" align="center" bg="white" border="1px solid #EFEFEF" borderRadius="8px" px="14px" py="10px" flexWrap="wrap">
            <InputGroup size="sm" flex="1" minW="200px">
              <InputLeftElement pointerEvents="none"><SearchIcon size={12} color="#b0b8c4" /></InputLeftElement>
              <Input
                placeholder="Search by code or name..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                variant="unstyled"
                fontSize="14px"
                color="#161616"
                _placeholder={{ color: "#b0b8c4" }}
              />
            </InputGroup>
            <Select size="sm" w="140px" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px">
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>
            <Select size="sm" w="140px" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px">
              <option value="all">All Types</option>
              <option value="PERCENT">Percentage</option>
              <option value="FLAT">Flat Amount</option>
            </Select>
            <Select size="sm" w="140px" value={validityFilter} onChange={(e) => setValidityFilter(e.target.value)} bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px">
              <option value="all">All Validity</option>
              <option value="valid">Valid Now</option>
              <option value="expired">Expired</option>
              <option value="future">Future</option>
            </Select>
            <Text fontSize="13px" color="var(--hx-muted)" ml="auto">{filteredDiscounts.length} records</Text>
          </Flex>

          {/* Table */}
          <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" overflow="hidden">
            <Box overflowX="auto">
              <Table variant="simple" size="sm">
                <Thead bg="#fafbfc">
                  <Tr>
                    <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">ID</Th>
                    <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Code</Th>
                    <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Name</Th>
                    <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Type</Th>
                    <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Value</Th>
                    <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Valid Period</Th>
                    <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Status</Th>
                    <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Updated</Th>
                    <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)" textAlign="right">Action</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {paginatedDiscounts.length > 0 ? (
                    paginatedDiscounts.map((discount) => {
                      const isValid = isCurrentlyValid(discount);
                      const isPercent = discount.discount_type === "PERCENT";
                      
                      return (
                        <Tr key={discount.discount_id} _hover={{ bg: "#F1F1F1" }} borderBottom="1px solid #f0f2f5">
                          <Td fontSize="13px" fontWeight="600" color="var(--hx-ink)">#{discount.discount_id}</Td>
                          <Td>
                            <Flex bg="#F0EEFE" borderRadius="4px" px="6px" py="2px" display="inline-flex">
                              <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">{discount.discount_code}</Text>
                            </Flex>
                          </Td>
                          <Td fontSize="13px" color="var(--hx-ink)">{discount.discount_name}</Td>
                          <Td>
                            <Flex bg={isPercent ? "#f0fdf4" : "#fff7ed"} borderRadius="4px" px="6px" py="2px" display="inline-flex">
                              <Text fontSize="13px" fontWeight="500" color={isPercent ? "var(--hxp-green-ink)" : "var(--hx-warning-ink)"}>{isPercent ? "Percentage" : "Flat Amount"}</Text>
                            </Flex>
                          </Td>
                          <Td>
                            <Text fontSize="13px" fontWeight="700" color={isPercent ? "var(--hxp-green-ink)" : "var(--hx-warning-ink)"}>
                              {isPercent ? `${discount.discount_value}%` : `₹${formatCurrency(discount.discount_value)}`}
                            </Text>
                          </Td>
                          <Td>
                            <Text fontSize="13px" color="var(--hx-ink-2)">{formatDate(discount.valid_from)}</Text>
                            {discount.valid_to ? (
                              <Text fontSize="13px" color="var(--hx-placeholder)">to {formatDate(discount.valid_to)}</Text>
                            ) : (
                              <Text fontSize="13px" color="var(--hxp-green-ink)">No End Date</Text>
                            )}
                            {!isValid && discount.is_active && (
                              <Flex bg="#fef2f2" borderRadius="4px" px="4px" py="1px" mt="4px" display="inline-flex">
                                <Text fontSize="13px" color="var(--hx-danger)">Expired</Text>
                              </Flex>
                            )}
                          </Td>
                          <Td>
                            <Flex bg={discount.is_active ? "#f0fdf4" : "#fef2f2"} borderRadius="4px" px="6px" py="2px" display="inline-flex">
                              <Text fontSize="13px" fontWeight="500" color={discount.is_active ? "var(--hxp-green-ink)" : "var(--hx-danger)"}>
                                {discount.is_active ? "Active" : "Inactive"}
                              </Text>
                            </Flex>
                          </Td>
                          <Td fontSize="13px" color="var(--hx-ink-2)">{formatDate(discount.updated_at)}</Td>
                          <Td textAlign="right">
                            <HStack spacing="2px" justify="flex-end">
                              <Tooltip label="Edit discount" placement="top">
                                <IconButton
                                  icon={<EditIcon boxSize={3} />}
                                  size="sm"
                                  w="28px"
                                  h="28px"
                                  minW="28px"
                                  variant="ghost"
                                  color="#6B6B75"
                                  borderRadius="6px"
                                  _hover={{ bg: "#F0EEFE", color: "#111111" }}
                                  onClick={() => handleOpenEditModal(discount)}
                                  aria-label="Edit"
                                />
                              </Tooltip>
                            </HStack>
                          </Td>
                        </Tr>
                      );
                    })
                  ) : (
                    <Tr>
                      <Td colSpan={9} textAlign="center" py="40px">
                        <Text fontSize="13px" color="#6B6B75" fontWeight="500">No discounts found</Text>
                        <Text fontSize="13px" color="var(--hx-placeholder)">Try adjusting your filters</Text>
                      </Td>
                    </Tr>
                  )}
                </Tbody>
              </Table>
            </Box>
          </Box>

          {/* Pagination */}
          <Pagination
            totalItems={filteredDiscounts.length}
            currentPage={currentPage}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
          />
        </Flex>
      </Container>

      {/* Discount Modal */}
      <DiscountModal
        isOpen={isOpen}
        onClose={onClose}
        mode={modalMode}
        discountData={selectedDiscount}
        onSave={handleSaveDiscount}
      />
    </Box>
  );
};

export default DiscountManagement;