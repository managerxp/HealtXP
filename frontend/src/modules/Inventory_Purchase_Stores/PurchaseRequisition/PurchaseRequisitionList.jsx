import React, { useEffect, useState } from "react";
import {
    Box, Table, Thead, Tbody, Tr, Th, Td,
    Heading, Badge, Button, Flex, useToast,
    Spinner, Center, Card, CardBody, Input, Text, Stack
} from "@chakra-ui/react";

import {
    Modal, ModalOverlay, ModalContent, ModalHeader,
    ModalBody, ModalFooter, ModalCloseButton
} from "@chakra-ui/react";

import { useNavigate } from "react-router-dom";
import Select from "react-select";

import { purchaseRequisitionAPI, masterDataAPI } from "../../../utils/api.js";

import { useAuth } from "../../../context/AuthContext.jsx";
const PAGE_SIZE = 10;

const PurchaseRequisitionList = () => {

    const [prs, setPrs] = useState([]);
    const [departments, setDepartments] = useState([]);

    const [loading, setLoading] = useState(false);
    const [page, setPage] = useState(1);

    // Filters
    const [searchText, setSearchText] = useState("");
    const [filterDept, setFilterDept] = useState("");
    const [filterStatus, setFilterStatus] = useState("");

    // View Modal States
    const [viewModal, setViewModal] = useState(false);
    const [selectedPR, setSelectedPR] = useState(null);
    const [viewLoading, setViewLoading] = useState(false);

    const toast = useToast();
    const { user } = useAuth();
    const navigate = useNavigate();


    const hospital_id = user?.hospital_id;
    // Load PRs
    const loadPRs = async () => {
        try {
            setLoading(true);

            const [prRes, deptRes] = await Promise.all([
                purchaseRequisitionAPI.getAllRequisitions(),
                masterDataAPI.getAllDepartments(hospital_id),
            ]);

            setPrs(prRes.data || []);
            setDepartments(deptRes.data?.departments || []);

        } catch (err) {
            toast({
                title: "Failed to load PRs",
                status: "error",
                position: "top-right",
            });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadPRs();
    }, []);

    // Filtering
    const filtered = prs.filter((pr) => {
        const matchSearch =
            !searchText ||
            pr.pr_no.toLowerCase().includes(searchText.toLowerCase());

        const matchDept =
            !filterDept || pr.department_id === filterDept;

        const matchStatus =
            !filterStatus || pr.status === filterStatus;

        return matchSearch && matchDept && matchStatus;
    });

    // Pagination Logic
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

    const goToPage = (p) => {
        if (p < 1 || p > totalPages) return;
        setPage(p);
    };

    // Status Color
    const getStatusColor = (status) => {
        switch (status) {
            case "Pending": return "yellow";
            case "Approved": return "green";
            case "Rejected": return "red";
            default: return "gray";
        }
    };
    const openViewModal = async (pr_id) => {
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
                position: "top-right",
                duration: 4000,
                isClosable: true,
            });
        } finally {
            setViewLoading(false);
        }
    };



    return (
        <Box p={8} bg="#f6f9fc" minH="100vh">

            <Flex justify="space-between" mb={6}>
                <Heading fontSize="2xl">Purchase Requisition List</Heading>

                <Button
                    colorScheme="blue"
                    onClick={() => navigate("/purchase/requisition-create")}
                >
                    + Create PR
                </Button>
            </Flex>

            {/* FILTER SECTION */}
            <Card borderRadius="xl" shadow="sm" mb={4}>
                <CardBody>
                    <Flex gap={4} wrap="wrap">

                        <Input
                            placeholder="Search PR No..."
                            width="250px"
                            bg="white"
                            value={searchText}
                            onChange={(e) => {
                                setSearchText(e.target.value);
                                setPage(1);
                            }}
                        />

                        <Select
                            placeholder="Filter by Department"
                            options={departments.map((d) => ({
                                value: d.dept_id,
                                label: d.department,
                            }))}
                            value={filterDept
                                ? { value: filterDept, label: departments.find(d => d.dept_id === filterDept)?.department }
                                : null
                            }
                            onChange={(opt) => {
                                setFilterDept(opt ? opt.value : "");
                                setPage(1);
                            }}
                            isClearable
                            menuPortalTarget={document.body}
                            menuPosition="fixed"
                        />

                        <Select
                            placeholder="Filter by Status"
                            options={[
                                { value: "Pending", label: "Pending" },
                                { value: "Approved", label: "Approved" },
                                { value: "Rejected", label: "Rejected" },
                            ]}
                            value={filterStatus ? { value: filterStatus, label: filterStatus } : null}
                            onChange={(opt) => {
                                setFilterStatus(opt ? opt.value : "");
                                setPage(1);
                            }}
                            isClearable
                            menuPortalTarget={document.body}
                            menuPosition="fixed"
                        />

                    </Flex>
                </CardBody>
            </Card>

            {/* TABLE */}
            <Card borderRadius="2xl" shadow="md">
                <CardBody p={0}>
                    {loading ? (
                        <Center py={12}>
                            <Spinner size="xl" />
                        </Center>
                    ) : (
                        <>
                            <Box maxH="500px" overflowY="auto">
                                <Table>
                                    <Thead bg="#eef2f7" position="sticky" top={0}>
                                        <Tr>
                                            <Th>#</Th>
                                            <Th>PR No</Th>
                                            <Th>Department</Th>
                                            <Th>Priority</Th>
                                            <Th>Status</Th>
                                            <Th>Created By</Th>
                                            <Th textAlign="center">Actions</Th>
                                        </Tr>
                                    </Thead>

                                    <Tbody>
                                        {paginated.length === 0 && (
                                            <Tr>
                                                <Td colSpan={7} textAlign="center" py={10} color="gray.500">
                                                    {prs.length === 0 ? "No purchase requisitions found" : "No results match the current filters"}
                                                </Td>
                                            </Tr>
                                        )}
                                        {paginated.map((p, idx) => (
                                            <Tr key={p.pr_id}>
                                                <Td>{(page - 1) * PAGE_SIZE + idx + 1}</Td>
                                                <Td fontWeight="600">{p.pr_no}</Td>
                                                <Td>{p.department_name}</Td>
                                                <Td><Badge colorScheme="purple">{p.priority}</Badge></Td>
                                                <Td><Badge colorScheme={getStatusColor(p.status)}>{p.status}</Badge></Td>
                                                <Td>{p.created_by}</Td>
                                                <Td textAlign="center">
                                                    <Flex justify="center" gap={3}>
                                                        <Button
                                                            size="sm"
                                                            colorScheme="blue"
                                                            onClick={() => openViewModal(p.pr_id)}
                                                        >
                                                            View
                                                        </Button>

                                                        {p.status === "Pending" && (
                                                            <Button
                                                                size="sm"
                                                                colorScheme="yellow"
                                                                onClick={() => navigate(`/purchase/requisition-edit/${p.pr_id}`)}
                                                            >
                                                                Edit
                                                            </Button>
                                                        )}
                                                    </Flex>
                                                </Td>
                                            </Tr>
                                        ))}
                                    </Tbody>
                                </Table>
                            </Box>

                            {/* PAGINATION */}
                            <Flex justify="center" align="center" py={4} gap={4}>
                                <Button size="sm" onClick={() => goToPage(page - 1)} isDisabled={page === 1}>
                                    Prev
                                </Button>
                                <Text>Page {page} of {totalPages}</Text>
                                <Button size="sm" onClick={() => goToPage(page + 1)} isDisabled={page === totalPages}>
                                    Next
                                </Button>
                            </Flex>
                        </>
                    )}
                </CardBody>
            </Card>

            {/* ================== VIEW MODAL ================== */}
            <Modal isOpen={viewModal} onClose={() => setViewModal(false)} size="5xl" isCentered>
                <ModalOverlay bg="blackAlpha.400" backdropFilter="blur(3px)" />

                <ModalContent borderRadius="2xl" overflow="hidden" bg="#fafbfd">
                    {/* HEADER */}
                    <ModalHeader
                        fontSize="2xl"
                        fontWeight="700"
                        bg="white"
                        borderBottom="1px solid #e5e7eb"
                        py={4}
                    >
                        Purchase Requisition Details
                    </ModalHeader>

                    <ModalCloseButton />

                    {/* BODY */}
                    <ModalBody maxH="75vh" overflowY="auto" p={6}>
                        {viewLoading || !selectedPR ? (
                            <Center py={12}>
                                <Spinner size="xl" color="blue.500" />
                            </Center>
                        ) : (
                            <Stack spacing={6}>

                                {/* 🌟 HEADER SUMMARY BOX */}
                                <Card borderRadius="lg" shadow="sm" bg="white">
                                    <CardBody>
                                        <Flex direction={{ base: "column", md: "row" }} justify="space-between" gap={6}>

                                            {/* Left info */}
                                            <Stack spacing={3} flex="1">
                                                <Text fontSize="sm" color="gray.500">PR Number</Text>
                                                <Text fontSize="xl" fontWeight="700">{selectedPR.pr_no}</Text>

                                                <Text fontSize="sm" color="gray.500">Department</Text>
                                                <Text fontSize="md" fontWeight="600" color="gray.700">
                                                    {selectedPR.department_name}
                                                </Text>
                                            </Stack>

                                            {/* Right Info */}
                                            <Stack spacing={3} flex="1">
                                                <Text fontSize="sm" color="gray.500">Priority</Text>
                                                <Badge fontSize="md" px={3} py={1} borderRadius="md" colorScheme="purple">
                                                    {selectedPR.priority}
                                                </Badge>

                                                <Text fontSize="sm" color="gray.500">Status</Text>
                                                <Badge
                                                    fontSize="md"
                                                    px={3}
                                                    py={1}
                                                    borderRadius="md"
                                                    colorScheme={getStatusColor(selectedPR.current_status || selectedPR.status)}
                                                >
                                                    {selectedPR.current_status || selectedPR.status}
                                                </Badge>
                                            </Stack>

                                        </Flex>
                                    </CardBody>
                                </Card>

                                {/* 🌟 JUSTIFICATION SECTION */}
                                <Card shadow="sm" borderRadius="lg" bg="white">
                                    <CardBody>
                                        <Text fontSize="lg" fontWeight="700" mb={2}>Justification</Text>

                                        <Box
                                            bg="#f9fafb"
                                            border="1px solid #e5e7eb"
                                            borderRadius="md"
                                            p={4}
                                            minH="60px"
                                        >
                                            <Text color="gray.700" whiteSpace="pre-line">
                                                {selectedPR.justification || "Not provided"}
                                            </Text>
                                        </Box>
                                    </CardBody>
                                </Card>

                                {/* 🌟 ITEMS TABLE SECTION */}
                                <Card shadow="sm" borderRadius="lg" bg="white">
                                    <CardBody p={0}>

                                        <Box bg="#F1F1F1" px={4} py={3} borderBottom="1px solid #e5e7eb">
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

                    {/* FOOTER */}
                    <ModalFooter
                        borderTop="1px solid #e5e7eb"
                        bg="white"
                        py={3}
                    >
                        <Button onClick={() => setViewModal(false)} colorScheme="blue" variant="solid">
                            Close
                        </Button>
                    </ModalFooter>
                </ModalContent>
            </Modal>

        </Box>
    );
};

export default PurchaseRequisitionList;
