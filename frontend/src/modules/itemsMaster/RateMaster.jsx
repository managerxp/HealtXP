// RateMaster.jsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
    Box,
    Button,
    Card,
    CardBody,
    CardHeader,
    Container,
    Flex,
    Heading,
    HStack,
    Input,
    Table,
    Thead,
    Tbody,
    Tr,
    Th,
    Td,
    Text,
    IconButton,
    Badge,
    Spinner,
    useToast,
    Tooltip,
    Switch,
    Modal,
    ModalOverlay,
    ModalContent,
    ModalHeader,
    ModalCloseButton,
    ModalBody,
    ModalFooter,
    Textarea,
    NumberInput,
    NumberInputField,
    NumberInputStepper,
    NumberIncrementStepper,
    NumberDecrementStepper,
    AlertDialog,
    AlertDialogBody,
    AlertDialogContent,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogOverlay,
} from "@chakra-ui/react";
import { AddIcon, EditIcon, DeleteIcon, ViewIcon } from "@chakra-ui/icons";
import Select from "react-select";
import { useAuth } from "../../context/AuthContext";

// APIs (implement these in ../../utils/api)
import {
    rateMasterAPI,
    itemMasterAPI,
    vendormasterAPI,
    UOMMasterAPI,
    documentsMasterAPI,
} from "../../utils/api";

/**
 * RateMaster - main component
 * Option A: NO conversion_factor and NO landed_cost
 */
