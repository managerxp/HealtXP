// CreateIndent.jsx
import React, { useEffect, useState, useRef } from "react";
import {
    Box,
    Button,
    Flex,
    Heading,
    Table,
    Thead,
    Tbody,
    Tr,
    Th,
    Td,
    Input,
    useToast,
    IconButton,
    Text,
    Spinner,
    Center,
    Card,
    CardBody,
    Grid,
    Badge,
    HStack,
    VStack,
    Alert,
    AlertIcon,
    Tooltip,
    Select as ChakraSelect,
} from "@chakra-ui/react";

import { FaPlus, FaTrash, FaWarehouse, FaExclamationTriangle, FaCheckCircle } from "react-icons/fa";
import ReactSelect from "react-select";

import {
    masterDataAPI,
    itemMasterAPI,
    UOMMasterAPI as uomAPI,
    indentAPI,
    stockAPI,
    storeMasterAPI,
} from "../../../utils/api";

import { useAuth } from "../../../context/AuthContext";

const CreateIndent = () => {
    const toast = useToast();
    const { user } = useAuth();
    const isMounted = useRef(true);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [checkingStock, setCheckingStock] = useState(false);

    const [departmentList, setDepartmentList] = useState([]);
    const [departmentId, setDepartmentId] = useState(""); // selected dept id

    const [itemList, setItemList] = useState([]);
    const [uomList, setUomList] = useState([]);

    const [storeList, setStoreList] = useState([]); // stores mapped to department
    const [selectedStore, setSelectedStore] = useState(null); // store_id

    const [selectedItem, setSelectedItem] = useState("");
    const [selectedUOM, setSelectedUOM] = useState("");
    const [packSize, setPackSize] = useState("");
    const [requestedQty, setRequestedQty] = useState("");

    const [availableQty, setAvailableQty] = useState(null); // for selected store
    const [stockInfo, setStockInfo] = useState([]); // array of {store_id, available_qty}

    const [itemsTable, setItemsTable] = useState([]);

    const hospital_id = user?.hospital_id || null; // for API calls that require hospital context

    // styling for react-select to match chakra
    const chakraSelectStyle = {
        control: (base, state) => ({
            ...base,
            borderColor: state.isFocused ? "#3182CE" : "#CBD5E0",
            borderWidth: "2px",
            minHeight: "42px",
            boxShadow: "none",
            backgroundColor: "white",
            "&:hover": { borderColor: state.isFocused ? "#3182CE" : "#A0AEC0" },
        }),
        menuPortal: (base) => ({ ...base, zIndex: 99999 }),
        option: (base, state) => ({
            ...base,
            backgroundColor: state.isSelected ? "#3182CE" : state.isFocused ? "#EBF8FF" : "white",
            color: state.isSelected ? "white" : "black",
        }),
    };

    useEffect(() => {
        isMounted.current = true;
        loadInitialData();
        return () => { isMounted.current = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // load departments, items, uom and auto-select user's department by NAME (user.department)
    const loadInitialData = async () => {
        setLoading(true);
        try {
            const [deptRes, itemsRes, uomRes] = await Promise.all([
                masterDataAPI.getAllDepartments(hospital_id),
                itemMasterAPI.getAllItemsWithSpecifications(),
                uomAPI.getAllUOM(),
            ]);

            if (!isMounted.current) return;

            const departments = deptRes.data?.departments || deptRes.data?.data || [];
            setDepartmentList(departments);

            setItemList(itemsRes.data?.data || itemsRes.data || []);
            // UOM master may return a plain array or wrapped { data: [] }
            setUomList(Array.isArray(uomRes?.data) ? uomRes.data : (uomRes?.data?.data || []));

            // Auto-select department by name from user.department (if available)
            if (user?.department) {
                const match = departments.find(
                    (d) => d.department?.trim().toLowerCase() === user.department?.trim().toLowerCase()
                );
                if (match) {
                    setDepartmentId(match.dept_id);
                    await fetchStoresForDepartment(match.dept_id);
                }
            }
        } catch (err) {
            console.error("loadInitialData error:", err);
            if (!isMounted.current) return;
            toast({
                title: "Failed to load data",
                status: "error",
                position: "top-right",
            });
        } finally {
            if (isMounted.current) setLoading(false);
        }
    };

    // fetch stores that map to a department
    const fetchStoresForDepartment = async (dept_id) => {
        try {
            setStoreList([]);
            setSelectedStore(null);

            const res = await storeMasterAPI.getStoresByDepartment(dept_id);
            const stores = res.data;
            setStoreList(stores);

            if (stores.length === 1) {
                setSelectedStore(stores[0].store_id);
            }

        } catch (err) {
            console.error("fetchStoresForDepartment error:", err);
            toast({ title: "Failed to fetch stores", status: "error", position: "top-right" });
        }
    };


    // user changed department via dropdown
    const onDepartmentChange = async (selected) => {
        const deptId = selected ? selected.value : "";
        setDepartmentId(deptId);

        // reset item/store/stock related fields
        setSelectedItem("");
        setSelectedUOM("");
        setPackSize("");
        setRequestedQty("");
        setAvailableQty(null);
        setStockInfo([]);
        setItemsTable([]);

        if (deptId) {
            await fetchStoresForDepartment(deptId);
        } else {
            setStoreList([]);
            setSelectedStore(null);
        }
    };

    // when selecting item, we need department + selectedStore to check stock (Option A)
    const onItemChange = async (selected) => {
        setSelectedItem(selected ? selected.value : "");
        setSelectedUOM(selected ? selected.uom_id : "");
        setAvailableQty(null);
        setStockInfo([]);

        if (!selected) return;

        if (!departmentId) {
            toast({
                title: "Select Department First",
                description: "Please select a department to check stock availability",
                status: "warning",
                position: "top-right",
            });
            return;
        }

        if (!selectedStore) {
            toast({
                title: "Select Store",
                description: "Please select a store mapped to the department before checking stock",
                status: "warning",
                position: "top-right",
            });
            return;
        }

        setCheckingStock(true);
        try {
            const res = await stockAPI.checkAvailabilityByStore(selectedStore, selected.value);

            // Response from backend:
            // { store_id, item_id, available_qty }
            const storeQty = Number(res.data?.available_qty ?? 0);

            // show stock for UI
            setStockInfo([
                {
                    store_id: res.data.store_id,
                    available_qty: storeQty
                }
            ]);

            setAvailableQty(storeQty);

            if (storeQty === 0) {
                toast({
                    title: "No Stock in Selected Store",
                    description: `Selected store has 0 units available for this item`,
                    status: "warning",
                    position: "top-right",
                });
            } else {
                toast({
                    title: "Stock Found",
                    description: `${storeQty} units available in this store`,
                    status: "success",
                    position: "top-right",
                });
            }

        } catch (err) {
            console.error("checkAvailabilityByStore error:", err);
            toast({
                title: "Stock check failed",
                status: "error",
                position: "top-right",
            });
        } finally {
            setCheckingStock(false);
        }

    };

    const addItem = () => {
        const packSizeNum = Number(packSize);
        const requestedQtyNum = Number(requestedQty);
        if (!selectedItem || !selectedUOM || !(packSizeNum > 0) || !(requestedQtyNum > 0)) {
            return toast({
                title: "Please fill all item fields with valid positive numbers",
                status: "warning",
                position: "top-right",
            });
        }

        if (!departmentId) {
            return toast({
                title: "Select department",
                status: "warning",
                position: "top-right",
            });
        }

        if (!selectedStore) {
            return toast({
                title: "Select store",
                description: "You must select a store to request from",
                status: "warning",
                position: "top-right",
            });
        }

        if (availableQty === null) {
            return toast({
                title: "Please wait for stock check",
                status: "warning",
                position: "top-right",
            });
        }

        if (availableQty === 0) {
            return toast({
                title: "No Stock Available in selected store",
                description: "Please select another store or request 0 quantity",
                status: "error",
                position: "top-right",
            });
        }

        const totalRequested = Number(packSize) * Number(requestedQty);

        if (totalRequested > availableQty) {
            return toast({
                title: "Insufficient Stock in selected store",
                description: `Requested: ${totalRequested} | Available: ${availableQty}`,
                status: "error",
                position: "top-right",
            });
        }

        const exists = itemsTable.find((it) => it.item_id === Number(selectedItem));
        if (exists) {
            return toast({
                title: "Item already added",
                status: "warning",
                position: "top-right",
            });
        }

        const itemObj = itemList.find((i) => i.item_id === Number(selectedItem));
        const uomObj = uomList.find((u) => u.uom_id === Number(selectedUOM));
        const storeObj = storeList.find((s) => Number(s.store_id) === Number(selectedStore));

        setItemsTable([
            ...itemsTable,
            {
                item_id: itemObj.item_id,
                item_name: itemObj.item_name,
                specifications: itemObj.specifications,
                uom_id: selectedUOM,
                uom_name: uomObj?.uom_name || "",
                pack_size: Number(packSize),
                requested_qty: Number(requestedQty),
                total_requested: totalRequested,
                available_qty: availableQty,
                requested_store_id: Number(selectedStore),
                requested_store_name: storeObj?.store_name || "Selected Store",
            },
        ]);

        // reset item fields (but keep department & store)
        setSelectedItem("");
        setSelectedUOM("");
        setPackSize("");
        setRequestedQty("");
        setAvailableQty(null);
        setStockInfo([]);

        toast({
            title: "Item added successfully",
            status: "success",
            position: "top-right",
        });
    };

    const removeItem = (item_id, item_name) => {
        setItemsTable(itemsTable.filter((it) => it.item_id !== item_id));
        toast({
            title: `${item_name} removed`,
            status: "info",
            duration: 2000,
            position: "top-right",
        });
    };

    const resetForm = () => {
        setDepartmentId("");
        setSelectedItem("");
        setSelectedUOM("");
        setPackSize("");
        setRequestedQty("");

        setAvailableQty(null);
        setStockInfo([]);
        setCheckingStock(false);

        setItemsTable([]);
        setStoreList([]);
        setSelectedStore(null);

        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const submitIndent = async () => {
        if (!departmentId) {
            return toast({
                title: "Select department",
                status: "warning",
                position: "top-right",
            });
        }

        if (itemsTable.length === 0) {
            return toast({
                title: "Add at least 1 item",
                status: "warning",
                position: "top-right",
            });
        }

        // payload must include per-item requested_store_id so backend knows which store to supply from
        const payload = {
            department_id: Number(departmentId),
            remarks: "",
            items: itemsTable.map((it) => ({
                item_id: it.item_id,
                uom_id: it.uom_id,
                pack_size: it.pack_size,
                requested_qty: it.requested_qty,
                requested_store_id: it.requested_store_id, // important for Option A
            })),
        };

        setSubmitting(true);

        try {
            await indentAPI.createIndent(payload);

            toast({
                title: "Indent Created Successfully",
                status: "success",
                description: `Created with ${itemsTable.length} items`,
                duration: 4000,
                position: "top-right",
            });

            resetForm();
        } catch (err) {
            console.error("createIndent error:", err);
            toast({
                title: "Failed to create indent",
                status: "error",
                description: err?.response?.data?.error || err.message || "Unknown error",
                position: "top-right",
            });
        } finally {
            setSubmitting(false);
        }
    };

    // helper: format options for react-select
    const deptOptions = departmentList.map((d) => ({ value: d.dept_id, label: d.department }));
    const itemOptions = itemList.map((i) => ({
        value: i.item_id,
        label: i.item_name,
        uom_id: i.uom_id,
        specifications: i.specifications,
    }));
    const uomOptions = uomList.map((u) => ({ value: u.uom_id, label: u.uom_name }));
    const storeOptions = storeList.map((s) => ({ value: s.store_id, label: s.store_name }));

    if (loading) {
        return (
            <Center height="70vh">
                <VStack spacing={4}>
                    <Spinner size="xl" color="blue.500" thickness="4px" />
                    <Text color="gray.600">Loading inventory data...</Text>
                </VStack>
            </Center>
        );
    }

    return (
        <Box p={6} maxW="6xl" mx="auto">
            {/* Header */}
            <VStack spacing={3} mb={8} align="flex-start">
                <HStack>
                    <Box p={2} bg="blue.50" borderRadius="md">
                        <FaWarehouse color="#3182CE" />
                    </Box>
                    <Heading size="lg" color="gray.800">
                        Create New Indent
                    </Heading>
                </HStack>
                <Text color="gray.600">Request items from inventory for your department needs</Text>
            </VStack>

            <Card shadow="md" border="1px" borderColor="gray.200" mb={6}>
                <CardBody>
                    <VStack spacing={6} align="stretch">
                        {/* Department Selection */}
                        <Box>
                            <Text fontWeight="600" mb={2} color="gray.700">
                                Department <Text as="span" color="red.500">*</Text>
                            </Text>
                            <ReactSelect
                                styles={chakraSelectStyle}
                                options={deptOptions}
                                value={deptOptions.find((d) => d.value === Number(departmentId)) || null}
                                onChange={(selected) => onDepartmentChange(selected)}
                                placeholder="Select your department..."
                                isClearable
                                isSearchable
                                menuPortalTarget={document.body}
                            />
                        </Box>

                        {/* Store Selection (must choose one when dept has >1 stores) */}
                        <Box>
                            <Text fontWeight="600" mb={2} color="gray.700">
                                Request From Store <Text as="span" color="red.500">*</Text>
                            </Text>

                            {storeList.length === 0 ? (
                                <Alert status="warning" borderRadius="md">
                                    <AlertIcon />
                                    No stores mapped to the selected department. Please contact admin.
                                </Alert>
                            ) : (
                                <ReactSelect
                                    styles={chakraSelectStyle}
                                    options={storeOptions}
                                    value={storeOptions.find((s) => s.value === Number(selectedStore)) || null}
                                    onChange={(sel) => {
                                        setSelectedStore(sel ? sel.value : null);
                                        // reset any previously fetched item stock when changing store
                                        setAvailableQty(null);
                                        setStockInfo([]);
                                    }}
                                    placeholder="Select store to request from"
                                    isClearable
                                    isSearchable
                                    menuPortalTarget={document.body}
                                />
                            )}
                        </Box>

                        {/* Item Selection Row */}
                        <Box>
                            <Text fontWeight="600" mb={3} color="gray.700">
                                Add Items <Text as="span" color="red.500">*</Text>
                            </Text>

                            <Grid templateColumns={{ base: "1fr", md: "2fr 1fr 1fr 1fr auto" }} gap={3} mb={3}>
                                {/* Item Select */}
                                <Box>
                                    <Text fontSize="sm" mb={1} color="gray.600">
                                        Item
                                    </Text>
                                    <ReactSelect
                                        styles={chakraSelectStyle}
                                        options={itemOptions}
                                        value={itemOptions.find((i) => i.value === Number(selectedItem)) || null}
                                        onChange={onItemChange}
                                        isDisabled={!departmentId || !selectedStore}
                                        placeholder={departmentId && !selectedStore ? "Select store first..." : "Select item..."}
                                        isClearable
                                        isSearchable
                                        menuPortalTarget={document.body}
                                        formatOptionLabel={({ label, specifications }) => (
                                            <Box>
                                                <Text fontWeight="500">{label}</Text>
                                                {specifications && typeof specifications === "object" && (
                                                    <Text fontSize="sm" color="gray.600">
                                                        {Object.values(specifications).filter(Boolean).join(" • ")}
                                                    </Text>
                                                )}
                                            </Box>
                                        )}
                                    />
                                </Box>

                                {/* UOM Select */}
                                <Box>
                                    <Text fontSize="sm" mb={1} color="gray.600">
                                        UOM
                                    </Text>
                                    <ReactSelect
                                        styles={chakraSelectStyle}
                                        options={uomOptions}
                                        value={uomOptions.find((u) => u.value === Number(selectedUOM)) || null}
                                        onChange={(selected) => setSelectedUOM(selected ? selected.value : "")}
                                        isDisabled={!selectedItem}
                                        placeholder="UOM"
                                        menuPortalTarget={document.body}
                                    />
                                </Box>

                                {/* Pack Size */}
                                <Box>
                                    <Text fontSize="sm" mb={1} color="gray.600">
                                        Pack Size
                                    </Text>
                                    <Input
                                        type="number"
                                        value={packSize}
                                        onChange={(e) => setPackSize(e.target.value)}
                                        placeholder="Size"
                                        isDisabled={!selectedItem}
                                        bg="white"
                                    />
                                </Box>

                                {/* Quantity */}
                                <Box>
                                    <Text fontSize="sm" mb={1} color="gray.600">
                                        Quantity
                                    </Text>
                                    <Input
                                        type="number"
                                        value={requestedQty}
                                        onChange={(e) => setRequestedQty(e.target.value)}
                                        placeholder="Qty"
                                        isDisabled={!selectedItem}
                                        bg="white"
                                    />
                                </Box>

                                {/* Add Button */}
                                <Box display="flex" alignItems="end">
                                    <Button
                                        colorScheme="blue"
                                        leftIcon={<FaPlus />}
                                        onClick={addItem}
                                        isDisabled={!selectedItem || !selectedUOM || !packSize || !requestedQty}
                                        size="md"
                                    >
                                        Add
                                    </Button>
                                </Box>
                            </Grid>

                            {/* Stock Information */}
                            {checkingStock && (
                                <HStack spacing={2} mb={2}>
                                    <Spinner size="sm" />
                                    <Text fontSize="sm" color="gray.600">
                                        Checking stock availability...
                                    </Text>
                                </HStack>
                            )}

                            {/* Show per-store stock info so users can compare before selecting store */}
                            {Array.isArray(stockInfo) && stockInfo.length > 0 && (
                                <VStack align="stretch" spacing={2} mt={2}>
                                    {stockInfo.map((s) => {
                                        const storeMeta = storeList.find((st) => Number(st.store_id) === Number(s.store_id));
                                        return (
                                            <Alert
                                                key={s.store_id}
                                                status={s.available_qty > 0 ? "success" : "error"}
                                                borderRadius="md"
                                                fontSize="sm"
                                            >
                                                <AlertIcon />
                                                <Box>
                                                    <Text fontWeight="500">
                                                        {storeMeta ? storeMeta.store_name : `Store #${s.store_id}`} — {s.available_qty} units
                                                    </Text>
                                                    {Number(s.store_id) === Number(selectedStore) && (
                                                        <Text fontSize="sm" color="gray.600">
                                                            (Selected store)
                                                        </Text>
                                                    )}
                                                </Box>
                                            </Alert>
                                        );
                                    })}
                                </VStack>
                            )}
                        </Box>
                    </VStack>
                </CardBody>
            </Card>

            {/* Items Table */}
            {itemsTable.length > 0 && (
                <Card shadow="md" border="1px" borderColor="gray.200" mb={6}>
                    <CardBody>
                        <VStack spacing={4} align="stretch">
                            <Flex justify="space-between" align="center">
                                <Heading size="md">Indent Items</Heading>
                                <Badge colorScheme="blue" fontSize="md" px={3} py={1}>
                                    {itemsTable.length} {itemsTable.length === 1 ? "Item" : "Items"}
                                </Badge>
                            </Flex>

                            <Table variant="simple">
                                <Thead bg="gray.50">
                                    <Tr>
                                        <Th>#</Th>
                                        <Th>Item Details</Th>
                                        <Th>UOM</Th>
                                        <Th isNumeric>Pack Size</Th>
                                        <Th isNumeric>Quantity</Th>
                                        <Th isNumeric>Total</Th>
                                        <Th>Stock (Selected Store)</Th>
                                        <Th>Requested From</Th>
                                        <Th>Action</Th>
                                    </Tr>
                                </Thead>
                                <Tbody>
                                    {itemsTable.map((it, index) => (
                                        <Tr key={it.item_id} _hover={{ bg: "gray.50" }}>
                                            <Td fontWeight="medium">{index + 1}</Td>
                                            <Td>
                                                <Box>
                                                    <Text fontWeight="500">{it.item_name}</Text>
                                                    {it.specifications && typeof it.specifications === "object" && (
                                                        <Text fontSize="sm" color="gray.600">
                                                            {Object.values(it.specifications).filter(Boolean).join(" • ")}
                                                        </Text>
                                                    )}
                                                </Box>
                                            </Td>
                                            <Td>
                                                <Badge colorScheme="purple" variant="subtle">
                                                    {it.uom_name}
                                                </Badge>
                                            </Td>
                                            <Td isNumeric>
                                                <Text fontWeight="500">{it.pack_size}</Text>
                                            </Td>
                                            <Td isNumeric>
                                                <Text fontWeight="500">{it.requested_qty}</Text>
                                            </Td>
                                            <Td isNumeric>
                                                <Badge colorScheme="green" variant="solid">
                                                    {it.total_requested}
                                                </Badge>
                                            </Td>
                                            <Td>
                                                <Badge colorScheme={it.available_qty >= it.total_requested ? "green" : "orange"} variant="subtle">
                                                    {it.available_qty} available
                                                </Badge>
                                            </Td>
                                            <Td>
                                                <Text>{it.requested_store_name}</Text>
                                            </Td>
                                            <Td>
                                                <IconButton
                                                    icon={<FaTrash />}
                                                    colorScheme="red"
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() => removeItem(it.item_id, it.item_name)}
                                                    aria-label="Remove item"
                                                />
                                            </Td>
                                        </Tr>
                                    ))}
                                </Tbody>
                            </Table>

                            {/* Summary and Submit */}
                            <Flex justify="space-between" align="center" pt={4} borderTop="1px" borderColor="gray.100">
                                <Box>
                                    <Text fontWeight="600" color="gray.700">
                                        Total Items: {itemsTable.length}
                                    </Text>
                                    <Text fontSize="sm" color="gray.600">
                                        Total Quantity: {itemsTable.reduce((sum, item) => sum + item.total_requested, 0)}
                                    </Text>
                                </Box>
                                <Button
                                    colorScheme="green"
                                    size="lg"
                                    onClick={submitIndent}
                                    isLoading={submitting}
                                    loadingText="Creating Indent..."
                                    isDisabled={itemsTable.length === 0}
                                >
                                    Create Indent
                                </Button>
                            </Flex>
                        </VStack>
                    </CardBody>
                </Card>
            )}

            {/* Empty State */}
            {itemsTable.length === 0 && !loading && (
                <Card shadow="md" border="1px" borderColor="gray.200">
                    <CardBody>
                        <Center py={8} color="gray.500">
                            <VStack spacing={3}>
                                <FaWarehouse size={32} />
                                <Text fontWeight="500">No items added yet</Text>
                                <Text fontSize="sm" textAlign="center">
                                    Start by selecting a department, selecting the store to request from, and adding items above
                                </Text>
                            </VStack>
                        </Center>
                    </CardBody>
                </Card>
            )}
        </Box>
    );
};

export default CreateIndent;
