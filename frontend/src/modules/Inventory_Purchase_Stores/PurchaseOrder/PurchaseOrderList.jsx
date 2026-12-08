import React, { useCallback, useEffect, useState } from "react";
import {
    Box,
    Table,
    Thead,
    Tbody,
    Tr,
    Th,
    Td,
    Badge,
    Button,
    Flex,
    Heading,
    Spinner,
    Center,
    Card,
    CardBody,
    Input,
    useToast,
    Text,
    Modal,
    ModalOverlay,
    ModalContent,
    ModalHeader,
    ModalBody,
    ModalFooter,
    ModalCloseButton,
    Stack,
} from "@chakra-ui/react";

import Select from "react-select";
import { useNavigate } from "react-router-dom";
import {
    purchaseOrderAPI,
    vendormasterAPI,
    rateMasterAPI,
} from "../../../utils/api.js";

const PAGE_SIZE = 10;

const PurchaseOrderList = () => {
    const toast = useToast();
    const navigate = useNavigate();

    const [pos, setPos] = useState([]);
    const [loading, setLoading] = useState(false);
    const [page, setPage] = useState(1);

    // Filters
    const [searchText, setSearchText] = useState("");
    const [filterStatus, setFilterStatus] = useState("");

    const [suppliers, setSuppliers] = useState([]);
    const [rates, setRates] = useState([]);

    // View modal
    const [viewModalOpen, setViewModalOpen] = useState(false);
    const [viewLoading, setViewLoading] = useState(false);
    const [selectedPO, setSelectedPO] = useState(null);

    // Edit modal
    const [editModalOpen, setEditModalOpen] = useState(false);
    const [editLoading, setEditLoading] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [editPO, setEditPO] = useState(null);
    const [grandTotal, setGrandTotal] = useState(0);

    // -----------------------------------------------------------------------
    // Load PO list, suppliers, rate master
    // -----------------------------------------------------------------------
    const loadData = useCallback(async () => {
        try {
            setLoading(true);

            const [poRes, suppRes, rateRes] = await Promise.all([
                purchaseOrderAPI.getAllPurchaseOrders(),
                vendormasterAPI.getsupplierVendors(),
                rateMasterAPI.getAllRateswithoutpagination(),
            ]);

            setPos(poRes.data || []);
            setSuppliers(suppRes.data || []);
            const r = rateRes?.data?.data ?? rateRes?.data ?? [];
            setRates(r);
        } catch (err) {
            console.error("Load Data Error:", err);
            toast({ title: "Failed to load data", status: "error" });
        } finally {
            setLoading(false);
        }
    }, [toast]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    // -----------------------------------------------------------------------
    // Filtering + pagination
    // -----------------------------------------------------------------------
    const filtered = pos.filter((p) => {
        const textMatch =
            !searchText ||
            (p.po_no && p.po_no.toLowerCase().includes(searchText.toLowerCase())) ||
            (p.pr_no && p.pr_no.toLowerCase().includes(searchText.toLowerCase()));

        const statusMatch = !filterStatus || p.status === filterStatus;

        return textMatch && statusMatch;
    });

    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

    const getStatusColor = (s) => {
        if (s === "Pending") return "yellow";
        if (s === "Approved") return "green";
        if (s === "Rejected") return "red";
        return "blue";
    };

    const goToPage = (p) => {
        if (p >= 1 && p <= totalPages) setPage(p);
    };

    // -----------------------------------------------------------------------
    // VIEW PO
    // -----------------------------------------------------------------------
    const openView = async (po_id) => {
        setViewLoading(true);
        setViewModalOpen(true);
        setSelectedPO(null);

        try {
            const res = await purchaseOrderAPI.getPurchaseOrderById(po_id);
            const data = res.data?.data;

            if (!data) {
                toast({ title: "Invalid PO format", status: "error" });
                setViewModalOpen(false);
                return;
            }

            const items = (data.items || []).map((it) => {
                const specs =
                    it.specifications && typeof it.specifications === "object"
                        ? Object.values(it.specifications).filter(Boolean).join(" - ")
                        : it.specifications || "";

                return {
                    ...it,
                    item_name: specs ? `${it.item_name} (${specs})` : (it.item_name || "Unknown"),
                    uom_name: it.uom_name || "",
                    pack_size: it.pack_size || "",
                    qty: Number(it.qty || 0),
                    rate: Number(it.rate || 0),
                    total: Number(it.total || 0),
                };
            });

            setSelectedPO({ ...data, total_amount: Number(data.total_amount || 0), items });
        } catch (err) {
            console.error("openView error:", err);
            toast({
                title: "Failed to load PO details",
                description: err.response?.data?.error || err.message,
                status: "error",
            });
            setViewModalOpen(false);
        } finally {
            setViewLoading(false);
        }
    };

    // -----------------------------------------------------------------------
    // OPEN EDIT
    // -----------------------------------------------------------------------
    const openEdit = async (po_id) => {
        setEditLoading(true);
        setEditModalOpen(true);
        setEditPO(null);

        try {
            const res = await purchaseOrderAPI.getPurchaseOrderById(po_id);
            const data = res.data?.data;

            if (!data) {
                toast({ title: "Invalid PO response", status: "error" });
                setEditModalOpen(false);
                return;
            }

            const items = (data.items || []).map((it) => {
                const specs =
                    it.specifications && typeof it.specifications === "object"
                        ? Object.values(it.specifications).filter(Boolean).join(" - ")
                        : it.specifications || "";

                return {
                    poi_id: it.poi_id,
                    item_id: it.item_id,
                    item_name: specs ? `${it.item_name} (${specs})` : (it.item_name || "Unknown"),
                    item_code: it.item_code || "",
                    uom_name: it.uom_name || "",
                    pack_size: it.pack_size || "",
                    qty: Number(it.qty || 0),
                    rate: Number(it.rate || 0),
                    discount: Number(it.discount || 0),
                    tax_percent: Number(it.tax_percent || 0),
                    total: Number(it.total || 0),
                    vendor_id: it.vendor_id || "",
                };
            });

            const grand = items.reduce((sum, i) => sum + (Number(i.total) || 0), 0);
            setGrandTotal(grand);
            setEditPO({ ...data, items });
        } catch (err) {
            console.error("openEdit error:", err);
            toast({
                title: "Failed to load PO for edit",
                description: err.response?.data?.error || err.message,
                status: "error",
            });
            setEditModalOpen(false);
        } finally {
            setEditLoading(false);
        }
    };

    // -----------------------------------------------------------------------
    // Compute row total (discount is a percentage)
    // -----------------------------------------------------------------------
    const computeRowTotal = (qty, rate, discount, tax_percent) => {
        const base = Number(qty) * Number(rate);
        const afterDiscount = base - (base * Number(discount) / 100);
        const tax = afterDiscount * (Number(tax_percent) / 100);
        return Number((afterDiscount + tax).toFixed(2));
    };

    // -----------------------------------------------------------------------
    // Supplier change in edit modal
    // -----------------------------------------------------------------------
    const handleEditSupplierChange = (itemId, supplierId) => {
        if (!editPO) return;

        const items = editPO.items.map((row) => {
            if (row.item_id !== itemId) return row;

            let rate = 0;
            let discount = 0;
            let tax_percent = 0;

            if (supplierId) {
                const match = rates.find(
                    (r) =>
                        Number(r.item_id) === Number(itemId) &&
                        Number(r.vendor_id) === Number(supplierId)
                );

                if (match) {
                    rate = Number(match.rate || 0);
                    discount = Number(match.discount_percentage || 0);
                    tax_percent = Number(match.gst_percentage || 0);
                } else {
                    toast({ title: "No rate found for this item & supplier", status: "warning" });
                }
            }

            const total = computeRowTotal(row.qty, rate, discount, tax_percent);
            return { ...row, vendor_id: supplierId || "", rate, discount, tax_percent, total };
        });

        const grand = items.reduce((sum, i) => sum + (Number(i.total) || 0), 0);
        setGrandTotal(grand);
        setEditPO({ ...editPO, items });
    };

    // -----------------------------------------------------------------------
    // Save edit
    // -----------------------------------------------------------------------
    const saveEdit = async () => {
        if (!editPO) return;

        for (let i of editPO.items) {
            if (!i.vendor_id) {
                toast({ title: "Please select supplier for all items", status: "warning" });
                return;
            }
            if (!i.rate) {
                toast({ title: "Rate missing — select a valid supplier for all items", status: "warning" });
                return;
            }
        }

        const payload = {
            total_amount: Number(grandTotal || 0),
            items: editPO.items.map((i) => ({
                poi_id: i.poi_id,
                item_id: i.item_id,
                qty: Number(i.qty),
                rate: Number(i.rate),
                discount: Number(i.discount),
                tax_percent: Number(i.tax_percent),
                vendor_id: i.vendor_id || null,
            })),
        };

        setIsSaving(true);
        try {
            await purchaseOrderAPI.updatePurchaseOrder(editPO.po_id, payload);
            toast({ title: "PO Updated Successfully", status: "success" });
            setEditModalOpen(false);
            await loadData();
        } catch (err) {
            console.error("saveEdit error:", err);
            toast({
                title: "Failed to update PO",
                description: err.response?.data?.error || err.message,
                status: "error",
            });
        } finally {
            setIsSaving(false);
        }
    };

    // -----------------------------------------------------------------------
    // Render
    // -----------------------------------------------------------------------
    return (
        <Box p={[4, 6]} bg="#f6f9fc" minH="100vh">

            {/* HEADER */}
            <Flex justify="space-between" mb={6} align="center">
                <Heading fontSize="2xl">Purchase Order List</Heading>
                <Button colorScheme="blue" onClick={() => navigate("/purchase/po-create")}>
                    + Create Purchase Order
                </Button>
            </Flex>

            {/* FILTERS */}
            <Card mb={4} borderRadius="xl" shadow="sm">
                <CardBody>
                    <Flex gap={4} wrap="wrap" align="center">
                        <Input
                            placeholder="Search PO No or PR No"
                            width={["100%", "280px"]}
                            bg="white"
                            value={searchText}
                            onChange={(e) => { setSearchText(e.target.value); setPage(1); }}
                        />

                        <Box width={["100%", "200px"]}>
                            <Select
                                placeholder="Filter by Status"
                                options={[
                                    { value: "Pending", label: "Pending" },
                                    { value: "Approved", label: "Approved" },
                                    { value: "Rejected", label: "Rejected" },
                                ]}
                                value={filterStatus ? { value: filterStatus, label: filterStatus } : null}
                                onChange={(opt) => { setFilterStatus(opt ? opt.value : ""); setPage(1); }}
                                isClearable
                                menuPortalTarget={document.body}
                                styles={{ menuPortal: (base) => ({ ...base, zIndex: 99999 }) }}
                            />
                        </Box>
                    </Flex>
                </CardBody>
            </Card>

            {/* TABLE */}
            <Card borderRadius="2xl" shadow="md">
                <CardBody p={0}>
                    {loading ? (
                        <Center py={12}><Spinner size="xl" /></Center>
                    ) : (
                        <>
                            <Box maxH="520px" overflowY="auto">
                                <Table variant="simple" size="sm">
                                    <Thead bg="#eef2f7" position="sticky" top={0} zIndex={5}>
                                        <Tr>
                                            <Th>#</Th>
                                            <Th>PO No</Th>
                                            <Th>PR No</Th>
                                            <Th>Total</Th>
                                            <Th>Status</Th>
                                            <Th textAlign="center">Actions</Th>
                                        </Tr>
                                    </Thead>

                                    <Tbody>
                                        {paginated.length === 0 ? (
                                            <Tr>
                                                <Td colSpan={6} textAlign="center" py={6} color="gray.500">
                                                    {pos.length === 0
                                                        ? "No purchase orders found"
                                                        : "No results match the current filters"}
                                                </Td>
                                            </Tr>
                                        ) : (
                                            paginated.map((p, idx) => (
                                                <Tr key={p.po_id}>
                                                    <Td>{(page - 1) * PAGE_SIZE + idx + 1}</Td>
                                                    <Td fontWeight="bold">{p.po_no}</Td>
                                                    <Td>{p.pr_no}</Td>
                                                    <Td>₹ {Number(p.total_amount || 0).toFixed(2)}</Td>
                                                    <Td>
                                                        <Badge colorScheme={getStatusColor(p.status)}>{p.status}</Badge>
                                                    </Td>
                                                    <Td>
                                                        <Flex justify="center" gap={2}>
                                                            <Button size="sm" colorScheme="blue" onClick={() => openView(p.po_id)}>
                                                                View
                                                            </Button>
                                                            {p.status === "Pending" && (
                                                                <Button size="sm" colorScheme="yellow" onClick={() => openEdit(p.po_id)}>
                                                                    Edit
                                                                </Button>
                                                            )}
                                                        </Flex>
                                                    </Td>
                                                </Tr>
                                            ))
                                        )}
                                    </Tbody>
                                </Table>
                            </Box>

                            {/* PAGINATION */}
                            <Flex justify="center" align="center" py={4} gap={4}>
                                <Button size="sm" onClick={() => goToPage(page - 1)} isDisabled={page === 1}>Prev</Button>
                                <Text>Page {page} of {totalPages}</Text>
                                <Button size="sm" onClick={() => goToPage(page + 1)} isDisabled={page === totalPages}>Next</Button>
                            </Flex>
                        </>
                    )}
                </CardBody>
            </Card>

            {/* =================== VIEW MODAL =================== */}
            <Modal isOpen={viewModalOpen} onClose={() => setViewModalOpen(false)} size="4xl" isCentered>
                <ModalOverlay />
                <ModalContent borderRadius="2xl" maxW="90vw">
                    <ModalHeader>Purchase Order Details</ModalHeader>
                    <ModalCloseButton />

                    <ModalBody>
                        {viewLoading || !selectedPO ? (
                            <Center py={12}><Spinner /></Center>
                        ) : (
                            <Stack spacing={6}>
                                <Card>
                                    <CardBody>
                                        <Flex justify="space-between" wrap="wrap" gap={4}>
                                            <Stack>
                                                <Text fontSize="sm" color="gray.500">PO Number</Text>
                                                <Text fontWeight="700">{selectedPO.po_no}</Text>

                                                <Text fontSize="sm" color="gray.500">PR Number</Text>
                                                <Text>{selectedPO.pr_no}</Text>
                                            </Stack>

                                            <Stack>
                                                <Text fontSize="sm" color="gray.500">Status</Text>
                                                <Badge colorScheme={getStatusColor(selectedPO.status)} fontSize="sm" px={2} py={1}>
                                                    {selectedPO.status}
                                                </Badge>

                                                <Text fontSize="sm" color="gray.500">Total Amount</Text>
                                                <Text fontWeight="700">₹ {Number(selectedPO.total_amount || 0).toFixed(2)}</Text>
                                            </Stack>
                                        </Flex>
                                    </CardBody>
                                </Card>

                                <Card>
                                    <CardBody>
                                        <Text fontWeight="700" mb={2}>Items</Text>

                                        <Box maxH="300px" overflowY="auto" border="1px solid #f1f5f9" borderRadius="md">
                                            <Table size="sm">
                                                <Thead bg="#f1f5f9" position="sticky" top={0} zIndex={5}>
                                                    <Tr>
                                                        <Th>#</Th>
                                                        <Th>Item</Th>
                                                        <Th>Supplier</Th>
                                                        <Th>UOM</Th>
                                                        <Th>Pack Size</Th>
                                                        <Th isNumeric>Qty</Th>
                                                        <Th isNumeric>Rate</Th>
                                                        <Th isNumeric>Discount %</Th>
                                                        <Th isNumeric>GST %</Th>
                                                        <Th isNumeric>Total</Th>
                                                    </Tr>
                                                </Thead>
                                                <Tbody>
                                                    {selectedPO.items.map((it, i) => (
                                                    console.log(it),
                                                        <Tr key={i}>
                                                            <Td>{i + 1}</Td>
                                                            <Td fontWeight="600">{it.item_name}</Td>
                                                            <Td>{it.vendor_name || "—"}</Td>
                                                            <Td>{it.uom_name || "—"}</Td>
                                                            <Td>{it.pack_size || "—"}</Td>
                                                            <Td isNumeric>{it.qty}</Td>
                                                            <Td isNumeric>₹ {Number(it.rate || 0).toFixed(2)}</Td>
                                                            <Td isNumeric>{Number(it.discount || 0).toFixed(2)}%</Td>
                                                            <Td isNumeric>{Number(it.tax_percent || 0).toFixed(2)}%</Td>
                                                            <Td isNumeric fontWeight="600">₹ {Number(it.total || 0).toFixed(2)}</Td>
                                                        </Tr>
                                                    ))}
                                                </Tbody>
                                            </Table>
                                        </Box>
                                    </CardBody>
                                </Card>
                            </Stack>
                        )}
                    </ModalBody>

                    <ModalFooter>
                        <Button onClick={() => setViewModalOpen(false)}>Close</Button>
                    </ModalFooter>
                </ModalContent>
            </Modal>

            {/* =================== EDIT MODAL =================== */}
            <Modal isOpen={editModalOpen} onClose={() => !isSaving && setEditModalOpen(false)} size="6xl" isCentered>
                <ModalOverlay />
                <ModalContent borderRadius="2xl" maxW="95vw">
                    <ModalHeader>Edit Purchase Order</ModalHeader>
                    <ModalCloseButton isDisabled={isSaving} />

                    <ModalBody>
                        {editLoading || !editPO ? (
                            <Center py={12}><Spinner /></Center>
                        ) : (
                            <Stack spacing={6}>
                                {/* PO HEADER */}
                                <Card>
                                    <CardBody>
                                        <Flex gap={6} wrap="wrap">
                                            <Stack flex="1">
                                                <Text fontSize="sm" color="gray.500">PO Number</Text>
                                                <Text fontWeight="700">{editPO.po_no}</Text>
                                            </Stack>

                                            <Stack flex="1">
                                                <Text fontSize="sm" color="gray.500">PR Number</Text>
                                                <Text>{editPO.pr_no}</Text>
                                            </Stack>

                                            <Stack flex="1">
                                                <Text fontSize="sm" color="gray.500">Status</Text>
                                                <Badge colorScheme={getStatusColor(editPO.status)} fontSize="md" px={3} py={1}>
                                                    {editPO.status}
                                                </Badge>
                                            </Stack>
                                        </Flex>
                                    </CardBody>
                                </Card>

                                {/* ITEMS TABLE */}
                                <Card>
                                    <CardBody p={0}>
                                        <Box
                                            maxH="420px"
                                            overflowY="auto"
                                            border="1px solid #E5E5E5"
                                            borderRadius="md"
                                        >
                                            <Table variant="simple" size="sm">
                                                <Thead bg="#F1F1F1" position="sticky" top={0} zIndex={5} boxShadow="sm">
                                                    <Tr>
                                                        <Th w="50px" textAlign="center">#</Th>
                                                        <Th minW="250px">Item</Th>
                                                        <Th w="100px" textAlign="center">UOM</Th>
                                                        <Th w="120px" textAlign="center">Pack Size</Th>
                                                        <Th w="90px" textAlign="right">Qty</Th>
                                                        <Th w="200px">Supplier</Th>
                                                        <Th w="120px" textAlign="right">Rate</Th>
                                                        <Th w="120px" textAlign="right">Discount %</Th>
                                                        <Th w="100px" textAlign="right">GST %</Th>
                                                        <Th w="140px" textAlign="right">Total</Th>
                                                    </Tr>
                                                </Thead>

                                                <Tbody>
                                                    {editPO.items.map((it, idx) => (
                                                        <Tr key={idx} height="55px">
                                                            <Td textAlign="center">{idx + 1}</Td>

                                                            <Td fontWeight="500">{it.item_name}</Td>

                                                            <Td textAlign="center">{it.uom_name}</Td>
                                                            <Td textAlign="center">{it.pack_size}</Td>

                                                            <Td textAlign="right" fontWeight="600">{it.qty}</Td>

                                                            {/* Supplier */}
                                                            <Td>
                                                                <Select
                                                                    placeholder="Select Supplier"
                                                                    options={suppliers.map((s) => ({
                                                                        value: s.vendor_id,
                                                                        label: s.vendor_name,
                                                                    }))}
                                                                    value={
                                                                        it.vendor_id
                                                                            ? {
                                                                                value: it.vendor_id,
                                                                                label: suppliers.find((s) => s.vendor_id === it.vendor_id)?.vendor_name,
                                                                            }
                                                                            : null
                                                                    }
                                                                    onChange={(opt) =>
                                                                        handleEditSupplierChange(it.item_id, opt ? opt.value : null)
                                                                    }
                                                                    menuPortalTarget={document.body}
                                                                    styles={{
                                                                        menuPortal: (base) => ({ ...base, zIndex: 99999 }),
                                                                        control: (base) => ({ ...base, minHeight: "32px", height: "32px" }),
                                                                        container: (base) => ({ ...base, width: "100%" }),
                                                                    }}
                                                                />
                                                            </Td>

                                                            <Td textAlign="right">
                                                                <Input
                                                                    type="number"
                                                                    value={it.rate}
                                                                    isReadOnly
                                                                    bg="gray.100"
                                                                    height="32px"
                                                                    textAlign="right"
                                                                />
                                                            </Td>

                                                            <Td textAlign="right">
                                                                <Input
                                                                    type="number"
                                                                    value={it.discount}
                                                                    isReadOnly
                                                                    bg="gray.100"
                                                                    height="32px"
                                                                    textAlign="right"
                                                                />
                                                            </Td>

                                                            <Td textAlign="right">
                                                                <Input
                                                                    type="number"
                                                                    value={it.tax_percent}
                                                                    isReadOnly
                                                                    bg="gray.100"
                                                                    height="32px"
                                                                    textAlign="right"
                                                                />
                                                            </Td>

                                                            <Td textAlign="right" fontWeight="700">
                                                                ₹ {Number(it.total || 0).toFixed(2)}
                                                            </Td>
                                                        </Tr>
                                                    ))}
                                                </Tbody>
                                            </Table>
                                        </Box>
                                    </CardBody>
                                </Card>

                                {/* GRAND TOTAL */}
                                <Flex justify="flex-end" mt={2} mb={2}>
                                    <Text fontSize="xl" fontWeight="700">Grand Total: ₹ {Number(grandTotal || 0).toFixed(2)}</Text>
                                </Flex>
                            </Stack>
                        )}
                    </ModalBody>

                    <ModalFooter>
                        <Button variant="outline" onClick={() => setEditModalOpen(false)} isDisabled={isSaving}>
                            Cancel
                        </Button>
                        <Button colorScheme="blue" ml={3} onClick={saveEdit} isLoading={isSaving} isDisabled={isSaving}>
                            Save Changes
                        </Button>
                    </ModalFooter>
                </ModalContent>
            </Modal>
        </Box>
    );
};

export default PurchaseOrderList;
