import React, { useState, useEffect, useRef } from "react";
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
    AlertDialog,
    AlertDialogOverlay,
    AlertDialogContent,
    AlertDialogHeader,
    AlertDialogBody,
    AlertDialogFooter,
} from "@chakra-ui/react";
import {
    AddIcon,
    ViewIcon,
    DownloadIcon,
    DeleteIcon,
    EditIcon,
} from "@chakra-ui/icons";
import Select from "react-select";
import { documentsMasterAPI } from "../../utils/api";
import { useAuth } from "../../context/AuthContext";

const DocumentsMaster = () => {
    const toast = useToast();
    const { user } = useAuth();

    const [documents, setDocuments] = useState([]);
    const [loading, setLoading] = useState(false);

    // Upload modal
    const [uploadModal, setUploadModal] = useState(false);
    const [formValues, setFormValues] = useState({ document_name: "" });
    const [file, setFile] = useState(null);
    const [uploading, setUploading] = useState(false);

    // Edit modal
    const [editModal, setEditModal] = useState(false);
    const [editDoc, setEditDoc] = useState(null);
    const [editFile, setEditFile] = useState(null);
    const [editing, setEditing] = useState(false);

    // Filters
    const [searchTerm, setSearchTerm] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");

    // Pagination
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    // Delete dialog
    const cancelRef = useRef();
    const fileInputRef = useRef();
    const editFileInputRef = useRef();
    const [isDeleteOpen, setIsDeleteOpen] = useState(false);
    const [docToDelete, setDocToDelete] = useState(null);

    // Object URL state for PDF previews (avoids memory leaks)
    const [previewUrl, setPreviewUrl] = useState(null);
    const [editPreviewUrl, setEditPreviewUrl] = useState(null);

    const statusOptions = [
        { value: "all", label: "All" },
        { value: "active", label: "Active" },
        { value: "inactive", label: "Inactive" },
    ];

    // ---------- Fetch Documents ----------
    const fetchDocuments = async () => {
        setLoading(true);
        try {
            const data = await documentsMasterAPI.getAllDocumentsMaster();
            setDocuments(data.data || []);
        } catch (err) {
            console.error("Load error:", err);
            toast({ title: "Failed to load documents", status: "error" });
            setDocuments([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDocuments();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Reset to page 1 on filter change
    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, statusFilter]);

    // Object URL lifecycle — create once per file, revoke on change/unmount
    useEffect(() => {
        if (!file) { setPreviewUrl(null); return; }
        const url = URL.createObjectURL(file);
        setPreviewUrl(url);
        return () => URL.revokeObjectURL(url);
    }, [file]);

    useEffect(() => {
        if (!editFile) { setEditPreviewUrl(null); return; }
        const url = URL.createObjectURL(editFile);
        setEditPreviewUrl(url);
        return () => URL.revokeObjectURL(url);
    }, [editFile]);

    // ---------- Filter + Pagination ----------
    const filteredDocs = documents.filter((doc) => {
        const matchName = doc.document_name
            ?.toLowerCase()
            .includes(searchTerm.toLowerCase());

        const matchStatus =
            statusFilter === "all" ||
            (statusFilter === "active" && doc.is_active) ||
            (statusFilter === "inactive" && !doc.is_active);

        return matchName && matchStatus;
    });

    const totalItems = filteredDocs.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
    const startIndex = (currentPage - 1) * itemsPerPage;
    const paginatedDocs = filteredDocs.slice(
        startIndex,
        startIndex + itemsPerPage
    );

    const handlePageChange = (direction) => {
        if (direction === "prev" && currentPage > 1) {
            setCurrentPage((p) => p - 1);
        }
        if (direction === "next" && currentPage < totalPages) {
            setCurrentPage((p) => p + 1);
        }
    };

    // ---------- Upload New Document ----------
    const handleUpload = async () => {
        if (!file || !formValues.document_name.trim()) {
            return toast({
                title: "Name & file required",
                status: "warning",
            });
        }

        if (!file.name.toLowerCase().endsWith(".pdf")) {
            setFile(null);
            return toast({
                title: "Only PDF files are allowed",
                status: "error",
            });
        }

        if (file.size > 10 * 1024 * 1024) {
            setFile(null);
            return toast({
                title: "Max file size is 10MB",
                status: "warning",
            });
        }

        setUploading(true);

        const formData = new FormData();
        formData.append("document_name", formValues.document_name);
        if (user?.id) formData.append("uploaded_by", user.id);
        formData.append("file", file);

        try {
            const data = await documentsMasterAPI.uploadDocument(formData);

            if (data.success) {
                toast({ title: "Uploaded successfully!", status: "success" });
                setUploadModal(false);
                setFile(null);
                if (fileInputRef.current) fileInputRef.current.value = "";
                setFormValues({ document_name: "" });
                fetchDocuments();
            } else {
                throw new Error(data.message || "Upload failed");
            }
        } catch (err) {
            console.error("Upload error:", err);
            toast({
                title: "Upload failed",
                description: err.message,
                status: "error",
            });
        } finally {
            setUploading(false);
        }
    };

    // ---------- Open / Close Upload Modal ----------
    const openUploadModal = () => {
        setFormValues({ document_name: "" });
        setFile(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
        setUploadModal(true);
    };

    const closeUploadModal = () => {
        setUploadModal(false);
        setFile(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    // ---------- Toggle Status ----------
    const toggleStatus = async (doc) => {
        try {
            await documentsMasterAPI.updateStatus(doc.document_id, !doc.is_active);
            toast({
                title: "Status updated",
                status: "success",
            });
            fetchDocuments();
        } catch (err) {
            console.error("Status update error:", err);
            toast({
                title: "Failed to update status",
                status: "error",
            });
        }
    };

    // ---------- Delete ----------
    const openDelete = (doc) => {
        setDocToDelete(doc);
        setIsDeleteOpen(true);
    };

    const closeDelete = () => {
        setIsDeleteOpen(false);
        setDocToDelete(null);
    };

    const confirmDelete = async () => {
        if (!docToDelete) return;
        try {
            await documentsMasterAPI.deleteDocument(docToDelete.document_id);
            toast({ title: "Deleted successfully", status: "success" });
            closeDelete();
            fetchDocuments();
        } catch (err) {
            console.error("Delete error:", err);
            toast({ title: "Delete failed", status: "error" });
        }
    };

    // ---------- Edit ----------
    const openEdit = (doc) => {
        setEditDoc({ ...doc });
        setEditFile(null);
        setEditModal(true);
    };

    const closeEdit = () => {
        setEditModal(false);
        setEditDoc(null);
        setEditFile(null);
        if (editFileInputRef.current) editFileInputRef.current.value = "";
    };

    const handleEditSubmit = async () => {
        if (!editDoc?.document_name.trim()) {
            return toast({
                title: "Document name is required",
                status: "warning",
            });
        }

        // If user picked a file, validate it
        if (editFile) {
            if (!editFile.name.toLowerCase().endsWith(".pdf")) {
                setEditFile(null);
                return toast({
                    title: "Only PDF files are allowed",
                    status: "error",
                });
            }

            if (editFile.size > 10 * 1024 * 1024) {
                setEditFile(null);
                return toast({
                    title: "Max file size is 10MB",
                    status: "warning",
                });
            }
        }

        setEditing(true);

        const formData = new FormData();
        formData.append("document_name", editDoc.document_name);
        if (user?.id) formData.append("updated_by", user.id);
        if (editFile) {
            formData.append("file", editFile);
        }

        try {
            const data = await documentsMasterAPI.updateDocument(
                editDoc.document_id,
                formData
            );

            if (data.success) {
                toast({ title: "Updated successfully", status: "success" });
                closeEdit();
                fetchDocuments();
            } else {
                throw new Error(data.message || "Update failed");
            }
        } catch (err) {
            console.error("Update error:", err);
            toast({
                title: "Update failed",
                description: err.message,
                status: "error",
            });
        } finally {
            setEditing(false);
        }
    };

    // ---------- Download ----------
    const handleDownload = (doc) => {
        const a = document.createElement("a");
        a.href = doc.file_path;
        a.download = doc.document_name || "document.pdf";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    };

    return (
        <Box bg="white" minH="100vh" py={8}>
            <Container maxW="container.xl">
                {/* Header */}
                <Card shadow="md" mb={4}>
                    <CardHeader>
                        <Flex justify="space-between" align="center">
                            <Heading size="lg" color="gray.700">
                                Document Master
                            </Heading>
                            <Button
                                leftIcon={<AddIcon />}
                                colorScheme="blue"
                                size="lg"
                                onClick={openUploadModal}
                            >
                                Upload Document
                            </Button>
                        </Flex>
                    </CardHeader>
                </Card>

                {/* Filters */}
                <Card shadow="sm" mb={6}>
                    <CardBody>
                        <Flex gap={4} wrap="wrap" align="center">
                            {/* Search */}
                            <Input
                                maxW="300px"
                                placeholder="Search by document name..."
                                size="lg"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />

                            {/* Status filter */}
                            <Select
                                options={statusOptions}
                                value={statusOptions.find((o) => o.value === statusFilter)}
                                onChange={(o) => setStatusFilter(o.value)}
                                menuPortalTarget={typeof document !== "undefined" ? document.body : null}
                                styles={{
                                    menuPortal: (base) => ({ ...base, zIndex: 9999 }),
                                    control: (base) => ({
                                        ...base,
                                        minWidth: 200,
                                    }),
                                }}
                                placeholder="Select Status"
                            />
                        </Flex>
                    </CardBody>
                </Card>

                {/* Documents Table */}
                <Card shadow="md">
                    <CardBody>
                        {loading ? (
                            <Flex justify="center" py={8}>
                                <Spinner size="xl" />
                            </Flex>
                        ) : paginatedDocs.length === 0 ? (
                            <Flex justify="center" py={10}>
                                <Text fontSize="lg" color="gray.500">
                                    No documents found
                                </Text>
                            </Flex>
                        ) : (
                            <>
                                <Table variant="simple" fontSize="md">
                                    <Thead bg="gray.50">
                                        <Tr>
                                            <Th>#</Th>
                                            <Th>Document Name</Th>
                                            <Th>Uploaded On</Th>
                                            <Th>Status</Th>
                                            <Th textAlign="center">Actions</Th>
                                        </Tr>
                                    </Thead>
                                    <Tbody>
                                        {paginatedDocs.map((doc, idx) => (
                                            <Tr key={doc.document_id} _hover={{ bg: "gray.50" }}>
                                                <Td>{startIndex + idx + 1}</Td>
                                                <Td>{doc.document_name}</Td>
                                                <Td>
                                                    {doc.uploaded_at
                                                        ? new Date(doc.uploaded_at).toLocaleString()
                                                        : "-"}
                                                </Td>
                                                <Td>
                                                    <Badge
                                                        colorScheme={doc.is_active ? "green" : "red"}
                                                        px={3}
                                                        py={1}
                                                        borderRadius="md"
                                                    >
                                                        {doc.is_active ? "Active" : "Inactive"}
                                                    </Badge>
                                                </Td>
                                                <Td>
                                                    <HStack justify="center" spacing={2}>
                                                        <Tooltip label="View Document">
                                                            <IconButton
                                                                icon={<ViewIcon />}
                                                                size="sm"
                                                                variant="ghost"
                                                                colorScheme="blue"
                                                                onClick={() =>
                                                                    window.open(doc.file_path, "_blank")
                                                                }
                                                                aria-label="View"
                                                            />
                                                        </Tooltip>

                                                        <Tooltip label="Download">
                                                            <IconButton
                                                                icon={<DownloadIcon />}
                                                                size="sm"
                                                                variant="ghost"
                                                                colorScheme="green"
                                                                onClick={() => handleDownload(doc)}
                                                                aria-label="Download"
                                                            />
                                                        </Tooltip>

                                                        <Tooltip label="Edit">
                                                            <IconButton
                                                                icon={<EditIcon />}
                                                                size="sm"
                                                                variant="ghost"
                                                                colorScheme="yellow"
                                                                onClick={() => openEdit(doc)}
                                                                aria-label="Edit"
                                                            />
                                                        </Tooltip>

                                                        <Tooltip label="Toggle Active Status">
                                                            <Switch
                                                                size="md"
                                                                isChecked={doc.is_active}
                                                                colorScheme="blue"
                                                                onChange={() => toggleStatus(doc)}
                                                            />
                                                        </Tooltip>

                                                        <Tooltip label="Delete">
                                                            <IconButton
                                                                icon={<DeleteIcon />}
                                                                size="sm"
                                                                variant="ghost"
                                                                colorScheme="red"
                                                                onClick={() => openDelete(doc)}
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
                                    <Text color="gray.600" fontSize="sm">
                                        Showing{" "}
                                        {totalItems === 0
                                            ? 0
                                            : `${startIndex + 1}–${Math.min(
                                                startIndex + itemsPerPage,
                                                totalItems
                                            )}`}{" "}
                                        of {totalItems} documents
                                    </Text>
                                    <HStack spacing={2}>
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() => handlePageChange("prev")}
                                            isDisabled={currentPage === 1}
                                        >
                                            Previous
                                        </Button>
                                        <Text fontSize="sm" color="gray.600">
                                            Page {currentPage} of {totalPages}
                                        </Text>
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() => handlePageChange("next")}
                                            isDisabled={currentPage === totalPages}
                                        >
                                            Next
                                        </Button>
                                    </HStack>
                                </Flex>
                            </>
                        )}
                    </CardBody>
                </Card>

                {/* Upload Modal */}
                <Modal isOpen={uploadModal} onClose={closeUploadModal} size="4xl">
                    <ModalOverlay />
                    <ModalContent>
                        <ModalHeader>Upload Document</ModalHeader>
                        <ModalCloseButton />
                        <ModalBody>
                            <Text fontWeight="medium" mb={2}>
                                Document Name *
                            </Text>
                            <Input
                                size="lg"
                                placeholder="Enter document title"
                                value={formValues.document_name}
                                onChange={(e) =>
                                    setFormValues({
                                        ...formValues,
                                        document_name: e.target.value,
                                    })
                                }
                                mb={4}
                            />

                            <Box
                                border="2px dashed gray"
                                p={5}
                                textAlign="center"
                                cursor="pointer"
                                borderRadius="md"
                                _hover={{ bg: "gray.50" }}
                                onClick={() => fileInputRef.current?.click()}
                            >
                                <Input
                                    type="file"
                                    hidden
                                    ref={fileInputRef}
                                    accept="application/pdf"
                                    onChange={(e) => setFile(e.target.files[0])}
                                />
                                {file ? `📄 ${file.name}` : "Click to Upload PDF (≤10MB)"}
                            </Box>

                            {previewUrl && (
                                <Box mt={4} border="1px solid #ddd">
                                    <embed
                                        src={previewUrl}
                                        width="100%"
                                        height="350px"
                                        type="application/pdf"
                                    />
                                </Box>
                            )}
                        </ModalBody>
                        <ModalFooter>
                            <Button mr={3} onClick={closeUploadModal}>
                                Cancel
                            </Button>
                            <Button
                                colorScheme="blue"
                                onClick={handleUpload}
                                isLoading={uploading}
                                isDisabled={uploading}
                            >
                                Upload
                            </Button>
                        </ModalFooter>
                    </ModalContent>
                </Modal>

                {/* Edit Modal */}
                <Modal isOpen={editModal} onClose={closeEdit} size="4xl">
                    <ModalOverlay />
                    <ModalContent>
                        <ModalHeader>Edit Document</ModalHeader>
                        <ModalCloseButton />
                        <ModalBody pb={6}>
                            <Text fontWeight="medium" mb={2}>
                                Document Name *
                            </Text>
                            <Input
                                size="lg"
                                placeholder="Enter document title"
                                value={editDoc?.document_name || ""}
                                onChange={(e) =>
                                    setEditDoc({
                                        ...editDoc,
                                        document_name: e.target.value,
                                    })
                                }
                                mb={4}
                            />
                            <Text fontWeight="medium" mb={2}>
                                Replace File (optional)
                            </Text>
                            <Box
                                border="2px dashed gray"
                                p={5}
                                textAlign="center"
                                cursor="pointer"
                                borderRadius="md"
                                _hover={{ bg: "gray.50" }}
                                onClick={() => editFileInputRef.current?.click()}
                            >
                                <Input
                                    type="file"
                                    hidden
                                    ref={editFileInputRef}
                                    accept="application/pdf"
                                    onChange={(e) => setEditFile(e.target.files[0])}
                                />
                                {editFile ? `📄 ${editFile.name}` : "Click to replace PDF (optional, ≤10MB)"}
                            </Box>

                            {/* Preview Updated or Existing PDF */}
                            {editPreviewUrl ? (
                                <Box mt={4} border="1px solid #ddd">
                                    <embed
                                        src={editPreviewUrl}
                                        width="100%"
                                        height="350px"
                                        type="application/pdf"
                                    />
                                </Box>
                            ) : (
                                editDoc?.file_path && (
                                    <Box mt={4} border="1px solid #ddd">
                                        <embed
                                            src={editDoc.file_path}
                                            width="100%"
                                            height="350px"
                                            type="application/pdf"
                                        />
                                    </Box>
                                )
                            )}

                        </ModalBody>
                        <ModalFooter>
                            <Button mr={3} onClick={closeEdit}>
                                Cancel
                            </Button>
                            <Button
                                colorScheme="blue"
                                onClick={handleEditSubmit}
                                isLoading={editing}
                                isDisabled={editing}
                            >
                                Update
                            </Button>
                        </ModalFooter>
                    </ModalContent>
                </Modal>


                {/* Delete Confirmation */}
                <AlertDialog
                    isOpen={isDeleteOpen}
                    leastDestructiveRef={cancelRef}
                    onClose={closeDelete}
                >
                    <AlertDialogOverlay>
                        <AlertDialogContent>
                            <AlertDialogHeader fontSize="lg" fontWeight="bold">
                                Delete Document
                            </AlertDialogHeader>
                            <AlertDialogBody>
                                Are you sure you want to delete{" "}
                                <b>{docToDelete?.document_name}</b>? This action cannot be undone.
                            </AlertDialogBody>
                            <AlertDialogFooter>
                                <Button ref={cancelRef} onClick={closeDelete}>
                                    Cancel
                                </Button>
                                <Button colorScheme="red" onClick={confirmDelete} ml={3}>
                                    Delete
                                </Button>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialogOverlay>
                </AlertDialog>
            </Container>
        </Box>
    );
};

export default DocumentsMaster;
