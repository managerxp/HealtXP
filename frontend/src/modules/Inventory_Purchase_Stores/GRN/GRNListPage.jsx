// GRNListPage.jsx
import React, { useEffect, useRef, useState } from "react";
import RSSelect from "react-select";
import {
  Box,
  Card,
  Heading,
  Flex,
  Button,
  Text,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Input,
  useToast,
  Spinner,
  Center,
  Badge,
  VStack,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  HStack,
  IconButton,
  InputGroup,
  InputLeftElement,
  Select,
  Tooltip,
  Progress,
  SimpleGrid,
  useDisclosure,
  Tag,
  TagLabel,
  Wrap,
} from "@chakra-ui/react";
import {
  FiEye,
  FiSearch,
  FiChevronLeft,
  FiChevronRight,
  FiFilter,
  FiX,
  FiDownload,
  FiCalendar,
  FiFileText,
  FiPackage,
} from "react-icons/fi";
import { grnAPI, purchaseOrderAPI } from "../../../utils/api";
import { format, parseISO } from "date-fns";

// Safe date formatter for date-only strings (avoids UTC midnight → prev-day bug)
const fmtDate = (val, fmt = "MMM dd, yyyy") => {
  if (!val) return "-";
  try {
    return format(typeof val === "string" ? parseISO(val) : val, fmt);
  } catch {
    return "-";
  }
};

