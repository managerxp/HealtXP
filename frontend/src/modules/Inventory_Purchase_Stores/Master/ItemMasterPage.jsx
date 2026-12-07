import React, { useEffect, useState } from "react";
import {
    Box,
    Button,
    Flex,
    FormControl,
    FormLabel,
    Input,
    NumberInput,
    NumberInputField,
    Textarea,
    Table,
    Thead,
    Tbody,
    Tr,
    Th,
    Td,
    Heading,
    useToast,
    IconButton,
    Stack,
    HStack,
    Text,
    Card,
    CardBody,
    Badge,
    Switch,
    Divider,
    Spinner,
    Center,
} from "@chakra-ui/react";

import ReactSelect from "react-select"; // react-select
import { AddIcon, EditIcon, DeleteIcon } from "@chakra-ui/icons";

import {
    itemMasterAPI,
    CategoryMasterAPI as categoryMasterAPI,
    UOMMasterAPI as uomMasterAPI,
    storeMasterAPI,
} from "../../../utils/api.js"; // adjust path if needed

const PAGE_SIZE = 10;

const ItemMasterPage = () => {
    const toast = useToast();

    const [items, setItems] = useState([]);
    const [categories, setCategories] = useState([]);
    const [uoms, setUoms] = useState([]);
    const [stores, setStores] = useState([]);

    const [editId, setEditId] = useState(null);
    const [itemCode, setItemCode] = useState("");
    const [itemName, setItemName] = useState("");
    const [categoryId, setCategoryId] = useState("");
    const [uomId, setUomId] = useState("");
    const [defaultStoreId, setDefaultStoreId] = useState("");
    const [minQty, setMinQty] = useState("");
    const [maxQty, setMaxQty] = useState("");
    const [reorderLevel, setReorderLevel] = useState("");
    const [expiryApplicable, setExpiryApplicable] = useState(false);
    const [batchApplicable, setBatchApplicable] = useState(false);
    const [location, setLocation] = useState("");
    const [description, setDescription] = useState("");
    const [isActive, setIsActive] = useState(true);

    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(false);
    const [mastersLoading, setMastersLoading] = useState(false);

    // Fetch masters
    const fetchMasters = async () => {
        setMastersLoading(true);
        try {
            const [catRes, uomRes, storeRes] = await Promise.allSettled([
                categoryMasterAPI.getAllStockCategories(),
                uomMasterAPI.getAllUOM(),
                storeMasterAPI.getAllStores(),
            ]);

            setCategories(catRes.status === "fulfilled" ? catRes.value.data || [] : []);
            setUoms(uomRes.status === "fulfilled" ? uomRes.value.data || [] : []);
            setStores(storeRes.status === "fulfilled" ? storeRes.value.data || [] : []);
        } catch (err) {
            console.error("Error loading masters:", err);
            toast({ title: "Error loading masters", status: "error", position: "top-right" });
            setCategories([]);
            setUoms([]);
            setStores([]);
        } finally {
            setMastersLoading(false);
        }
    };

    // Fetch items
    const fetchItems = async () => {
        setLoading(true);
        try {
            const res = await itemMasterAPI.getAllItems();
            setItems(res.data || []);
        } catch (err) {
            console.error("Error loading items:", err);
            toast({ title: "Failed to load items", status: "error", position: "top-right" });
            setItems([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchMasters();
        fetchItems();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Filtering / pagination calculations (safe)
    const q = (search || "").trim().toLowerCase();
    const filtered = items.filter((it) => {
        if (!q) return true;
        const code = (it.item_code ?? "").toLowerCase();
        const name = (it.item_name ?? "").toLowerCase();
        const cat = (it.category_name ?? "").toLowerCase();
        return code.includes(q) || name.includes(q) || cat.includes(q);
    });

    const totalPages = filtered.length === 0 ? 0 : Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));

    // Ensure page stays valid when filtered changes
    useEffect(() => {
        if (filtered.length === 0) {
            setPage(1);
        } else if (page > totalPages) {
            setPage(totalPages);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [filtered.length, totalPages]);

    // Reset to page 1 when search or items changed
    useEffect(() => {
        setPage(1);
    }, [search, items]);

    const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

    // Helpers
    const showWarn = (msg) => toast({ title: msg, status: "warning", position: "top-right" });

    const clearForm = () => {
        setEditId(null);
        setItemCode("");
        setItemName("");
        setCategoryId("");
        setUomId("");
        setDefaultStoreId("");
        setMinQty("");
        setMaxQty("");
        setReorderLevel("");
        setExpiryApplicable(false);
        setBatchApplicable(false);
        setLocation("");
        setDescription("");
        setIsActive(true);
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const openEdit = (it) => {
        setEditId(it.item_id);
        setItemCode(it.item_code ?? "");
        setItemName(it.item_name ?? "");
        setCategoryId(it.category_id ?? "");
        setUomId(it.uom_id ?? "");
        setDefaultStoreId(it.default_store_id ?? "");
        setMinQty(it.min_qty != null ? String(it.min_qty) : "");
        setMaxQty(it.max_qty != null ? String(it.max_qty) : "");
        setReorderLevel(it.reorder_level != null ? String(it.reorder_level) : "");
        setExpiryApplicable(Boolean(it.expiry_applicable));
        setBatchApplicable(Boolean(it.batch_applicable));
        setLocation(it.location || "");
        setDescription(it.description || "");
        setIsActive(it.is_active ?? true);
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const validateForm = () => {
        if (!itemCode.trim()) return showWarn("Item Code required");
        if (!itemName.trim()) return showWarn("Item Name required");
        if (!categoryId) return showWarn("Category required");
        if (!uomId) return showWarn("UOM required");
        if (!defaultStoreId) return showWarn("Default Store required");
        if (minQty && isNaN(Number(minQty))) return showWarn("Min Qty must be a number");
        if (maxQty && isNaN(Number(maxQty))) return showWarn("Max Qty must be a number");
        if (reorderLevel && isNaN(Number(reorderLevel))) return showWarn("Reorder Level must be a number");
        return true;
    };

    const handleSave = async () => {
        if (!validateForm()) return;

        const payload = {
            item_code: itemCode.trim(),
            item_name: itemName.trim(),
            category_id: categoryId,
            uom_id: uomId,
            default_store_id: defaultStoreId,
            min_qty: minQty === "" ? 0 : Number(minQty),
            max_qty: maxQty === "" ? 0 : Number(maxQty),
            reorder_level: reorderLevel === "" ? 0 : Number(reorderLevel),
            expiry_applicable: expiryApplicable,
            batch_applicable: batchApplicable,
            location: location.trim() || null,
            description: description.trim() || null,
            is_active: isActive,
        };

        try {
            if (editId) {
                const res = await itemMasterAPI.updateItem(editId, payload);
                if (res.status === 200) {
                    toast({ title: "Item updated", status: "success", position: "top-right" });
                    await fetchItems();
                    clearForm();
                } else {
                    throw new Error(res.data?.message || "Update failed");
                }
            } else {
                const res = await itemMasterAPI.createItem(payload);
                if (res.status === 201 || res.status === 200) {
                    toast({ title: "Item added", status: "success", position: "top-right" });
                    await fetchItems();
                    clearForm();
                } else {
                    throw new Error(res.data?.message || "Add failed");
                }
            }
        } catch (err) {
            console.error("Save error:", err);
            toast({ title: "Save failed", description: err.response?.data?.message || err.message || "Please try again", status: "error", position: "top-right" });
        }
    };
    const confirmDeleteToast = (onConfirm) => {
        toast({
            position: "top",
            duration: 7000,
            isClosable: true,
            render: ({ onClose }) => (
                <Box
                    bg="white"
                    p={6}
                    rounded="2xl"
                    shadow="2xl"
                    border="1px solid #e2e8f0"
                    width="320px"
                    m="auto"
                    mt="25vh"
                    textAlign="center"
                    backdropFilter="blur(10px)"
                >
                    <Box
                        bg="red.100"
                        w="60px"
                        h="60px"
                        display="flex"
                        alignItems="center"
                        justifyContent="center"
                        borderRadius="full"
                        mx="auto"
                        mb={4}
                    >
                        <DeleteIcon color="red.500" boxSize={6} />
                    </Box>

                    <Text fontSize="lg" fontWeight="600" mb={2}>
                        Delete Item?
                    </Text>

                    <Text fontSize="sm" color="gray.600" mb={6}>
                        Are you sure you want to delete this item? This action cannot be undone.
                    </Text>

                    <Flex justify="center" gap={4}>
                        <Button
                            size="sm"
                            variant="outline"
                            borderRadius="full"
                            px={5}
                            onClick={onClose}
                        >
                            Cancel
                        </Button>

                        <Button
                            size="sm"
                            colorScheme="red"
                            px={5}
                            borderRadius="full"
                            onClick={() => {
                                onConfirm();
                                onClose();
                            }}
                        >
                            Delete
                        </Button>
                    </Flex>
                </Box>
            ),
        });
    };


    const handleDelete = (id) => {
        confirmDeleteToast(async () => {
            try {
                const res = await itemMasterAPI.deleteItem(id);
                if (res.status === 200) {
                    toast({
                        title: "Item deleted",
                        status: "success",
                        position: "top-right",
                    });
                    fetchItems();
                }
            } catch (err) {
                toast({
                    title: "Delete failed",
                    status: "error",
                    description: err.message,
                    position: "top-right",
                });
            }
        });
    };



    const goToPage = (p) => {
        if (filtered.length === 0) {
            setPage(1);
            return;
        }
        if (p < 1) return;
        if (p > totalPages) return;
        setPage(p);
    };

    return (
        <Box p={8} bg="#f6f9fc" minH="100vh">
            <Flex justify="space-between" mb={6}>
                <Heading fontSize="2xl">Item Master</Heading>
                <Button leftIcon={<AddIcon />} colorScheme="blue" onClick={clearForm}>Add New Item</Button>
            </Flex>

            {/* FORM */}
            <Card mb={6} borderRadius="lg">
                <CardBody>
                    <Stack spacing={6}>
                        <Text fontSize="lg" fontWeight="600">Basic Details</Text>

                        <Flex gap={6} direction={{ base: "column", md: "row" }}>
                            <FormControl flex={0.4} isRequired>
                                <FormLabel>Item Code</FormLabel>
                                <Input value={itemCode} onChange={(e) => setItemCode(e.target.value)} placeholder="Enter item code (manual)" />
                            </FormControl>

                            <FormControl flex={1} isRequired>
                                <FormLabel>Item Name</FormLabel>
                                <Input value={itemName} onChange={(e) => setItemName(e.target.value)} placeholder="Item name" />
                            </FormControl>

                            <FormControl flex={0.8} isRequired>
                                <FormLabel>Category</FormLabel>
                                <ReactSelect
                                    options={categories.map((c) => ({ value: c.category_id, label: c.category_name }))}
                                    value={categoryId ? { value: categoryId, label: categories.find(c => c.category_id === categoryId)?.category_name } : null}
                                    onChange={(opt) => setCategoryId(opt ? opt.value : "")}
                                    isSearchable
                                    placeholder="Search category..."
                                />
                            </FormControl>
                        </Flex>

                        <Flex gap={6} direction={{ base: "column", md: "row" }}>
                            <FormControl flex={0.8} isRequired>
                                <FormLabel>UOM</FormLabel>
                                <ReactSelect
                                    options={uoms.map((u) => ({ value: u.uom_id, label: u.uom_name }))}
                                    value={uomId ? { value: uomId, label: uoms.find(u => u.uom_id === uomId)?.uom_name } : null}
                                    onChange={(opt) => setUomId(opt ? opt.value : "")}
                                    isSearchable
                                    placeholder="Search UOM..."
                                />
                            </FormControl>

                            <FormControl flex={1} isRequired>
                                <FormLabel>Default Store</FormLabel>
                                <ReactSelect
                                    options={stores.map((s) => ({ value: s.store_id, label: s.store_name }))}
                                    value={defaultStoreId ? { value: defaultStoreId, label: stores.find(s => s.store_id === defaultStoreId)?.store_name } : null}
                                    onChange={(opt) => setDefaultStoreId(opt ? opt.value : "")}
                                    isSearchable
                                    placeholder="Search store..."
                                />
                            </FormControl>

                            <FormControl flex={0.6}>
                                <FormLabel>Location</FormLabel>
                                <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="e.g., Rack A1" />
                            </FormControl>
                        </Flex>

                        <Divider />

                        <Text fontSize="lg" fontWeight="600">Stock Settings</Text>

                        <Flex gap={6} direction={{ base: "column", md: "row" }}>
                            <FormControl flex={0.6}>
                                <FormLabel>Min Qty</FormLabel>
                                <NumberInput value={minQty} onChange={(v) => setMinQty(v)} min={0}>
                                    <NumberInputField placeholder="Minimum quantity" />
                                </NumberInput>
                            </FormControl>

                            <FormControl flex={0.6}>
                                <FormLabel>Max Qty</FormLabel>
                                <NumberInput value={maxQty} onChange={(v) => setMaxQty(v)} min={0}>
                                    <NumberInputField placeholder="Maximum quantity" />
                                </NumberInput>
                            </FormControl>

                            <FormControl flex={0.6}>
                                <FormLabel>Reorder Level</FormLabel>
                                <NumberInput value={reorderLevel} onChange={(v) => setReorderLevel(v)} min={0}>
                                    <NumberInputField placeholder="Reorder level" />
                                </NumberInput>
                            </FormControl>
                        </Flex>

                        <Divider />

                        <Text fontSize="lg" fontWeight="600">Flags & Description</Text>

                        <Flex gap={6} align="center" direction={{ base: "column", md: "row" }}>
                            <FormControl display="flex" alignItems="center" flex={0.6}>
                                <FormLabel mb="0" mr={4}>Expiry Applicable</FormLabel>
                                <Switch isChecked={expiryApplicable} onChange={(e) => setExpiryApplicable(e.target.checked)} />
                            </FormControl>

                            <FormControl display="flex" alignItems="center" flex={0.6}>
                                <FormLabel mb="0" mr={4}>Batch Applicable</FormLabel>
                                <Switch isChecked={batchApplicable} onChange={(e) => setBatchApplicable(e.target.checked)} />
                            </FormControl>

                            <FormControl display="flex" alignItems="center" flex={0.6}>
                                <FormLabel mb="0" mr={4}>Active</FormLabel>
                                <Switch isChecked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
                            </FormControl>
                        </Flex>

                        <FormControl>
                            <FormLabel>Description</FormLabel>
                            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional description" rows={3} />
                        </FormControl>

                        <HStack spacing={4} justify="flex-end">
                            <Button variant="outline" onClick={clearForm}>Clear</Button>
                            <Button colorScheme="blue" onClick={handleSave}>{editId ? "Update Item" : "Save Item"}</Button>
                        </HStack>
                    </Stack>
                </CardBody>
            </Card>

            {/* SEARCH + TOTAL */}
            <Flex justify="space-between" align="center" mb={4}>
                <InputSearch placeholder="Search..." value={search} onChange={setSearch} />
                <Text color="gray.600" fontWeight="500">Total: {items.length}</Text>
            </Flex>

            {/* TABLE CARD */}
            <Card borderRadius="2xl" shadow="sm" bg="white">
                <CardBody p={0}>

                    {/* 📌 SCROLLABLE AREA */}
                    <Box maxH="400px" overflowY="auto">
                        <Table variant="simple" size="md">
                            <Thead bg="#eef2f7" position="sticky" top="0" zIndex="1">
                                <Tr>
                                    <Th>#</Th>
                                    <Th>Code</Th>
                                    <Th>Name</Th>
                                    <Th>Category</Th>
                                    <Th>UOM</Th>
                                    <Th>Store</Th>
                                    <Th>Min/Max</Th>
                                    <Th>Expiry</Th>
                                    <Th>Batch</Th>
                                    <Th textAlign="center">Actions</Th>
                                </Tr>
                            </Thead>

                            <Tbody>
                                {paginated.length === 0 ? (
                                    <Tr>
                                        <Td colSpan={10} py={8} textAlign="center" color="gray.500">
                                            No items found
                                        </Td>
                                    </Tr>
                                ) : (
                                    paginated.map((it, idx) => (
                                        <Tr key={it.item_id} _hover={{ bg: "#f8fafc" }}>
                                            <Td>{(page - 1) * PAGE_SIZE + idx + 1}</Td>
                                            <Td fontWeight="600">{it.item_code}</Td>
                                            <Td>{it.item_name}</Td>

                                            <Td>
                                                <Badge colorScheme="purple">{it.category_name}</Badge>
                                            </Td>

                                            <Td>
                                                <Badge colorScheme="linkedin">{it.uom_name}</Badge>
                                            </Td>

                                            <Td>
                                                <Badge colorScheme="yellow">{it.store_name}</Badge>
                                            </Td>

                                            <Td>{it.min_qty} / {it.max_qty}</Td>

                                            <Td>
                                                <Badge colorScheme={it.expiry_applicable ? "green" : "red"}>
                                                    {it.expiry_applicable ? "Yes" : "No"}
                                                </Badge>
                                            </Td>

                                            <Td>
                                                <Badge colorScheme={it.batch_applicable ? "green" : "red"}>
                                                    {it.batch_applicable ? "Yes" : "No"}
                                                </Badge>
                                            </Td>

                                            <Td textAlign="center" width="140px">
                                                <HStack justify="center" spacing={3}>
                                                    <IconButton
                                                        icon={<EditIcon />}
                                                        size="sm"
                                                        variant="ghost"
                                                        colorScheme="yellow"
                                                        aria-label="Edit"
                                                        onClick={() => openEdit(it)}
                                                    />
                                                    <IconButton
                                                        icon={<DeleteIcon />}
                                                        size="sm"
                                                        variant="ghost"
                                                        colorScheme="red"
                                                        aria-label="Delete"
                                                        onClick={() => handleDelete(it.item_id)}
                                                    />
                                                </HStack>
                                            </Td>
                                        </Tr>
                                    ))
                                )}
                            </Tbody>
                        </Table>
                    </Box>

                </CardBody>
            </Card>



            {/* PAGINATION */}
            <Flex justify="center" gap={4} mt={6}>
                <Button size="sm" borderRadius="full" isDisabled={page <= 1 || filtered.length === 0} onClick={() => goToPage(page - 1)}>Prev</Button>

                <Text fontWeight="600">
                    {filtered.length === 0 ? "Page 0 of 0" : `Page ${page} of ${totalPages}`}
                </Text>

                <Button size="sm" borderRadius="full" isDisabled={page >= totalPages || filtered.length === 0} onClick={() => goToPage(page + 1)}>Next</Button>
            </Flex>

        </Box>
    );
};

function InputSearch({ value, onChange, placeholder }) {
    return (
        <Input
            width="360px"
            bg="white"
            borderRadius="lg"
            placeholder={placeholder}
            value={value}
            onChange={(e) => onChange(e.target.value)}
        />
    );
}

export default ItemMasterPage;
