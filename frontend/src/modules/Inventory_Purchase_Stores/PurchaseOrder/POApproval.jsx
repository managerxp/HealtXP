import React, { useEffect, useState } from "react";
import {
  Box, Table, Thead, Tbody, Tr, Th, Td,
  Badge, Button, Flex, Heading, Spinner, Center,
  Card, CardBody, Input, useToast, Text,
  Modal, ModalOverlay, ModalContent, ModalHeader,
  ModalBody, ModalFooter, ModalCloseButton, Textarea, Stack
} from "@chakra-ui/react";

import { purchaseOrderAPI } from "../../../utils/api";

const PAGE_SIZE = 10;

const POApproval = () => {
  const toast = useToast();

  const [pos, setPos] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [page, setPage] = useState(1);

  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [viewLoading, setViewLoading] = useState(false);
  const [approveModalOpen, setApproveModalOpen] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);

  // viewPO = detailed data from API; selectedPO = table row for approve/reject
  const [viewPO, setViewPO] = useState(null);
  const [selectedPO, setSelectedPO] = useState(null);
  const [remarks, setRemarks] = useState("");

  const [isApproving, setIsApproving] = useState(false);
  const [isRejecting, setIsRejecting] = useState(false);

  // -----------------------------------------------------------------------
  // Load pending POs
  // -----------------------------------------------------------------------
  const loadData = async () => {
    try {
      setLoading(true);
      const res = await purchaseOrderAPI.getAllPurchaseOrders();
      const pending = (res.data || []).filter((x) => x.status === "Pending");
      setPos(pending);
    } catch (err) {
      toast({
        title: "Failed to load POs",
        description: err.response?.data?.error || err.message,
        status: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // -----------------------------------------------------------------------
  // Search + pagination
  // -----------------------------------------------------------------------
  const filtered = pos.filter(
    (p) =>
      !searchText ||
      p.po_no.toLowerCase().includes(searchText.toLowerCase()) ||
      (p.pr_no && p.pr_no.toLowerCase().includes(searchText.toLowerCase()))
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // -----------------------------------------------------------------------
  // View PO details
  // -----------------------------------------------------------------------
  const openView = async (po_id) => {
    setViewLoading(true);
    setViewPO(null);
    setViewModalOpen(true);

    try {
      const res = await purchaseOrderAPI.getPurchaseOrderById(po_id);
      setViewPO(res.data?.data || null);
    } catch (err) {
      toast({
        title: "Unable to load PO details",
        description: err.response?.data?.error || err.message,
        status: "error",
      });
      setViewModalOpen(false);
    } finally {
      setViewLoading(false);
    }
  };

  // -----------------------------------------------------------------------
  // Approve
  // -----------------------------------------------------------------------
  const approvePO = async () => {
    if (!selectedPO) return;
    setIsApproving(true);
    try {
      await purchaseOrderAPI.approvePurchaseOrder(selectedPO.po_id, {});
      toast({ title: "PO Approved Successfully", status: "success" });
      setApproveModalOpen(false);
      setSelectedPO(null);
      loadData();
    } catch (err) {
      toast({
        title: "Approval failed",
        description: err.response?.data?.error || err.message,
        status: "error",
      });
    } finally {
      setIsApproving(false);
    }
  };

  // -----------------------------------------------------------------------
  // Reject
  // -----------------------------------------------------------------------
  const rejectPO = async () => {
    if (!remarks.trim()) {
      toast({ title: "Enter remarks before rejecting", status: "warning" });
      return;
    }
    if (!selectedPO) return;

    setIsRejecting(true);
    try {
      await purchaseOrderAPI.rejectPurchaseOrder(selectedPO.po_id, { remarks });
      toast({ title: "PO Rejected", status: "success" });
      setRejectModalOpen(false);
      setSelectedPO(null);
      setRemarks("");
      loadData();
    } catch (err) {
      toast({
        title: "Rejection failed",
        description: err.response?.data?.error || err.message,
        status: "error",
      });
    } finally {
      setIsRejecting(false);
    }
  };

  // -----------------------------------------------------------------------
  // Render
  // -----------------------------------------------------------------------
  return (
    <Box p={8} bg="#f6f9fc" minH="100vh">
      <Heading mb={6}>Purchase Order Approval</Heading>

      {/* Search */}
      <Card mb={4} borderRadius="xl" shadow="sm">
        <CardBody>
          <Input
            placeholder="Search PO No or PR No"
            width="300px"
            bg="white"
            value={searchText}
            onChange={(e) => {
              setSearchText(e.target.value);
              setPage(1);
            }}
          />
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
                            ? "No pending purchase orders"
                            : "No results match the search"}
                        </Td>
                      </Tr>
                    ) : (
                      paginated.map((p, idx) => (
                        <Tr key={p.po_id}>
                          <Td>{(page - 1) * PAGE_SIZE + idx + 1}</Td>
                          <Td fontWeight="600">{p.po_no}</Td>
                          <Td>{p.pr_no}</Td>
                          <Td>₹ {Number(p.total_amount || 0).toFixed(2)}</Td>
                          <Td>
                            <Badge colorScheme="yellow">{p.status}</Badge>
                          </Td>
                          <Td>
                            <Flex justify="center" gap={2}>
                              <Button
                                size="sm"
                                colorScheme="blue"
                                onClick={() => openView(p.po_id)}
                              >
                                View
                              </Button>

                              <Button
                                size="sm"
                                colorScheme="green"
                                onClick={() => {
                                  setSelectedPO(p);
                                  setApproveModalOpen(true);
                                }}
                              >
                                Approve
                              </Button>

                              <Button
                                size="sm"
                                colorScheme="red"
                                onClick={() => {
                                  setSelectedPO(p);
                                  setRemarks("");
                                  setRejectModalOpen(true);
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

              {/* Pagination */}
              <Flex justify="center" py={4} gap={4}>
                <Button size="sm" onClick={() => setPage(page - 1)} isDisabled={page === 1}>
                  Prev
                </Button>
                <Text>Page {page} of {totalPages}</Text>
                <Button size="sm" onClick={() => setPage(page + 1)} isDisabled={page === totalPages}>
                  Next
                </Button>
              </Flex>
            </>
          )}
        </CardBody>
      </Card>

      {/* ===================== VIEW MODAL ===================== */}
      <Modal isOpen={viewModalOpen} onClose={() => setViewModalOpen(false)} size="6xl" isCentered>
        <ModalOverlay />
        <ModalContent borderRadius="2xl" maxW="90vw">
          <ModalHeader>Purchase Order Details</ModalHeader>
          <ModalCloseButton />

          <ModalBody>
            {viewLoading || !viewPO ? (
              <Center py={12}><Spinner /></Center>
            ) : (
              <Stack spacing={6}>
                {/* HEADER */}
                <Card>
                  <CardBody>
                    <Flex justify="space-between" wrap="wrap" gap={6}>
                      <Stack>
                        <Text fontSize="sm" color="gray.500">PO Number</Text>
                        <Text fontWeight="700">{viewPO.po_no}</Text>

                        <Text fontSize="sm" color="gray.500">PR Number</Text>
                        <Text>{viewPO.pr_no}</Text>
                      </Stack>

                      <Stack>
                        <Text fontSize="sm" color="gray.500">Total Amount</Text>
                        <Text fontWeight="700">
                          ₹ {Number(viewPO.total_amount || 0).toFixed(2)}
                        </Text>

                        <Text fontSize="sm" color="gray.500">Status</Text>
                        <Badge colorScheme="yellow" px={2} py={1}>
                          {viewPO.status}
                        </Badge>
                      </Stack>
                    </Flex>
                  </CardBody>
                </Card>

                {/* ITEMS */}
                <Card>
                  <CardBody>
                    <Text fontWeight="700" mb={2}>Items</Text>

                    <Box maxH="350px" overflowY="auto" border="1px solid #f1f5f9" borderRadius="md">
                      <Table size="sm">
                        <Thead bg="#f1f5f9" position="sticky" top={0} zIndex={5} boxShadow="sm">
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
                            {/* <Th isNumeric>Total</Th> */}
                          </Tr>
                        </Thead>

                        <Tbody>
                          {viewPO.items?.map((it, i) => {
                            const specs =
                              it.specifications && typeof it.specifications === "object"
                                ? Object.values(it.specifications).filter(Boolean).join(" - ")
                                : it.specifications || "";
                            const fullName = specs ? `${it.item_name} (${specs})` : it.item_name;

                            return (
                              <Tr key={i}>
                                <Td>{i + 1}</Td>
                                <Td fontWeight="500">{fullName}</Td>
                                <Td>{it.vendor_name || "—"}</Td>
                                <Td>{it.uom_name || "—"}</Td>
                                <Td>{it.pack_size || "—"}</Td>
                                <Td isNumeric>{Number(it.qty || 0)}</Td>
                                <Td isNumeric>₹ {Number(it.rate || 0).toFixed(2)}</Td>
                                <Td isNumeric>{Number(it.discount || 0).toFixed(2)}%</Td>
                                <Td isNumeric>{Number(it.tax_percent || 0).toFixed(2)}%</Td>
                                {/* <Td isNumeric fontWeight="600">₹ {Number(it.total || 0).toFixed(2)}</Td> */}
                              </Tr>
                            );
                          })}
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

      {/* ===================== APPROVE MODAL ===================== */}
      <Modal
        isOpen={approveModalOpen}
        onClose={() => !isApproving && setApproveModalOpen(false)}
        isCentered
      >
        <ModalOverlay />
        <ModalContent borderRadius="xl">
          <ModalHeader>Approve Purchase Order</ModalHeader>
          <ModalCloseButton isDisabled={isApproving} />
          <ModalBody>
            <Text>
              Are you sure you want to approve PO <b>{selectedPO?.po_no}</b>?
            </Text>
          </ModalBody>
          <ModalFooter>
            <Button
              variant="outline"
              onClick={() => setApproveModalOpen(false)}
              isDisabled={isApproving}
            >
              Cancel
            </Button>
            <Button
              colorScheme="green"
              ml={3}
              onClick={approvePO}
              isLoading={isApproving}
              isDisabled={isApproving}
            >
              Approve
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ===================== REJECT MODAL ===================== */}
      <Modal
        isOpen={rejectModalOpen}
        onClose={() => {
          if (!isRejecting) {
            setRejectModalOpen(false);
            setRemarks("");
          }
        }}
        isCentered
      >
        <ModalOverlay />
        <ModalContent borderRadius="xl">
          <ModalHeader>Reject Purchase Order</ModalHeader>
          <ModalCloseButton isDisabled={isRejecting} />
          <ModalBody>
            <Text mb={2}>
              Rejecting PO <b>{selectedPO?.po_no}</b>. Enter remarks:
            </Text>
            <Textarea
              placeholder="Reason for rejection"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              isDisabled={isRejecting}
            />
          </ModalBody>
          <ModalFooter>
            <Button
              variant="outline"
              onClick={() => { setRejectModalOpen(false); setRemarks(""); }}
              isDisabled={isRejecting}
            >
              Cancel
            </Button>
            <Button
              colorScheme="red"
              ml={3}
              onClick={rejectPO}
              isLoading={isRejecting}
              isDisabled={isRejecting}
            >
              Reject
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default POApproval;
