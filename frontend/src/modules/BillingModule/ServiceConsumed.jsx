import React, { useEffect, useMemo, useState } from "react";
import {
	Badge,
	Box,
	Button,
	Collapse,
	Divider,
	Flex,
	Heading,
	HStack,
	IconButton,
	Input,
	InputGroup,
	InputLeftElement,
	Select,
	Spinner,
	Table,
	Tbody,
	Td,
	Text,
	Th,
	Thead,
	Tr,
	VStack,
	useToast,
	Modal,
	ModalOverlay,
	ModalContent,
	ModalHeader,
	ModalBody,
	ModalFooter,
	ModalCloseButton,
	useDisclosure,
	FormControl,
	FormLabel,
	NumberInput,
	NumberInputField,
} from "@chakra-ui/react";
import { SearchIcon, RepeatIcon, ChevronDownIcon, ChevronUpIcon } from "@chakra-ui/icons";
import axios from "axios";

const BaseUrl = import .meta.env.VITE_API_URL;

const pageSize = 10;

const formatDateTime = (value) => {
	if (!value) return "-";
	return new Date(value).toLocaleString();
};

const ServiceConsumed = () => {
	const toast = useToast();
	const [records, setRecords] = useState([]);
	const [loading, setLoading] = useState(false);
	const [billingLoading, setBillingLoading] = useState({});
	const [updateLoading, setUpdateLoading] = useState({});
	const [expandedRows, setExpandedRows] = useState({});
	const [filters, setFilters] = useState({
		patient_id: "",
		casesheet_id: "",
		search: "",
	});
	const [page, setPage] = useState(1);
	const { isOpen, onOpen, onClose } = useDisclosure();
	const [selectedService, setSelectedService] = useState(null);
	const [newAmount, setNewAmount] = useState("");

	const fetchData = async () => {
		setLoading(true);
		try {
			const params = {};
			if (filters.patient_id) params.patient_id = filters.patient_id;
			if (filters.casesheet_id) params.casesheet_id = filters.casesheet_id;
			const response = await axios.get(
				`${import.meta.env.VITE_API_URL}/service-consumed/grouped`,
				{ params }
			);
			const payload = response.data?.data || [];
			setRecords(payload);
			setPage(1);
		} catch (error) {
			console.error("Error fetching service consumed:", error);
			toast({
				title: "Error",
				description: "Failed to load service consumption records",
				status: "error",
				duration: 4000,
				isClosable: true,
			});
		} finally {
			setLoading(false);
		}
	};

	useEffect(() => {
		fetchData();
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	const filtered = useMemo(() => {
		const search = filters.search.trim().toLowerCase();

		return records.filter((rec) => {
			const matchesSearch = search
				? (rec.patient_name || "").toLowerCase().includes(search) ||
					(rec.patient_code || "").toLowerCase().includes(search) ||
					rec.patient_id.toString().includes(search) ||
					(rec.casesheet_id || "").toString().includes(search)
				: true;
			return matchesSearch;
		});
	}, [records, filters.search]);

	const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
	const pageData = filtered.slice((page - 1) * pageSize, page * pageSize);

	const summary = useMemo(() => {
		const total = filtered.reduce((sum, rec) => sum + Number(rec.total_amount || 0), 0);
		const totalServices = filtered.reduce((sum, rec) => sum + Number(rec.total_services || 0), 0);
		return {
			count: filtered.length,
			total,
			totalServices,
		};
	}, [filtered]);

	const handleFilterChange = (field, value) => {
		setFilters((prev) => ({ ...prev, [field]: value }));
		setPage(1);
	};

	const toggleRow = (key) => {
		setExpandedRows((prev) => ({
			...prev,
			[key]: !prev[key],
		}));
	};

	const addToBilling = async (service, patientId, casesheetId) => {
		const serviceKey = `${service.service_consumed_id}`;
		setBillingLoading(prev => ({ ...prev, [serviceKey]: true }));

		try {
			// Check if this service is already billed
			if (service.is_billed) {
				toast({
					title: "Already Billed",
					description: `${service.service_name} has already been added to billing.`,
					status: "warning",
					duration: 3000,
					isClosable: true,
				});
				return;
			}

			const serviceAmount = Number(service.total || 0);
			const taxAmount = Number(service.tax_amount || 0);
			const beforeTaxAmount = Number(service.total_before_tax || 0);
			
			// Create log entry for this service
			const logEntry = {
				service_consumed_id: service.service_consumed_id,
				service_name: service.service_name,
				service_type: service.service_type,
				original_price: Number(service.price || 0),
				scheme_price: Number(service.scheme_price || 0),
				quantity: Number(service.qty || 1),
				tax_amount: taxAmount,
				final_amount: serviceAmount,
				scheme_name: service.scheme_name,
				scheme_type: service.scheme_type,
				discount_percentage: service.discount_percentage,
				added_at: new Date().toISOString(),
				action: "service_added_to_billing"
			};

			// Create individual billing record for this service
			const newBillingData = {
				patient_id: patientId,
				casesheet_id: casesheetId,
				service_consumed_id: service.service_consumed_id,
				total_amount: serviceAmount,
				currency: 'INR',
				is_paid: false,
				logs: [logEntry],
				updated_by: 1 // This should come from auth context
			};

			const createResponse = await axios.post(
				`${import.meta.env.VITE_API_URL}/billing/billings`,
				newBillingData
			);

			if (createResponse.data.success) {
				// Update the is_billed status for this service
				await axios.put(`${import.meta.env.VITE_API_URL}/service-consumed/${service.service_consumed_id}/billed`);
				
				toast({
					title: "Service Added to Billing",
					description: `${service.service_name} added to billing: ₹${serviceAmount.toFixed(2)}`,
					status: "success",
					duration: 3000,
					isClosable: true,
				});
				
				// Refresh the data to show updated billing status
				fetchData();
			}

		} catch (error) {
			console.error("Error adding service to billing:", error);
			let errorMessage = "Failed to add service to billing";
			
			if (error.response?.status === 409) {
				errorMessage = "This service has already been added to billing.";
			} else if (error.response?.status === 400) {
				errorMessage = error.response.data.message || "Invalid billing data";
			} else if (error.response?.data?.message) {
				errorMessage = error.response.data.message;
			}

			toast({
				title: "Billing Error",
				description: errorMessage,
				status: "error",
				duration: 4000,
				isClosable: true,
			});
		} finally {
			setBillingLoading(prev => ({ ...prev, [serviceKey]: false }));
		}
	};

	const updateBillingAmount = async (serviceConsumedId) => {
		const serviceKey = `${serviceConsumedId}`;
		setUpdateLoading(prev => ({ ...prev, [serviceKey]: true }));

		try {
			const amountValue = parseFloat(newAmount);
			
			if (!amountValue || amountValue <= 0) {
				toast({
					title: "Invalid Amount",
					description: "Please enter a valid amount greater than 0",
					status: "error",
					duration: 3000,
					isClosable: true,
				});
				setUpdateLoading(prev => ({ ...prev, [serviceKey]: false }));
				return;
			}

			console.log("Updating billing with:", {
				service_consumed_id: serviceConsumedId,
				total_amount: amountValue,
				url: `${import.meta.env.VITE_API_URL}/billing/billings/service/${serviceConsumedId}/update-amount`
			});

			const response = await axios.patch(
				`${import.meta.env.VITE_API_URL}/billing/billings/service/${serviceConsumedId}/update-amount`,
				{
					total_amount: amountValue,
					updated_by: 1 // This should come from auth context
				}
			);

			console.log("Update response:", response.data);

			if (response.data.success) {
				toast({
					title: "Billing Amount Updated",
					description: `Updated to ₹${amountValue.toFixed(2)}`,
					status: "success",
					duration: 3000,
					isClosable: true,
				});
				
				// Close modal and reset
				onClose();
				setNewAmount("");
				setSelectedService(null);
				
				// Refresh the data to show updated amounts
				fetchData();
			}

		} catch (error) {
			console.error("Error updating billing amount:", error);
			console.error("Error response:", error.response?.data);
			let errorMessage = "Failed to update billing amount";
			
			if (error.response?.status === 400) {
				errorMessage = error.response.data.message || "Invalid amount provided";
			} else if (error.response?.status === 404) {
				errorMessage = "Billing record not found";
			} else if (error.response?.data?.message) {
				errorMessage = error.response.data.message;
			}

			toast({
				title: "Update Error",
				description: errorMessage,
				status: "error",
				duration: 4000,
				isClosable: true,
			});
		} finally {
			setUpdateLoading(prev => ({ ...prev, [serviceKey]: false }));
		}
	};

	const openUpdateModal = (service) => {
		setSelectedService(service);
		setNewAmount(service.total?.toString() || "");
		onOpen();
	};

	return (
		<Box p={6} bg="gray.50" minH="100vh">
			<Flex justify="space-between" align="center" mb={6} wrap="wrap" gap={3}>
				<Heading size="lg">Service Consumption</Heading>
				<HStack>
					<Button
						leftIcon={<RepeatIcon />}
						onClick={fetchData}
						isLoading={loading}
						variant="outline"
						colorScheme="blue"
					>
						Refresh
					</Button>
				</HStack>
			</Flex>

			<Box bg="white" p={4} borderRadius="lg" boxShadow="sm" mb={4}>
				<VStack spacing={3} align="stretch">
					<Flex gap={3} wrap="wrap">
						<Input
							placeholder="Patient ID"
							value={filters.patient_id}
							onChange={(e) => handleFilterChange("patient_id", e.target.value)}
							maxW="180px"
						/>
						<Input
							placeholder="Casesheet ID"
							value={filters.casesheet_id}
							onChange={(e) => handleFilterChange("casesheet_id", e.target.value)}
							maxW="180px"
						/>
						<InputGroup maxW="300px">
							<InputLeftElement pointerEvents="none">
								<SearchIcon color="gray.400" />
							</InputLeftElement>
							<Input
								placeholder="Search patient name / code / ID"
								value={filters.search}
								onChange={(e) => handleFilterChange("search", e.target.value)}
							/>
						</InputGroup>
					</Flex>
					<Divider />
					<Flex gap={4} wrap="wrap" align="center">
						<Badge colorScheme="blue" px={3} py={1} borderRadius="md">
							Total Groups: {summary.count}
						</Badge>
						<Badge colorScheme="purple" px={3} py={1} borderRadius="md">
							Total Services: {summary.totalServices}
						</Badge>
						<Badge colorScheme="green" px={3} py={1} borderRadius="md">
							Total Amount: {summary.total.toFixed(2)}
						</Badge>
					</Flex>
				</VStack>
			</Box>

			<Box bg="white" p={4} borderRadius="lg" boxShadow="sm">
				{loading ? (
					<Flex justify="center" py={10}>
						<Spinner size="lg" />
					</Flex>
				) : pageData.length === 0 ? (
					<Flex direction="column" align="center" py={10} color="gray.500">
						<Text fontWeight="semibold">No service consumption records found</Text>
						<Text fontSize="sm">Try adjusting filters or refresh.</Text>
					</Flex>
				) : (
					<VStack spacing={4} align="stretch">
						{pageData.map((group) => {
							const rowKey = `${group.patient_id}-${group.casesheet_id || "none"}`;
							const isExpanded = expandedRows[rowKey];

							return (
								<Box key={rowKey} border="1px" borderColor="gray.200" borderRadius="md" overflow="hidden">
									<Flex
										bg="gray.50"
										p={4}
										justify="space-between"
										align="center"
										cursor="pointer"
										_hover={{ bg: "gray.100" }}
										onClick={() => toggleRow(rowKey)}
									>
										<HStack spacing={4} flex="1">
											<IconButton
												icon={isExpanded ? <ChevronUpIcon /> : <ChevronDownIcon />}
												size="sm"
												variant="ghost"
												aria-label="Toggle details"
											/>
											<VStack align="start" spacing={1}>
												<HStack>
													<Text fontWeight="bold" fontSize="md">
														{group.patient_name || `Patient #${group.patient_id}`}
													</Text>
													<Badge colorScheme="purple">{group.patient_code || `P${group.patient_id}`}</Badge>
												</HStack>
												<HStack fontSize="sm" color="gray.600">
													<Text>Patient ID: {group.patient_id}</Text>
													<Text>•</Text>
													<Text>Casesheet: {group.casesheet_id || "N/A"}</Text>
												</HStack>
											</VStack>
										</HStack>
										<HStack spacing={6}>
											<VStack align="end" spacing={0}>
												<Text fontSize="sm" color="gray.500">Services</Text>
												<Text fontWeight="bold" fontSize="lg">{group.total_services}</Text>
											</VStack>
											<VStack align="end" spacing={0}>
												<Text fontSize="sm" color="gray.500">Total Amount</Text>
												<Text fontWeight="bold" fontSize="lg" color="green.600">
													{Number(group.total_amount || 0).toFixed(2)} {group.currency || "INR"}
												</Text>
											</VStack>
										</HStack>
									</Flex>

									<Collapse in={isExpanded} animateOpacity>
										<Box p={4} bg="white" overflowX="auto">
											<Table size="sm" variant="simple">
												<Thead>
													<Tr>
														<Th minW="180px">Service Name</Th>
														<Th minW="80px">Type</Th>
														<Th isNumeric minW="60px">Qty</Th>
														<Th isNumeric minW="90px">Original</Th>
														<Th isNumeric minW="90px">Scheme</Th>
														<Th isNumeric minW="90px">Before Tax</Th>
														<Th isNumeric minW="70px">Tax %</Th>
														<Th isNumeric minW="80px">Tax Amt</Th>
														<Th isNumeric minW="90px">Final</Th>
														<Th minW="120px">Scheme</Th>
														<Th minW="120px">Date</Th>
														<Th minW="120px">Action</Th>
													</Tr>
												</Thead>
												<Tbody>
													{(group.services || []).map((service, idx) => (
														<Tr key={service.service_consumed_id || idx} _hover={{ bg: "gray.50" }}>
															<Td minW="180px">
																<VStack align="start" spacing={0}>
																	<Text fontWeight="medium" fontSize="sm" noOfLines={2}>
																		{service.service_name || "-"}
																	</Text>
																	<Badge colorScheme="blue" variant="subtle" size="sm">
																		{service.service_type || "-"}
																	</Badge>
																	<Text fontSize="sm" color="gray.500">
																		ID: {service.service_consumed_id}
																	</Text>
																</VStack>
															</Td>
															<Td minW="80px">
																<Text fontSize="sm" color="gray.500">
																	Ref: {service.service_ref_id ?? "-"}
																</Text>
															</Td>
															<Td isNumeric minW="60px" fontWeight="medium">
																{service.qty || 1}
															</Td>
															<Td isNumeric minW="90px">
																<Text color="gray.600" fontSize="sm">
																	₹{Number(service.price || 0).toFixed(2)}
																</Text>
															</Td>
															<Td isNumeric minW="90px">
																<VStack spacing={0} align="end">
																	<Text 
																		fontWeight="medium" 
																		color={service.scheme_price !== service.price ? "green.600" : "gray.600"}
																		fontSize="sm"
																	>
																		₹{Number(service.scheme_price || 0).toFixed(2)}
																	</Text>
																	{service.discount_percentage && (
																		<Text fontSize="sm" color="red.500">
																			-{service.discount_percentage}%
																		</Text>
																	)}
																</VStack>
															</Td>
															<Td isNumeric minW="90px">
																<Text fontWeight="medium" color="blue.600" fontSize="sm">
																	₹{Number(service.total_before_tax || 0).toFixed(2)}
																</Text>
															</Td>
															<Td isNumeric minW="70px">
																<Text fontSize="sm" color={service.tax_percent ? "orange.600" : "gray.400"}>
																	{service.tax_percent ? `${service.tax_percent}%` : "No Tax"}
																</Text>
															</Td>
															<Td isNumeric minW="80px">
																<Text fontSize="sm" color="orange.600" fontWeight="medium">
																	{service.tax_amount ? `₹${Number(service.tax_amount).toFixed(2)}` : "-"}
																</Text>
															</Td>
															<Td isNumeric minW="90px">
																<Text fontWeight="bold" color="green.600" fontSize="sm">
																	₹{Number(service.total || 0).toFixed(2)}
																</Text>
															</Td>
															<Td minW="120px">
																{service.scheme_name ? (
																	<VStack align="start" spacing={1}>
																		<Badge 
																			colorScheme={
																				service.scheme_type === 'Tariff' ? 'purple' : 
																				service.scheme_type === 'Category' ? 'teal' : 
																				service.scheme_type === 'Percentage' ? 'orange' : 'gray'
																			} 
																			variant="subtle" 
																			size="sm"
																		>
																			{service.scheme_name}
																		</Badge>
																		<Text fontSize="sm" color="gray.500" noOfLines={1}>
																			{service.scheme_type}
																			{service.discount_percentage && ` (${service.discount_percentage}% off)`}
																		</Text>
																	</VStack>
																) : (
																	<Text fontSize="sm" color="gray.400">No Scheme</Text>
																)}
															</Td>
															<Td fontSize="sm" color="gray.600" minW="120px">
																<Text fontSize="sm" noOfLines={2}>
																	{formatDateTime(service.date_consumed)}
																</Text>
															</Td>
															<Td minW="120px">
																<VStack spacing={1}>
																	{service.is_billed ? (
																		<>
																			<Badge colorScheme="blue" width="full" textAlign="center" py={1}>
																				Billed
																			</Badge>
																			{service.is_paid ? (
																				<Badge colorScheme="green" width="full" textAlign="center" py={1}>
																					Paid
																				</Badge>
																			) : (
																				<Button
																					size="xs"
																					colorScheme="orange"
																					variant="outline"
																					onClick={() => openUpdateModal(service)}
																					width="full"
																					fontSize="sm"
																				>
																					Update Amount
																				</Button>
																			)}
																		</>
																	) : (
																		<Button
																			size="xs"
																			colorScheme="green"
																			variant="outline"
																			onClick={() => addToBilling(service, group.patient_id, group.casesheet_id)}
																			isLoading={billingLoading[`${service.service_consumed_id}`]}
																			loadingText="Adding..."
																			width="full"
																			fontSize="sm"
																		>
																			Add to Bill
																		</Button>
																	)}
																	<Text fontSize="sm" color="gray.500" textAlign="center">
																		#{service.service_consumed_id}
																	</Text>
																</VStack>
															</Td>
														</Tr>
													))}
													{/* Summary Row */}
													<Tr bg="gray.50" fontWeight="bold">
														<Td colSpan={3} minW="320px">
															<Text fontWeight="bold" fontSize="sm">TOTAL ({group.total_services} services)</Text>
														</Td>
														<Td isNumeric minW="90px">
															<Text color="gray.600" fontSize="sm">
																₹{(group.services || []).reduce((sum, s) => sum + (Number(s.price) * Number(s.qty || 1)), 0).toFixed(2)}
															</Text>
														</Td>
														<Td isNumeric minW="90px">
															<Text color="green.600" fontSize="sm">
																₹{(group.services || []).reduce((sum, s) => sum + Number(s.total_before_tax || 0), 0).toFixed(2)}
															</Text>
														</Td>
														<Td isNumeric minW="90px">
															<Text color="blue.600" fontSize="sm">
																₹{(group.services || []).reduce((sum, s) => sum + Number(s.total_before_tax || 0), 0).toFixed(2)}
															</Text>
														</Td>
														<Td minW="70px">-</Td>
														<Td isNumeric minW="80px">
															<Text color="orange.600" fontSize="sm">
																₹{(group.services || []).reduce((sum, s) => sum + Number(s.tax_amount || 0), 0).toFixed(2)}
															</Text>
														</Td>
														<Td isNumeric minW="90px">
															<Text color="green.600" fontSize="sm" fontWeight="bold">
																₹{Number(group.total_amount || 0).toFixed(2)}
															</Text>
														</Td>
														<Td minW="120px">-</Td>
														<Td minW="120px">-</Td>
														<Td minW="120px">
															{/* <Button
																size="xs"
																colorScheme="blue"
																variant="solid"
																onClick={() => {
																	// Add all services to billing at once
																	const promises = (group.services || []).map(service => 
																		addToBilling(service, group.patient_id, group.casesheet_id)
																	);
																	Promise.all(promises);
																}}
																isLoading={Object.keys(billingLoading).some(key => 
																	(group.services || []).some(s => s.service_consumed_id.toString() === key && billingLoading[key])
																)}
																loadingText="Adding..."
																width="full"
																fontSize="sm"
															>
																Add All
															</Button> */}
														</Td>
													</Tr>
												</Tbody>
											</Table>
										</Box>
									</Collapse>
								</Box>
							);
						})}

						<Flex justify="space-between" align="center" mt={4}>
							<Text fontSize="sm" color="gray.600">
								Page {page} of {totalPages}
							</Text>
							<HStack>
								<Button
									size="sm"
									onClick={() => setPage((p) => Math.max(1, p - 1))}
									isDisabled={page === 1}
								>
									Previous
								</Button>
								<Button
									size="sm"
									onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
									isDisabled={page === totalPages}
								>
									Next
								</Button>
							</HStack>
						</Flex>
					</VStack>
				)}
			</Box>

			{/* Update Amount Modal */}
			<Modal isOpen={isOpen} onClose={onClose} size="md">
				<ModalOverlay />
				<ModalContent>
					<ModalHeader>Update Billing Amount</ModalHeader>
					<ModalCloseButton />
					<ModalBody>
						{selectedService && (
							<VStack spacing={4} align="stretch">
								<Box p={3} bg="gray.50" borderRadius="md">
									<VStack align="start" spacing={2}>
										<Text fontSize="sm" fontWeight="bold">
											{selectedService.service_name}
										</Text>
										<HStack spacing={4} fontSize="sm" color="gray.600">
											<Text>Type: {selectedService.service_type}</Text>
											<Text>•</Text>
											<Text>ID: {selectedService.service_consumed_id}</Text>
										</HStack>
										<HStack spacing={4} fontSize="sm">
											<Text>Qty: {selectedService.qty || 1}</Text>
											<Text>•</Text>
											<Text fontWeight="medium">
												Current Amount: ₹{Number(selectedService.total || 0).toFixed(2)}
											</Text>
										</HStack>
									</VStack>
								</Box>
								<FormControl isRequired>
									<FormLabel>New Amount</FormLabel>
									<NumberInput
										value={newAmount}
										onChange={(valueString) => setNewAmount(valueString)}
										min={0}
										precision={2}
										isDisabled={true}
									>
										<NumberInputField placeholder="Enter new amount" isDisabled={true} />
									</NumberInput>
								</FormControl>
							</VStack>
						)}
					</ModalBody>
					<ModalFooter>
						<Button variant="ghost" mr={3} onClick={onClose}>
							Cancel
						</Button>
						<Button
							colorScheme="orange"
							onClick={() => updateBillingAmount(selectedService?.service_consumed_id)}
							isLoading={updateLoading[`${selectedService?.service_consumed_id}`]}
							isDisabled={!newAmount || parseFloat(newAmount) <= 0}
						>
							Update Amount
						</Button>
					</ModalFooter>
				</ModalContent>
			</Modal>
		</Box>
	);
};

export default ServiceConsumed;
