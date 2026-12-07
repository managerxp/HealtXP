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
    Grid,
    GridItem,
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
    AlertTitle,
    AlertDescription,
    IconButton,
    useToast,
    Radio,
    RadioGroup,
    Stack,
    NumberInput,
    NumberInputField,
    NumberInputStepper,
    NumberIncrementStepper,
    NumberDecrementStepper,
    Switch,
    Table,
    Thead,
    Tbody,
    Tr,
    Th,
    Td,
    Badge,
    Wrap,
    WrapItem,
    Tag,
    TagLabel,
    TagCloseButton,
} from "@chakra-ui/react";
import { AddIcon, DeleteIcon, CalendarIcon, TimeIcon } from "@chakra-ui/icons";

const OncologyForm = () => {
    const toast = useToast();
    const [activeTab, setActiveTab] = useState(0);

    // Static options
    const genderOptions = ["Male", "Female", "Other", "Prefer not to say"];
    const bloodTypeOptions = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
    const cancerTypes = [
        "Breast Cancer",
        "Lung Cancer",
        "Colorectal Cancer",
        "Prostate Cancer",
        "Pancreatic Cancer",
        "Leukemia",
        "Lymphoma",
        "Melanoma",
        "Ovarian Cancer",
        "Cervical Cancer",
        "Head & Neck Cancer",
        "Brain Tumor",
        "Sarcoma",
        "Multiple Myeloma",
        "Other"
    ];

    const tumorMarkers = [
        "PSA", "CA-125", "CEA", "AFP", "CA 19-9", "CA 15-3", "HER2", "EGFR",
        "BRAF", "KRAS", "BRCA1", "BRCA2", "ALK", "PD-L1", "MSI"
    ];

    const performanceStatusOptions = [
        { value: "0", label: "ECOG 0: Fully active, able to carry on all pre-disease performance" },
        { value: "1", label: "ECOG 1: Restricted in physically strenuous activity but ambulatory" },
        { value: "2", label: "ECOG 2: Ambulatory and capable of all self-care but unable to work" },
        { value: "3", label: "ECOG 3: Capable of only limited self-care, confined to bed/chair >50%" },
        { value: "4", label: "ECOG 4: Completely disabled, cannot carry on self-care" },
        { value: "5", label: "ECOG 5: Deceased" }
    ];

    const [formData, setFormData] = useState({
        // STEP 1: Patient Demographics
        patientId: "ONC-2024-00123",
        mrn: "12345678",
        fullName: "Sarah Johnson",
        age: "52",
        dob: "1972-05-15",
        gender: "Female",
        contactPhone: "+1 (555) 987-6543",
        contactEmail: "sarah.johnson@email.com",
        address: "123 Medical Ave, Suite 456",
        height: "165",
        weight: "62",
        bmi: "22.8",
        bloodType: "A+",
        allergies: "Latex, Contrast dye",
        pastMedicalHistory: "Hypertension (controlled), Osteoporosis, Previous lumpectomy 2018",
        pastCancerHistory: "Ductal carcinoma in situ (2018)",
        pastSurgicalHistory: "Lumpectomy right breast (2018), Cholecystectomy (2005)",
        familyCancerHistory: "Mother: Breast cancer at age 60, Maternal aunt: Ovarian cancer",
        geneticSyndromes: "BRCA2 mutation positive",
        smokingStatus: "Former smoker (quit 10 years ago)",
        alcoholUse: "Social drinker (1-2 drinks/week)",
        occupation: "Office administrator",
        environmentalExposures: "None reported",

        // STEP 2: Presenting Complaints
        chiefComplaint: "Right breast lump noticed 3 weeks ago, increasing in size",
        symptomOnset: "2024-01-15",
        symptomDuration: "3 weeks",
        symptomProgression: "Slowly increasing size, no pain",
        painLocation: "None",
        painSeverity: "0",
        lumpLocation: "Right breast, upper outer quadrant",
        lumpSize: "2.5 cm",
        bleedingSymptoms: "None",
        weightLossAmount: "3 kg over 2 months",
        cachexia: "No",
        fatigueLevel: "Moderate",
        fever: "No",
        nightSweats: "Occasional",
        giSymptoms: "None",
        guSymptoms: "None",
        symptomTriggers: "None identified",
        symptomRelievers: "None identified",

        // STEP 3: Physical Examination
        bloodPressure: "138/82",
        heartRate: "76",
        respiratoryRate: "16",
        temperature: "36.8",
        oxygenSaturation: "98%",
        generalAppearance: "Well-appearing, no acute distress",
        cachexiaExam: "No evidence of cachexia",
        pallor: "Mild",
        jaundice: "No",
        lymphNodes: "Right axillary: 1.5 cm firm, mobile, non-tender. Others: unremarkable",
        liverPalpable: "Not palpable",
        spleenPalpable: "Not palpable",
        siteSpecificExam: "Right breast: 2.5 cm firm, non-tender mass at 2 o'clock, 4 cm from nipple. No skin changes. Left breast: normal",
        performanceStatus: "1",
        ecogScore: "1",
        karnofskyScore: "90",

        // STEP 4: Provisional Diagnosis
        suspectedCancerType: "Breast Cancer",
        suspectedSite: "Right breast",
        histologicSubtype: "Invasive ductal carcinoma (suspected)",
        clinicalT: "cT2",
        clinicalN: "cN1",
        clinicalM: "cM0",
        riskStratification: "High",
        differentialDiagnoses: [
            "Fibroadenoma",
            "Phyllodes tumor",
            "Mastitis",
            "Fat necrosis"
        ],

        // STEP 5: Investigations Ordered
        labTests: ["CBC", "ESR", "CRP", "Liver Function", "Kidney Function", "CA 15-3"],
        tumorMarkersOrdered: ["CA 15-3", "CEA", "HER2"],
        coagulationProfile: true,
        viralSerologies: ["HBV", "HCV", "HIV"],
        imagingTests: ["Mammography", "Breast Ultrasound", "CT Chest/Abdomen", "Bone Scan"],
        biopsyType: "Core needle biopsy",
        immunohistochemistry: true,
        molecularTesting: ["HER2", "ER", "PR", "Ki-67", "BRCA"],
        endoscopyPlanned: false,
        functionalTests: ["Cardiac ECHO", "PFTs"],

        // STEP 6: Analysis of Investigations
        cbcFindings: "Hb: 12.3 g/dL, WBC: 7.2, Platelets: 245",
        lftFindings: "Normal",
        kftFindings: "Normal",
        tumorMarkerResults: "CA 15-3: 45 U/mL (elevated)",
        imagingFindings: "Mammo: 2.8 cm spiculated mass. Ultrasound: Hypoechoic irregular mass. CT: No distant mets.",
        biopsyResults: "Invasive ductal carcinoma, grade 2",
        immunohistochemistryResults: "ER: 90% positive, PR: 60% positive, HER2: negative",
        molecularResults: "Ki-67: 25%, BRCA2: positive",
        comparisonPrevious: "Mass increased from 1.8 cm (3 months ago)",

        // STEP 7: Final Diagnosis
        primaryCancerType: "Breast Cancer",
        histologicSubtypeFinal: "Invasive ductal carcinoma",
        pathologicT: "pT2",
        pathologicN: "pN1a",
        pathologicM: "pM0",
        tnmStage: "IIB",
        tumorGrade: "2",
        molecularMarkers: "ER+, PR+, HER2-",
        mutationStatus: "BRCA2 mutation positive",
        icd10Code: "C50.911",

        // STEP 8: Management Plan
        treatmentModalities: ["Surgery", "Chemotherapy", "Radiation", "Targeted Therapy"],
        surgeryType: "Modified radical mastectomy with sentinel lymph node biopsy",
        surgeryExtent: "Right breast with level I/II axillary dissection",
        margins: "To be determined",
        chemotherapyRegimen: "AC-T (Adriamycin/Cyclophosphamide followed by Paclitaxel)",
        chemotherapyDose: "Standard dose",
        chemotherapyCycles: "8 cycles total",
        radiationSite: "Right chest wall and regional nodes",
        radiationDose: "50 Gy in 25 fractions",
        immunotherapyDrug: "Not applicable",
        targetedTherapy: "Olaparib (PARP inhibitor planned)",
        hormonalTherapy: "Tamoxifen or aromatase inhibitor (post-chemotherapy)",
        palliativeCare: "Pain management as needed",
        nutritionalSupport: "Dietician referral",
        bloodProducts: "Not currently needed",
        psychosocialSupport: "Social work and support group referral",
        followUpSchedule: "Every 3 months for first 2 years",
        nextVisit: "2024-03-15",
        repeatImaging: "CT chest/abdomen every 6 months",
        tumorMarkerTracking: "CA 15-3 every 3 months",
        sideEffectMonitoring: "Weekly CBC during chemotherapy",

        // STEP 9: Adverse Events
        chemotherapyToxicity: "Grade 1: Nausea, Grade 2: Fatigue",
        radiationSideEffects: "To be monitored",
        surgicalComplications: "None yet",
        hospitalizations: "None",
        infections: "None",
        febrileEpisodes: "None",
        ctcaeGrade: "1",

        // STEP 10: Physician Notes
        clinicalNotes: "52-year-old BRCA2+ female presents with new right breast mass. Imaging suspicious for malignancy. Biopsy confirms invasive ductal carcinoma. Staging workup shows no distant metastases. Patient suitable for neoadjuvant chemotherapy followed by surgery.",
        patientEducation: "Discussed diagnosis, treatment options, side effects, and prognosis. Provided educational materials on breast cancer and BRCA mutations.",
        informedConsent: "Consent obtained for chemotherapy and surgical planning",
        prognosisDiscussion: "Stage IIB, triple-positive (ER/PR+, HER2-), BRCA2+. Good prognosis with multimodality treatment. 5-year survival ~85% with appropriate therapy.",
        goalsOfCare: "Curative intent treatment",
        advanceDirectives: "Living will and healthcare proxy in place",
        tumorBoardReferral: "Yes - scheduled for next week",
        referrals: ["Medical Oncology", "Radiation Oncology", "Genetics Counseling", "Nutrition", "Psychosocial Support"],
        actionItems: [
            "Schedule neoadjuvant chemotherapy",
            "Arrange genetic counseling",
            "Order baseline cardiac ECHO",
            "Schedule pre-op clearance"
        ]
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
        } else if (type === "radio") {
            setFormData({ ...formData, [name]: value });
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

    const handleTagInput = (field, value) => {
        if (value && !formData[field].includes(value)) {
            setFormData({ ...formData, [field]: [...formData[field], value] });
        }
    };

    const removeTag = (field, index) => {
        const updatedTags = formData[field].filter((_, i) => i !== index);
        setFormData({ ...formData, [field]: updatedTags });
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        console.log("Oncology Form Data:", formData);
        toast({
            title: "Form Submitted",
            description: "Oncology encounter form has been saved successfully.",
            status: "success",
            duration: 5000,
            isClosable: true,
        });
    };

    const handleNextTab = () => {
        setActiveTab((prev) => Math.min(prev + 1, 9));
    };

    const handlePrevTab = () => {
        setActiveTab((prev) => Math.max(prev - 1, 0));
    };

    return (
        <Container maxW="container.xl" py={8}>
            <VStack spacing={8} align="stretch">
                {/* Header */}
                <Box textAlign="left">
                    <Heading color="medical.700" mb={2}>Oncology Patient Encounter Form</Heading>
                    <Text color="gray.600">Comprehensive cancer patient assessment and management tool</Text>
                    <Badge colorScheme="purple" mt={2} fontSize="sm">Patient ID: {formData.patientId}</Badge>
                </Box>

                <Alert status="info" borderRadius="lg">
                    <AlertIcon />
                    <Box>
                        <AlertTitle>Patient Status</AlertTitle>
                        <AlertDescription>
                            New diagnosis - {formData.suspectedCancerType} | ECOG: {formData.ecogScore} | Stage: {formData.tnmStage}
                        </AlertDescription>
                    </Box>
                </Alert>

                {/* Tabs Navigation */}
                <Card>
                    <CardBody p={0}>
                        <Tabs index={activeTab} onChange={setActiveTab} isLazy colorScheme="medical">
                            <TabList overflowX="auto" overflowY="hidden" px={4} pt={4}>
                                <Tab>Demographics</Tab>
                                <Tab>Symptoms</Tab>
                                <Tab>Exam</Tab>
                                <Tab>Provisional Dx</Tab>
                                <Tab>Investigations</Tab>
                                <Tab>Analysis</Tab>
                                <Tab>Final Dx</Tab>
                                <Tab>Management</Tab>
                                <Tab>Adverse Events</Tab>
                                <Tab>Notes</Tab>
                            </TabList>

                            <TabPanels>
                                {/* TAB 1: Patient Demographics */}
                                <TabPanel>
                                    <VStack spacing={6} align="stretch">
                                        <Card>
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
                                                        <Input name="fullName" value={formData.fullName} onChange={handleChange} />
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

                                        <Card>
                                            <CardHeader bg="medical.50">
                                                <Heading size="md">Contact & Physical Metrics</Heading>
                                            </CardHeader>
                                            <CardBody>
                                                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                                                    <VStack spacing={4}>
                                                        <FormControl>
                                                            <FormLabel>Contact Phone</FormLabel>
                                                            <Input name="contactPhone" value={formData.contactPhone} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Email</FormLabel>
                                                            <Input type="email" name="contactEmail" value={formData.contactEmail} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Address</FormLabel>
                                                            <Textarea name="address" value={formData.address} onChange={handleChange} rows={2} />
                                                        </FormControl>
                                                    </VStack>
                                                    <VStack spacing={4}>
                                                        <SimpleGrid columns={2} spacing={4}>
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
                                                        </SimpleGrid>
                                                        <FormControl>
                                                            <FormLabel>BMI</FormLabel>
                                                            <Input name="bmi" value={formData.bmi} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Blood Type</FormLabel>
                                                            <Select name="bloodType" value={formData.bloodType} onChange={handleChange}>
                                                                {bloodTypeOptions.map(type => <option key={type} value={type}>{type}</option>)}
                                                            </Select>
                                                        </FormControl>
                                                    </VStack>
                                                </SimpleGrid>
                                            </CardBody>
                                        </Card>

                                        <Card>
                                            <CardHeader bg="medical.50">
                                                <Heading size="md">Medical & Family History</Heading>
                                            </CardHeader>
                                            <CardBody>
                                                <VStack spacing={4}>
                                                    <FormControl>
                                                        <FormLabel>Allergies</FormLabel>
                                                        <Input name="allergies" value={formData.allergies} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Past Medical History</FormLabel>
                                                        <Textarea name="pastMedicalHistory" value={formData.pastMedicalHistory} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Previous Cancer History</FormLabel>
                                                        <Textarea name="pastCancerHistory" value={formData.pastCancerHistory} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Past Surgical History</FormLabel>
                                                        <Textarea name="pastSurgicalHistory" value={formData.pastSurgicalHistory} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Family Cancer History</FormLabel>
                                                        <Textarea name="familyCancerHistory" value={formData.familyCancerHistory} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Genetic Syndromes</FormLabel>
                                                        <Input name="geneticSyndromes" value={formData.geneticSyndromes} onChange={handleChange} />
                                                    </FormControl>
                                                </VStack>
                                            </CardBody>
                                        </Card>

                                        <Card>
                                            <CardHeader bg="medical.50">
                                                <Heading size="md">Social & Environmental History</Heading>
                                            </CardHeader>
                                            <CardBody>
                                                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                                                    <FormControl>
                                                        <FormLabel>Smoking Status</FormLabel>
                                                        <Input name="smokingStatus" value={formData.smokingStatus} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Alcohol Use</FormLabel>
                                                        <Input name="alcoholUse" value={formData.alcoholUse} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Occupation</FormLabel>
                                                        <Input name="occupation" value={formData.occupation} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Environmental Exposures</FormLabel>
                                                        <Input name="environmentalExposures" value={formData.environmentalExposures} onChange={handleChange} />
                                                    </FormControl>
                                                </SimpleGrid>
                                            </CardBody>
                                        </Card>
                                    </VStack>
                                </TabPanel>

                                {/* TAB 2: Presenting Complaints */}
                                <TabPanel>
                                    <Card>
                                        <CardHeader bg="medical.50">
                                            <Heading size="md">Presenting Symptoms</Heading>
                                        </CardHeader>
                                        <CardBody>
                                            <VStack spacing={6}>
                                                <FormControl>
                                                    <FormLabel>Chief Complaint</FormLabel>
                                                    <Textarea name="chiefComplaint" value={formData.chiefComplaint} onChange={handleChange} rows={2} />
                                                </FormControl>

                                                <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
                                                    <FormControl>
                                                        <FormLabel>Symptom Onset</FormLabel>
                                                        <Input type="date" name="symptomOnset" value={formData.symptomOnset} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Duration</FormLabel>
                                                        <Input name="symptomDuration" value={formData.symptomDuration} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Progression</FormLabel>
                                                        <Input name="symptomProgression" value={formData.symptomProgression} onChange={handleChange} />
                                                    </FormControl>
                                                </SimpleGrid>

                                                <Divider />

                                                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                                                    <VStack spacing={4}>
                                                        <FormControl>
                                                            <FormLabel>Pain Location</FormLabel>
                                                            <Input name="painLocation" value={formData.painLocation} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Pain Severity (0-10)</FormLabel>
                                                            <NumberInput min={0} max={10} value={formData.painSeverity}>
                                                                <NumberInputField name="painSeverity" onChange={handleChange} />
                                                            </NumberInput>
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Lump/Mass Location</FormLabel>
                                                            <Input name="lumpLocation" value={formData.lumpLocation} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Lump Size</FormLabel>
                                                            <Input name="lumpSize" value={formData.lumpSize} onChange={handleChange} />
                                                        </FormControl>
                                                    </VStack>
                                                    <VStack spacing={4}>
                                                        <FormControl>
                                                            <FormLabel>Bleeding Symptoms</FormLabel>
                                                            <Input name="bleedingSymptoms" value={formData.bleedingSymptoms} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Weight Loss</FormLabel>
                                                            <Input name="weightLossAmount" value={formData.weightLossAmount} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Fatigue Level</FormLabel>
                                                            <Select name="fatigueLevel" value={formData.fatigueLevel} onChange={handleChange}>
                                                                <option value="None">None</option>
                                                                <option value="Mild">Mild</option>
                                                                <option value="Moderate">Moderate</option>
                                                                <option value="Severe">Severe</option>
                                                            </Select>
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Night Sweats</FormLabel>
                                                            <Select name="nightSweats" value={formData.nightSweats} onChange={handleChange}>
                                                                <option value="None">None</option>
                                                                <option value="Occasional">Occasional</option>
                                                                <option value="Frequent">Frequent</option>
                                                                <option value="Daily">Daily</option>
                                                            </Select>
                                                        </FormControl>
                                                    </VStack>
                                                </SimpleGrid>

                                                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                                                    <FormControl>
                                                        <FormLabel>GI Symptoms</FormLabel>
                                                        <Input name="giSymptoms" value={formData.giSymptoms} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>GU Symptoms</FormLabel>
                                                        <Input name="guSymptoms" value={formData.guSymptoms} onChange={handleChange} />
                                                    </FormControl>
                                                </SimpleGrid>

                                                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                                                    <FormControl>
                                                        <FormLabel>Symptom Triggers</FormLabel>
                                                        <Input name="symptomTriggers" value={formData.symptomTriggers} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Symptom Relievers</FormLabel>
                                                        <Input name="symptomRelievers" value={formData.symptomRelievers} onChange={handleChange} />
                                                    </FormControl>
                                                </SimpleGrid>
                                            </VStack>
                                        </CardBody>
                                    </Card>
                                </TabPanel>

                                {/* TAB 3: Physical Examination */}
                                <TabPanel>
                                    <Card>
                                        <CardHeader bg="medical.50">
                                            <Heading size="md">Physical Examination</Heading>
                                        </CardHeader>
                                        <CardBody>
                                            <VStack spacing={6}>
                                                <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={4}>
                                                    <FormControl>
                                                        <FormLabel>Blood Pressure</FormLabel>
                                                        <Input name="bloodPressure" value={formData.bloodPressure} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Heart Rate</FormLabel>
                                                        <Input name="heartRate" value={formData.heartRate} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Respiratory Rate</FormLabel>
                                                        <Input name="respiratoryRate" value={formData.respiratoryRate} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Temperature (°C)</FormLabel>
                                                        <Input name="temperature" value={formData.temperature} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>O2 Saturation</FormLabel>
                                                        <Input name="oxygenSaturation" value={formData.oxygenSaturation} onChange={handleChange} />
                                                    </FormControl>
                                                </SimpleGrid>

                                                <Divider />

                                                <FormControl>
                                                    <FormLabel>General Appearance</FormLabel>
                                                    <Textarea name="generalAppearance" value={formData.generalAppearance} onChange={handleChange} rows={2} />
                                                </FormControl>

                                                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                                                    <FormControl>
                                                        <FormLabel>Lymph Node Examination</FormLabel>
                                                        <Textarea name="lymphNodes" value={formData.lymphNodes} onChange={handleChange} rows={3} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Site-specific Examination</FormLabel>
                                                        <Textarea name="siteSpecificExam" value={formData.siteSpecificExam} onChange={handleChange} rows={3} />
                                                    </FormControl>
                                                </SimpleGrid>

                                                <FormControl>
                                                    <FormLabel>Performance Status (ECOG)</FormLabel>
                                                    <Select name="performanceStatus" value={formData.performanceStatus} onChange={handleChange}>
                                                        {performanceStatusOptions.map(opt => (
                                                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                                                        ))}
                                                    </Select>
                                                </FormControl>

                                                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                                                    <FormControl>
                                                        <FormLabel>ECOG Score</FormLabel>
                                                        <Input name="ecogScore" value={formData.ecogScore} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Karnofsky Score</FormLabel>
                                                        <Input name="karnofskyScore" value={formData.karnofskyScore} onChange={handleChange} />
                                                    </FormControl>
                                                </SimpleGrid>
                                            </VStack>
                                        </CardBody>
                                    </Card>
                                </TabPanel>

                                {/* TAB 4: Provisional Diagnosis */}
                                <TabPanel>
                                    <Card>
                                        <CardHeader bg="medical.50">
                                            <Heading size="md">Provisional / Preliminary Diagnosis</Heading>
                                        </CardHeader>
                                        <CardBody>
                                            <VStack spacing={6}>
                                                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                                                    <FormControl>
                                                        <FormLabel>Suspected Cancer Type</FormLabel>
                                                        <Select name="suspectedCancerType" value={formData.suspectedCancerType} onChange={handleChange}>
                                                            {cancerTypes.map(type => <option key={type} value={type}>{type}</option>)}
                                                        </Select>
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Suspected Site</FormLabel>
                                                        <Input name="suspectedSite" value={formData.suspectedSite} onChange={handleChange} />
                                                    </FormControl>
                                                </SimpleGrid>

                                                <FormControl>
                                                    <FormLabel>Histologic Subtype (if known)</FormLabel>
                                                    <Input name="histologicSubtype" value={formData.histologicSubtype} onChange={handleChange} />
                                                </FormControl>

                                                <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
                                                    <FormControl>
                                                        <FormLabel>Clinical T (cT)</FormLabel>
                                                        <Input name="clinicalT" value={formData.clinicalT} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Clinical N (cN)</FormLabel>
                                                        <Input name="clinicalN" value={formData.clinicalN} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Clinical M (cM)</FormLabel>
                                                        <Input name="clinicalM" value={formData.clinicalM} onChange={handleChange} />
                                                    </FormControl>
                                                </SimpleGrid>

                                                <FormControl>
                                                    <FormLabel>Risk Stratification</FormLabel>
                                                    <Select name="riskStratification" value={formData.riskStratification} onChange={handleChange}>
                                                        <option value="Low">Low</option>
                                                        <option value="Intermediate">Intermediate</option>
                                                        <option value="High">High</option>
                                                        <option value="Very High">Very High</option>
                                                    </Select>
                                                </FormControl>

                                                <FormControl>
                                                    <FormLabel>Differential Diagnoses</FormLabel>
                                                    <Wrap spacing={2} mb={2}>
                                                        {formData.differentialDiagnoses.map((dx, index) => (
                                                            <WrapItem key={index}>
                                                                <Tag size="md" variant="subtle" colorScheme="orange">
                                                                    <TagLabel>{dx}</TagLabel>
                                                                    <TagCloseButton onClick={() => removeTag('differentialDiagnoses', index)} />
                                                                </Tag>
                                                            </WrapItem>
                                                        ))}
                                                    </Wrap>
                                                    <HStack>
                                                        <Input
                                                            placeholder="Add differential diagnosis"
                                                            onKeyPress={(e) => {
                                                                if (e.key === 'Enter') {
                                                                    handleTagInput('differentialDiagnoses', e.target.value);
                                                                    e.target.value = '';
                                                                }
                                                            }}
                                                        />
                                                        <Button onClick={() => {
                                                            const input = document.querySelector('input[placeholder="Add differential diagnosis"]');
                                                            handleTagInput('differentialDiagnoses', input.value);
                                                            input.value = '';
                                                        }}>Add</Button>
                                                    </HStack>
                                                </FormControl>
                                            </VStack>
                                        </CardBody>
                                    </Card>
                                </TabPanel>

                                {/* TAB 5: Investigations Ordered */}
                                <TabPanel>
                                    <Card>
                                        <CardHeader bg="medical.50">
                                            <Heading size="md">Investigations Ordered</Heading>
                                        </CardHeader>
                                        <CardBody>
                                            <VStack spacing={8} align="stretch">
                                                {/* Laboratory Tests */}
                                                <Box>
                                                    <Heading size="sm" mb={4}>Laboratory Tests</Heading>
                                                    <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={3}>
                                                        {["CBC", "ESR", "CRP", "Liver Function", "Kidney Function", "Coagulation Profile", "HBV", "HCV", "HIV"].map(test => (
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

                                                {/* Tumor Markers */}
                                                <Box>
                                                    <Heading size="sm" mb={4}>Tumor Markers</Heading>
                                                    <Wrap spacing={3}>
                                                        {tumorMarkers.map(marker => (
                                                            <WrapItem key={marker}>
                                                                <Checkbox
                                                                    name="tumorMarkersOrdered"
                                                                    value={marker}
                                                                    isChecked={formData.tumorMarkersOrdered.includes(marker)}
                                                                    onChange={handleChange}
                                                                >
                                                                    {marker}
                                                                </Checkbox>
                                                            </WrapItem>
                                                        ))}
                                                    </Wrap>
                                                </Box>

                                                <Divider />

                                                {/* Imaging */}
                                                <Box>
                                                    <Heading size="sm" mb={4}>Imaging Studies</Heading>
                                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3}>
                                                        {["X-ray", "Ultrasound", "CT Scan", "MRI", "PET-CT", "Mammography", "Bone Scan"].map(imaging => (
                                                            <Checkbox
                                                                key={imaging}
                                                                name="imagingTests"
                                                                value={imaging}
                                                                isChecked={formData.imagingTests.includes(imaging)}
                                                                onChange={handleChange}
                                                            >
                                                                {imaging}
                                                            </Checkbox>
                                                        ))}
                                                    </SimpleGrid>
                                                </Box>

                                                <Divider />

                                                {/* Pathology & Molecular */}
                                                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                                                    <FormControl>
                                                        <FormLabel>Biopsy Type</FormLabel>
                                                        <Select name="biopsyType" value={formData.biopsyType} onChange={handleChange}>
                                                            <option value="FNA">Fine Needle Aspiration</option>
                                                            <option value="Core">Core Needle Biopsy</option>
                                                            <option value="Excisional">Excisional Biopsy</option>
                                                            <option value="Incisional">Incisional Biopsy</option>
                                                        </Select>
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Molecular Testing</FormLabel>
                                                        <Wrap spacing={2}>
                                                            {["HER2", "ER", "PR", "Ki-67", "BRCA", "PD-L1", "MSI", "NGS"].map(test => (
                                                                <WrapItem key={test}>
                                                                    <Checkbox
                                                                        name="molecularTesting"
                                                                        value={test}
                                                                        isChecked={formData.molecularTesting.includes(test)}
                                                                        onChange={handleChange}
                                                                    >
                                                                        {test}
                                                                    </Checkbox>
                                                                </WrapItem>
                                                            ))}
                                                        </Wrap>
                                                    </FormControl>
                                                </SimpleGrid>

                                                {/* Functional Tests */}
                                                <Box>
                                                    <Heading size="sm" mb={4}>Functional Tests</Heading>
                                                    <HStack spacing={4}>
                                                        <Checkbox
                                                            name="functionalTests"
                                                            value="Cardiac ECHO"
                                                            isChecked={formData.functionalTests.includes("Cardiac ECHO")}
                                                            onChange={handleChange}
                                                        >
                                                            Cardiac ECHO
                                                        </Checkbox>
                                                        <Checkbox
                                                            name="functionalTests"
                                                            value="PFTs"
                                                            isChecked={formData.functionalTests.includes("PFTs")}
                                                            onChange={handleChange}
                                                        >
                                                            Pulmonary Function Tests
                                                        </Checkbox>
                                                    </HStack>
                                                </Box>
                                            </VStack>
                                        </CardBody>
                                    </Card>
                                </TabPanel>

                                {/* TAB 6: Analysis of Investigations */}
                                <TabPanel>
                                    <Card>
                                        <CardHeader bg="medical.50">
                                            <Heading size="md">Analysis of Investigation Reports</Heading>
                                        </CardHeader>
                                        <CardBody>
                                            <VStack spacing={6}>
                                                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                                                    <FormControl>
                                                        <FormLabel>CBC Findings</FormLabel>
                                                        <Textarea name="cbcFindings" value={formData.cbcFindings} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Tumor Marker Results</FormLabel>
                                                        <Textarea name="tumorMarkerResults" value={formData.tumorMarkerResults} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Liver Function Tests</FormLabel>
                                                        <Textarea name="lftFindings" value={formData.lftFindings} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Kidney Function Tests</FormLabel>
                                                        <Textarea name="kftFindings" value={formData.kftFindings} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                </SimpleGrid>

                                                <FormControl>
                                                    <FormLabel>Imaging Findings</FormLabel>
                                                    <Textarea name="imagingFindings" value={formData.imagingFindings} onChange={handleChange} rows={3} />
                                                </FormControl>

                                                <FormControl>
                                                    <FormLabel>Biopsy Results</FormLabel>
                                                    <Textarea name="biopsyResults" value={formData.biopsyResults} onChange={handleChange} rows={3} />
                                                </FormControl>

                                                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                                                    <FormControl>
                                                        <FormLabel>Immunohistochemistry Results</FormLabel>
                                                        <Textarea name="immunohistochemistryResults" value={formData.immunohistochemistryResults} onChange={handleChange} rows={3} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Molecular Test Results</FormLabel>
                                                        <Textarea name="molecularResults" value={formData.molecularResults} onChange={handleChange} rows={3} />
                                                    </FormControl>
                                                </SimpleGrid>

                                                <FormControl>
                                                    <FormLabel>Comparison with Previous Investigations</FormLabel>
                                                    <Textarea name="comparisonPrevious" value={formData.comparisonPrevious} onChange={handleChange} rows={2} />
                                                </FormControl>
                                            </VStack>
                                        </CardBody>
                                    </Card>
                                </TabPanel>

                                {/* TAB 7: Final Diagnosis */}
                                <TabPanel>
                                    <Card>
                                        <CardHeader bg="medical.50">
                                            <Heading size="md">Final Diagnosis</Heading>
                                        </CardHeader>
                                        <CardBody>
                                            <VStack spacing={6}>
                                                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                                                    <FormControl>
                                                        <FormLabel>Primary Cancer Type</FormLabel>
                                                        <Select name="primaryCancerType" value={formData.primaryCancerType} onChange={handleChange}>
                                                            {cancerTypes.map(type => <option key={type} value={type}>{type}</option>)}
                                                        </Select>
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Histologic Subtype</FormLabel>
                                                        <Input name="histologicSubtypeFinal" value={formData.histologicSubtypeFinal} onChange={handleChange} />
                                                    </FormControl>
                                                </SimpleGrid>

                                                <Heading size="sm">Pathologic TNM Staging</Heading>
                                                <SimpleGrid columns={{ base: 1, md: 4 }} spacing={4}>
                                                    <FormControl>
                                                        <FormLabel>pT</FormLabel>
                                                        <Input name="pathologicT" value={formData.pathologicT} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>pN</FormLabel>
                                                        <Input name="pathologicN" value={formData.pathologicN} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>pM</FormLabel>
                                                        <Input name="pathologicM" value={formData.pathologicM} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>TNM Stage</FormLabel>
                                                        <Input name="tnmStage" value={formData.tnmStage} onChange={handleChange} />
                                                    </FormControl>
                                                </SimpleGrid>

                                                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                                                    <FormControl>
                                                        <FormLabel>Tumor Grade</FormLabel>
                                                        <Select name="tumorGrade" value={formData.tumorGrade} onChange={handleChange}>
                                                            <option value="1">Grade 1 (Low)</option>
                                                            <option value="2">Grade 2 (Intermediate)</option>
                                                            <option value="3">Grade 3 (High)</option>
                                                        </Select>
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>ICD-10 Code</FormLabel>
                                                        <Input name="icd10Code" value={formData.icd10Code} onChange={handleChange} />
                                                    </FormControl>
                                                </SimpleGrid>

                                                <FormControl>
                                                    <FormLabel>Molecular Markers</FormLabel>
                                                    <Input name="molecularMarkers" value={formData.molecularMarkers} onChange={handleChange} />
                                                </FormControl>

                                                <FormControl>
                                                    <FormLabel>Mutation Status</FormLabel>
                                                    <Textarea name="mutationStatus" value={formData.mutationStatus} onChange={handleChange} rows={2} />
                                                </FormControl>
                                            </VStack>
                                        </CardBody>
                                    </Card>
                                </TabPanel>

                                {/* TAB 8: Management Plan */}
                                <TabPanel>
                                    <Card>
                                        <CardHeader bg="medical.50">
                                            <Heading size="md">Management Plan</Heading>
                                        </CardHeader>
                                        <CardBody>
                                            <VStack spacing={8} align="stretch">
                                                {/* Treatment Modalities */}
                                                <Box>
                                                    <Heading size="sm" mb={4}>Treatment Modalities</Heading>
                                                    <Wrap spacing={3}>
                                                        {["Surgery", "Chemotherapy", "Radiation", "Immunotherapy", "Targeted Therapy", "Hormonal Therapy", "Palliative Care"].map(modality => (
                                                            <WrapItem key={modality}>
                                                                <Checkbox
                                                                    name="treatmentModalities"
                                                                    value={modality}
                                                                    isChecked={formData.treatmentModalities.includes(modality)}
                                                                    onChange={handleChange}
                                                                >
                                                                    {modality}
                                                                </Checkbox>
                                                            </WrapItem>
                                                        ))}
                                                    </Wrap>
                                                </Box>

                                                <Divider />

                                                {/* Surgery Details */}
                                                <Box>
                                                    <Heading size="sm" mb={4}>Surgical Plan</Heading>
                                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                                                        <FormControl>
                                                            <FormLabel>Type of Surgery</FormLabel>
                                                            <Input name="surgeryType" value={formData.surgeryType} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Extent</FormLabel>
                                                            <Input name="surgeryExtent" value={formData.surgeryExtent} onChange={handleChange} />
                                                        </FormControl>
                                                    </SimpleGrid>
                                                </Box>

                                                {/* Chemotherapy Details */}
                                                <Box>
                                                    <Heading size="sm" mb={4}>Chemotherapy Plan</Heading>
                                                    <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing={4}>
                                                        <FormControl>
                                                            <FormLabel>Regimen</FormLabel>
                                                            <Input name="chemotherapyRegimen" value={formData.chemotherapyRegimen} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Dose</FormLabel>
                                                            <Input name="chemotherapyDose" value={formData.chemotherapyDose} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Cycles</FormLabel>
                                                            <Input name="chemotherapyCycles" value={formData.chemotherapyCycles} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Start Date</FormLabel>
                                                            <Input type="date" />
                                                        </FormControl>
                                                    </SimpleGrid>
                                                </Box>

                                                {/* Radiation Details */}
                                                <Box>
                                                    <Heading size="sm" mb={4}>Radiation Therapy</Heading>
                                                    <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
                                                        <FormControl>
                                                            <FormLabel>Site</FormLabel>
                                                            <Input name="radiationSite" value={formData.radiationSite} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Dose</FormLabel>
                                                            <Input name="radiationDose" value={formData.radiationDose} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Fractions</FormLabel>
                                                            <Input value="25" />
                                                        </FormControl>
                                                    </SimpleGrid>
                                                </Box>

                                                {/* Supportive Care */}
                                                <Box>
                                                    <Heading size="sm" mb={4}>Supportive Care</Heading>
                                                    <VStack spacing={4} align="stretch">
                                                        <FormControl>
                                                            <FormLabel>Nutritional Support</FormLabel>
                                                            <Input name="nutritionalSupport" value={formData.nutritionalSupport} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Psychosocial Support</FormLabel>
                                                            <Input name="psychosocialSupport" value={formData.psychosocialSupport} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Pain Management</FormLabel>
                                                            <Input value="As needed - NSAIDs, opioids PRN" />
                                                        </FormControl>
                                                    </VStack>
                                                </Box>

                                                {/* Follow-up */}
                                                <Box>
                                                    <Heading size="sm" mb={4}>Follow-up & Monitoring</Heading>
                                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                                                        <FormControl>
                                                            <FormLabel>Next Visit</FormLabel>
                                                            <Input type="date" name="nextVisit" value={formData.nextVisit} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Follow-up Schedule</FormLabel>
                                                            <Input name="followUpSchedule" value={formData.followUpSchedule} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Repeat Imaging</FormLabel>
                                                            <Input name="repeatImaging" value={formData.repeatImaging} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Tumor Marker Tracking</FormLabel>
                                                            <Input name="tumorMarkerTracking" value={formData.tumorMarkerTracking} onChange={handleChange} />
                                                        </FormControl>
                                                    </SimpleGrid>
                                                </Box>
                                            </VStack>
                                        </CardBody>
                                    </Card>
                                </TabPanel>

                                {/* TAB 9: Adverse Events */}
                                <TabPanel>
                                    <Card>
                                        <CardHeader bg="medical.50">
                                            <Heading size="md">Adverse Events & Complications</Heading>
                                        </CardHeader>
                                        <CardBody>
                                            <VStack spacing={6}>
                                                <FormControl>
                                                    <FormLabel>Chemotherapy Toxicity (CTCAE Grade)</FormLabel>
                                                    <Textarea name="chemotherapyToxicity" value={formData.chemotherapyToxicity} onChange={handleChange} rows={3} />
                                                </FormControl>

                                                <FormControl>
                                                    <FormLabel>Radiation Side Effects</FormLabel>
                                                    <Textarea name="radiationSideEffects" value={formData.radiationSideEffects} onChange={handleChange} rows={2} />
                                                </FormControl>

                                                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                                                    <FormControl>
                                                        <FormLabel>Surgical Complications</FormLabel>
                                                        <Textarea name="surgicalComplications" value={formData.surgicalComplications} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Infections / Febrile Episodes</FormLabel>
                                                        <Textarea name="infections" value={formData.infections} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                </SimpleGrid>

                                                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                                                    <FormControl>
                                                        <FormLabel>Hospitalizations</FormLabel>
                                                        <Input name="hospitalizations" value={formData.hospitalizations} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>CTCAE Overall Grade</FormLabel>
                                                        <Select name="ctcaeGrade" value={formData.ctcaeGrade} onChange={handleChange}>
                                                            <option value="0">Grade 0: None</option>
                                                            <option value="1">Grade 1: Mild</option>
                                                            <option value="2">Grade 2: Moderate</option>
                                                            <option value="3">Grade 3: Severe</option>
                                                            <option value="4">Grade 4: Life-threatening</option>
                                                            <option value="5">Grade 5: Death</option>
                                                        </Select>
                                                    </FormControl>
                                                </SimpleGrid>
                                            </VStack>
                                        </CardBody>
                                    </Card>
                                </TabPanel>

                                {/* TAB 10: Physician Notes */}
                                <TabPanel>
                                    <Card>
                                        <CardHeader bg="medical.50">
                                            <Heading size="md">Physician Notes & Counseling</Heading>
                                        </CardHeader>
                                        <CardBody>
                                            <VStack spacing={6}>
                                                <FormControl>
                                                    <FormLabel>Detailed Clinical Notes</FormLabel>
                                                    <Textarea name="clinicalNotes" value={formData.clinicalNotes} onChange={handleChange} rows={4} />
                                                </FormControl>

                                                <FormControl>
                                                    <FormLabel>Patient Education Provided</FormLabel>
                                                    <Textarea name="patientEducation" value={formData.patientEducation} onChange={handleChange} rows={3} />
                                                </FormControl>

                                                <FormControl>
                                                    <FormLabel>Informed Consent</FormLabel>
                                                    <Textarea name="informedConsent" value={formData.informedConsent} onChange={handleChange} rows={2} />
                                                </FormControl>

                                                <FormControl>
                                                    <FormLabel>Prognosis Discussion</FormLabel>
                                                    <Textarea name="prognosisDiscussion" value={formData.prognosisDiscussion} onChange={handleChange} rows={3} />
                                                </FormControl>

                                                <FormControl>
                                                    <FormLabel>Goals of Care</FormLabel>
                                                    <Input name="goalsOfCare" value={formData.goalsOfCare} onChange={handleChange} />
                                                </FormControl>

                                                <FormControl>
                                                    <FormLabel>Advance Directives</FormLabel>
                                                    <Input name="advanceDirectives" value={formData.advanceDirectives} onChange={handleChange} />
                                                </FormControl>

                                                <FormControl>
                                                    <FormLabel>Tumor Board Referral</FormLabel>
                                                    <Select name="tumorBoardReferral" value={formData.tumorBoardReferral} onChange={handleChange}>
                                                        <option value="Yes">Yes</option>
                                                        <option value="No">No</option>
                                                        <option value="Pending">Pending</option>
                                                    </Select>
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

                                                <Box width="100%">
                                                    <FormLabel mb={3}>Action Items</FormLabel>
                                                    <VStack align="stretch" spacing={2}>
                                                        {formData.actionItems.map((item, index) => (
                                                            <HStack key={index} p={2} bg="gray.50" borderRadius="md">
                                                                <Text>{item}</Text>
                                                            </HStack>
                                                        ))}
                                                    </VStack>
                                                </Box>
                                            </VStack>
                                        </CardBody>
                                    </Card>
                                </TabPanel>
                            </TabPanels>
                        </Tabs>
                    </CardBody>
                </Card>

                {/* Navigation Buttons */}
                <HStack justify="space-between" pt={4}>
                    <Button
                        onClick={handlePrevTab}
                        isDisabled={activeTab === 0}
                        variant="outline"
                        colorScheme="medical"
                        leftIcon={<TimeIcon />}
                    >
                        Previous
                    </Button>

                    <HStack>
                        <Text fontSize="sm" color="gray.600">
                            Step {activeTab + 1} of 10
                        </Text>
                    </HStack>

                    {activeTab < 9 ? (
                        <Button onClick={handleNextTab} colorScheme="medical" rightIcon={<CalendarIcon />}>
                            Next
                        </Button>
                    ) : (
                        <Button onClick={handleSubmit} colorScheme="medical" size="lg">
                            Submit Oncology Form
                        </Button>
                    )}
                </HStack>
            </VStack>
        </Container>
    );
};

export default OncologyForm;