const GRNListPage = () => {
  const toast = useToast();
  const { isOpen: isFilterOpen, onOpen: onFilterOpen, onClose: onFilterClose } = useDisclosure();

  const [loading, setLoading] = useState(false);
  const [poList, setPoList] = useState([]);
  const [data, setData] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 20, total: 0, pages: 0 });

  const [filters, setFilters] = useState({
    q: "",
    date_from: "",
    date_to: "",
    po_id: null,
  });

  // View modal
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [viewLoading, setViewLoading] = useState(false);
  const [viewing, setViewing] = useState(null);

  // Track initial mount to prevent double fetch from page/limit effect
  const isMounted = useRef(false);

  useEffect(() => {
    loadPOs();
    fetchList({ page: 1, limit: 20 });
    isMounted.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadPOs = async () => {
    try {
      const res = await purchaseOrderAPI.getApprovedPurchaseOrdersGRN_Notclosed?.();
      setPoList(res?.data?.data || res?.data || []);
    } catch (err) {
      console.error("Failed to load POs:", err);
    }
  };

  const buildParams = (override = {}) => {
    const p = {
      page: meta.page,
      limit: meta.limit,
      q: filters.q,
      date_from: filters.date_from,
      date_to: filters.date_to,
      po_id: filters.po_id,
      ...override,
    };
    Object.keys(p).forEach((k) => { if (!p[k]) delete p[k]; });
    return p;
  };

  const fetchList = async (override = {}) => {
    setLoading(true);
    try {
      const params = buildParams(override);
      const res = await grnAPI.getAllGRN(params);
      const resp = res?.data || res;
      setData(resp.data || []);
      setMeta({
        page: resp.meta?.page || 1,
        limit: resp.meta?.limit || 20,
        total: resp.meta?.total || 0,
        pages: resp.meta?.pages || 1,
      });
    } catch (err) {
      console.error("Failed to load GRN list:", err);
      toast({
        title: "Failed to load GRN list",
        description: err.response?.data?.error || err.message,
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const onApplyFilters = () => {
    fetchList({ page: 1 });
    onFilterClose();
  };

  const onClear = () => {
    const cleared = { q: "", date_from: "", date_to: "", po_id: null };
    setFilters(cleared);
    setMeta((m) => ({ ...m, page: 1 }));
    // Pass cleared values directly — state update is async so we can't rely on filters state here
    fetchList({ page: 1, q: "", date_from: "", date_to: "", po_id: null });
    onFilterClose();
  };

  const goToPage = (newPage) => {
    setMeta((m) => ({ ...m, page: newPage }));
    fetchList({ page: newPage });
  };

  const changeLimit = (newLimit) => {
    setMeta((m) => ({ ...m, limit: newLimit, page: 1 }));
    fetchList({ page: 1, limit: newLimit });
  };

  const viewDetails = async (id) => {
    setViewing(null);
    setViewLoading(true);
    setViewModalOpen(true);
    try {
      const res = await grnAPI.getGRNById(id);
      setViewing(res.data);
    } catch (err) {
      toast({
        title: "Failed to load GRN details",
        description: err.response?.data?.error || err.message,
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      setViewModalOpen(false);
    } finally {
      setViewLoading(false);
    }
  };

  const closeViewModal = () => {
    setViewModalOpen(false);
    setViewing(null);
  };

  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case "completed": return "green";
      case "pending": return "orange";
      case "rejected": return "red";
      case "draft": return "gray";
      default: return "blue";
    }
  };

  const getGRNStatus = (grn) => {
    if (grn.status) return grn.status;
    const totalAccepted = Number(grn.total_accepted_qty) || 0;
    const totalRejected = Number(grn.total_rejected_qty) || 0;
    const totalQty = Number(grn.total_qty) || 0;
    if (totalQty === 0) return "pending";
    if (totalAccepted + totalRejected >= totalQty) return "completed";
    return "pending";
  };

  const hasActiveFilters = Object.values(filters).some((v) => v);

  // Pagination display bounds
  const showFrom = meta.total === 0 ? 0 : (meta.page - 1) * meta.limit + 1;
  const showTo = Math.min(meta.page * meta.limit, meta.total);

  return (
    <Box p={6} bg="gray.50" minH="100vh">
      {/* HEADER */}
      <VStack spacing={4} mb={8} textAlign="left" align="start">
        <Flex justify="space-between" w="full" align="center">
          <VStack spacing={2} align="start">
            <Heading size="xl" color="gray.800" fontWeight="700">
              Goods Receipt Notes
            </Heading>
            <Text color="gray.600" fontSize="lg">
              Manage and track all incoming goods receipts
            </Text>
          </VStack>

          <HStack spacing={3}>
            <Button
              leftIcon={<FiFilter />}
              colorScheme="blue"
              variant="outline"
              onClick={onFilterOpen}
            >
              Filters
              {hasActiveFilters && (
                <Badge ml={2} colorScheme="red" variant="solid" borderRadius="full">!</Badge>
              )}
            </Button>
          </HStack>
        </Flex>
      </VStack>

      {/* FILTER MODAL */}
      <Modal isOpen={isFilterOpen} onClose={onFilterClose} size="lg">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>
            <Flex align="center">
              <FiFilter style={{ marginRight: "12px" }} />
              Filter GRNs
            </Flex>
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack spacing={4}>
              <InputGroup>
                <InputLeftElement><FiSearch color="gray.300" /></InputLeftElement>
                <Input
                  placeholder="Search GRN No or PO No..."
                  value={filters.q}
                  onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
                />
              </InputGroup>

              <HStack spacing={3} w="full">
                <InputGroup flex={1}>
                  <InputLeftElement><FiCalendar color="gray.300" /></InputLeftElement>
                  <Input
                    type="date"
                    placeholder="From Date"
                    value={filters.date_from}
                    onChange={(e) => setFilters((f) => ({ ...f, date_from: e.target.value }))}
                  />
                </InputGroup>

                <InputGroup flex={1}>
                  <InputLeftElement><FiCalendar color="gray.300" /></InputLeftElement>
                  <Input
                    type="date"
                    placeholder="To Date"
                    value={filters.date_to}
                    onChange={(e) => setFilters((f) => ({ ...f, date_to: e.target.value }))}
                  />
                </InputGroup>
              </HStack>

              <RSSelect
                isClearable
                placeholder="Select Purchase Order"
                options={poList.map((p) => ({
                  value: p.po_id ?? p.id,
                  label: `${p.po_no}`,
                }))}
                value={
                  filters.po_id
                    ? {
                        value: filters.po_id,
                        label: poList.find((p) => (p.po_id ?? p.id) === filters.po_id)?.po_no,
                      }
                    : null
                }
                onChange={(sel) => setFilters((f) => ({ ...f, po_id: sel?.value || null }))}
                menuPortalTarget={document.body}
                styles={{ menuPortal: (base) => ({ ...base, zIndex: 9999 }) }}
              />
            </VStack>
          </ModalBody>

          <ModalFooter>
            <HStack spacing={3}>
              <Button variant="outline" onClick={onClear}>Clear All</Button>
              <Button colorScheme="blue" onClick={onApplyFilters}>Apply Filters</Button>
            </HStack>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ACTIVE FILTER TAGS */}
      {hasActiveFilters && (
        <Card p={4} mb={6} shadow="sm" bg="blue.50" border="1px solid" borderColor="blue.100">
          <Flex justify="space-between" align="center">
            <Wrap spacing={2}>
              <Text fontSize="sm" fontWeight="600" color="blue.800">Active Filters:</Text>
              {filters.q && (
                <FilterTag label={`Search: ${filters.q}`} onRemove={() => setFilters((f) => ({ ...f, q: "" }))} />
              )}
              {filters.date_from && (
                <FilterTag label={`From: ${filters.date_from}`} onRemove={() => setFilters((f) => ({ ...f, date_from: "" }))} />
              )}
              {filters.date_to && (
                <FilterTag label={`To: ${filters.date_to}`} onRemove={() => setFilters((f) => ({ ...f, date_to: "" }))} />
              )}
              {filters.po_id && (
                <FilterTag
                  label={`PO: ${poList.find((p) => (p.po_id ?? p.id) === filters.po_id)?.po_no}`}
                  onRemove={() => setFilters((f) => ({ ...f, po_id: null }))}
                />
              )}
            </Wrap>
            <Button size="sm" variant="ghost" colorScheme="blue" onClick={onClear}>Clear All</Button>
          </Flex>
        </Card>
      )}

      {/* MAIN TABLE CARD */}
      <Card shadow="lg" borderRadius="xl" overflow="hidden">
        {/* TABLE HEADER */}
        <Flex
          justify="space-between"
          align="center"
          p={6}
          bg="white"
          borderBottom="1px solid"
          borderColor="gray.100"
        >
          <VStack align="start" spacing={1}>
            <Heading size="md" color="gray.800">Goods Receipt Notes</Heading>
            <Text color="gray.600" fontSize="sm">
              {meta.total} records found &bull; Page {meta.page} of {Math.max(1, meta.pages)}
            </Text>
          </VStack>

          <Select
            size="sm"
            width="120px"
            value={meta.limit}
            onChange={(e) => changeLimit(Number(e.target.value))}
          >
            <option value={10}>10 rows</option>
            <option value={20}>20 rows</option>
            <option value={50}>50 rows</option>
            <option value={100}>100 rows</option>
          </Select>
        </Flex>

        {/* TABLE */}
        <Box overflow="auto">
          {loading ? (
            <Center p={12}>
              <VStack spacing={4}>
                <Spinner size="xl" color="blue.500" thickness="3px" />
                <Text color="gray.600">Loading GRN records...</Text>
              </VStack>
            </Center>
          ) : data.length === 0 ? (
            <Center p={12}>
              <VStack spacing={3}>
                <FiFileText size={48} color="#A0AEC0" />
                <Text color="gray.600" fontSize="lg">No GRN records found</Text>
                <Text color="gray.500">Try adjusting your filters or search criteria</Text>
                {hasActiveFilters && (
                  <Button colorScheme="blue" variant="outline" onClick={onClear}>Clear Filters</Button>
                )}
              </VStack>
            </Center>
          ) : (
            <Table size="md" variant="simple">
              <Thead bg="gray.50">
                <Tr>
                  <Th fontWeight="700" color="gray.700">GRN NO</Th>
                  <Th fontWeight="700" color="gray.700">DATE</Th>
                  <Th fontWeight="700" color="gray.700">PO NO</Th>
                  <Th fontWeight="700" color="gray.700" isNumeric>QUANTITY</Th>
                  <Th fontWeight="700" color="gray.700" isNumeric>AMOUNT</Th>
                  <Th fontWeight="700" color="gray.700">STATUS</Th>
                  <Th fontWeight="700" color="gray.700">PROGRESS</Th>
                  <Th fontWeight="700" color="gray.700" textAlign="center">ACTIONS</Th>
                </Tr>
              </Thead>

              <Tbody>
                {data.map((row) => {
                  const status = getGRNStatus(row);
                  const totalQty = Number(row.total_qty) || 0;
                  const processed = Number(row.total_accepted_qty || 0) + Number(row.total_rejected_qty || 0);
                  const progress = totalQty > 0 ? Math.min(100, (processed / totalQty) * 100) : 0;

                  return (
                    <Tr key={row.grn_id} _hover={{ bg: "gray.50" }} transition="background 0.2s">
                      <Td>
                        <VStack align="start" spacing={0}>
                          <Text fontWeight="600" color="blue.600">{row.grn_no}</Text>
                          <Text fontSize="sm" color="gray.500">{row.items_count || 0} items</Text>
                        </VStack>
                      </Td>
                      <Td>{fmtDate(row.grn_date)}</Td>
                      <Td><Text fontWeight="500">{row.po_no}</Text></Td>
                      <Td isNumeric>
                        <VStack spacing={1} align="end">
                          <Text fontSize="sm">
                            <Text as="span" color="green.600">{Number(row.total_accepted_qty || 0).toFixed(2)}</Text>
                            <Text as="span" color="gray.400"> / </Text>
                            <Text as="span" color="gray.700">{Number(row.total_qty || 0).toFixed(2)}</Text>
                          </Text>
                          {Number(row.total_rejected_qty) > 0 && (
                            <Badge colorScheme="red" variant="subtle" size="sm">
                              -{Number(row.total_rejected_qty).toFixed(2)}
                            </Badge>
                          )}
                        </VStack>
                      </Td>
                      <Td isNumeric>
                        <Text fontWeight="600" color="gray.800">
                          ₹{Number(row.total_amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </Text>
                      </Td>
                      <Td>
                        <Badge
                          colorScheme={getStatusColor(status)}
                          variant="subtle"
                          px={3} py={1}
                          borderRadius="full"
                          fontSize="sm"
                          fontWeight="600"
                        >
                          {status.toUpperCase()}
                        </Badge>
                      </Td>
                      <Td width="120px">
                        <VStack spacing={1} align="start">
                          <Progress
                            value={progress}
                            size="sm"
                            width="100%"
                            colorScheme={status === "completed" ? "green" : "blue"}
                            borderRadius="full"
                          />
                          <Text fontSize="sm" color="gray.600">{progress.toFixed(0)}%</Text>
                        </VStack>
                      </Td>
                      <Td textAlign="center">
                        <Tooltip label="View GRN Details">
                          <IconButton
                            icon={<FiEye />}
                            aria-label="View GRN"
                            size="sm"
                            colorScheme="blue"
                            variant="ghost"
                            onClick={() => viewDetails(row.grn_id)}
                          />
                        </Tooltip>
                      </Td>
                    </Tr>
                  );
                })}
              </Tbody>
            </Table>
          )}
        </Box>

        {/* PAGINATION */}
        <Flex
          justify="space-between"
          align="center"
          p={4}
          bg="gray.50"
          borderTop="1px solid"
          borderColor="gray.200"
        >
          <Text color="gray.600" fontSize="sm">
            {meta.total === 0
              ? "No entries"
              : `Showing ${showFrom} to ${showTo} of ${meta.total} entries`}
          </Text>

          <HStack spacing={2}>
            <Button
              leftIcon={<FiChevronLeft />}
              size="sm"
              variant="outline"
              isDisabled={meta.page <= 1}
              onClick={() => goToPage(meta.page - 1)}
            >
              Previous
            </Button>

            <HStack spacing={1}>
              {Array.from({ length: Math.min(5, meta.pages) }, (_, i) => {
                let pageNum;
                if (meta.pages <= 5) {
                  pageNum = i + 1;
                } else if (meta.page <= 3) {
                  pageNum = i + 1;
                } else if (meta.page >= meta.pages - 2) {
                  pageNum = meta.pages - 4 + i;
                } else {
                  pageNum = meta.page - 2 + i;
                }
                return (
                  <Button
                    key={pageNum}
                    size="sm"
                    variant={meta.page === pageNum ? "solid" : "outline"}
                    colorScheme={meta.page === pageNum ? "blue" : "gray"}
                    onClick={() => goToPage(pageNum)}
                  >
                    {pageNum}
                  </Button>
                );
              })}
            </HStack>

            <Button
              rightIcon={<FiChevronRight />}
              size="sm"
              variant="outline"
              isDisabled={meta.page >= meta.pages}
              onClick={() => goToPage(meta.page + 1)}
            >
              Next
            </Button>
          </HStack>
        </Flex>
      </Card>

      {/* ===================== VIEW MODAL ===================== */}
      <Modal isOpen={viewModalOpen} onClose={closeViewModal} size="6xl">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>
            <VStack align="start" spacing={2}>
              <Heading size="lg">GRN Details</Heading>
              <Text color="gray.600" fontSize="sm">Complete information for this Goods Receipt Note</Text>
            </VStack>
          </ModalHeader>
          <ModalCloseButton />

          <ModalBody>
            {viewLoading ? (
              <Center p={10}>
                <VStack spacing={4}>
                  <Spinner size="xl" color="blue.500" />
                  <Text>Loading GRN details...</Text>
                </VStack>
              </Center>
            ) : viewing ? (
              <>
                {/* Header Summary */}
                <Card p={6} mb={6} shadow="sm" bg="blue.50" border="1px solid" borderColor="blue.100">
                  <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing={4}>
                    <DetailItem label="GRN No" value={viewing.header?.grn_no} />
                    <DetailItem label="PO No" value={viewing.header?.po_no} />
                    <DetailItem
                      label="GRN Date"
                      value={fmtDate(viewing.header?.grn_date, "MMMM dd, yyyy")}
                    />
                    <DetailItem
                      label="Total Amount"
                      value={`₹${Number(viewing.header?.total_amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`}
                    />
                  </SimpleGrid>
                </Card>

                {/* Invoice info */}
                {(viewing.header?.invoice_no || viewing.header?.invoice_date) && (
                  <Card p={4} mb={6} shadow="sm">
                    <HStack spacing={8}>
                      {viewing.header.invoice_no && (
                        <VStack align="start" spacing={0}>
                          <Text fontSize="sm" color="gray.500" fontWeight="600">Invoice No</Text>
                          <Text fontWeight="600">{viewing.header.invoice_no}</Text>
                        </VStack>
                      )}
                      {viewing.header.invoice_date && (
                        <VStack align="start" spacing={0}>
                          <Text fontSize="sm" color="gray.500" fontWeight="600">Invoice Date</Text>
                          <Text fontWeight="600">{fmtDate(viewing.header.invoice_date)}</Text>
                        </VStack>
                      )}
                      {viewing.header.remarks && (
                        <VStack align="start" spacing={0}>
                          <Text fontSize="sm" color="gray.500" fontWeight="600">Remarks</Text>
                          <Text>{viewing.header.remarks}</Text>
                        </VStack>
                      )}
                    </HStack>
                  </Card>
                )}

                {/* Items Table */}
                <Card shadow="md">
                  <Box p={4} borderBottom="1px solid" borderColor="gray.100">
                    <Heading size="md" color="gray.800">
                      Item Details ({(viewing.items || []).length} items)
                    </Heading>
                  </Box>

                  <Box overflow="auto" maxH="500px">
                    <Table size="md">
                      <Thead bg="gray.50" position="sticky" top={0} zIndex={5}>
                        <Tr>
                          <Th fontWeight="700">#</Th>
                          <Th fontWeight="700">ITEM</Th>
                          <Th fontWeight="700">SUPPLIER</Th>
                          <Th fontWeight="700">STORE</Th>
                          <Th fontWeight="700">UOM</Th>
                          <Th fontWeight="700" isNumeric>RECEIVED</Th>
                          <Th fontWeight="700" isNumeric>ACCEPTED</Th>
                          <Th fontWeight="700" isNumeric>REJECTED</Th>
                          <Th fontWeight="700">BATCH</Th>
                          <Th fontWeight="700">EXPIRY</Th>
                          <Th fontWeight="700" isNumeric>RATE</Th>
                          <Th fontWeight="700" isNumeric>AMOUNT</Th>
                        </Tr>
                      </Thead>

                      <Tbody>
                        {(viewing.items || []).map((it, idx) => {
                          const specs = it.specifications
                            ? Object.values(it.specifications).filter(Boolean).join(" • ")
                            : "";
                          const finalName = specs ? `${it.item_name} (${specs})` : it.item_name;

                          return (
                            <Tr key={idx} _hover={{ bg: "gray.50" }}>
                              <Td>{idx + 1}</Td>
                              <Td>
                                <Text fontWeight="500">{finalName}</Text>
                              </Td>
                              <Td>{it.vendor_name || "—"}</Td>
                              <Td>{it.store_name || "—"}</Td>
                              <Td>{it.uom_name || "—"}</Td>
                              <Td isNumeric fontWeight="500">
                                {Number(it.received_uom_qty ?? it.qty_received ?? 0).toFixed(2)}
                              </Td>
                              <Td isNumeric>
                                <Text color="green.600" fontWeight="600">
                                  {Number(it.accepted_uom_qty ?? it.accepted_qty ?? 0).toFixed(2)}
                                </Text>
                              </Td>
                              <Td isNumeric>
                                {Number(it.rejected_uom_qty ?? it.rejected_qty ?? 0) > 0 ? (
                                  <Text color="red.600" fontWeight="600">
                                    {Number(it.rejected_uom_qty ?? it.rejected_qty).toFixed(2)}
                                  </Text>
                                ) : (
                                  <Text color="gray.400">—</Text>
                                )}
                              </Td>
                              <Td>
                                <Badge variant="outline" colorScheme="blue">
                                  {it.batch_no || "—"}
                                </Badge>
                              </Td>
                              <Td>{fmtDate(it.expiry_date)}</Td>
                              <Td isNumeric>₹{Number(it.rate || 0).toFixed(2)}</Td>
                              <Td isNumeric fontWeight="600">
                                ₹{Number(it.amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                              </Td>
                            </Tr>
                          );
                        })}
                      </Tbody>
                    </Table>
                  </Box>
                </Card>
              </>
            ) : null}
          </ModalBody>

          <ModalFooter>
            <Button colorScheme="blue" onClick={closeViewModal} size="lg">
              Close Details
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

// -----------------------------------------------------------------------
// Sub-components
// -----------------------------------------------------------------------
const FilterTag = ({ label, onRemove }) => (
  <Tag size="md" colorScheme="blue" variant="subtle" borderRadius="full">
    <TagLabel>{label}</TagLabel>
    <Box
      as="span"
      ml={1}
      cursor="pointer"
      onClick={onRemove}
      display="inline-flex"
      alignItems="center"
      _hover={{ color: "blue.700" }}
    >
      <FiX size={12} />
    </Box>
  </Tag>
);

const DetailItem = ({ label, value }) => (
  <VStack align="start" spacing={1}>
    <Text fontSize="sm" fontWeight="600" color="gray.600">{label}</Text>
    <Text fontSize="lg" fontWeight="700" color="gray.800">{value || "—"}</Text>
  </VStack>
);

export default GRNListPage;