const RateMaster = () => {
    const toast = useToast();
    const { user } = useAuth();
    const hospital_id = user?.hospital_id;
    // master lists
    const [items, setItems] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [uoms, setUoms] = useState([]);
    const [documents, setDocuments] = useState([]);

    // rates table
    const [rates, setRates] = useState([]);

    // loading states
    const [loading, setLoading] = useState(false);
    const [formLoading, setFormLoading] = useState(false);

    // modals & selection
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [isEditOpen, setIsEditOpen] = useState(false);
    const [selectedRate, setSelectedRate] = useState(null);

    // delete dialog
    const [isDeleteOpen, setIsDeleteOpen] = useState(false);
    const cancelRef = useRef();
    const [rateToDelete, setRateToDelete] = useState(null);

    // filters
    const [searchTerm, setSearchTerm] = useState("");
    const [itemFilter, setItemFilter] = useState(null);
    const [supplierFilter, setSupplierFilter] = useState(null);
    const [statusFilter, setStatusFilter] = useState("all");

    // pagination
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    // form state (no conversion_factor / landed_cost)
    const [formData, setFormData] = useState({
        item_id: "",
        vendor_id: "",
        uom_id: "",
        rate: "",
        mrp: "",
        gst_percentage: "",
        discount_percentage: "",
        pack_size: "",
        effective_from: "",
        effective_to: "",
        is_active: true,
        remarks: "",
        document_id: "",
        created_by: user?.id ?? null,
    });

    // select options for status
    const statusOptions = [
        { value: "all", label: "All" },
        { value: "active", label: "Active" },
        { value: "inactive", label: "Inactive" },
    ];

    // load all master data + rates
    const loadMasters = async () => {
        try {
            setLoading(true);
            const [itemsRes, suppliersRes, uomsRes, docsRes] = await Promise.all([
                itemMasterAPI.getAllItemsWithSpecifications(hospital_id),
                vendormasterAPI.getActiveVendors(),
                UOMMasterAPI.getAllUOM(),
                documentsMasterAPI.getAllDocumentsMaster(),
            ]);
            // support axios-style (.data) or fetch-style direct response
            setItems(itemsRes.data?.data || itemsRes.data || itemsRes || []);
            setSuppliers(suppliersRes.data?.data || suppliersRes.data || suppliersRes || []);
            setUoms(uomsRes.data?.data || uomsRes.data || uomsRes || []);
            setDocuments(docsRes.data?.data || docsRes.data || docsRes || []);
        } catch (err) {
            console.error("Failed to load masters:", err);
            toast({ title: "Failed to load master data", status: "error" });
        } finally {
            setLoading(false);
        }
    };

    const loadRates = async () => {
        try {
            setLoading(true);
            const res = await rateMasterAPI.getAllRates();
            const data = res.data || res;
            if (data.success) setRates(data.data || []);
            else setRates([]);
        } catch (err) {
            console.error("Failed to load rates:", err);
            toast({ title: "Failed to load rates", status: "error" });
            setRates([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadMasters();
        loadRates();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, itemFilter, supplierFilter, statusFilter]);

    // ==== react-select options (include item specs in label) ====
    const itemOptions = useMemo(
        () =>
            items.map((it) => {
                const specs = it.specifications
                    ? Object.values(it.specifications).filter(Boolean).join(" - ")
                    : "";
                const code = it.item_code ? ` [${it.item_code}]` : "";
                return {
                    value: it.item_id,
                    label: `${it.item_name}${specs ? ` (${specs})` : ""}${code}`,
                };
            }),
        [items]
    );

    const supplierOptions = useMemo(
        () =>
            suppliers.map((s) => ({
                value: s.vendor_id,
                label: s.vendor_name,
            })),
        [suppliers]
    );

    const uomOptions = useMemo(
        () =>
            uoms.map((u) => ({
                value: u.uom_id,
                label: `${u.uom_name}${u.uom_code ? ` (${u.uom_code})` : ""}`,
            })),
        [uoms]
    );

    const documentOptions = useMemo(
        () =>
            documents
                .filter((d) => d.is_active)
                .map((d) => ({
                    value: d.document_id,
                    label: d.document_name,
                })),
        [documents]
    );

    // filtered + paginated rates
    const filteredRates = rates.filter((r) => {
        const q = searchTerm.toLowerCase();
        const matchSearch =
            !q ||
            r.item_name?.toLowerCase().includes(q) ||
            r.vendor_name?.toLowerCase().includes(q);

        const matchItem = !itemFilter || r.item_id === itemFilter.value;
        const matchSupplier = !supplierFilter || r.vendor_id === supplierFilter.value;

        const matchStatus =
            statusFilter === "all" ||
            (statusFilter === "active" && r.is_active) ||
            (statusFilter === "inactive" && !r.is_active);

        return matchSearch && matchItem && matchSupplier && matchStatus;
    });

    const totalItems = filteredRates.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
    const startIndex = (currentPage - 1) * itemsPerPage;
    const paginatedRates = filteredRates.slice(startIndex, startIndex + itemsPerPage);

    const handlePageChange = (direction) => {
        if (direction === "prev" && currentPage > 1) setCurrentPage((p) => p - 1);
        if (direction === "next" && currentPage < totalPages) setCurrentPage((p) => p + 1);
    };

    // form helpers
    const resetForm = () => {
        setFormData({
            item_id: "",
            vendor_id: "",
            uom_id: "",
            rate: "",
            mrp: "",
            gst_percentage: "",
            discount_percentage: "",
            pack_size: "",
            effective_from: "",
            effective_to: "",
            is_active: true,
            remarks: "",
            document_id: "",
            created_by: user?.id ?? null,
        });
        setSelectedRate(null);
    };

    const openCreateModal = () => {
        resetForm();
        setIsCreateOpen(true);
    };
    const closeCreateModal = () => {
        setIsCreateOpen(false);
        resetForm();
    };

    const openEditModal = (rate) => {
        setSelectedRate(rate);
        setFormData({
            item_id: rate.item_id,
            vendor_id: rate.vendor_id,
            uom_id: rate.uom_id,
            rate: String(rate.rate ?? ""),
            mrp: String(rate.mrp ?? ""),
            gst_percentage: String(rate.gst_percentage ?? ""),
            discount_percentage: String(rate.discount_percentage ?? ""),
            pack_size: rate.pack_size ?? "",
            effective_from: rate.effective_from ? rate.effective_from.substring(0, 10) : "",
            effective_to: rate.effective_to ? rate.effective_to.substring(0, 10) : "",
            is_active: rate.is_active !== false,
            remarks: rate.remarks ?? "",
            document_id: rate.document_id ?? "",
            created_by: rate.created_by ?? user?.id ?? null,
        });
        setIsEditOpen(true);
    };
    const closeEditModal = () => {
        setIsEditOpen(false);
        setSelectedRate(null);
    };

    const handleNumberChange = (name, value) =>
        setFormData((p) => ({ ...p, [name]: value }));

    const handleInputChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData((p) => ({ ...p, [name]: type === "checkbox" ? checked : value }));
    };

    // Create
    const handleCreate = async () => {
        if (!formData.item_id || !formData.vendor_id || !formData.uom_id) {
            return toast({ title: "Item, Supplier & UOM are required", status: "warning" });
        }
        if (!formData.rate) {
            return toast({ title: "Rate is required", status: "warning" });
        }
        if (!formData.document_id) {
            return toast({ title: "Document is required", status: "warning" });
        }
        if (!formData.effective_from) {
            return toast({ title: "Effective From date is required", status: "warning" });
        }
        if (formData.effective_to && formData.effective_to < formData.effective_from) {
            return toast({ title: "Effective To must be on or after Effective From", status: "warning" });
        }

        setFormLoading(true);
        const payload = {
            ...formData,
            rate: parseFloat(formData.rate) || 0,
            mrp: formData.mrp ? parseFloat(formData.mrp) : null,
            gst_percentage: formData.gst_percentage ? parseFloat(formData.gst_percentage) : 0,
            discount_percentage: formData.discount_percentage ? parseFloat(formData.discount_percentage) : 0,

            effective_from: formData.effective_from || null,
            effective_to: formData.effective_to || null,

            created_by: user?.id ?? null,
        };


        try {
            const res = await rateMasterAPI.createRate(payload);
            const data = res.data || res;
            if (data.success) {
                toast({ title: "Rate created", status: "success" });
                closeCreateModal();
                loadRates();
            } else {
                throw new Error(data.message || "Create failed");
            }
        } catch (err) {
            console.error("Create error:", err);
            toast({ title: "Create failed", description: err.response?.data?.message || err.message, status: "error" });
        } finally {
            setFormLoading(false);
        }
    };

    // Update
    const handleUpdate = async () => {
        if (!selectedRate) return;
        if (!formData.item_id || !formData.vendor_id || !formData.uom_id) {
            return toast({ title: "Item, Supplier & UOM are required", status: "warning" });
        }
        if (!formData.rate) {
            return toast({ title: "Rate is required", status: "warning" });
        }
        if (!formData.document_id) {
            return toast({ title: "Document is required", status: "warning" });
        }
        if (formData.effective_to && formData.effective_from && formData.effective_to < formData.effective_from) {
            return toast({ title: "Effective To must be on or after Effective From", status: "warning" });
        }

        setFormLoading(true);
        const payload = {
            ...formData,
            rate: parseFloat(formData.rate) || 0,
            mrp: formData.mrp ? parseFloat(formData.mrp) : null,
            gst_percentage: formData.gst_percentage ? parseFloat(formData.gst_percentage) : 0,
            discount_percentage: formData.discount_percentage ? parseFloat(formData.discount_percentage) : 0,

            effective_from: formData.effective_from || null,
            effective_to: formData.effective_to || null,

            updated_by: user?.id ?? null,
        };


        try {
            const res = await rateMasterAPI.updateRate(selectedRate.rate_id, payload);
            const data = res.data || res;
            if (data.success) {
                toast({ title: "Rate updated", status: "success" });
                closeEditModal();
                loadRates();
            } else {
                throw new Error(data.message || "Update failed");
            }
        } catch (err) {
            console.error("Update error:", err);
            toast({ title: "Update failed", description: err.message, status: "error" });
        } finally {
            setFormLoading(false);
        }
    };

    // delete
    const openDeleteDialog = (rate) => {
        setRateToDelete(rate);
        setIsDeleteOpen(true);
    };
    const closeDeleteDialog = () => {
        setRateToDelete(null);
        setIsDeleteOpen(false);
    };
    const handleConfirmDelete = async () => {
        if (!rateToDelete) return;
        try {
            const res = await rateMasterAPI.deleteRate(rateToDelete.rate_id);
            const data = res.data || res;
            if (data.success) {
                toast({ title: "Rate deleted", status: "success" });
                closeDeleteDialog();
                loadRates();
            } else {
                throw new Error(data.message || "Delete failed");
            }
        } catch (err) {
            console.error("Delete error:", err);
            toast({ title: "Delete failed", description: err.message, status: "error" });
        }
    };

    // toggle active quickly via dedicated endpoint (atomic, no race condition)
    const toggleActiveQuick = async (rate) => {
        try {
            const res = await rateMasterAPI.toggleStatus(rate.rate_id, user?.id ?? null);
            const data = res.data || res;
            if (data.success) loadRates();
            else throw new Error(data.message || "Toggle failed");
        } catch (err) {
            console.error("Toggle error:", err);
            toast({ title: "Failed to update status", description: err.message, status: "error" });
        }
    };

    // react-select common styles
    const selectStyles = {
        menuPortal: (base) => ({ ...base, zIndex: 9999 }),
        control: (base, state) => ({
            ...base,
            minWidth: "260px",
            borderColor: state.isFocused ? "#3182CE" : "#CBD5E0",
            boxShadow: state.isFocused ? "0 0 0 1px #3182CE" : "none",
            borderRadius: "8px",
            fontSize: "14px",
        }),
    };

    return (
        <Box bg="white" minH="100vh" py={8}>
            <Container maxW="container.xl">
                {/* Header */}
                <Card shadow="md" mb={4}>
                    <CardHeader>
                        <Flex justify="space-between" align="center">
                            <Heading size="lg">Rate Master</Heading>
                            <Button leftIcon={<AddIcon />} colorScheme="blue" onClick={openCreateModal}>
                                Add New Rate
                            </Button>
                        </Flex>
                    </CardHeader>
                </Card>

                {/* Filters */}
                <Card shadow="sm" mb={6}>
                    <CardBody>
                        <Flex gap={4} wrap="wrap" align="center">
                            <Input
                                maxW="280px"
                                placeholder="Search by item or supplier..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                size="lg"
                            />

                            <Box minW="260px">
                                <Select
                                    options={itemOptions}
                                    value={itemFilter}
                                    onChange={setItemFilter}
                                    isClearable
                                    placeholder="Filter by Item"
                                    menuPortalTarget={typeof document !== "undefined" ? document.body : null}
                                    styles={selectStyles}
                                />
                            </Box>

                            <Box minW="260px">
                                <Select
                                    options={supplierOptions}
                                    value={supplierFilter}
                                    onChange={setSupplierFilter}
                                    isClearable
                                    placeholder="Filter by Supplier"
                                    menuPortalTarget={typeof document !== "undefined" ? document.body : null}
                                    styles={selectStyles}
                                />
                            </Box>

                            <Box minW="200px">
                                <Select
                                    options={statusOptions}
                                    value={statusOptions.find((o) => o.value === statusFilter)}
                                    onChange={(o) => setStatusFilter(o.value)}
                                    placeholder="Status"
                                    menuPortalTarget={typeof document !== "undefined" ? document.body : null}
                                    styles={selectStyles}
                                />
                            </Box>
                        </Flex>
                    </CardBody>
                </Card>

                {/* Rates Table */}
                <Card shadow="md">
                    <CardBody>
                        {loading ? (
                            <Flex justify="center" py={8}>
                                <Spinner size="xl" />
                            </Flex>
                        ) : paginatedRates.length === 0 ? (
                            <Flex justify="center" py={10}>
                                <Text fontSize="lg" color="gray.500">
                                    No rates found. Try changing filters or add a new rate.
                                </Text>
                            </Flex>
                        ) : (
                            <>
                                <Table variant="simple" fontSize="sm">
                                    <Thead bg="gray.50">
                                        <Tr>
                                            <Th>#</Th>
                                            <Th>Item</Th>
                                            <Th>Supplier</Th>
                                            <Th>UOM</Th>
                                            <Th isNumeric>Rate</Th>
                                            <Th isNumeric>GST %</Th>
                                            <Th isNumeric>Disc %</Th>
                                            <Th>Effective</Th>
                                            <Th>Status</Th>
                                            <Th textAlign="center">Actions</Th>
                                        </Tr>
                                    </Thead>

                                    <Tbody>
                                        {paginatedRates.map((r, idx) => (
                                            <Tr key={r.rate_id} _hover={{ bg: "gray.50" }}>
                                                <Td>{startIndex + idx + 1}</Td>
                                                <Td>
                                                    <Text fontWeight="bold">{r.item_name}</Text>
                                                    <Text fontSize="sm" color="gray.500">{r.item_code}</Text>
                                                </Td>
                                                <Td>{r.vendor_name}</Td>
                                                <Td>{r.uom_name || r.uom_code}</Td>
                                                <Td isNumeric>{r.rate?.toFixed?.(2) ?? r.rate ?? "-"}</Td>
                                                <Td isNumeric>{r.gst_percentage ?? 0}</Td>
                                                <Td isNumeric>{r.discount_percentage ?? 0}</Td>
                                                <Td>
                                                    <Text fontSize="sm">
                                                        {r.effective_from ? new Date(r.effective_from).toLocaleDateString() : "-"} → {r.effective_to ? new Date(r.effective_to).toLocaleDateString() : "Open"}
                                                    </Text>
                                                </Td>
                                                <Td>
                                                    <Badge colorScheme={r.is_active ? "green" : "red"}>
                                                        {r.is_active ? "Active" : "Inactive"}
                                                    </Badge>
                                                </Td>
                                                <Td>
                                                    <HStack justify="center" spacing={2}>

                                                        <Tooltip label="Edit">
                                                            <IconButton
                                                                icon={<EditIcon />}
                                                                size="sm"
                                                                colorScheme="blue"
                                                                variant="ghost"
                                                                onClick={() => openEditModal(r)}
                                                                aria-label="Edit"
                                                            />
                                                        </Tooltip>

                                                        <Tooltip label="Toggle Active">
                                                            <Switch
                                                                size="md"
                                                                isChecked={r.is_active}
                                                                onChange={() => toggleActiveQuick(r)}
                                                                colorScheme="blue"
                                                            />
                                                        </Tooltip>

                                                        <Tooltip label="Delete">
                                                            <IconButton
                                                                icon={<DeleteIcon />}
                                                                size="sm"
                                                                colorScheme="red"
                                                                variant="ghost"
                                                                onClick={() => openDeleteDialog(r)}
                                                                aria-label="Delete"
                                                            />
                                                        </Tooltip>

                                                    </HStack>

                                                </Td>
                                            </Tr>
                                        ))}
                                    </Tbody>
                                </Table>

                                {/* Pagination */}
                                <Flex justify="space-between" align="center" mt={4}>
                                    <Text fontSize="sm" color="gray.600">
                                        Showing {totalItems === 0 ? 0 : `${startIndex + 1}–${Math.min(startIndex + itemsPerPage, totalItems)}`} of {totalItems} records
                                    </Text>

                                    <HStack spacing={2}>
                                        <Button size="sm" variant="outline" onClick={() => handlePageChange("prev")} isDisabled={currentPage === 1}>Previous</Button>
                                        <Text fontSize="sm" color="gray.600">Page {currentPage} of {totalPages}</Text>
                                        <Button size="sm" variant="outline" onClick={() => handlePageChange("next")} isDisabled={currentPage === totalPages}>Next</Button>
                                    </HStack>
                                </Flex>
                            </>
                        )}
                    </CardBody>
                </Card>

                {/* Create Rate Modal */}
                <RateFormModal
                    title="Create New Rate"
                    isOpen={isCreateOpen}
                    onClose={closeCreateModal}
                    formData={formData}
                    setFormData={setFormData}
                    itemOptions={itemOptions}
                    supplierOptions={supplierOptions}
                    uomOptions={uomOptions}
                    documentOptions={documentOptions}
                    onSubmit={handleCreate}
                    isSubmitting={formLoading}
                    selectStyles={selectStyles}
                />

                {/* Edit Rate Modal */}
                <RateFormModal
                    title={selectedRate ? `Edit Rate - ${selectedRate.item_name}` : "Edit Rate"}
                    isOpen={isEditOpen}
                    onClose={closeEditModal}
                    formData={formData}
                    setFormData={setFormData}
                    itemOptions={itemOptions}
                    supplierOptions={supplierOptions}
                    uomOptions={uomOptions}
                    documentOptions={documentOptions}
                    onSubmit={handleUpdate}
                    isSubmitting={formLoading}
                    selectStyles={selectStyles}
                    disableItemSupplier // usually don't change item/supplier on edit
                />

                {/* Delete Dialog */}
                <AlertDialog isOpen={isDeleteOpen} leastDestructiveRef={cancelRef} onClose={closeDeleteDialog}>
                    <AlertDialogOverlay>
                        <AlertDialogContent>
                            <AlertDialogHeader fontSize="lg" fontWeight="bold">Delete Rate</AlertDialogHeader>
                            <AlertDialogBody>
                                Are you sure you want to delete this rate for <b>{rateToDelete?.item_name}</b> (Supplier: <b>{rateToDelete?.vendor_name}</b>)?
                            </AlertDialogBody>

                            <AlertDialogFooter>
                                <Button ref={cancelRef} onClick={closeDeleteDialog}>Cancel</Button>
                                <Button colorScheme="red" onClick={handleConfirmDelete} ml={3}>Delete</Button>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialogOverlay>
                </AlertDialog>
            </Container>
        </Box>
    );
};

/**
 * RateFormModal - reusable create/edit modal
 * includes Document Master dropdown (document_id)
 */
const RateFormModal = ({
    title,
    isOpen,
    onClose,
    formData,
    setFormData,
    itemOptions,
    supplierOptions,
    uomOptions,
    documentOptions,
    onSubmit,
    isSubmitting,
    selectStyles,
    disableItemSupplier = false,
}) => {
    const handleNumberChange = (name, valueString) => {
        setFormData((prev) => ({ ...prev, [name]: valueString }));
    };

    const findOption = (options, value) => options.find((opt) => opt.value === value) || null;

    return (
        <Modal isOpen={isOpen} onClose={onClose} size="4xl">
            <ModalOverlay />
            <ModalContent>
                <ModalHeader color="gray.700">{title}</ModalHeader>
                <ModalCloseButton />
                <ModalBody pb={6}>
                    <Flex direction="column" gap={5}>
                        {/* Item & Supplier */}
                        <Flex gap={4} wrap="wrap">
                            <Box flex="1">
                                <Text fontWeight="medium" mb={2}>Item *</Text>
                                <Select
                                    options={itemOptions}
                                    value={findOption(itemOptions, formData.item_id)}
                                    onChange={(opt) => setFormData((p) => ({ ...p, item_id: opt ? opt.value : "" }))}
                                    isDisabled={disableItemSupplier}
                                    placeholder="Select Item"
                                    menuPortalTarget={typeof document !== "undefined" ? document.body : null}
                                    styles={selectStyles}
                                />
                            </Box>

                            <Box flex="1">
                                <Text fontWeight="medium" mb={2}>Supplier *</Text>
                                <Select
                                    options={supplierOptions}
                                    value={findOption(supplierOptions, formData.vendor_id)}
                                    onChange={(opt) => setFormData((p) => ({ ...p, vendor_id: opt ? opt.value : "" }))}
                                    isDisabled={disableItemSupplier}
                                    placeholder="Select Supplier"
                                    menuPortalTarget={typeof document !== "undefined" ? document.body : null}
                                    styles={selectStyles}
                                />
                            </Box>
                        </Flex>

                        {/* UOM & Pack */}
                        <Flex gap={4} wrap="wrap">
                            <Box flex="1">
                                <Text fontWeight="medium" mb={2}>UOM *</Text>
                                <Select
                                    options={uomOptions}
                                    value={findOption(uomOptions, formData.uom_id)}
                                    onChange={(opt) => setFormData((p) => ({ ...p, uom_id: opt ? opt.value : "" }))}
                                    placeholder="Select UOM"
                                    menuPortalTarget={typeof document !== "undefined" ? document.body : null}
                                    styles={selectStyles}
                                />
                            </Box>

                            <Box flex="1">
                                <Text fontWeight="medium" mb={2}>Pack Size</Text>
                                <Input placeholder="e.g., 10x10, 50, 24" value={formData.pack_size} onChange={(e) => setFormData((p) => ({ ...p, pack_size: e.target.value }))} />
                            </Box>

                            <Box flex="1">
                                <Text fontWeight="medium" mb={2}>Document *</Text>
                                <Select
                                    options={documentOptions}
                                    value={findOption(documentOptions, formData.document_id)}
                                    onChange={(opt) => setFormData((p) => ({ ...p, document_id: opt ? opt.value : "" }))}
                                    placeholder="Select document"
                                    menuPortalTarget={typeof document !== "undefined" ? document.body : null}
                                    styles={selectStyles}
                                />
                            </Box>
                        </Flex>

                        {/* Rate / MRP / GST / Discount */}
                        <Flex gap={4} wrap="wrap">
                            <Box flex="1">
                                <Text fontWeight="medium" mb={2}>Rate (per Purchase UOM) *</Text>
                                <NumberInput min={0} precision={2} value={formData.rate} onChange={(val) => handleNumberChange("rate", val)}>
                                    <NumberInputField />
                                    <NumberInputStepper>
                                        <NumberIncrementStepper />
                                        <NumberDecrementStepper />
                                    </NumberInputStepper>
                                </NumberInput>
                            </Box>

                            <Box flex="1">
                                <Text fontWeight="medium" mb={2}>MRP (optional)</Text>
                                <NumberInput min={0} precision={2} value={formData.mrp} onChange={(val) => handleNumberChange("mrp", val)}>
                                    <NumberInputField />
                                    <NumberInputStepper>
                                        <NumberIncrementStepper />
                                        <NumberDecrementStepper />
                                    </NumberInputStepper>
                                </NumberInput>
                            </Box>

                            <Box flex="1">
                                <Text fontWeight="medium" mb={2}>GST %</Text>
                                <NumberInput min={0} max={100} precision={2} value={formData.gst_percentage} onChange={(val) => handleNumberChange("gst_percentage", val)}>
                                    <NumberInputField />
                                    <NumberInputStepper>
                                        <NumberIncrementStepper />
                                        <NumberDecrementStepper />
                                    </NumberInputStepper>
                                </NumberInput>
                            </Box>

                            <Box flex="1">
                                <Text fontWeight="medium" mb={2}>Discount %</Text>
                                <NumberInput min={0} max={100} precision={2} value={formData.discount_percentage} onChange={(val) => handleNumberChange("discount_percentage", val)}>
                                    <NumberInputField />
                                    <NumberInputStepper>
                                        <NumberIncrementStepper />
                                        <NumberDecrementStepper />
                                    </NumberInputStepper>
                                </NumberInput>
                            </Box>
                        </Flex>

                        {/* Active + Effective dates */}
                        <Flex gap={4} wrap="wrap">
                            <Box>
                                <Text fontWeight="medium" mb={2}>Active</Text>
                                <Switch size="lg" isChecked={formData.is_active} onChange={(e) => setFormData((p) => ({ ...p, is_active: e.target.checked }))} colorScheme="blue" />
                            </Box>

                            <Box>
                                <Text fontWeight="medium" mb={2}>Effective From</Text>
                                <Input type="date" value={formData.effective_from} onChange={(e) => setFormData((p) => ({ ...p, effective_from: e.target.value }))} />
                            </Box>

                            <Box>
                                <Text fontWeight="medium" mb={2}>Effective To</Text>
                                <Input type="date" value={formData.effective_to} onChange={(e) => setFormData((p) => ({ ...p, effective_to: e.target.value }))} />
                                <Text fontSize="sm" color="gray.500">Leave blank if open-ended</Text>
                            </Box>
                        </Flex>

                        {/* Remarks */}
                        <Box>
                            <Text fontWeight="medium" mb={2}>Remarks</Text>
                            <Textarea value={formData.remarks} onChange={(e) => setFormData((p) => ({ ...p, remarks: e.target.value }))} rows={3} placeholder="Remarks (optional)" />
                        </Box>
                    </Flex>
                </ModalBody>

                <ModalFooter>
                    <Button mr={3} onClick={onClose}>Cancel</Button>
                    <Button colorScheme="blue" onClick={onSubmit} isLoading={isSubmitting}>Save</Button>
                </ModalFooter>
            </ModalContent>
        </Modal>
    );
};

export default RateMaster;
