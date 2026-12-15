import React, { useState } from "react";
import {
    Box,
    Container,
    Heading,
    Text,
    FormControl,
    FormLabel,
    Input,
    Textarea,
    Select,
    Checkbox,
    Button,
    VStack,
    HStack,
    SimpleGrid,
    Tabs,
    TabList,
    TabPanels,
    Tab,
    TabPanel,
    Card,
    CardBody,
    CardHeader,
    Divider,
    Alert,
    AlertIcon,
    IconButton,
    useToast,
    RadioGroup,
    Radio,
    NumberInput,
    NumberInputField,
    Badge,
    Wrap,
    WrapItem,
    Tag,
    TagLabel,
    TagCloseButton,
    Progress,
    Slider,
    SliderTrack,
    SliderFilledTrack,
    SliderThumb,
    Table,
    Thead,
    Tbody,
    Tr,
    Th,
    Td,
    Accordion,
    AccordionItem,
    AccordionButton,
    AccordionPanel,
    AccordionIcon,
    Grid,
    GridItem,
} from "@chakra-ui/react";
import { AddIcon, DeleteIcon, CalendarIcon, TimeIcon } from "@chakra-ui/icons";

const NeurologyForm = () => {
    const toast = useToast();
    const [activeTab, setActiveTab] = useState(0);

    // Static options
    const genderOptions = ["Male", "Female", "Other"];
    const headacheTypes = ["Migraine", "Tension", "Cluster", "Thunderclap", "Chronic Daily"];
    const seizureTypes = ["Focal", "Generalized Tonic-Clonic", "Absence", "Myoclonic", "Atonic", "Status Epilepticus"];
    const weaknessPatterns = ["Hemiparesis", "Paraparesis", "Quadriparesis", "Monoparesis", "Proximal", "Distal"];
    const cranialNerves = [
        "I - Olfactory", "II - Optic", "III - Oculomotor", "IV - Trochlear",
        "V - Trigeminal", "VI - Abducens", "VII - Facial", "VIII - Vestibulocochlear",
        "IX - Glossopharyngeal", "X - Vagus", "XI - Accessory", "XII - Hypoglossal"
    ];
    const mrcScale = ["0: No contraction", "1: Flicker", "2: Movement with gravity eliminated",
        "3: Movement against gravity", "4: Movement against resistance", "5: Normal power"];

    const [formData, setFormData] = useState({
        // SECTION 1: Patient Demographics
        patientId: "NEURO-2024-00789",
        mrn: "65432198",
        name: "Jennifer Martinez",
        dob: "1985-11-30",
        age: "38",
        gender: "Female",
        contactPhone: "+1 (555) 456-7890",
        contactEmail: "j.martinez@email.com",
        address: "101 Neuro Street, Suite 202",

        height: "162",
        weight: "58",
        bmi: "22.1",
        allergies: "Iodinated contrast, Lamotrigine (rash)",
        pastMedicalHistory: "Migraine with aura (since age 25), Depression, Generalized Anxiety Disorder",
        pastSurgicalHistory: "Appendectomy (2008), C-section (2015)",
        familyHistory: "Mother: Alzheimer's disease (age 72), Father: Essential tremor, Brother: Migraine",
        socialHistory: "Non-smoker, occasional wine (1-2 glasses/week), Software engineer, regular exercise 3x/week",
        smokingStatus: "Never",
        alcoholUse: "Occasional",
        occupation: "Software Engineer",
        lifestyle: "Active, healthy diet, good sleep hygiene",

        // SECTION 2: Presenting Complaint
        chiefComplaint: "Recurrent headaches with visual disturbances and right arm weakness",
        onset: "2024-01-15",
        duration: "6 weeks",
        progression: "Increasing frequency and severity",

        // Headache Details
        headacheType: "Migraine",
        headacheLocation: "Left hemicranial, retro-orbital",
        headacheSeverity: "8",
        headacheTriggers: "Stress, lack of sleep, bright lights",
        headacheDuration: "4-24 hours",

        // Weakness
        weaknessPresent: "Yes",
        weaknessSide: "Right",
        weaknessLimb: "Upper limb",
        weaknessPattern: "Distal",

        // Other Symptoms
        numbness: "Yes - right hand fingertips",
        paresthesia: "Yes - pins and needles in right hand",
        tremors: "No",
        involuntaryMovements: "No",

        // Seizures
        seizures: "No",
        seizureType: "N/A",
        seizureFrequency: "N/A",

        // Speech/Language
        speechChanges: "Yes - occasional word-finding difficulty",
        languageChanges: "Mild expressive aphasia during episodes",

        // Vision
        visionChanges: "Yes - scintillating scotoma before headaches",
        diplopia: "No",

        // Balance
        dizziness: "Yes - lightheadedness",
        vertigo: "No",
        balanceIssues: "Mild unsteadiness during attacks",

        // Cognitive
        cognitiveChanges: "Yes - brain fog, mild memory lapses",
        memoryChanges: "Short-term memory difficulty during episodes",

        // Pain
        neuropathicPain: "No",
        radicularPain: "No",

        // General
        symptomTriggers: "Stress, sleep deprivation, hormonal changes",
        symptomRelievers: "Dark room, sleep, sumatriptan",
        overallSeverity: "7",

        // SECTION 3: Neurological Examination
        // Mental Status
        mentalStatusOrientation: "Oriented to person, place, time (x3)",
        memoryRegistration: "Able to register 3 items",
        memoryRecall: "Recall 2/3 items at 5 minutes",
        cognition: "Mini-Cog: 4/5, MMSE: 28/30",

        // Cranial Nerves
        cranialNerveFindings: "I: Intact, II: Visual fields full, III/IV/VI: EOMI, no ptosis, V: Facial sensation intact, VII: Facial symmetry normal, VIII: Hearing normal, IX/X: Gag present, XI: SCM/trapezius strength normal, XII: Tongue midline",

        // Motor Examination
        motorTone: "Normal tone throughout",
        motorPower: "Right arm: 4/5 distal, 5/5 proximal; Left: 5/5 throughout; Legs: 5/5 throughout",
        muscleBulk: "Normal bulk, no wasting",

        // Reflexes
        reflexesBiceps: "2+ bilaterally",
        reflexesTriceps: "2+ bilaterally",
        reflexesKnee: "2+ bilaterally",
        reflexesAnkle: "2+ bilaterally",
        plantarResponse: "Flexor bilaterally",

        // Sensory Examination
        sensoryPain: "Intact throughout",
        sensoryTemperature: "Intact",
        sensoryVibration: "Normal at toes and fingers",
        sensoryProprioception: "Intact",

        // Coordination
        coordinationFingerNose: "Mild dysmetria right side",
        coordinationHeelShin: "Normal",

        // Gait & Balance
        gaitNormal: "Normal base, arm swing symmetrical",
        rombergTest: "Negative",
        tandemWalk: "Able to perform",

        // Special Tests
        babinski: "Negative",
        hoffmann: "Negative",
        lhermitte: "Negative",

        // Functional Status
        adls: "Independent in all ADLs",
        mobility: "Fully mobile, drives independently",

        // SECTION 4: Investigations Ordered
        // Laboratory Tests
        labTests: ["CBC", "Electrolytes", "Thyroid Function", "ESR", "CRP", "Autoimmune Panel"],

        // Neuroimaging
        imagingOrdered: ["MRI Brain", "MR Angiography"],
        ctBrain: "Not done",
        mriBrain: "Scheduled",
        mrAngiography: "Scheduled",
        mriSpine: "Not indicated",

        // Electrophysiology
        eegOrdered: "Consider if atypical features",
        ncsOrdered: "Not indicated",
        emgOrdered: "Not indicated",

        // Other Tests
        lumbarPuncture: "Consider if MRI negative",
        geneticTesting: "Consider family history",
        metabolicPanel: "Basic metabolic panel ordered",

        // SECTION 5: Analysis of Investigation Reports
        cbcResults: "Normal",
        electrolyteResults: "Normal",
        thyroidResults: "TSH: 2.1 mIU/L (normal)",
        esrCrpResults: "ESR: 15 mm/hr, CRP: 3 mg/L",
        autoimmuneResults: "ANA: Negative",

        mriFindings: "Pending",
        mrAngioFindings: "Pending",

        eegResults: "Not done",
        ncsResults: "Not done",

        comparisonPrevious: "No previous imaging for comparison",

        // SECTION 6: Provisional/Final Diagnosis
        primaryDiagnosis: "Migraine with aura",
        secondaryDiagnosis: "Possible migraine-associated transient focal neurological deficits",
        icd10Code: "G43.109",
        diseaseClassification: "Migraine with aura, without status migrainosus, not intractable",
        severity: "Moderate",
        stage: "Chronic episodic",
        comorbidities: "Anxiety, Depression",

        // SECTION 7: Management Plan
        // Medical Treatment
        medications: [
            { name: "Sumatriptan", dose: "50 mg", route: "Oral", frequency: "PRN for acute attacks", duration: "As needed", purpose: "Acute migraine" },
            { name: "Propranolol", dose: "40 mg", route: "Oral", frequency: "Twice daily", duration: "3 months trial", purpose: "Migraine prophylaxis" },
            { name: "Magnesium", dose: "400 mg", route: "Oral", frequency: "Daily", duration: "Long-term", purpose: "Migraine prevention" }
        ],

        // Symptom Control
        painManagement: "NSAIDs for breakthrough pain",
        spasticityManagement: "Not applicable",
        seizureControl: "Not applicable",

        // Lifestyle & Rehabilitation
        lifestyleRecommendations: "Regular sleep schedule, stress management, hydration, trigger avoidance",
        rehabilitation: "Cognitive behavioral therapy for migraine management",

        // Procedures
        surgicalPlan: "Not indicated",
        endovascular: "Not indicated",
        botulinumToxin: "Consider if chronic migraine develops",

        // Therapies
        physiotherapy: "Not currently needed",
        occupationalTherapy: "Not currently needed",
        speechTherapy: "Not currently needed",

        // Follow-up
        followUpTiming: "8 weeks",
        repeatImaging: "Only if symptoms change",
        repeatLabs: "Thyroid function in 6 months",
        monitoring: "Headache diary, frequency/severity tracking",
        warningSigns: "Sudden severe headache, focal weakness lasting >24h, seizure, confusion",

        // SECTION 8: Physician Notes
        clinicalObservations: "38-year-old female with classic migraine with aura presentation. Neurological exam shows mild right distal weakness during attacks but normal interictally. Likely migraine-associated phenomena.",
        patientQuestions: "Will this progress? Is it a stroke risk? Can I still drive?",
        caregiverQuestions: "How to assist during attacks? When to seek emergency care?",
        educationProvided: "Migraine pathophysiology, trigger identification, medication use, lifestyle modifications",
        referrals: ["Headache Specialist", "Neuropsychology", "Physical Therapy for stress management"],
        multidisciplinaryCare: "Consider neurology, psychiatry, physical therapy team approach"
    });

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        if (type === "checkbox") {
            const arr = formData[name] || [];
            if (checked) {
                setFormData({ ...formData, [name]: [...arr, value] });
            } else {
                setFormData({ ...formData, [name]: arr.filter(item => item !== value) });
            }
        } else {
            setFormData({ ...formData, [name]: value });
        }
    };

    const handleArrayChange = (index, field, value, arrayName) => {
        const updatedArray = [...formData[arrayName]];
        if (!updatedArray[index]) updatedArray[index] = {};
        updatedArray[index][field] = value;
        setFormData({ ...formData, [arrayName]: updatedArray });
    };

    const addArrayItem = (arrayName, template) => {
        setFormData({ ...formData, [arrayName]: [...formData[arrayName], template] });
    };

    const removeArrayItem = (index, arrayName) => {
        const updatedArray = formData[arrayName].filter((_, i) => i !== index);
        setFormData({ ...formData, [arrayName]: updatedArray });
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        console.log("Neurology Form Data:", formData);
        toast({
            title: "Form Submitted",
            description: "Neurology encounter form has been saved successfully.",
            status: "success",
            duration: 5000,
            isClosable: true,
        });
    };

    const handleNextTab = () => {
        setActiveTab((prev) => Math.min(prev + 1, 7));
    };

    const handlePrevTab = () => {
        setActiveTab((prev) => Math.max(prev - 1, 0));
    };

    return (
        <Container maxW="container.xl" py={6} px={{ base: 2, md: 4 }}>
            <VStack spacing={6} align="stretch">
                {/* Header */}
                <Box textAlign="left" bg="gray.50" p={6} borderRadius="lg" borderLeft="1px solid" borderLeftColor="medical.600">
                    <Heading color="medical.700" mb={2} fontSize={{ base: "2xl", md: "3xl" }}>
                        Neurology Patient Encounter Form
                    </Heading>
                    <Text color="gray.600" fontSize={{ base: "sm", md: "md" }}>
                        Comprehensive neurological assessment and management tool
                    </Text>
                    <HStack 
                        justify={{ base: "flex-start", md: "center" }} 
                        mt={4} 
                        spacing={{ base: 2, md: 4 }}
                        flexWrap="wrap"
                    >
                        <Badge colorScheme="blue" fontSize={{ base: "xs", md: "sm" }} px={2} py={1}>
                            Patient ID: {formData.patientId}
                        </Badge>
                        <Badge colorScheme="green" fontSize={{ base: "xs", md: "sm" }} px={2} py={1}>
                            Age: {formData.age} years
                        </Badge>
                        <Badge colorScheme="purple" fontSize={{ base: "xs", md: "sm" }} px={2} py={1}>
                            Suspected: {formData.primaryDiagnosis}
                        </Badge>
                    </HStack>
                </Box>

                <Alert status="info" borderRadius="lg" variant="left-accent">
                    <AlertIcon />
                    <Box>
                        <Text fontSize={{ base: "sm", md: "md" }}>
                            {formData.primaryDiagnosis} | Onset: {formData.duration} ago | Severity: {formData.severity}
                        </Text>
                    </Box>
                </Alert>

                {/* Tabs Navigation */}
                <Card borderRadius="lg" boxShadow="sm">
                    <CardBody p={0}>
                        <Tabs index={activeTab} onChange={setActiveTab} isLazy colorScheme="medical" isFitted={false}>
                            <TabList 
                                overflowX="auto" 
                                overflowY="hidden" 
                                px={{ base: 2, md: 4 }}
                                py={0}
                                borderBottomWidth="2px"
                                borderBottomColor="gray.200"
                                gap={{ base: 1, md: 2 }}
                                css={{
                                    "&::-webkit-scrollbar": {
                                        height: "6px",
                                    },
                                    "&::-webkit-scrollbar-track": {
                                        background: "transparent",
                                    },
                                    "&::-webkit-scrollbar-thumb": {
                                        background: "#cbd5e0",
                                        borderRadius: "3px",
                                    },
                                }}
                            >
                                <Tab _selected={{ color: "medical.600", borderBottomColor: "medical.600", fontWeight: "600" }} whiteSpace="nowrap" fontSize={{ base: "sm", md: "md" }}>Demographics</Tab>
                                <Tab _selected={{ color: "medical.600", borderBottomColor: "medical.600", fontWeight: "600" }} whiteSpace="nowrap" fontSize={{ base: "sm", md: "md" }}>Symptoms</Tab>
                                <Tab _selected={{ color: "medical.600", borderBottomColor: "medical.600", fontWeight: "600" }} whiteSpace="nowrap" fontSize={{ base: "sm", md: "md" }}>Neuro Exam</Tab>
                                <Tab _selected={{ color: "medical.600", borderBottomColor: "medical.600", fontWeight: "600" }} whiteSpace="nowrap" fontSize={{ base: "sm", md: "md" }}>Investigations</Tab>
                                <Tab _selected={{ color: "medical.600", borderBottomColor: "medical.600", fontWeight: "600" }} whiteSpace="nowrap" fontSize={{ base: "sm", md: "md" }}>Analysis</Tab>
                                <Tab _selected={{ color: "medical.600", borderBottomColor: "medical.600", fontWeight: "600" }} whiteSpace="nowrap" fontSize={{ base: "sm", md: "md" }}>Diagnosis</Tab>
                                <Tab _selected={{ color: "medical.600", borderBottomColor: "medical.600", fontWeight: "600" }} whiteSpace="nowrap" fontSize={{ base: "sm", md: "md" }}>Management</Tab>
                                <Tab _selected={{ color: "medical.600", borderBottomColor: "medical.600", fontWeight: "600" }} whiteSpace="nowrap" fontSize={{ base: "sm", md: "md" }}>Notes</Tab>
                            </TabList>

                            <TabPanels>
                                {/* TAB 1: Patient Demographics */}
                                <TabPanel py={6} px={{ base: 3, md: 6 }}>
                                    <VStack spacing={6} align="stretch">
                                        {/* Patient Identification */}
                                        <Card borderRadius="lg" boxShadow="sm">
                                            <CardHeader bg="medical.50">
                                                <Heading size="md">Patient Identification</Heading>
                                            </CardHeader>
                                            <CardBody>
                                                <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={4}>
                                                    <FormControl>
                                                        <FormLabel>Patient ID</FormLabel>
                                                        <Input name="patientId" value={formData.patientId} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>MRN</FormLabel>
                                                        <Input name="mrn" value={formData.mrn} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Full Name</FormLabel>
                                                        <Input name="name" value={formData.name} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Date of Birth</FormLabel>
                                                        <Input type="date" name="dob" value={formData.dob} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Age</FormLabel>
                                                        <NumberInput value={formData.age}>
                                                            <NumberInputField name="age" onChange={handleChange} />
                                                        </NumberInput>
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Gender</FormLabel>
                                                        <Select name="gender" value={formData.gender} onChange={handleChange}>
                                                            {genderOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                                                        </Select>
                                                    </FormControl>
                                                </SimpleGrid>
                                            </CardBody>
                                        </Card>

                                        {/* Contact Information */}
                                        <Card borderRadius="lg" boxShadow="sm">
                                            <CardHeader bg="medical.50">
                                                <Heading size="md">Contact Information</Heading>
                                            </CardHeader>
                                            <CardBody>
                                                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                                                    <FormControl>
                                                        <FormLabel>Phone</FormLabel>
                                                        <Input name="contactPhone" value={formData.contactPhone} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Email</FormLabel>
                                                        <Input type="email" name="contactEmail" value={formData.contactEmail} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl gridColumn={{ base: "span 1", md: "span 2" }}>
                                                        <FormLabel>Address</FormLabel>
                                                        <Textarea name="address" value={formData.address} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                </SimpleGrid>
                                            </CardBody>
                                        </Card>

                                        {/* Physical Metrics */}
                                        <Card borderRadius="lg" boxShadow="sm">
                                            <CardHeader bg="medical.50">
                                                <Heading size="md">Physical Metrics</Heading>
                                            </CardHeader>
                                            <CardBody>
                                                <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
                                                    <FormControl>
                                                        <FormLabel>Height (cm)</FormLabel>
                                                        <NumberInput value={formData.height}>
                                                            <NumberInputField name="height" onChange={handleChange} />
                                                        </NumberInput>
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Weight (kg)</FormLabel>
                                                        <NumberInput value={formData.weight}>
                                                            <NumberInputField name="weight" onChange={handleChange} />
                                                        </NumberInput>
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>BMI</FormLabel>
                                                        <Input name="bmi" value={formData.bmi} onChange={handleChange} />
                                                        <Progress value={(formData.bmi / 40) * 100} size="sm" colorScheme={formData.bmi > 30 ? "red" : formData.bmi > 25 ? "orange" : "green"} mt={2} />
                                                    </FormControl>
                                                </SimpleGrid>
                                            </CardBody>
                                        </Card>

                                        {/* Medical History */}
                                        <Card borderRadius="lg" boxShadow="sm">
                                            <CardHeader bg="medical.50">
                                                <Heading size="md">Medical History</Heading>
                                            </CardHeader>
                                            <CardBody>
                                                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                                                    <VStack spacing={4}>
                                                        <FormControl>
                                                            <FormLabel>Allergies</FormLabel>
                                                            <Textarea name="allergies" value={formData.allergies} onChange={handleChange} rows={2} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Past Medical History</FormLabel>
                                                            <Textarea name="pastMedicalHistory" value={formData.pastMedicalHistory} onChange={handleChange} rows={3} />
                                                        </FormControl>
                                                    </VStack>
                                                    <VStack spacing={4}>
                                                        <FormControl>
                                                            <FormLabel>Past Surgical History</FormLabel>
                                                            <Textarea name="pastSurgicalHistory" value={formData.pastSurgicalHistory} onChange={handleChange} rows={3} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Family History</FormLabel>
                                                            <Textarea name="familyHistory" value={formData.familyHistory} onChange={handleChange} rows={3} />
                                                        </FormControl>
                                                    </VStack>
                                                </SimpleGrid>
                                            </CardBody>
                                        </Card>

                                        {/* Social History */}
                                        <Card borderRadius="lg" boxShadow="sm">
                                            <CardHeader bg="medical.50">
                                                <Heading size="md">Social & Occupational History</Heading>
                                            </CardHeader>
                                            <CardBody>
                                                <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={4}>
                                                    <FormControl>
                                                        <FormLabel>Occupation</FormLabel>
                                                        <Input name="occupation" value={formData.occupation} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Smoking Status</FormLabel>
                                                        <Select name="smokingStatus" value={formData.smokingStatus} onChange={handleChange}>
                                                            <option value="Never">Never</option>
                                                            <option value="Former">Former</option>
                                                            <option value="Current">Current</option>
                                                        </Select>
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Alcohol Use</FormLabel>
                                                        <Select name="alcoholUse" value={formData.alcoholUse} onChange={handleChange}>
                                                            <option value="None">None</option>
                                                            <option value="Occasional">Occasional</option>
                                                            <option value="Regular">Regular</option>
                                                            <option value="Heavy">Heavy</option>
                                                        </Select>
                                                    </FormControl>
                                                    <FormControl gridColumn={{ base: "span 1", md: "span 3" }}>
                                                        <FormLabel>Lifestyle</FormLabel>
                                                        <Textarea name="lifestyle" value={formData.lifestyle} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                    <FormControl gridColumn={{ base: "span 1", md: "span 3" }}>
                                                        <FormLabel>Social History</FormLabel>
                                                        <Textarea name="socialHistory" value={formData.socialHistory} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                </SimpleGrid>
                                            </CardBody>
                                        </Card>
                                    </VStack>
                                </TabPanel>

                                {/* TAB 2: Presenting Complaint */}
                                <TabPanel py={6} px={{ base: 3, md: 6 }}>
                                    <Card borderRadius="lg" boxShadow="sm">
                                        <CardHeader bg="medical.50">
                                            <Heading size="md">Presenting Complaint & Symptoms</Heading>
                                        </CardHeader>
                                        <CardBody>
                                               <VStack spacing={6} align="stretch" width="100%">
                                                {/* Chief Complaint */}
                                                <FormControl>
                                                    <FormLabel>Chief Complaint</FormLabel>
                                                    <Textarea name="chiefComplaint" value={formData.chiefComplaint} onChange={handleChange} rows={2} />
                                                </FormControl>

                                                {/* Onset & Duration */}
                                                <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
                                                    <FormControl>
                                                        <FormLabel>Onset Date</FormLabel>
                                                        <Input type="date" name="onset" value={formData.onset} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Duration</FormLabel>
                                                        <Input name="duration" value={formData.duration} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Progression</FormLabel>
                                                        <Select name="progression" value={formData.progression} onChange={handleChange}>
                                                            <option value="Improving">Improving</option>
                                                            <option value="Stable">Stable</option>
                                                            <option value="Worsening">Worsening</option>
                                                            <option value="Fluctuating">Fluctuating</option>
                                                        </Select>
                                                    </FormControl>
                                                </SimpleGrid>

                                                <Divider />

                                                {/* Headache Details */}
                                                <Box width="100%">
                                                    <Heading size="sm" mb={4} color="medical.600">Headache Details</Heading>
                                                    <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={4}>
                                                        <FormControl>
                                                            <FormLabel>Headache Type</FormLabel>
                                                            <Select name="headacheType" value={formData.headacheType} onChange={handleChange}>
                                                                <option value="">Select type</option>
                                                                {headacheTypes.map(type => <option key={type} value={type}>{type}</option>)}
                                                            </Select>
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Location</FormLabel>
                                                            <Input name="headacheLocation" value={formData.headacheLocation} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Severity (0-10)</FormLabel>
                                                            <HStack>
                                                                <Slider
                                                                    aria-label="headache-severity"
                                                                    value={parseInt(formData.headacheSeverity)}
                                                                    min={0}
                                                                    max={10}
                                                                    step={1}
                                                                    onChange={(val) => setFormData({ ...formData, headacheSeverity: val.toString() })}
                                                                >
                                                                    <SliderTrack>
                                                                        <SliderFilledTrack bg="red.500" />
                                                                    </SliderTrack>
                                                                    <SliderThumb />
                                                                </Slider>
                                                                <Text fontWeight="bold" minW="2rem">{formData.headacheSeverity}/10</Text>
                                                            </HStack>
                                                        </FormControl>
                                                    </SimpleGrid>
                                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4} mt={4}>
                                                        <FormControl>
                                                            <FormLabel>Triggers</FormLabel>
                                                            <Textarea name="headacheTriggers" value={formData.headacheTriggers} onChange={handleChange} rows={2} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Duration</FormLabel>
                                                            <Input name="headacheDuration" value={formData.headacheDuration} onChange={handleChange} />
                                                        </FormControl>
                                                    </SimpleGrid>
                                                </Box>

                                                <Divider />

                                                {/* Weakness & Sensory */}
                                                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6} width="100%">
                                                    <VStack spacing={4} align="stretch" width="100%">
                                                        <Heading size="sm" color="medical.600">Weakness/Paresis</Heading>
                                                        <FormControl>
                                                            <FormLabel>Present?</FormLabel>
                                                            <Select name="weaknessPresent" value={formData.weaknessPresent} onChange={handleChange}>
                                                                <option value="No">No</option>
                                                                <option value="Yes">Yes</option>
                                                            </Select>
                                                        </FormControl>
                                                        {formData.weaknessPresent === "Yes" && (
                                                            <>
                                                                <FormControl>
                                                                    <FormLabel>Side</FormLabel>
                                                                    <Select name="weaknessSide" value={formData.weaknessSide} onChange={handleChange}>
                                                                        <option value="Left">Left</option>
                                                                        <option value="Right">Right</option>
                                                                        <option value="Bilateral">Bilateral</option>
                                                                    </Select>
                                                                </FormControl>
                                                                <FormControl>
                                                                    <FormLabel>Pattern</FormLabel>
                                                                    <Select name="weaknessPattern" value={formData.weaknessPattern} onChange={handleChange}>
                                                                        {weaknessPatterns.map(pattern => <option key={pattern} value={pattern}>{pattern}</option>)}
                                                                    </Select>
                                                                </FormControl>
                                                            </>
                                                        )}
                                                    </VStack>
                                                    <VStack spacing={4} align="stretch" width="100%">
                                                        <Heading size="sm" color="medical.600">Sensory Symptoms</Heading>
                                                        <FormControl>
                                                            <FormLabel>Numbness</FormLabel>
                                                            <Textarea name="numbness" value={formData.numbness} onChange={handleChange} rows={2} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Paresthesia</FormLabel>
                                                            <Textarea name="paresthesia" value={formData.paresthesia} onChange={handleChange} rows={2} />
                                                        </FormControl>
                                                    </VStack>
                                                </SimpleGrid>

                                                <Divider />

                                                {/* Seizures & Movement */}
                                                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6} width="100%">
                                                    <VStack spacing={4} align="stretch" width="100%">
                                                        <Heading size="sm" color="medical.600">Seizures & Movement</Heading>
                                                        <FormControl>
                                                            <FormLabel>Seizures Present?</FormLabel>
                                                            <Select name="seizures" value={formData.seizures} onChange={handleChange}>
                                                                <option value="No">No</option>
                                                                <option value="Yes">Yes</option>
                                                            </Select>
                                                        </FormControl>
                                                        {formData.seizures === "Yes" && (
                                                            <>
                                                                <FormControl>
                                                                    <FormLabel>Seizure Type</FormLabel>
                                                                    <Select name="seizureType" value={formData.seizureType} onChange={handleChange}>
                                                                        {seizureTypes.map(type => <option key={type} value={type}>{type}</option>)}
                                                                    </Select>
                                                                </FormControl>
                                                                <FormControl>
                                                                    <FormLabel>Frequency</FormLabel>
                                                                    <Input name="seizureFrequency" value={formData.seizureFrequency} onChange={handleChange} />
                                                                </FormControl>
                                                            </>
                                                        )}
                                                        <FormControl>
                                                            <FormLabel>Tremors</FormLabel>
                                                            <Select name="tremors" value={formData.tremors} onChange={handleChange}>
                                                                <option value="No">No</option>
                                                                <option value="Yes">Yes</option>
                                                                <option value="Occasional">Occasional</option>
                                                            </Select>
                                                        </FormControl>
                                                    </VStack>
                                                    <VStack spacing={4} align="stretch" width="100%">
                                                        <Heading size="sm" color="medical.600">Speech & Vision</Heading>
                                                        <FormControl>
                                                            <FormLabel>Speech Changes</FormLabel>
                                                            <Textarea name="speechChanges" value={formData.speechChanges} onChange={handleChange} rows={2} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Vision Changes</FormLabel>
                                                            <Textarea name="visionChanges" value={formData.visionChanges} onChange={handleChange} rows={2} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Diplopia</FormLabel>
                                                            <Select name="diplopia" value={formData.diplopia} onChange={handleChange}>
                                                                <option value="No">No</option>
                                                                <option value="Yes">Yes</option>
                                                                <option value="Intermittent">Intermittent</option>
                                                            </Select>
                                                        </FormControl>
                                                    </VStack>
                                                </SimpleGrid>

                                                <Divider />

                                                {/* Balance & Cognitive */}
                                                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6} width="100%">
                                                    <VStack spacing={4} align="stretch" width="100%">
                                                        <Heading size="sm" color="medical.600">Balance & Coordination</Heading>
                                                        <FormControl>
                                                            <FormLabel>Dizziness</FormLabel>
                                                            <Select name="dizziness" value={formData.dizziness} onChange={handleChange}>
                                                                <option value="No">No</option>
                                                                <option value="Yes">Yes</option>
                                                                <option value="Positional">Positional</option>
                                                            </Select>
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Vertigo</FormLabel>
                                                            <Select name="vertigo" value={formData.vertigo} onChange={handleChange}>
                                                                <option value="No">No</option>
                                                                <option value="Yes">Yes</option>
                                                            </Select>
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Balance Issues</FormLabel>
                                                            <Textarea name="balanceIssues" value={formData.balanceIssues} onChange={handleChange} rows={2} />
                                                        </FormControl>
                                                    </VStack>
                                                    <VStack spacing={4} align="stretch" width="100%">
                                                        <Heading size="sm" color="medical.600">Cognitive Changes</Heading>
                                                        <FormControl>
                                                            <FormLabel>Cognitive Changes</FormLabel>
                                                            <Textarea name="cognitiveChanges" value={formData.cognitiveChanges} onChange={handleChange} rows={2} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Memory Changes</FormLabel>
                                                            <Textarea name="memoryChanges" value={formData.memoryChanges} onChange={handleChange} rows={2} />
                                                        </FormControl>
                                                    </VStack>
                                                </SimpleGrid>

                                                <Divider />

                                                {/* Pain & General */}
                                                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6} width="100%">
                                                    <VStack spacing={4} align="stretch" width="100%">
                                                        <Heading size="sm" color="medical.600">Pain</Heading>
                                                        <FormControl>
                                                            <FormLabel>Neuropathic Pain</FormLabel>
                                                            <Select name="neuropathicPain" value={formData.neuropathicPain} onChange={handleChange}>
                                                                <option value="No">No</option>
                                                                <option value="Yes">Yes</option>
                                                            </Select>
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Radicular Pain</FormLabel>
                                                            <Select name="radicularPain" value={formData.radicularPain} onChange={handleChange}>
                                                                <option value="No">No</option>
                                                                <option value="Yes">Yes</option>
                                                            </Select>
                                                        </FormControl>
                                                    </VStack>
                                                    <VStack spacing={4} align="stretch" width="100%">
                                                        <Heading size="sm" color="medical.600">General</Heading>
                                                        <FormControl>
                                                            <FormLabel>Symptom Triggers</FormLabel>
                                                            <Textarea name="symptomTriggers" value={formData.symptomTriggers} onChange={handleChange} rows={2} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Symptom Relievers</FormLabel>
                                                            <Textarea name="symptomRelievers" value={formData.symptomRelievers} onChange={handleChange} rows={2} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Overall Severity (0-10)</FormLabel>
                                                            <HStack>
                                                                <Slider
                                                                    aria-label="overall-severity"
                                                                    value={parseInt(formData.overallSeverity)}
                                                                    min={0}
                                                                    max={10}
                                                                    step={1}
                                                                    onChange={(val) => setFormData({ ...formData, overallSeverity: val.toString() })}
                                                                >
                                                                    <SliderTrack>
                                                                        <SliderFilledTrack bg="blue.500" />
                                                                    </SliderTrack>
                                                                    <SliderThumb />
                                                                </Slider>
                                                                <Text fontWeight="bold" minW="2rem">{formData.overallSeverity}/10</Text>
                                                            </HStack>
                                                        </FormControl>
                                                    </VStack>
                                                </SimpleGrid>
                                            </VStack>
                                        </CardBody>
                                    </Card>
                                </TabPanel>

                                {/* TAB 3: Neurological Examination */}
                                <TabPanel py={6} px={{ base: 3, md: 6 }}>
                                    <Card borderRadius="lg" boxShadow="sm">
                                        <CardHeader bg="medical.50">
                                            <Heading size="md">Neurological Examination</Heading>
                                        </CardHeader>
                                        <CardBody>
                                               <VStack spacing={6} align="stretch" width="100%">
                                                {/* Mental Status */}
                                                <Box width="100%">
                                                    <Heading size="sm" mb={4} color="medical.600">Mental Status Examination</Heading>
                                                    <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={4} width="100%">
                                                        <FormControl width="100%">
                                                            <FormLabel>Orientation</FormLabel>
                                                            <Textarea name="mentalStatusOrientation" value={formData.mentalStatusOrientation} onChange={handleChange} rows={2} />
                                                        </FormControl>
                                                        <FormControl width="100%">
                                                            <FormLabel>Memory Registration</FormLabel>
                                                            <Input name="memoryRegistration" value={formData.memoryRegistration} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl width="100%">
                                                            <FormLabel>Memory Recall</FormLabel>
                                                            <Input name="memoryRecall" value={formData.memoryRecall} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl gridColumn={{ base: "span 1", md: "span 3" }} width="100%">
                                                            <FormLabel>Cognition</FormLabel>
                                                            <Textarea name="cognition" value={formData.cognition} onChange={handleChange} rows={2} />
                                                        </FormControl>
                                                    </SimpleGrid>
                                                </Box>

                                                <Divider />

                                                {/* Cranial Nerves */}
                                                <Box width="100%">
                                                    <Heading size="sm" mb={4} color="medical.600">Cranial Nerves (I-XII)</Heading>
                                                    <FormControl width="100%">
                                                        <FormLabel>Cranial Nerve Examination Findings</FormLabel>
                                                        <Textarea name="cranialNerveFindings" value={formData.cranialNerveFindings} onChange={handleChange} rows={4} />
                                                    </FormControl>
                                                </Box>

                                                <Divider />

                                                {/* Motor Examination */}
                                                <Box width="100%">
                                                    <Heading size="sm" mb={4} color="medical.600">Motor Examination</Heading>
                                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6} width="100%">
                                                        <VStack spacing={4} align="stretch" width="100%">
                                                            <FormControl width="100%">
                                                                <FormLabel>Muscle Tone</FormLabel>
                                                                <Textarea name="motorTone" value={formData.motorTone} onChange={handleChange} rows={2} />
                                                            </FormControl>
                                                            <FormControl width="100%">
                                                                <FormLabel>Muscle Bulk</FormLabel>
                                                                <Textarea name="muscleBulk" value={formData.muscleBulk} onChange={handleChange} rows={2} />
                                                            </FormControl>
                                                        </VStack>
                                                        <VStack spacing={4} align="stretch" width="100%">
                                                            <FormControl width="100%">
                                                                <FormLabel>Motor Power (MRC Scale)</FormLabel>
                                                                <Textarea name="motorPower" value={formData.motorPower} onChange={handleChange} rows={4} />
                                                            </FormControl>
                                                        </VStack>
                                                    </SimpleGrid>
                                                </Box>

                                                <Divider />

                                                {/* Reflexes */}
                                                <Box width="100%">
                                                    <Heading size="sm" mb={4} color="medical.600">Reflexes</Heading>
                                                    <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing={4} width="100%">
                                                        <FormControl width="100%">
                                                            <FormLabel>Biceps Reflex</FormLabel>
                                                            <Input name="reflexesBiceps" value={formData.reflexesBiceps} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl width="100%">
                                                            <FormLabel>Triceps Reflex</FormLabel>
                                                            <Input name="reflexesTriceps" value={formData.reflexesTriceps} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl width="100%">
                                                            <FormLabel>Knee Reflex</FormLabel>
                                                            <Input name="reflexesKnee" value={formData.reflexesKnee} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl width="100%">
                                                            <FormLabel>Ankle Reflex</FormLabel>
                                                            <Input name="reflexesAnkle" value={formData.reflexesAnkle} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl gridColumn={{ base: "span 1", md: "span 4" }} width="100%">
                                                            <FormLabel>Plantar Response</FormLabel>
                                                            <Input name="plantarResponse" value={formData.plantarResponse} onChange={handleChange} />
                                                        </FormControl>
                                                    </SimpleGrid>
                                                </Box>

                                                <Divider />

                                                {/* Sensory Examination */}
                                                <Box width="100%">
                                                    <Heading size="sm" mb={4} color="medical.600">Sensory Examination</Heading>
                                                    <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing={4} width="100%">
                                                        <FormControl width="100%">
                                                            <FormLabel>Pain Sensation</FormLabel>
                                                            <Input name="sensoryPain" value={formData.sensoryPain} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl width="100%">
                                                            <FormLabel>Temperature Sensation</FormLabel>
                                                            <Input name="sensoryTemperature" value={formData.sensoryTemperature} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl width="100%">
                                                            <FormLabel>Vibration Sense</FormLabel>
                                                            <Input name="sensoryVibration" value={formData.sensoryVibration} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl width="100%">
                                                            <FormLabel>Proprioception</FormLabel>
                                                            <Input name="sensoryProprioception" value={formData.sensoryProprioception} onChange={handleChange} />
                                                        </FormControl>
                                                    </SimpleGrid>
                                                </Box>

                                                <Divider />

                                                {/* Coordination & Gait */}
                                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6} width="100%">
                                                    <VStack spacing={4} align="stretch" width="100%">
                                                        <Heading size="sm" color="medical.600">Coordination</Heading>
                                                        <FormControl width="100%">
                                                            <FormLabel>Finger-Nose Test</FormLabel>
                                                            <Textarea name="coordinationFingerNose" value={formData.coordinationFingerNose} onChange={handleChange} rows={2} />
                                                        </FormControl>
                                                        <FormControl width="100%">
                                                            <FormLabel>Heel-Shin Test</FormLabel>
                                                            <Textarea name="coordinationHeelShin" value={formData.coordinationHeelShin} onChange={handleChange} rows={2} />
                                                        </FormControl>
                                                    </VStack>
                                                    <VStack spacing={4} align="stretch" width="100%">
                                                        <Heading size="sm" color="medical.600">Gait & Balance</Heading>
                                                        <FormControl width="100%">
                                                            <FormLabel>Gait</FormLabel>
                                                            <Textarea name="gaitNormal" value={formData.gaitNormal} onChange={handleChange} rows={2} />
                                                        </FormControl>
                                                        <FormControl width="100%">
                                                            <FormLabel>Romberg Test</FormLabel>
                                                            <Input name="rombergTest" value={formData.rombergTest} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl width="100%">
                                                            <FormLabel>Tandem Walk</FormLabel>
                                                            <Input name="tandemWalk" value={formData.tandemWalk} onChange={handleChange} />
                                                        </FormControl>
                                                    </VStack>
                                                </SimpleGrid>

                                                <Divider />

                                                {/* Special Tests */}
                                                <Box width="100%">
                                                    <Heading size="sm" mb={4} color="medical.600">Special Tests</Heading>
                                                    <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={4} width="100%">
                                                        <FormControl width="100%">
                                                            <FormLabel>Babinski Sign</FormLabel>
                                                            <Input name="babinski" value={formData.babinski} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl width="100%">
                                                            <FormLabel>Hoffmann Sign</FormLabel>
                                                            <Input name="hoffmann" value={formData.hoffmann} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl width="100%">
                                                            <FormLabel>Lhermitte's Sign</FormLabel>
                                                            <Input name="lhermitte" value={formData.lhermitte} onChange={handleChange} />
                                                        </FormControl>
                                                    </SimpleGrid>
                                                </Box>

                                                <Divider />

                                                {/* Functional Status */}
                                                <Box width="100%">
                                                    <Heading size="sm" mb={4} color="medical.600">Functional Status</Heading>
                                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4} width="100%">
                                                        <FormControl width="100%">
                                                            <FormLabel>Activities of Daily Living (ADLs)</FormLabel>
                                                            <Textarea name="adls" value={formData.adls} onChange={handleChange} rows={2} />
                                                        </FormControl>
                                                        <FormControl width="100%">
                                                            <FormLabel>Mobility</FormLabel>
                                                            <Textarea name="mobility" value={formData.mobility} onChange={handleChange} rows={2} />
                                                        </FormControl>
                                                    </SimpleGrid>
                                                </Box>
                                            </VStack>
                                        </CardBody>
                                    </Card>
                                </TabPanel>

                                {/* TAB 4: Investigations Ordered */}
                                <TabPanel py={6} px={{ base: 3, md: 6 }}>
                                    <Card borderRadius="lg" boxShadow="sm">
                                        <CardHeader bg="medical.50">
                                            <Heading size="md">Investigations Ordered</Heading>
                                        </CardHeader>
                                        <CardBody>
                                            <VStack spacing={8} align="stretch">
                                                {/* Laboratory Tests */}
                                                <Box>
                                                    <Heading size="sm" mb={4} color="medical.600">Laboratory Tests</Heading>
                                                    <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={3} mb={4}>
                                                        {["CBC", "Electrolytes", "Thyroid Function", "ESR", "CRP", "Autoimmune Panel",
                                                            "Vitamin B12", "Folate", "Homocysteine", "Lyme Serology", "HIV", "Syphilis"].map(test => (
                                                                <Checkbox
                                                                    key={test}
                                                                    name="labTests"
                                                                    value={test}
                                                                    isChecked={formData.labTests.includes(test)}
                                                                    onChange={handleChange}
                                                                >
                                                                    {test}
                                                                </Checkbox>
                                                            ))}
                                                    </SimpleGrid>
                                                </Box>

                                                <Divider />

                                                {/* Neuroimaging */}
                                                <Box>
                                                    <Heading size="sm" mb={4} color="medical.600">Neuroimaging</Heading>
                                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                                                        <VStack spacing={4}>
                                                            <FormControl>
                                                                <FormLabel>CT Brain</FormLabel>
                                                                <Select name="ctBrain" value={formData.ctBrain} onChange={handleChange}>
                                                                    <option value="Not done">Not done</option>
                                                                    <option value="Done - normal">Done - normal</option>
                                                                    <option value="Done - abnormal">Done - abnormal</option>
                                                                    <option value="Pending">Pending</option>
                                                                </Select>
                                                            </FormControl>
                                                            <FormControl>
                                                                <FormLabel>MRI Brain</FormLabel>
                                                                <Select name="mriBrain" value={formData.mriBrain} onChange={handleChange}>
                                                                    <option value="Not done">Not done</option>
                                                                    <option value="Done - normal">Done - normal</option>
                                                                    <option value="Done - abnormal">Done - abnormal</option>
                                                                    <option value="Scheduled">Scheduled</option>
                                                                    <option value="Pending">Pending</option>
                                                                </Select>
                                                            </FormControl>
                                                        </VStack>
                                                        <VStack spacing={4}>
                                                            <FormControl>
                                                                <FormLabel>MR Angiography</FormLabel>
                                                                <Select name="mrAngiography" value={formData.mrAngiography} onChange={handleChange}>
                                                                    <option value="Not done">Not done</option>
                                                                    <option value="Done">Done</option>
                                                                    <option value="Scheduled">Scheduled</option>
                                                                    <option value="Consider">Consider if indicated</option>
                                                                </Select>
                                                            </FormControl>
                                                            <FormControl>
                                                                <FormLabel>MRI Spine</FormLabel>
                                                                <Select name="mriSpine" value={formData.mriSpine} onChange={handleChange}>
                                                                    <option value="Not indicated">Not indicated</option>
                                                                    <option value="Done">Done</option>
                                                                    <option value="Scheduled">Scheduled</option>
                                                                    <option value="Consider">Consider if indicated</option>
                                                                </Select>
                                                            </FormControl>
                                                        </VStack>
                                                    </SimpleGrid>
                                                </Box>

                                                <Divider />

                                                {/* Electrophysiology */}
                                                <Box>
                                                    <Heading size="sm" mb={4} color="medical.600">Electrophysiology</Heading>
                                                    <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
                                                        <FormControl>
                                                            <FormLabel>EEG</FormLabel>
                                                            <Select name="eegOrdered" value={formData.eegOrdered} onChange={handleChange}>
                                                                <option value="Not indicated">Not indicated</option>
                                                                <option value="Done">Done</option>
                                                                <option value="Scheduled">Scheduled</option>
                                                                <option value="Consider if atypical features">Consider if atypical features</option>
                                                            </Select>
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Nerve Conduction Study</FormLabel>
                                                            <Select name="ncsOrdered" value={formData.ncsOrdered} onChange={handleChange}>
                                                                <option value="Not indicated">Not indicated</option>
                                                                <option value="Done">Done</option>
                                                                <option value="Scheduled">Scheduled</option>
                                                                <option value="Consider">Consider if neuropathy</option>
                                                            </Select>
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>EMG</FormLabel>
                                                            <Select name="emgOrdered" value={formData.emgOrdered} onChange={handleChange}>
                                                                <option value="Not indicated">Not indicated</option>
                                                                <option value="Done">Done</option>
                                                                <option value="Scheduled">Scheduled</option>
                                                                <option value="Consider">Consider if myopathy</option>
                                                            </Select>
                                                        </FormControl>
                                                    </SimpleGrid>
                                                </Box>

                                                <Divider />

                                                {/* Other Tests */}
                                                <Box>
                                                    <Heading size="sm" mb={4} color="medical.600">Other Investigations</Heading>
                                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                                                        <FormControl>
                                                            <FormLabel>Lumbar Puncture/CSF Analysis</FormLabel>
                                                            <Select name="lumbarPuncture" value={formData.lumbarPuncture} onChange={handleChange}>
                                                                <option value="Not indicated">Not indicated</option>
                                                                <option value="Done">Done</option>
                                                                <option value="Scheduled">Scheduled</option>
                                                                <option value="Consider if MRI negative">Consider if MRI negative</option>
                                                            </Select>
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Genetic Testing</FormLabel>
                                                            <Select name="geneticTesting" value={formData.geneticTesting} onChange={handleChange}>
                                                                <option value="Not indicated">Not indicated</option>
                                                                <option value="Done">Done</option>
                                                                <option value="Consider family history">Consider family history</option>
                                                                <option value="Patient declined">Patient declined</option>
                                                            </Select>
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Metabolic Panel</FormLabel>
                                                            <Input name="metabolicPanel" value={formData.metabolicPanel} onChange={handleChange} />
                                                        </FormControl>
                                                    </SimpleGrid>
                                                </Box>
                                            </VStack>
                                        </CardBody>
                                    </Card>
                                </TabPanel>

                                {/* TAB 5: Analysis of Investigation Reports */}
                                <TabPanel py={6} px={{ base: 3, md: 6 }}>
                                    <Card borderRadius="lg" boxShadow="sm">
                                        <CardHeader bg="medical.50">
                                            <Heading size="md">Analysis of Investigation Reports</Heading>
                                        </CardHeader>
                                        <CardBody>
                                               <VStack spacing={6} align="stretch" width="100%">
                                                {/* Laboratory Results */}
                                                <Box width="100%">
                                                    <Heading size="sm" mb={4} color="medical.600">Laboratory Results</Heading>
                                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6} width="100%">
                                                        <VStack spacing={4} align="stretch" width="100%">
                                                            <FormControl>
                                                                <FormLabel>CBC Results</FormLabel>
                                                                <Textarea name="cbcResults" value={formData.cbcResults} onChange={handleChange} rows={2} />
                                                            </FormControl>
                                                            <FormControl>
                                                                <FormLabel>Electrolyte Results</FormLabel>
                                                                <Textarea name="electrolyteResults" value={formData.electrolyteResults} onChange={handleChange} rows={2} />
                                                            </FormControl>
                                                            <FormControl>
                                                                <FormLabel>Thyroid Function Results</FormLabel>
                                                                <Textarea name="thyroidResults" value={formData.thyroidResults} onChange={handleChange} rows={2} />
                                                            </FormControl>
                                                        </VStack>
                                                        <VStack spacing={4} align="stretch" width="100%">
                                                            <FormControl>
                                                                <FormLabel>ESR/CRP Results</FormLabel>
                                                                <Textarea name="esrCrpResults" value={formData.esrCrpResults} onChange={handleChange} rows={2} />
                                                            </FormControl>
                                                            <FormControl>
                                                                <FormLabel>Autoimmune Results</FormLabel>
                                                                <Textarea name="autoimmuneResults" value={formData.autoimmuneResults} onChange={handleChange} rows={2} />
                                                            </FormControl>
                                                        </VStack>
                                                    </SimpleGrid>
                                                </Box>

                                                <Divider />

                                                {/* Imaging Findings */}
                                                <Box width="100%">
                                                    <Heading size="sm" mb={4} color="medical.600">Imaging Findings</Heading>
                                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6} width="100%">
                                                        <FormControl>
                                                            <FormLabel>MRI Brain Findings</FormLabel>
                                                            <Textarea name="mriFindings" value={formData.mriFindings} onChange={handleChange} rows={3} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>MR Angiography Findings</FormLabel>
                                                            <Textarea name="mrAngioFindings" value={formData.mrAngioFindings} onChange={handleChange} rows={3} />
                                                        </FormControl>
                                                    </SimpleGrid>
                                                </Box>

                                                <Divider />

                                                {/* Electrophysiology Results */}
                                                <Box width="100%">
                                                    <Heading size="sm" mb={4} color="medical.600">Electrophysiology Results</Heading>
                                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6} width="100%">
                                                        <FormControl>
                                                            <FormLabel>EEG Results</FormLabel>
                                                            <Textarea name="eegResults" value={formData.eegResults} onChange={handleChange} rows={3} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>NCS/EMG Results</FormLabel>
                                                            <Textarea name="ncsResults" value={formData.ncsResults} onChange={handleChange} rows={3} />
                                                        </FormControl>
                                                    </SimpleGrid>
                                                </Box>

                                                <Divider />

                                                {/* Comparison */}
                                                <FormControl width="100%">
                                                    <FormLabel>Comparison with Previous Results</FormLabel>
                                                    <Textarea name="comparisonPrevious" value={formData.comparisonPrevious} onChange={handleChange} rows={3} />
                                                </FormControl>
                                            </VStack>
                                        </CardBody>
                                    </Card>
                                </TabPanel>

                                {/* TAB 6: Diagnosis */}
                                <TabPanel py={6} px={{ base: 3, md: 6 }}>
                                    <Card borderRadius="lg" boxShadow="sm">
                                        <CardHeader bg="medical.50">
                                            <Heading size="md">Provisional/Final Diagnosis</Heading>
                                        </CardHeader>
                                        <CardBody>
                                            <VStack spacing={6} align="stretch" width="100%">
                                                {/* Primary Diagnosis */}
                                                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6} width="100%">
                                                       <FormControl width="100%">
                                                        <FormLabel>Primary Diagnosis</FormLabel>
                                                        <Textarea name="primaryDiagnosis" value={formData.primaryDiagnosis} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                       <FormControl width="100%">
                                                        <FormLabel>Secondary Diagnosis</FormLabel>
                                                        <Textarea name="secondaryDiagnosis" value={formData.secondaryDiagnosis} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                       <FormControl width="100%">
                                                        <FormLabel>ICD-10 Code</FormLabel>
                                                        <Input name="icd10Code" value={formData.icd10Code} onChange={handleChange} />
                                                    </FormControl>
                                                       <FormControl width="100%">
                                                        <FormLabel>Severity</FormLabel>
                                                        <Select name="severity" value={formData.severity} onChange={handleChange}>
                                                            <option value="Mild">Mild</option>
                                                            <option value="Moderate">Moderate</option>
                                                            <option value="Severe">Severe</option>
                                                        </Select>
                                                    </FormControl>
                                                </SimpleGrid>

                                                   <FormControl width="100%">
                                                       <FormLabel>Disease Classification</FormLabel>
                                                    <Textarea name="diseaseClassification" value={formData.diseaseClassification} onChange={handleChange} rows={2} />
                                                </FormControl>

                                                   <FormControl width="100%">
                                                    <FormLabel>Disease Stage</FormLabel>
                                                    <Input name="stage" value={formData.stage} onChange={handleChange} />
                                                </FormControl>

                                                   <FormControl width="100%">
                                                    <FormLabel>Comorbidities</FormLabel>
                                                    <Textarea name="comorbidities" value={formData.comorbidities} onChange={handleChange} rows={2} />
                                                </FormControl>
                                            </VStack>
                                        </CardBody>
                                    </Card>
                                </TabPanel>

                                {/* TAB 7: Management Plan */}
                                <TabPanel py={6} px={{ base: 3, md: 6 }}>
                                    <Card borderRadius="lg" boxShadow="sm">
                                        <CardHeader bg="medical.50">
                                            <Heading size="md">Management Plan</Heading>
                                        </CardHeader>
                                        <CardBody>
                                            <VStack spacing={8} align="stretch">
                                                {/* Medical Treatment */}
                                                <Box>
                                                    <Heading size="sm" mb={4} color="medical.600">Medical Treatment</Heading>
                                                    <VStack spacing={4} align="stretch">
                                                        {formData.medications.map((med, index) => (
                                                            <Card key={index} variant="filled" size="sm">
                                                                <CardBody>
                                                                    <HStack justify="space-between" mb={3}>
                                                                        <Text fontWeight="bold">Medication #{index + 1}</Text>
                                                                        <IconButton
                                                                            aria-label="Remove medication"
                                                                            icon={<DeleteIcon />}
                                                                            size="sm"
                                                                            colorScheme="red"
                                                                            variant="ghost"
                                                                            onClick={() => removeArrayItem(index, "medications")}
                                                                        />
                                                                    </HStack>
                                                                    <SimpleGrid columns={{ base: 1, md: 2, lg: 5 }} spacing={3}>
                                                                        <FormControl>
                                                                            <FormLabel fontSize="sm">Drug Name</FormLabel>
                                                                            <Input
                                                                                value={med.name}
                                                                                onChange={(e) =>
                                                                                    handleArrayChange(index, "name", e.target.value, "medications")
                                                                                }
                                                                                size="sm"
                                                                            />
                                                                        </FormControl>
                                                                        <FormControl>
                                                                            <FormLabel fontSize="sm">Dose</FormLabel>
                                                                            <Input
                                                                                value={med.dose}
                                                                                onChange={(e) =>
                                                                                    handleArrayChange(index, "dose", e.target.value, "medications")
                                                                                }
                                                                                size="sm"
                                                                            />
                                                                        </FormControl>
                                                                        <FormControl>
                                                                            <FormLabel fontSize="sm">Route</FormLabel>
                                                                            <Input
                                                                                value={med.route}
                                                                                onChange={(e) =>
                                                                                    handleArrayChange(index, "route", e.target.value, "medications")
                                                                                }
                                                                                size="sm"
                                                                            />
                                                                        </FormControl>
                                                                        <FormControl>
                                                                            <FormLabel fontSize="sm">Frequency</FormLabel>
                                                                            <Input
                                                                                value={med.frequency}
                                                                                onChange={(e) =>
                                                                                    handleArrayChange(index, "frequency", e.target.value, "medications")
                                                                                }
                                                                                size="sm"
                                                                            />
                                                                        </FormControl>
                                                                        <FormControl>
                                                                            <FormLabel fontSize="sm">Duration</FormLabel>
                                                                            <Input
                                                                                value={med.duration}
                                                                                onChange={(e) =>
                                                                                    handleArrayChange(index, "duration", e.target.value, "medications")
                                                                                }
                                                                                size="sm"
                                                                            />
                                                                        </FormControl>
                                                                    </SimpleGrid>
                                                                    <FormControl mt={2}>
                                                                        <FormLabel fontSize="sm">Purpose</FormLabel>
                                                                        <Input
                                                                            value={med.purpose}
                                                                            onChange={(e) =>
                                                                                handleArrayChange(index, "purpose", e.target.value, "medications")
                                                                            }
                                                                            size="sm"
                                                                        />
                                                                    </FormControl>
                                                                </CardBody>
                                                            </Card>
                                                        ))}
                                                        <Button
                                                            leftIcon={<AddIcon />}
                                                            onClick={() =>
                                                                addArrayItem("medications", {
                                                                    name: "",
                                                                    dose: "",
                                                                    route: "",
                                                                    frequency: "",
                                                                    duration: "",
                                                                    purpose: ""
                                                                })
                                                            }
                                                            variant="outline"
                                                            colorScheme="medical"
                                                        >
                                                            Add Medication
                                                        </Button>
                                                    </VStack>

                                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4} mt={6}>
                                                        <FormControl>
                                                            <FormLabel>Pain Management</FormLabel>
                                                            <Textarea name="painManagement" value={formData.painManagement} onChange={handleChange} rows={2} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Seizure Control</FormLabel>
                                                            <Textarea name="seizureControl" value={formData.seizureControl} onChange={handleChange} rows={2} />
                                                        </FormControl>
                                                    </SimpleGrid>
                                                </Box>

                                                <Divider />

                                                {/* Lifestyle & Rehabilitation */}
                                                <Box>
                                                    <Heading size="sm" mb={4} color="medical.600">Lifestyle & Rehabilitation</Heading>
                                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                                                        <FormControl>
                                                            <FormLabel>Lifestyle Recommendations</FormLabel>
                                                            <Textarea name="lifestyleRecommendations" value={formData.lifestyleRecommendations} onChange={handleChange} rows={3} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Rehabilitation Plan</FormLabel>
                                                            <Textarea name="rehabilitation" value={formData.rehabilitation} onChange={handleChange} rows={3} />
                                                        </FormControl>
                                                    </SimpleGrid>
                                                </Box>

                                                <Divider />

                                                {/* Procedures & Therapies */}
                                                <Box width="100%">
                                                    <Heading size="sm" mb={4} color="medical.600">Procedures & Therapies</Heading>
                                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6} width="100%">
                                                        <VStack spacing={4} align="stretch" width="100%">
                                                            <FormControl>
                                                                <FormLabel>Surgical Plan</FormLabel>
                                                                <Textarea name="surgicalPlan" value={formData.surgicalPlan} onChange={handleChange} rows={2} />
                                                            </FormControl>
                                                            <FormControl>
                                                                <FormLabel>Endovascular Procedures</FormLabel>
                                                                <Textarea name="endovascular" value={formData.endovascular} onChange={handleChange} rows={2} />
                                                            </FormControl>
                                                            <FormControl>
                                                                <FormLabel>Botulinum Toxin/Nerve Blocks</FormLabel>
                                                                <Textarea name="botulinumToxin" value={formData.botulinumToxin} onChange={handleChange} rows={2} />
                                                            </FormControl>
                                                        </VStack>
                                                        <VStack spacing={4} align="stretch" width="100%">
                                                            <FormControl>
                                                                <FormLabel>Physiotherapy</FormLabel>
                                                                <Textarea name="physiotherapy" value={formData.physiotherapy} onChange={handleChange} rows={2} />
                                                            </FormControl>
                                                            <FormControl>
                                                                <FormLabel>Occupational Therapy</FormLabel>
                                                                <Textarea name="occupationalTherapy" value={formData.occupationalTherapy} onChange={handleChange} rows={2} />
                                                            </FormControl>
                                                            <FormControl>
                                                                <FormLabel>Speech Therapy</FormLabel>
                                                                <Textarea name="speechTherapy" value={formData.speechTherapy} onChange={handleChange} rows={2} />
                                                            </FormControl>
                                                        </VStack>
                                                    </SimpleGrid>
                                                </Box>

                                                <Divider />

                                                {/* Follow-up Plan */}
                                                <Box width="100%">
                                                    <Heading size="sm" mb={4} color="medical.600">Follow-up Plan</Heading>
                                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6} width="100%">
                                                        <VStack spacing={4} align="stretch" width="100%">
                                                            <FormControl>
                                                                <FormLabel>Follow-up Timing</FormLabel>
                                                                <Input name="followUpTiming" value={formData.followUpTiming} onChange={handleChange} />
                                                            </FormControl>
                                                            <FormControl>
                                                                <FormLabel>Repeat Imaging</FormLabel>
                                                                <Textarea name="repeatImaging" value={formData.repeatImaging} onChange={handleChange} rows={2} />
                                                            </FormControl>
                                                            <FormControl>
                                                                <FormLabel>Repeat Labs</FormLabel>
                                                                <Textarea name="repeatLabs" value={formData.repeatLabs} onChange={handleChange} rows={2} />
                                                            </FormControl>
                                                        </VStack>
                                                        <VStack spacing={4} align="stretch" width="100%">
                                                            <FormControl>
                                                                <FormLabel>Monitoring Plan</FormLabel>
                                                                <Textarea name="monitoring" value={formData.monitoring} onChange={handleChange} rows={2} />
                                                            </FormControl>
                                                            <FormControl>
                                                                <FormLabel>Warning Signs/Red Flags</FormLabel>
                                                                <Textarea name="warningSigns" value={formData.warningSigns} onChange={handleChange} rows={3} />
                                                            </FormControl>
                                                        </VStack>
                                                    </SimpleGrid>
                                                </Box>
                                            </VStack>
                                        </CardBody>
                                    </Card>
                                </TabPanel>

                                {/* TAB 8: Physician Notes */}
                                <TabPanel py={6} px={{ base: 3, md: 6 }}>
                                    <Card borderRadius="lg" boxShadow="sm">
                                        <CardHeader bg="medical.50">
                                            <Heading size="md">Physician Notes & Counseling</Heading>
                                        </CardHeader>
                                        <CardBody>
                                            <VStack spacing={6} align="stretch" width="100%">
                                                <FormControl width="100%">
                                                    <FormLabel>Clinical Observations</FormLabel>
                                                    <Textarea name="clinicalObservations" value={formData.clinicalObservations} onChange={handleChange} rows={4} />
                                                </FormControl>

                                                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6} width="100%">
                                                    <FormControl width="100%">
                                                        <FormLabel>Patient Questions</FormLabel>
                                                        <Textarea name="patientQuestions" value={formData.patientQuestions} onChange={handleChange} rows={3} />
                                                    </FormControl>
                                                    <FormControl width="100%">
                                                        <FormLabel>Caregiver Questions</FormLabel>
                                                        <Textarea name="caregiverQuestions" value={formData.caregiverQuestions} onChange={handleChange} rows={3} />
                                                    </FormControl>
                                                </SimpleGrid>

                                                <FormControl width="100%">
                                                    <FormLabel>Education Provided</FormLabel>
                                                    <Textarea name="educationProvided" value={formData.educationProvided} onChange={handleChange} rows={4} />
                                                </FormControl>

                                                <Box width="100%">
                                                    <FormLabel mb={3}>Referrals</FormLabel>
                                                    <Wrap spacing={2}>
                                                        {formData.referrals.map((ref, index) => (
                                                            <WrapItem key={index}>
                                                                <Tag size="md" colorScheme="blue">
                                                                    <TagLabel>{ref}</TagLabel>
                                                                </Tag>
                                                            </WrapItem>
                                                        ))}
                                                    </Wrap>
                                                </Box>

                                                <FormControl width="100%">
                                                    <FormLabel>Multidisciplinary Care Plan</FormLabel>
                                                    <Textarea name="multidisciplinaryCare" value={formData.multidisciplinaryCare} onChange={handleChange} rows={3} />
                                                </FormControl>
                                            </VStack>
                                        </CardBody>
                                    </Card>
                                </TabPanel>
                            </TabPanels>
                        </Tabs>
                    </CardBody>
                </Card>

                {/* Navigation Buttons */}
                <HStack 
                    justify="space-between" 
                    pt={6}
                    pb={4}
                    px={{ base: 3, md: 6 }}
                    gap={{ base: 2, md: 4 }}
                    flexWrap={{ base: "wrap", md: "nowrap" }}
                    width="100%"
                >
                    <Button
                        onClick={handlePrevTab}
                        isDisabled={activeTab === 0}
                        variant="outline"
                        colorScheme="medical"
                        leftIcon={<TimeIcon />}
                        flex={{ base: "1 1 calc(50% - 8px)", md: "0 1 auto" }}
                        minW="120px"
                    >
                        Previous
                    </Button>

                    <HStack flex={{ base: "1 1 100%", md: "0 1 auto" }} justify="center" width={{ base: "100%", md: "auto" }}>
                        <Badge 
                            colorScheme="medical" 
                            fontSize={{ base: "xs", md: "sm" }}
                            px={{ base: 2, md: 3 }}
                            py={1}
                        >
                            Step {activeTab + 1} of 8
                        </Badge>
                    </HStack>

                    {activeTab < 7 ? (
                        <Button 
                            onClick={handleNextTab} 
                            colorScheme="medical" 
                            rightIcon={<CalendarIcon />}
                            flex={{ base: "1 1 calc(50% - 8px)", md: "0 1 auto" }}
                            minW="120px"
                        >
                            Next
                        </Button>
                    ) : (
                        <Button 
                            onClick={handleSubmit} 
                            colorScheme="medical" 
                            size="lg"
                            flex={{ base: "1 1 calc(50% - 8px)", md: "0 1 auto" }}
                            minW="150px"
                        >
                            Submit Form
                        </Button>
                    )}
                </HStack>
            </VStack>
        </Container>
    );
};

export default NeurologyForm;