import React, { useEffect, useState } from "react";
import {
    Box, Table, Thead, Tbody, Tr, Th, Td,
    Badge, Button, Flex, Heading, Spinner, Center,
    Card, CardBody, Input, useToast, Text,
    Modal, ModalOverlay, ModalContent, ModalHeader,
    ModalBody, ModalFooter, ModalCloseButton,
    Textarea, Stack
} from "@chakra-ui/react";

import Select from "react-select";
import { purchaseRequisitionAPI, masterDataAPI } from "../../../utils/api.js";

import { useAuth } from "../../../context/AuthContext.jsx";
const PAGE_SIZE = 10;

const PurchaseRequisitionApproval = () => {

    const toast = useToast();
    const { user } = useAuth();
    const [loading, setLoading] = useState(false);
    const [isApproving, setIsApproving] = useState(false);
    const [isRejecting, setIsRejecting] = useState(false);
    const [prs, setPrs] = useState([]);
    const [departments, setDepartments] = useState([]);

    const [page, setPage] = useState(1);
    const [searchText, setSearchText] = useState("");
    const [filterDept, setFilterDept] = useState("");

    const [counts, setCounts] = useState({
        total: 0,
        pending: 0,
        approved: 0,
        rejected: 0,
    });

    // VIEW MODAL
    const [viewModal, setViewModal] = useState(false);
    const [selectedPR, setSelectedPR] = useState(null);
    const [viewLoading, setViewLoading] = useState(false);

    // REJECT MODAL
    const [rejectModal, setRejectModal] = useState(false);
    const [rejectReason, setRejectReason] = useState("");
    const [rejectPRId, setRejectPRId] = useState(null);

    // APPROVE MODAL
    const [approveModal, setApproveModal] = useState(false);
    const [approvePRId, setApprovePRId] = useState(null);

    const hospital_id = user?.hospital_id;
    const loadPRs = async () => {
        try {
            setLoading(true);

            // Load ALL PRs for accurate counts + pending filter for table
            const [allRes, deptRes] = await Promise.all([
                purchaseRequisitionAPI.getAllRequisitions(),
                masterDataAPI.getAllDepartments(hospital_id)
            ]);

            const data = allRes.data || [];
            setPrs(data);
            setDepartments(deptRes.data?.departments || []);
            setPage(1);

            setCounts({
                total: data.length,
                pending: data.filter(x => x.status === "Pending").length,
                approved: data.filter(x => x.status === "Approved").length,
                rejected: data.filter(x => x.status === "Rejected").length,
            });

        } catch (err) {
            toast({
                title: "Failed to load requisitions",
                description: err.response?.data?.error || err.message,
                status: "error",
                isClosable: true,
            });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadPRs();
    }, []);

    // FILTER — table shows only Pending; counts come from all PRs loaded above
    const filtered = prs.filter(p =>
        p.status === "Pending" &&
        (!searchText || p.pr_no.toLowerCase().includes(searchText.toLowerCase())) &&
        (!filterDept || p.department_id === filterDept)
    );

    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

    const getStatusColor = (s) =>
        s === "Pending" ? "yellow"
            : s === "Approved" ? "green"
                : "red";

    // VIEW DETAILS
    const openView = async (pr_id) => {
        setSelectedPR(null);
        setViewLoading(true);
        setViewModal(true);

        try {
            const res = await purchaseRequisitionAPI.getRequisitionById(pr_id);
            const pr = res.data.data;

            setSelectedPR({
                pr_no: pr.pr_no,
                department_name: pr.department_name,
                priority: pr.priority,
                status: pr.status,
                current_status: pr.current_status,
                justification: pr.justification,
                items: pr.items,
            });
        } catch (err) {
            setViewModal(false);
            toast({
                title: "Unable to load PR details",
                description: err.response?.data?.error || err.message,
                status: "error",
                isClosable: true,
            });
        } finally {
            setViewLoading(false);
        }
    };

    // APPROVE PR
    const approvePR = async () => {
        setIsApproving(true);
        try {
            await purchaseRequisitionAPI.approvePurchaseRequisition(approvePRId, {});
            setApproveModal(false);
            toast({ title: "Requisition approved successfully", status: "success", isClosable: true });
            loadPRs();
        } catch (err) {
            toast({
                title: "Approval failed",
                description: err.response?.data?.error || err.message,
                status: "error",
                duration: 4000,
                isClosable: true,
            });
        } finally {
            setIsApproving(false);
        }
    };

    // REJECT PR
    const rejectConfirm = async () => {
        if (!rejectReason.trim()) {
            toast({ title: "Enter rejection reason", status: "warning" });
            return;
        }

        setIsRejecting(true);
        try {
            await purchaseRequisitionAPI.rejectPurchaseRequisition(rejectPRId, {
                reason: rejectReason,
            });
            toast({ title: "Requisition rejected", status: "success", isClosable: true });
            setRejectModal(false);
            setRejectReason("");
            loadPRs();
        } catch (err) {
            toast({
                title: "Rejection failed",
                description: err.response?.data?.error || err.message,
                status: "error",
                duration: 4000,
                isClosable: true,
            });
        } finally {
            setIsRejecting(false);
        }
    };

    return (
        <Box p={8} bg="#f6f9fc" minH="100vh">

            {/* TOP CARDS */}
            <Flex gap={6} mb={8} wrap="wrap">
                <Card bg="blue.50" borderRadius="xl" p={5} width="220px">
                    <Text fontSize="lg" fontWeight="700">Total PRs</Text>
                    <Text fontSize="2xl" fontWeight="800">{counts.total}</Text>
                </Card>

                <Card bg="yellow.50" borderRadius="xl" p={5} width="220px">
                    <Text fontSize="lg" fontWeight="700">Pending</Text>
                    <Text fontSize="2xl" fontWeight="800">{counts.pending}</Text>
                </Card>

                <Card bg="green.50" borderRadius="xl" p={5} width="220px">
                    <Text fontSize="lg" fontWeight="700">Approved</Text>
                    <Text fontSize="2xl" fontWeight="800">{counts.approved}</Text>
                </Card>

                <Card bg="red.50" borderRadius="xl" p={5} width="220px">
                    <Text fontSize="lg" fontWeight="700">Rejected</Text>
                    <Text fontSize="2xl" fontWeight="800">{counts.rejected}</Text>
                </Card>
            </Flex>

            <Heading fontSize="2xl" mb={6}>Requisition Approval</Heading>

            {/* FILTERS */}
            <Card borderRadius="xl" shadow="sm" mb={4}>
                <CardBody>
                    <Flex gap={4} wrap="wrap" align="center">

                        <Input
                            placeholder="Search PR No..."
                            width="250px"
                            height="42px"
                            bg="white"
                            value={searchText}
                            onChange={(e) => {
                                setSearchText(e.target.value);
                                setPage(1);
                            }}
                        />

                        <Box width="250px">
                            <Select
                                placeholder="Filter by Department"
                                options={departments.map((d) => ({
                                    value: d.dept_id,
                                    label: d.department
                                }))}
                                value={
                                    filterDept
                                        ? {
                                            value: filterDept,
                                            label: departments.find(
                                                x => x.dept_id === filterDept
                                            )?.department
                                        }
                                        : null
                                }
                                onChange={(opt) => {
                                    setFilterDept(opt ? opt.value : "");
                                    setPage(1);
                                }}
                                isClearable
                                styles={{
                                    control: (base) => ({
                                        ...base,
                                        height: 42,
                                        minHeight: 42,
                                        borderRadius: "8px"
                                    }),
                                    menuPortal: (base) => ({ ...base, zIndex: 9999 })
                                }}
                                menuPortalTarget={document.body}
                                menuPosition="fixed"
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
                            <Box maxH="500px" overflowY="auto">
                                <Table variant="simple">
                                    <Thead bg="#eef2f7" position="sticky" top={0} zIndex={10}>
                                        <Tr>
                                            <Th>#</Th>
                                            <Th>PR No</Th>
                                            <Th>Department</Th>
                                            <Th>Priority</Th>
                                            <Th>Status</Th>
                                            <Th textAlign="center">Actions</Th>
                                        </Tr>
                                    </Thead>

                                    <Tbody>
                                        {paginated.length === 0 ? (
                                            <Tr>
                                                <Td colSpan={6} py={8} textAlign="center" color="gray.500">
                                                    {filtered.length === 0 ? "No pending requisitions found" : "No results match the current filters"}
                                                </Td>
                                            </Tr>
                                        ) : (
                                            paginated.map((p, idx) => (
                                                <Tr key={p.pr_id} _hover={{ bg: "#F1F1F1" }}>
                                                    <Td>{(page - 1) * PAGE_SIZE + idx + 1}</Td>
                                                    <Td fontWeight="600">{p.pr_no}</Td>
                                                    <Td>{p.department_name}</Td>
                                                    <Td><Badge colorScheme="purple">{p.priority}</Badge></Td>
                                                    <Td>
                                                        <Badge colorScheme={getStatusColor(p.status)}>
                                                            {p.status}
                                                        </Badge>
                                                    </Td>
                                                    <Td>
                                                        <Flex justify="center" gap={2}>
                                                            <Button
                                                                size="sm"
                                                                colorScheme="blue"
                                                                onClick={() => openView(p.pr_id)}
                                                            >
                                                                View
                                                            </Button>
                                                            <Button
                                                                size="sm"
                                                                colorScheme="green"
                                                                onClick={() => {
                                                                    setApprovePRId(p.pr_id);
                                                                    setApproveModal(true);
                                                                }}
                                                            >
                                                                Approve
                                                            </Button>
                                                            <Button
                                                                size="sm"
                                                                colorScheme="red"
                                                                onClick={() => {
                                                                    setRejectPRId(p.pr_id);
                                                                    setRejectModal(true);
                                                                }}
                                                            >
                                                                Reject
                                                            </Button>
                                                        </Flex>
                                                    </Td>
                                                </Tr>
                                            ))
                                        )}
                                    </Tbody>
                                </Table>
                            </Box>

                            {/* PAGINATION */}
                            {totalPages > 1 && (
                                <Flex justify="center" align="center" py={4} gap={4}>
                                    <Button size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} isDisabled={page === 1}>
                                        Prev
                                    </Button>
                                    <Text fontSize="sm">Page {page} of {totalPages}</Text>
                                    <Button size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} isDisabled={page === totalPages}>
                                        Next
                                    </Button>
                                </Flex>
                            )}
                        </>
                    )}

                </CardBody>
            </Card>


            {/* VIEW MODAL */}
            <Modal isOpen={viewModal} onClose={() => setViewModal(false)} size="5xl" isCentered>
                <ModalOverlay bg="blackAlpha.400" backdropFilter="blur(3px)" />

                <ModalContent borderRadius="2xl" bg="#fafbfd">
                    <ModalHeader
                        fontSize="2xl"
                        fontWeight="700"
                        borderBottom="1px solid #e5e7eb"
                    >
                        Purchase Requisition Details
                    </ModalHeader>

                    <ModalCloseButton />

                    <ModalBody maxH="75vh" overflowY="auto" p={6}>
                        {viewLoading || !selectedPR ? (
                            <Center py={12}><Spinner size="xl" /></Center>
                        ) : (
                            <Stack spacing={6}>

                                <Card borderRadius="lg" shadow="sm" bg="white">
                                    <CardBody>
                                        <Flex direction={{ base: "column", md: "row" }} justify="space-between" gap={6}>
                                            <Stack flex="1">
                                                <Text fontSize="sm" color="gray.500">PR Number</Text>
                                                <Text fontSize="xl" fontWeight="700">{selectedPR.pr_no}</Text>

                                                <Text fontSize="sm" color="gray.500">Department</Text>
                                                <Text>{selectedPR.department_name}</Text>
                                            </Stack>

                                            <Stack flex="1">
                                                <Text fontSize="sm" color="gray.500">Priority</Text>
                                                <Badge colorScheme="purple">{selectedPR.priority}</Badge>

                                                <Text fontSize="sm" color="gray.500">Status</Text>
                                                <Badge colorScheme={getStatusColor(selectedPR.status)}>
                                                    {selectedPR.status}
                                                </Badge>
                                            </Stack>
                                        </Flex>
                                    </CardBody>
                                </Card>

                                <Card shadow="sm" borderRadius="lg" bg="white">
                                    <CardBody>
                                        <Text fontSize="lg" fontWeight="700" mb={2}>Justification</Text>

                                        <Box bg="#f9fafb" border="1px solid #e5e7eb" borderRadius="md" p={4}>
                                            <Text>{selectedPR.justification || "Not provided"}</Text>
                                        </Box>
                                    </CardBody>
                                </Card>

                                <Card shadow="sm" borderRadius="lg" bg="white">
                                    <CardBody p={0}>
                                        <Box px={4} py={3} bg="#F1F1F1" borderBottom="1px solid #e5e7eb">
                                            <Text fontSize="lg" fontWeight="700">Item Details</Text>
                                        </Box>

                                        <Box maxH="300px" overflowY="auto">
                                            <Table size="md">
                                                <Thead bg="#eef2f7" position="sticky" top={0} zIndex={5}>
                                                    <Tr>
                                                        <Th>#</Th>
                                                        <Th>Item Name</Th>
                                                        <Th>Item Code</Th>
                                                        <Th>UOM</Th>
                                                        <Th>Pack Size</Th>
                                                        <Th isNumeric>Requested Qty</Th>
                                                    </Tr>
                                                </Thead>

                                                <Tbody>
                                                    {selectedPR.items?.map((it, idx) => (
                                                        <Tr key={idx} _hover={{ bg: "#fafafa" }}>
                                                            <Td>{idx + 1}</Td>

                                                            {/* Item Name with Specifications */}
                                                            <Td fontWeight="600">
                                                                {(() => {
                                                                    const specsValues = it.specifications
                                                                        ? Object.values(it.specifications).filter(Boolean).join(" - ")
                                                                        : "";
                                                                    return `${it.item_name}${specsValues ? ` (${specsValues})` : ""}`;
                                                                })()}
                                                            </Td>

                                                            <Td>{it.item_code}</Td>
                                                            <Td>{it.uom_name}</Td>
                                                            <Td>{it.pack_size || "-"}</Td>
                                                            <Td isNumeric fontWeight="600">{it.requested_qty}</Td>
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

                    <ModalFooter borderTop="1px solid #e5e7eb" bg="white">
                        <Button colorScheme="blue" onClick={() => setViewModal(false)}>
                            Close
                        </Button>
                    </ModalFooter>
                </ModalContent>
            </Modal>

            {/* REJECT MODAL */}
            <Modal
                isOpen={rejectModal}
                onClose={() => { setRejectModal(false); setRejectReason(""); }}
                isCentered
            >
                <ModalOverlay />
                <ModalContent borderRadius="lg">
                    <ModalHeader>Reject Requisition</ModalHeader>
                    <ModalCloseButton isDisabled={isRejecting} />

                    <ModalBody>
                        <Textarea
                            placeholder="Enter rejection reason..."
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                        />
                    </ModalBody>

                    <ModalFooter>
                        <Button
                            variant="ghost"
                            onClick={() => { setRejectModal(false); setRejectReason(""); }}
                            isDisabled={isRejecting}
                        >
                            Cancel
                        </Button>
                        <Button
                            colorScheme="red"
                            ml={3}
                            onClick={rejectConfirm}
                            isLoading={isRejecting}
                            isDisabled={isRejecting}
                        >
                            Reject
                        </Button>
                    </ModalFooter>
                </ModalContent>
            </Modal>

            {/* APPROVE MODAL */}
            <Modal
                isOpen={approveModal}
                onClose={() => setApproveModal(false)}
                isCentered
            >
                <ModalOverlay />
                <ModalContent borderRadius="lg">
                    <ModalHeader>Confirm Approval</ModalHeader>
                    <ModalCloseButton isDisabled={isApproving} />

                    <ModalBody>
                        <Text>
                            Are you sure you want to <b>Approve</b> this Purchase Requisition?
                        </Text>
                    </ModalBody>

                    <ModalFooter>
                        <Button
                            variant="ghost"
                            onClick={() => setApproveModal(false)}
                            isDisabled={isApproving}
                        >
                            Cancel
                        </Button>
                        <Button
                            colorScheme="green"
                            ml={3}
                            onClick={approvePR}
                            isLoading={isApproving}
                            isDisabled={isApproving}
                        >
                            Yes, Approve
                        </Button>
                    </ModalFooter>
                </ModalContent>
            </Modal>

        </Box>
    );
};

export default PurchaseRequisitionApproval;
