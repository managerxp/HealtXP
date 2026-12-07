import React, { useState } from 'react';
import {
    Box,
    Container,
    Heading,
    Text,
    Button,
    Card,
    CardHeader,
    CardBody,
    SimpleGrid,
    Flex,
    useToast,
    Textarea,
    Input,
    Select,
    FormControl,
    FormLabel,
    FormHelperText,
    Divider,
    HStack,
    VStack,
    Tabs,
    TabList,
    TabPanels,
    Tab,
    TabPanel,
    Stat,
    StatLabel,
    StatNumber,
    StatHelpText,
} from '@chakra-ui/react';
import { CheckCircleIcon } from '@chakra-ui/icons';

const DentalConsultationForm = () => {
    const toast = useToast();

    // State for General Dental Consultation
    const [generalData, setGeneralData] = useState({
        dental_history: '',
        habits: '',
        oral_hygiene: '',
    });

    // State for Periodontal Examination
    const [periodontalData, setPeriodontalData] = useState({
        gingival_condition: '',
        pocket_depth: '',
        attachment_loss: '',
        mobility: 'Grade I',
        plaqueIndex: '',
        bone_loss: '',
    });

    // State for Dental Caries Assessment
    const [cariesData, setCariesData] = useState({
        tooth_number: '',
        caries_class: 'Incipient',
        pain: '',
        pulp_test: '',
        restorations: '',
        radiograph: '',
    });

    // State for Orthodontic Assessment
    const [orthoData, setOrthoData] = useState({
        malocclusion: 'Class I',
        overjet: '',
        overbite: '',
        crowding: '',
        cephalometric: '',
    });

    const handleGeneralChange = (field, value) => {
        setGeneralData(prev => ({ ...prev, [field]: value }));
    };

    const handlePeriodontalChange = (field, value) => {
        setPeriodontalData(prev => ({ ...prev, [field]: value }));
    };

    const handleCariesChange = (field, value) => {
        setCariesData(prev => ({ ...prev, [field]: value }));
    };

    const handleOrthoChange = (field, value) => {
        setOrthoData(prev => ({ ...prev, [field]: value }));
    };

    const handleGeneralSubmit = (e) => {
        e.preventDefault();
        console.log('General Dental Consultation:', generalData);
        toast({
            title: "Consultation Saved",
            description: "General dental consultation data has been saved successfully.",
            status: "success",
            duration: 4000,
            isClosable: true,
            position: "top-right",
        });
    };

    const handlePeriodontalSubmit = (e) => {
        e.preventDefault();
        console.log('Periodontal Examination:', periodontalData);
        toast({
            title: "Periodontal Data Saved",
            description: "Periodontal examination data has been saved successfully.",
            status: "success",
            duration: 4000,
            isClosable: true,
            position: "top-right",
        });
    };

    const handleCariesSubmit = (e) => {
        e.preventDefault();
        console.log('Dental Caries Assessment:', cariesData);
        toast({
            title: "Caries Data Saved",
            description: "Dental caries assessment has been saved successfully.",
            status: "success",
            duration: 4000,
            isClosable: true,
            position: "top-right",
        });
    };

    const handleOrthoSubmit = (e) => {
        e.preventDefault();
        console.log('Orthodontic Assessment:', orthoData);
        toast({
            title: "Orthodontic Data Saved",
            description: "Orthodontic assessment has been saved successfully.",
            status: "success",
            duration: 4000,
            isClosable: true,
            position: "top-right",
        });
    };

    const getTotalFormsCompleted = () => {
        let count = 0;
        if (generalData.dental_history || generalData.habits || generalData.oral_hygiene) count++;
        if (periodontalData.gingival_condition || periodontalData.pocket_depth || periodontalData.attachment_loss) count++;
        if (cariesData.tooth_number || cariesData.pain || cariesData.restorations) count++;
        if (orthoData.overjet || orthoData.overbite || orthoData.crowding) count++;
        return count;
    };

    return (
        <Box bg="gray.50" minH="100vh" py={8}>
            <Container maxW="container.xl">
                {/* Header Card */}
                <Card mb={6}>
                    <CardHeader bg="medical.600" borderTopRadius="lg" py={4}>
                        <HStack spacing={3}>
                            <Box as="span" fontSize="2xl">🦷</Box>
                            <Box>
                                <Heading size="lg" color="white">Dental Patient Assessment Forms</Heading>
                                <Text color="medical.100" mt={1}>Complete dental consultation records for comprehensive patient care</Text>
                            </Box>
                        </HStack>
                    </CardHeader>
                    <CardBody>
                        <SimpleGrid columns={{ base: 1, md: 4 }} spacing={4}>
                            <Stat bg="white" p={4} borderRadius="lg" shadow="sm">
                                <StatLabel>Active Forms</StatLabel>
                                <StatNumber color="medical.700">4</StatNumber>
                                <StatHelpText>Specialty modules</StatHelpText>
                            </Stat>
                            <Stat bg="white" p={4} borderRadius="lg" shadow="sm">
                                <StatLabel>Completed</StatLabel>
                                <StatNumber color="green.600">{getTotalFormsCompleted()}</StatNumber>
                                <StatHelpText>Forms with data</StatHelpText>
                            </Stat>
                            <Stat bg="white" p={4} borderRadius="lg" shadow="sm">
                                <StatLabel>Last Updated</StatLabel>
                                <StatNumber fontSize="md">Today</StatNumber>
                                <StatHelpText>Current session</StatHelpText>
                            </Stat>
                            <Stat bg="white" p={4} borderRadius="lg" shadow="sm">
                                <StatLabel>Patient ID</StatLabel>
                                <StatNumber fontSize="md">#DEN-2024</StatNumber>
                                <StatHelpText>Auto-generated</StatHelpText>
                            </Stat>
                        </SimpleGrid>
                    </CardBody>
                </Card>

                {/* Tabs for different forms */}
                <Card>
                    <Tabs variant="enclosed" colorScheme="medical" isFitted>
                        <TabList bg="gray.100" borderBottom="2px" borderColor="medical.200">
                            <Tab
                                _selected={{
                                    bg: 'medical.500',
                                    color: 'white',
                                    borderTopRadius: 'lg',
                                    fontWeight: 'bold'
                                }}
                                _hover={{
                                    bg: 'medical.100',
                                }}
                                fontSize="md"
                                py={3}
                            >
                                🦷 General Consultation
                            </Tab>
                            <Tab
                                _selected={{
                                    bg: 'medical.500',
                                    color: 'white',
                                    borderTopRadius: 'lg',
                                    fontWeight: 'bold'
                                }}
                                _hover={{
                                    bg: 'medical.100',
                                }}
                                fontSize="md"
                                py={3}
                            >
                                😷 Gum Disease (Periodontal)
                            </Tab>
                            <Tab
                                _selected={{
                                    bg: 'medical.500',
                                    color: 'white',
                                    borderTopRadius: 'lg',
                                    fontWeight: 'bold'
                                }}
                                _hover={{
                                    bg: 'medical.100',
                                }}
                                fontSize="md"
                                py={3}
                            >
                                🦷 Dental Caries & Tooth Problems
                            </Tab>
                            <Tab
                                _selected={{
                                    bg: 'medical.500',
                                    color: 'white',
                                    borderTopRadius: 'lg',
                                    fontWeight: 'bold'
                                }}
                                _hover={{
                                    bg: 'medical.100',
                                }}
                                fontSize="md"
                                py={3}
                            >
                                😬 Orthodontic Case
                            </Tab>
                        </TabList>

                        <TabPanels>
                            {/* Tab 1: General Dental Consultation */}
                            <TabPanel>
                                <Box as="form" onSubmit={handleGeneralSubmit}>
                                    <VStack spacing={6} align="stretch">
                                        <Heading size="md" color="medical.700">General Dental Consultation</Heading>
                                        <Divider borderColor="medical.200" />

                                        <FormControl>
                                            <FormLabel fontWeight="semibold" color="gray.700">Dental History</FormLabel>
                                            <Textarea
                                                value={generalData.dental_history}
                                                onChange={(e) => handleGeneralChange('dental_history', e.target.value)}
                                                placeholder="Previous dental treatments, surgeries, allergies, medical conditions affecting dental health..."
                                                rows={4}
                                                variant="filled"
                                                focusBorderColor="medical.500"
                                            />
                                            <FormHelperText>Include past extractions, fillings, root canals, or any dental issues</FormHelperText>
                                        </FormControl>

                                        <FormControl>
                                            <FormLabel fontWeight="semibold" color="gray.700">Habits (smoking, chewing, etc.)</FormLabel>
                                            <Textarea
                                                value={generalData.habits}
                                                onChange={(e) => handleGeneralChange('habits', e.target.value)}
                                                placeholder="Smoking (cigarettes/day), tobacco chewing, betel nut, alcohol consumption, bruxism..."
                                                rows={3}
                                                variant="filled"
                                                focusBorderColor="medical.500"
                                            />
                                        </FormControl>

                                        <FormControl>
                                            <FormLabel fontWeight="semibold" color="gray.700">Oral Hygiene Practices</FormLabel>
                                            <Textarea
                                                value={generalData.oral_hygiene}
                                                onChange={(e) => handleGeneralChange('oral_hygiene', e.target.value)}
                                                placeholder="Brushing frequency (times/day), flossing, mouthwash use, tongue cleaning, last dental visit..."
                                                rows={3}
                                                variant="filled"
                                                focusBorderColor="medical.500"
                                            />
                                        </FormControl>

                                        <Flex justify="flex-end">
                                            <Button type="submit" colorScheme="medical" size="lg" px={8}>
                                                Save Consultation
                                            </Button>
                                        </Flex>
                                    </VStack>
                                </Box>
                            </TabPanel>

                            {/* Tab 2: Periodontal Examination */}
                            <TabPanel>
                                <Box as="form" onSubmit={handlePeriodontalSubmit}>
                                    <VStack spacing={6} align="stretch">
                                        <Heading size="md" color="medical.700">Periodontal Examination</Heading>
                                        <Divider borderColor="medical.200" />

                                        <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                                            <FormControl>
                                                <FormLabel fontWeight="semibold" color="gray.700">Gingival Condition</FormLabel>
                                                <Textarea
                                                    value={periodontalData.gingival_condition}
                                                    onChange={(e) => handlePeriodontalChange('gingival_condition', e.target.value)}
                                                    placeholder="Color, consistency, contour, bleeding on probing, swelling..."
                                                    rows={3}
                                                    variant="filled"
                                                    focusBorderColor="medical.500"
                                                />
                                            </FormControl>

                                            <FormControl>
                                                <FormLabel fontWeight="semibold" color="gray.700">Pocket Depth (mm)</FormLabel>
                                                <Input
                                                    type="number"
                                                    value={periodontalData.pocket_depth}
                                                    onChange={(e) => handlePeriodontalChange('pocket_depth', e.target.value)}
                                                    placeholder="e.g., 3-5 mm"
                                                    variant="filled"
                                                    focusBorderColor="medical.500"
                                                />
                                                <FormHelperText>Probing depth in millimeters</FormHelperText>
                                            </FormControl>

                                            <FormControl>
                                                <FormLabel fontWeight="semibold" color="gray.700">Attachment Loss (mm)</FormLabel>
                                                <Input
                                                    type="number"
                                                    value={periodontalData.attachment_loss}
                                                    onChange={(e) => handlePeriodontalChange('attachment_loss', e.target.value)}
                                                    placeholder="e.g., 2-4 mm"
                                                    variant="filled"
                                                    focusBorderColor="medical.500"
                                                />
                                            </FormControl>

                                            <FormControl>
                                                <FormLabel fontWeight="semibold" color="gray.700">Mobility Grade</FormLabel>
                                                <Select
                                                    value={periodontalData.mobility}
                                                    onChange={(e) => handlePeriodontalChange('mobility', e.target.value)}
                                                    variant="filled"
                                                    focusBorderColor="medical.500"
                                                >
                                                    <option>Grade I</option>
                                                    <option>Grade II</option>
                                                    <option>Grade III</option>
                                                </Select>
                                                <FormHelperText>Grade I: &lt;1mm horizontal, Grade II: &gt;1mm horizontal, Grade III: vertical mobility</FormHelperText>
                                            </FormControl>

                                            <FormControl>
                                                <FormLabel fontWeight="semibold" color="gray.700">Plaque Index</FormLabel>
                                                <Input
                                                    value={periodontalData.plaqueIndex}
                                                    onChange={(e) => handlePeriodontalChange('plaqueIndex', e.target.value)}
                                                    placeholder="e.g., 0-3 scale or percentage"
                                                    variant="filled"
                                                    focusBorderColor="medical.500"
                                                />
                                            </FormControl>

                                            <FormControl>
                                                <FormLabel fontWeight="semibold" color="gray.700">Radiographic Bone Loss</FormLabel>
                                                <Textarea
                                                    value={periodontalData.bone_loss}
                                                    onChange={(e) => handlePeriodontalChange('bone_loss', e.target.value)}
                                                    placeholder="Horizontal/vertical pattern, percentage loss, furcation involvement..."
                                                    rows={3}
                                                    variant="filled"
                                                    focusBorderColor="medical.500"
                                                />
                                            </FormControl>
                                        </SimpleGrid>

                                        <Flex justify="flex-end">
                                            <Button type="submit" colorScheme="medical" size="lg" px={8}>
                                                Save Periodontal Data
                                            </Button>
                                        </Flex>
                                    </VStack>
                                </Box>
                            </TabPanel>

                            {/* Tab 3: Dental Caries & Tooth Problems */}
                            <TabPanel>
                                <Box as="form" onSubmit={handleCariesSubmit}>
                                    <VStack spacing={6} align="stretch">
                                        <Heading size="md" color="medical.700">Dental Caries Assessment</Heading>
                                        <Divider borderColor="medical.200" />

                                        <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                                            <FormControl>
                                                <FormLabel fontWeight="semibold" color="gray.700">Tooth Number</FormLabel>
                                                <Input
                                                    value={cariesData.tooth_number}
                                                    onChange={(e) => handleCariesChange('tooth_number', e.target.value)}
                                                    placeholder="e.g., 16, 24, 38 (FDI notation)"
                                                    variant="filled"
                                                    focusBorderColor="medical.500"
                                                />
                                                <FormHelperText>Use FDI/ISO tooth numbering system</FormHelperText>
                                            </FormControl>

                                            <FormControl>
                                                <FormLabel fontWeight="semibold" color="gray.700">Caries Classification</FormLabel>
                                                <Select
                                                    value={cariesData.caries_class}
                                                    onChange={(e) => handleCariesChange('caries_class', e.target.value)}
                                                    variant="filled"
                                                    focusBorderColor="medical.500"
                                                >
                                                    <option>Incipient</option>
                                                    <option>Cavitated</option>
                                                    <option>Recurrent</option>
                                                </Select>
                                            </FormControl>

                                            <FormControl>
                                                <FormLabel fontWeight="semibold" color="gray.700">Pain Characteristics</FormLabel>
                                                <Textarea
                                                    value={cariesData.pain}
                                                    onChange={(e) => handleCariesChange('pain', e.target.value)}
                                                    placeholder="Spontaneous/triggered, duration, intensity, radiation, relieving/aggravating factors..."
                                                    rows={3}
                                                    variant="filled"
                                                    focusBorderColor="medical.500"
                                                />
                                            </FormControl>

                                            <FormControl>
                                                <FormLabel fontWeight="semibold" color="gray.700">Pulp Vitality Test Result</FormLabel>
                                                <Input
                                                    value={cariesData.pulp_test}
                                                    onChange={(e) => handleCariesChange('pulp_test', e.target.value)}
                                                    placeholder="Normal/responsive/non-responsive/hyperemic..."
                                                    variant="filled"
                                                    focusBorderColor="medical.500"
                                                />
                                            </FormControl>

                                            <FormControl>
                                                <FormLabel fontWeight="semibold" color="gray.700">Restorations Present</FormLabel>
                                                <Textarea
                                                    value={cariesData.restorations}
                                                    onChange={(e) => handleCariesChange('restorations', e.target.value)}
                                                    placeholder="Existing fillings, crowns, inlays, onlays, condition of restorations..."
                                                    rows={3}
                                                    variant="filled"
                                                    focusBorderColor="medical.500"
                                                />
                                            </FormControl>

                                            <FormControl>
                                                <FormLabel fontWeight="semibold" color="gray.700">Radiographic Findings</FormLabel>
                                                <Textarea
                                                    value={cariesData.radiograph}
                                                    onChange={(e) => handleCariesChange('radiograph', e.target.value)}
                                                    placeholder="Depth of caries, proximity to pulp, periapical pathology, interproximal lesions..."
                                                    rows={3}
                                                    variant="filled"
                                                    focusBorderColor="medical.500"
                                                />
                                            </FormControl>
                                        </SimpleGrid>

                                        <Flex justify="flex-end">
                                            <Button type="submit" colorScheme="medical" size="lg" px={8}>
                                                Save Caries Data
                                            </Button>
                                        </Flex>
                                    </VStack>
                                </Box>
                            </TabPanel>

                            {/* Tab 4: Orthodontic Case */}
                            <TabPanel>
                                <Box as="form" onSubmit={handleOrthoSubmit}>
                                    <VStack spacing={6} align="stretch">
                                        <Heading size="md" color="medical.700">Orthodontic Assessment</Heading>
                                        <Divider borderColor="medical.200" />

                                        <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                                            <FormControl>
                                                <FormLabel fontWeight="semibold" color="gray.700">Malocclusion Type</FormLabel>
                                                <Select
                                                    value={orthoData.malocclusion}
                                                    onChange={(e) => handleOrthoChange('malocclusion', e.target.value)}
                                                    variant="filled"
                                                    focusBorderColor="medical.500"
                                                >
                                                    <option>Class I</option>
                                                    <option>Class II</option>
                                                    <option>Class III</option>
                                                </Select>
                                                <FormHelperText>Angle's Classification</FormHelperText>
                                            </FormControl>

                                            <FormControl>
                                                <FormLabel fontWeight="semibold" color="gray.700">Overjet (mm)</FormLabel>
                                                <Input
                                                    type="number"
                                                    step="0.5"
                                                    value={orthoData.overjet}
                                                    onChange={(e) => handleOrthoChange('overjet', e.target.value)}
                                                    placeholder="e.g., 2-4 mm normal"
                                                    variant="filled"
                                                    focusBorderColor="medical.500"
                                                />
                                            </FormControl>

                                            <FormControl>
                                                <FormLabel fontWeight="semibold" color="gray.700">Overbite (mm)</FormLabel>
                                                <Input
                                                    type="number"
                                                    step="0.5"
                                                    value={orthoData.overbite}
                                                    onChange={(e) => handleOrthoChange('overbite', e.target.value)}
                                                    placeholder="e.g., 2-3 mm normal"
                                                    variant="filled"
                                                    focusBorderColor="medical.500"
                                                />
                                            </FormControl>

                                            <FormControl>
                                                <FormLabel fontWeight="semibold" color="gray.700">Crowding/Spacing</FormLabel>
                                                <Textarea
                                                    value={orthoData.crowding}
                                                    onChange={(e) => handleOrthoChange('crowding', e.target.value)}
                                                    placeholder="Severity (mild/moderate/severe), affected arch (maxillary/mandibular), specific teeth involved..."
                                                    rows={3}
                                                    variant="filled"
                                                    focusBorderColor="medical.500"
                                                />
                                            </FormControl>

                                            <FormControl gridColumn={{ md: "span 2" }}>
                                                <FormLabel fontWeight="semibold" color="gray.700">Cephalometric Analysis</FormLabel>
                                                <Textarea
                                                    value={orthoData.cephalometric}
                                                    onChange={(e) => handleOrthoChange('cephalometric', e.target.value)}
                                                    placeholder="SNA, SNB, ANB angle, FMA, IMPA, other measurements, skeletal pattern, growth pattern..."
                                                    rows={4}
                                                    variant="filled"
                                                    focusBorderColor="medical.500"
                                                />
                                            </FormControl>
                                        </SimpleGrid>

                                        <Flex justify="flex-end">
                                            <Button type="submit" colorScheme="medical" size="lg" px={8}>
                                                Save Orthodontic Data
                                            </Button>
                                        </Flex>
                                    </VStack>
                                </Box>
                            </TabPanel>
                        </TabPanels>
                    </Tabs>
                </Card>

                {/* Info Card */}
                <Card mt={6} bg="medical.50">
                    <CardBody>
                        <Flex align="center" gap={3}>
                            <CheckCircleIcon color="#0284c7" boxSize={5} />
                            <Box>
                                <Text fontWeight="bold" color="medical.800">Clinical Documentation Tip</Text>
                                <Text fontSize="sm" color="medical.700">
                                    Complete all relevant sections based on patient's chief complaint. Each form saves separately.
                                    Review data before finalizing treatment plan.
                                </Text>
                            </Box>
                        </Flex>
                    </CardBody>
                </Card>
            </Container>
        </Box>
    );
};

export default DentalConsultationForm;