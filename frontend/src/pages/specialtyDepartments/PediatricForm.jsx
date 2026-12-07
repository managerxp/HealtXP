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
    Progress,
    Slider,
    SliderTrack,
    SliderFilledTrack,
    SliderThumb,
    Stat,
    StatLabel,
    StatNumber,
    StatHelpText,
    StatArrow,
    Accordion,
    AccordionItem,
    AccordionButton,
    AccordionPanel,
    AccordionIcon,
} from "@chakra-ui/react";
import { AddIcon, DeleteIcon, CalendarIcon, TimeIcon, EditIcon, ViewIcon, AttachmentIcon } from "@chakra-ui/icons";

const PediatricForm = () => {
    const toast = useToast();
    const [activeTab, setActiveTab] = useState(0);

    // Static options
    const genderOptions = ["Male", "Female", "Other"];
    const bloodTypeOptions = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "Unknown"];
    const deliveryTypes = ["Vaginal", "C-Section", "Vacuum-assisted", "Forceps", "VBAC"];
    const vaccineOptions = [
        "Hep B", "DTaP", "Hib", "PCV13", "IPV", "RV", "MMR", "Varicella",
        "Hep A", "Meningococcal", "HPV", "Influenza", "COVID-19", "Other"
    ];
    const developmentAreas = ["Gross Motor", "Fine Motor", "Speech/Language", "Social/Emotional", "Cognitive"];
    const tannerStages = ["Stage 1: Prepubertal", "Stage 2", "Stage 3", "Stage 4", "Stage 5: Adult"];
    const severityOptions = ["Mild", "Moderate", "Severe", "Critical"];

    const [formData, setFormData] = useState({
        // STEP 1: Patient Demographics
        patientId: "PED-2024-00567",
        mrn: "87654321",
        fullName: "Emma Thompson",
        dob: "2020-08-15",
        ageYears: "3",
        ageMonths: "6",
        gender: "Female",
        contactPhone: "+1 (555) 234-5678",
        contactEmail: "parent.thompson@email.com",
        address: "456 Childcare Lane, Apt 3B",

        // Parent/Guardian Details
        parentName: "Sarah Thompson",
        parentRelationship: "Mother",
        parentPhone: "+1 (555) 234-5678",
        parentEmail: "sarah.thompson@email.com",
        guardianName: "Michael Thompson",
        guardianRelationship: "Father",

        // Physical Metrics
        height: "95",
        weight: "14.5",
        bmi: "16.1",
        headCircumference: "48.5",

        // Medical Details
        bloodType: "O+",
        allergies: "Penicillin (rash), Peanuts (anaphylaxis)",
        pastMedicalHistory: "Recurrent ear infections, Mild asthma",
        pastSurgicalHistory: "Tympanostomy tubes (age 2), Adenoidectomy (age 2.5)",

        // Birth History
        birthHistory: "Term birth, Vaginal delivery, No complications",
        gestationalAge: "39",
        deliveryType: "Vaginal",
        birthWeight: "3.2",
        birthLength: "50",
        apgar1min: "9",
        apgar5min: "10",
        neonatalComplications: "None",

        // Family History
        familyHistory: "Mother: Asthma, Father: Allergies, Maternal grandmother: Type 2 diabetes",
        geneticDisorders: "None known",
        congenitalConditions: "Cousin with congenital heart defect",

        // Social History
        livingSituation: "Lives with both parents, one sibling (age 6)",
        primaryCaregivers: "Parents",
        daycareSchool: "Preschool, attends 5 days/week",
        pets: "One dog, no cats",
        smokingHousehold: "No",
        alcoholHousehold: "Social drinking only",
        homeSafety: "Child-proofed home, smoke detectors installed",

        // STEP 2: Presenting Complaint
        chiefComplaint: "Fever and cough for 3 days, worsening today",
        symptomOnset: "2024-02-10",
        symptomDuration: "3 days",
        symptomFrequency: "Persistent",
        symptomProgression: "Started with runny nose, developed fever and cough",

        // Symptoms
        fever: "Yes",
        feverTemp: "39.2",
        cough: "Yes",
        coughType: "Productive, yellow sputum",
        respiratoryDistress: "Mild retractions",
        vomiting: "No",
        diarrhea: "No",
        abdominalPain: "No",
        limbPain: "No",
        earPain: "Yes, right ear",
        throatPain: "Yes",
        rash: "No",
        skinLesions: "None",
        feedingChanges: "Reduced appetite, drinking less",
        appetiteChanges: "Poor appetite",
        growthConcerns: "No",
        developmentalConcerns: "No",
        behavioralChanges: "Irritable, not sleeping well",
        moodChanges: "Clingy, irritable",
        sleepDisturbances: "Waking frequently, difficulty staying asleep",

        // Symptom Details
        symptomTriggers: "Worse at night, with activity",
        symptomRelievers: "Tylenol helps fever",
        symptomSeverity: "7",
        severityScale: "Moderate",

        // STEP 3: Growth & Development
        heightPercentile: "75",
        weightPercentile: "60",
        headPercentile: "70",
        bmiPercentile: "50",
        growthTrend: "Stable along growth curves",

        // Developmental Milestones
        grossMotor: "Runs well, climbs stairs, kicks ball",
        fineMotor: "Builds tower of 6-8 blocks, copies circle",
        speechLanguage: "Speaks in 3-4 word sentences, 75% intelligible",
        socialEmotional: "Plays with other children, shows empathy",
        cognitive: "Names colors, follows 2-step commands",
        milestonesConcerns: "None",

        // Pubertal Status
        pubertalStatus: "Prepubertal",
        tannerStage: "Stage 1: Prepubertal",

        // STEP 4: Vital Signs & Physical Exam
        temperature: "39.2",
        heartRate: "125",
        respiratoryRate: "28",
        bloodPressure: "95/60",
        oxygenSaturation: "97%",

        // Physical Examination
        generalAppearance: "Ill-appearing but alert, mildly dehydrated",
        hydrationStatus: "Mild dehydration: dry mucous membranes, decreased tears",
        skinFindings: "No rash, no pallor, no cyanosis, no jaundice",
        heentExam: "TMs: Right TM red, bulging; Left TM normal. Throat: Mild erythema. Nose: Clear drainage",
        cardiovascularExam: "Regular rate and rhythm, no murmurs",
        respiratoryExam: "Coarse breath sounds bilaterally, no wheezing",
        abdominalExam: "Soft, non-tender, no organomegaly",
        musculoskeletalExam: "Normal range of motion, no swelling",
        neurologicalExam: "Alert and oriented to person/place, normal cranial nerves",
        nutritionStatus: "Well-nourished, no signs of malnutrition",

        // STEP 5: Immunization & Preventive Status
        vaccinations: ["Hep B", "DTaP", "Hib", "PCV13", "IPV", "RV", "MMR", "Varicella"],
        lastVaccineDate: "2023-11-15",
        nextVaccineDue: "2024-05-15",
        growthCounseling: "Given at last visit",
        nutritionCounseling: "Healthy eating habits discussed",
        developmentalSurveillance: "Regular screening at well-child visits",

        // Screening Tests
        hearingScreening: "Passed at 2 years",
        visionScreening: "Passed at 3 years",
        anemiaScreening: "Normal at 2 years",
        leadScreening: "Negative at 1 and 2 years",
        newbornScreening: "All normal",
        otherScreenings: "Developmental screening: normal",

        // STEP 6: Preliminary Diagnosis
        suspectedIllness: "Acute otitis media with upper respiratory infection",
        differentialDiagnosis: ["Viral URI", "Pneumonia", "Sinusitis", "Strep throat"],
        riskStratification: "Low",
        urgentConcerns: "None",

        // STEP 7: Investigations Ordered
        labTests: ["CBC", "ESR", "CRP", "Throat Culture"],
        electrolytes: false,
        renalFunction: false,
        liverFunction: false,
        urinalysis: "Yes",
        urineCulture: "No",
        stoolTests: "No",
        specificMarkers: "No",

        // Imaging
        imagingOrdered: ["Chest X-ray"],
        chestXray: "Yes",
        abdominalXray: "No",
        limbXray: "No",
        ultrasound: "No",
        echocardiography: "No",

        // Other Tests
        ecg: "No",
        holter: "No",
        developmentalScreening: "No",
        allergyTesting: "No",
        immunologyTests: "No",

        // STEP 8: Investigation Analysis
        cbcResults: "WBC: 14.5 (elevated), Hb: 12.3, Platelets: 320",
        esrCrp: "CRP: 25 (elevated), ESR: 30",
        electrolyteResults: "Normal",
        renalFunctionResults: "Normal",
        liverFunctionResults: "Normal",
        urinalysisResults: "Normal",
        imagingFindings: "Chest X-ray: Clear lungs, no infiltrates",
        growthTrends: "Following growth curve appropriately",
        comparisonPrevious: "Similar presentation 6 months ago with otitis media",

        // STEP 9: Final Diagnosis
        primaryDiagnosis: "Acute otitis media, right ear",
        secondaryDiagnosis: "Viral upper respiratory infection",
        icd10Code: "H66.91",
        comorbidities: "History of recurrent otitis media, mild asthma",
        severity: "Moderate",
        stage: "Acute",

        // STEP 10: Management Plan
        // Medications
        medications: [
            { name: "Amoxicillin", dose: "45 mg/kg/day", route: "Oral", frequency: "Twice daily", duration: "10 days", weightBased: true },
            { name: "Acetaminophen", dose: "15 mg/kg", route: "Oral", frequency: "Every 4-6 hours PRN", duration: "As needed", weightBased: true },
            { name: "Ibuprofen", dose: "10 mg/kg", route: "Oral", frequency: "Every 6-8 hours PRN", duration: "As needed", weightBased: true }
        ],

        // Procedures
        procedures: [
            { name: "Tympanic membrane examination", type: "Diagnostic", notes: "Right TM erythematous and bulging" }
        ],

        // Lifestyle & Counseling
        nutritionAdvice: "Encourage fluids, soft foods if throat sore",
        feedingAdvice: "Small frequent meals",
        physicalActivity: "Rest as needed, avoid vigorous activity",
        sleepGuidance: "Elevate head of bed, humidifier in room",
        safetyAdvice: "Monitor for worsening symptoms",
        developmentalGuidance: "Continue usual activities when feeling better",
        injuryPrevention: "Standard childproofing in place",

        // Follow-up
        nextVisit: "2024-02-24",
        followUpInstructions: "Return if fever persists >48 hours, worsening symptoms, or ear pain continues",
        repeatLabs: "None unless not improving",
        repeatImaging: "None",
        growthChecks: "Next well-child visit in 3 months",
        redFlags: "Difficulty breathing, lethargy, neck stiffness, dehydration signs",

        // STEP 11: Adverse Events
        drugReactions: "None known",
        previousReactions: "Rash with penicillin in past",
        procedureComplications: "None",
        hospitalizations: "None for current illness",
        complications: "None",

        // STEP 12: Physician Notes
        parentQuestions: "When to return to daycare? How to manage fever at night?",
        parentConcerns: "Worried about hearing loss from ear infections",
        adviceGiven: "Completed antibiotic course, fever management, when to seek emergency care",
        educationProvided: "Otitis media explanation, antibiotic importance, prevention strategies",
        referrals: ["ENT consult if recurrent infections continue", "Audiology for hearing check if concerns persist"],
        specialistReferrals: ["ENT", "Allergy/Immunology if needed"],
        therapyReferrals: ["None"],
        developmentalServices: ["None needed"],
        followUpPlan: "Recheck in 2 weeks, sooner if not improving"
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
        console.log("Pediatric Form Data:", formData);
        toast({
            title: "Form Submitted",
            description: "Pediatric encounter form has been saved successfully.",
            status: "success",
            duration: 5000,
            isClosable: true,
        });
    };

    const handleNextTab = () => {
        setActiveTab((prev) => Math.min(prev + 1, 11));
    };

    const handlePrevTab = () => {
        setActiveTab((prev) => Math.max(prev - 1, 0));
    };

    // Calculate age from DOB
    const calculateAge = (dob) => {
        const birthDate = new Date(dob);
        const today = new Date();
        let years = today.getFullYear() - birthDate.getFullYear();
        let months = today.getMonth() - birthDate.getMonth();
        if (months < 0) {
            years--;
            months += 12;
        }
        return { years, months };
    };

    const age = calculateAge(formData.dob);

    return (
        <Container maxW="container.xl" py={8}>
            <VStack spacing={8} align="stretch">
                {/* Header */}
                <Box textAlign="center">
                    <Heading color="medical.700" mb={2}>Pediatric Patient Encounter Form</Heading>
                    <Text color="gray.600">Comprehensive child health assessment and management tool</Text>
                    <HStack justify="center" mt={3} spacing={4}>
                        <Badge colorScheme="blue" fontSize="sm">Patient ID: {formData.patientId}</Badge>
                        <Badge colorScheme="green" fontSize="sm">Age: {age.years}y {age.months}m</Badge>
                        <Badge colorScheme="purple" fontSize="sm">Gender: {formData.gender}</Badge>
                    </HStack>
                </Box>

                <Alert status="info" borderRadius="lg">
                    <AlertIcon />
                    <Box>
                        <AlertTitle>Current Status</AlertTitle>
                        <AlertDescription>
                            {formData.suspectedIllness} | Severity: {formData.severity} | Last Vaccination: {formData.lastVaccineDate}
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
                                <Tab>Growth & Development</Tab>
                                <Tab>Vital Signs & Exam</Tab>
                                <Tab>Immunizations</Tab>
                                <Tab>Preliminary Dx</Tab>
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
                                                        <FormLabel>Age (Years)</FormLabel>
                                                        <NumberInput value={formData.ageYears}>
                                                            <NumberInputField name="ageYears" onChange={handleChange} />
                                                        </NumberInput>
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Age (Months)</FormLabel>
                                                        <NumberInput value={formData.ageMonths}>
                                                            <NumberInputField name="ageMonths" onChange={handleChange} />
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
                                                <Heading size="md">Parent/Guardian Details</Heading>
                                            </CardHeader>
                                            <CardBody>
                                                <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={4}>
                                                    <FormControl>
                                                        <FormLabel>Parent Name</FormLabel>
                                                        <Input name="parentName" value={formData.parentName} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Relationship</FormLabel>
                                                        <Input name="parentRelationship" value={formData.parentRelationship} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Parent Phone</FormLabel>
                                                        <Input name="parentPhone" value={formData.parentPhone} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Parent Email</FormLabel>
                                                        <Input type="email" name="parentEmail" value={formData.parentEmail} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Guardian Name</FormLabel>
                                                        <Input name="guardianName" value={formData.guardianName} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Guardian Relationship</FormLabel>
                                                        <Input name="guardianRelationship" value={formData.guardianRelationship} onChange={handleChange} />
                                                    </FormControl>
                                                </SimpleGrid>
                                                <FormControl mt={4}>
                                                    <FormLabel>Contact Address</FormLabel>
                                                    <Textarea name="address" value={formData.address} onChange={handleChange} rows={2} />
                                                </FormControl>
                                            </CardBody>
                                        </Card>

                                        <Card>
                                            <CardHeader bg="medical.50">
                                                <Heading size="md">Physical Measurements</Heading>
                                            </CardHeader>
                                            <CardBody>
                                                <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing={4}>
                                                    <FormControl>
                                                        <FormLabel>Height (cm)</FormLabel>
                                                        <NumberInput value={formData.height}>
                                                            <NumberInputField name="height" onChange={handleChange} />
                                                        </NumberInput>
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Weight (kg)</FormLabel>
                                                        <NumberInput value={formData.weight} step={0.1}>
                                                            <NumberInputField name="weight" onChange={handleChange} />
                                                        </NumberInput>
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>BMI</FormLabel>
                                                        <Input name="bmi" value={formData.bmi} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Head Circumference (cm)</FormLabel>
                                                        <NumberInput value={formData.headCircumference} step={0.1}>
                                                            <NumberInputField name="headCircumference" onChange={handleChange} />
                                                        </NumberInput>
                                                    </FormControl>
                                                </SimpleGrid>
                                                <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing={4} mt={4}>
                                                    <Stat>
                                                        <StatLabel>Height %ile</StatLabel>
                                                        <StatNumber>{formData.heightPercentile}%</StatNumber>
                                                        <Progress value={formData.heightPercentile} size="sm" colorScheme="green" mt={2} />
                                                    </Stat>
                                                    <Stat>
                                                        <StatLabel>Weight %ile</StatLabel>
                                                        <StatNumber>{formData.weightPercentile}%</StatNumber>
                                                        <Progress value={formData.weightPercentile} size="sm" colorScheme="blue" mt={2} />
                                                    </Stat>
                                                    <Stat>
                                                        <StatLabel>BMI %ile</StatLabel>
                                                        <StatNumber>{formData.bmiPercentile}%</StatNumber>
                                                        <Progress value={formData.bmiPercentile} size="sm" colorScheme="purple" mt={2} />
                                                    </Stat>
                                                    <Stat>
                                                        <StatLabel>Head %ile</StatLabel>
                                                        <StatNumber>{formData.headPercentile}%</StatNumber>
                                                        <Progress value={formData.headPercentile} size="sm" colorScheme="orange" mt={2} />
                                                    </Stat>
                                                </SimpleGrid>
                                            </CardBody>
                                        </Card>

                                        <Card>
                                            <CardHeader bg="medical.50">
                                                <Heading size="md">Medical & Birth History</Heading>
                                            </CardHeader>
                                            <CardBody>
                                                <Accordion allowMultiple>
                                                    <AccordionItem>
                                                        <h2>
                                                            <AccordionButton>
                                                                <Box flex="1" textAlign="left">Medical History</Box>
                                                                <AccordionIcon />
                                                            </AccordionButton>
                                                        </h2>
                                                        <AccordionPanel pb={4}>
                                                            <VStack spacing={4}>
                                                                <FormControl>
                                                                    <FormLabel>Blood Type</FormLabel>
                                                                    <Select name="bloodType" value={formData.bloodType} onChange={handleChange}>
                                                                        {bloodTypeOptions.map(type => <option key={type} value={type}>{type}</option>)}
                                                                    </Select>
                                                                </FormControl>
                                                                <FormControl>
                                                                    <FormLabel>Allergies</FormLabel>
                                                                    <Textarea name="allergies" value={formData.allergies} onChange={handleChange} rows={2} />
                                                                </FormControl>
                                                                <FormControl>
                                                                    <FormLabel>Past Medical History</FormLabel>
                                                                    <Textarea name="pastMedicalHistory" value={formData.pastMedicalHistory} onChange={handleChange} rows={2} />
                                                                </FormControl>
                                                                <FormControl>
                                                                    <FormLabel>Past Surgical History</FormLabel>
                                                                    <Textarea name="pastSurgicalHistory" value={formData.pastSurgicalHistory} onChange={handleChange} rows={2} />
                                                                </FormControl>
                                                            </VStack>
                                                        </AccordionPanel>
                                                    </AccordionItem>

                                                    <AccordionItem>
                                                        <h2>
                                                            <AccordionButton>
                                                                <Box flex="1" textAlign="left">Birth History</Box>
                                                                <AccordionIcon />
                                                            </AccordionButton>
                                                        </h2>
                                                        <AccordionPanel pb={4}>
                                                            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                                                                <FormControl>
                                                                    <FormLabel>Birth History Summary</FormLabel>
                                                                    <Textarea name="birthHistory" value={formData.birthHistory} onChange={handleChange} rows={2} />
                                                                </FormControl>
                                                                <FormControl>
                                                                    <FormLabel>Delivery Type</FormLabel>
                                                                    <Select name="deliveryType" value={formData.deliveryType} onChange={handleChange}>
                                                                        {deliveryTypes.map(type => <option key={type} value={type}>{type}</option>)}
                                                                    </Select>
                                                                </FormControl>
                                                                <FormControl>
                                                                    <FormLabel>Gestational Age (weeks)</FormLabel>
                                                                    <NumberInput value={formData.gestationalAge}>
                                                                        <NumberInputField name="gestationalAge" onChange={handleChange} />
                                                                    </NumberInput>
                                                                </FormControl>
                                                                <FormControl>
                                                                    <FormLabel>Birth Weight (kg)</FormLabel>
                                                                    <NumberInput value={formData.birthWeight} step={0.1}>
                                                                        <NumberInputField name="birthWeight" onChange={handleChange} />
                                                                    </NumberInput>
                                                                </FormControl>
                                                                <FormControl>
                                                                    <FormLabel>APGAR 1 min</FormLabel>
                                                                    <NumberInput value={formData.apgar1min} min={0} max={10}>
                                                                        <NumberInputField name="apgar1min" onChange={handleChange} />
                                                                    </NumberInput>
                                                                </FormControl>
                                                                <FormControl>
                                                                    <FormLabel>APGAR 5 min</FormLabel>
                                                                    <NumberInput value={formData.apgar5min} min={0} max={10}>
                                                                        <NumberInputField name="apgar5min" onChange={handleChange} />
                                                                    </NumberInput>
                                                                </FormControl>
                                                            </SimpleGrid>
                                                        </AccordionPanel>
                                                    </AccordionItem>

                                                    <AccordionItem>
                                                        <h2>
                                                            <AccordionButton>
                                                                <Box flex="1" textAlign="left">Family & Social History</Box>
                                                                <AccordionIcon />
                                                            </AccordionButton>
                                                        </h2>
                                                        <AccordionPanel pb={4}>
                                                            <VStack spacing={4}>
                                                                <FormControl>
                                                                    <FormLabel>Family History</FormLabel>
                                                                    <Textarea name="familyHistory" value={formData.familyHistory} onChange={handleChange} rows={2} />
                                                                </FormControl>
                                                                <FormControl>
                                                                    <FormLabel>Genetic Disorders</FormLabel>
                                                                    <Input name="geneticDisorders" value={formData.geneticDisorders} onChange={handleChange} />
                                                                </FormControl>
                                                                <FormControl>
                                                                    <FormLabel>Social History</FormLabel>
                                                                    <Textarea name="livingSituation" value={formData.livingSituation} onChange={handleChange} rows={2} />
                                                                </FormControl>
                                                                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                                                                    <FormControl>
                                                                        <FormLabel>Daycare/School</FormLabel>
                                                                        <Input name="daycareSchool" value={formData.daycareSchool} onChange={handleChange} />
                                                                    </FormControl>
                                                                    <FormControl>
                                                                        <FormLabel>Pets</FormLabel>
                                                                        <Input name="pets" value={formData.pets} onChange={handleChange} />
                                                                    </FormControl>
                                                                    <FormControl>
                                                                        <FormLabel>Smoking in Household</FormLabel>
                                                                        <Select name="smokingHousehold" value={formData.smokingHousehold} onChange={handleChange}>
                                                                            <option value="No">No</option>
                                                                            <option value="Yes">Yes</option>
                                                                            <option value="Former">Former</option>
                                                                        </Select>
                                                                    </FormControl>
                                                                    <FormControl>
                                                                        <FormLabel>Home Safety</FormLabel>
                                                                        <Input name="homeSafety" value={formData.homeSafety} onChange={handleChange} />
                                                                    </FormControl>
                                                                </SimpleGrid>
                                                            </VStack>
                                                        </AccordionPanel>
                                                    </AccordionItem>
                                                </Accordion>
                                            </CardBody>
                                        </Card>
                                    </VStack>
                                </TabPanel>

                                {/* TAB 2: Presenting Complaint */}
                                <TabPanel>
                                    <Card>
                                        <CardHeader bg="medical.50">
                                            <Heading size="md">Presenting Complaint & Symptoms</Heading>
                                        </CardHeader>
                                        <CardBody>
                                            <VStack spacing={6}>
                                                <FormControl>
                                                    <FormLabel>Chief Complaint (Patient/Parent Description)</FormLabel>
                                                    <Textarea name="chiefComplaint" value={formData.chiefComplaint} onChange={handleChange} rows={2} />
                                                </FormControl>

                                                <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing={4}>
                                                    <FormControl>
                                                        <FormLabel>Onset Date</FormLabel>
                                                        <Input type="date" name="symptomOnset" value={formData.symptomOnset} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Duration</FormLabel>
                                                        <Input name="symptomDuration" value={formData.symptomDuration} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Frequency</FormLabel>
                                                        <Input name="symptomFrequency" value={formData.symptomFrequency} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Progression</FormLabel>
                                                        <Input name="symptomProgression" value={formData.symptomProgression} onChange={handleChange} />
                                                    </FormControl>
                                                </SimpleGrid>

                                                <Divider />

                                                <Heading size="sm">Specific Symptoms</Heading>
                                                <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing={8}>
                                                    <FormControl>
                                                        <FormLabel>Fever Present?</FormLabel>
                                                        <Select name="fever" value={formData.fever} onChange={handleChange}>
                                                            <option value="No">No</option>
                                                            <option value="Yes">Yes</option>
                                                            <option value="Unknown">Unknown</option>
                                                        </Select>
                                                    </FormControl>
                                                    {formData.fever === "Yes" && (
                                                        <FormControl>
                                                            <FormLabel>Temperature (°C)</FormLabel>
                                                            <NumberInput value={formData.feverTemp} step={0.1}>
                                                                <NumberInputField name="feverTemp" onChange={handleChange} />
                                                            </NumberInput>
                                                        </FormControl>
                                                    )}
                                                    <FormControl>
                                                        <FormLabel>Cough Present?</FormLabel>
                                                        <Select name="cough" value={formData.cough} onChange={handleChange}>
                                                            <option value="No">No</option>
                                                            <option value="Yes">Yes</option>
                                                        </Select>
                                                    </FormControl>
                                                    {formData.cough === "Yes" && (
                                                        <FormControl>
                                                            <FormLabel>Cough Type</FormLabel>
                                                            <Input name="coughType" value={formData.coughType} onChange={handleChange} />
                                                        </FormControl>
                                                    )}
                                                    <FormControl>
                                                        <FormLabel>Respiratory Distress</FormLabel>
                                                        <Input name="respiratoryDistress" value={formData.respiratoryDistress} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Vomiting</FormLabel>
                                                        <Select name="vomiting" value={formData.vomiting} onChange={handleChange}>
                                                            <option value="No">No</option>
                                                            <option value="Yes">Yes</option>
                                                        </Select>
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Diarrhea</FormLabel>
                                                        <Select name="diarrhea" value={formData.diarrhea} onChange={handleChange}>
                                                            <option value="No">No</option>
                                                            <option value="Yes">Yes</option>
                                                        </Select>
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Abdominal Pain</FormLabel>
                                                        <Select name="abdominalPain" value={formData.abdominalPain} onChange={handleChange}>
                                                            <option value="No">No</option>
                                                            <option value="Yes">Yes</option>
                                                        </Select>
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Ear Pain</FormLabel>
                                                        <Input name="earPain" value={formData.earPain} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Throat Pain</FormLabel>
                                                        <Select name="throatPain" value={formData.throatPain} onChange={handleChange}>
                                                            <option value="No">No</option>
                                                            <option value="Yes">Yes</option>
                                                        </Select>
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Rash</FormLabel>
                                                        <Select name="rash" value={formData.rash} onChange={handleChange}>
                                                            <option value="No">No</option>
                                                            <option value="Yes">Yes</option>
                                                        </Select>
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Feeding Changes</FormLabel>
                                                        <Input name="feedingChanges" value={formData.feedingChanges} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Appetite Changes</FormLabel>
                                                        <Input name="appetiteChanges" value={formData.appetiteChanges} onChange={handleChange} />
                                                    </FormControl>
                                                </SimpleGrid>

                                                <SimpleGrid columns={{ base: 1, md: 2, lg: 2 }} spacing={8}>
                                                    <FormControl>
                                                        <FormLabel>Behavioral Changes</FormLabel>
                                                        <Textarea name="behavioralChanges" value={formData.behavioralChanges} onChange={handleChange} rows={2} cols={100} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Sleep Disturbances</FormLabel>
                                                        <Textarea name="sleepDisturbances" value={formData.sleepDisturbances} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                </SimpleGrid>

                                                <Divider />

                                                <SimpleGrid columns={{ base: 1, md: 2, lg: 2 }} spacing={8}>
                                                    <FormControl >
                                                        <FormLabel>Symptom Triggers</FormLabel>
                                                        <Input name="symptomTriggers" value={formData.symptomTriggers} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Symptom Relievers</FormLabel>
                                                        <Input name="symptomRelievers" value={formData.symptomRelievers} onChange={handleChange} />
                                                    </FormControl>
                                                </SimpleGrid>

                                                <FormControl>
                                                    <FormLabel>Symptom Severity (0-10 scale)</FormLabel>
                                                    <HStack>
                                                        <Slider
                                                            aria-label="symptom-severity"
                                                            value={parseInt(formData.symptomSeverity)}
                                                            min={0}
                                                            max={10}
                                                            step={1}
                                                            onChange={(val) => setFormData({ ...formData, symptomSeverity: val.toString() })}
                                                        >
                                                            <SliderTrack>
                                                                <SliderFilledTrack />
                                                            </SliderTrack>
                                                            <SliderThumb />
                                                        </Slider>
                                                        <Text fontWeight="bold" minW="2rem">{formData.symptomSeverity}/10</Text>
                                                    </HStack>
                                                </FormControl>

                                                <FormControl>
                                                    <FormLabel>Overall Severity</FormLabel>
                                                    <Select name="severityScale" value={formData.severityScale} onChange={handleChange}>
                                                        <option value="Mild">Mild</option>
                                                        <option value="Moderate">Moderate</option>
                                                        <option value="Severe">Severe</option>
                                                        <option value="Critical">Critical</option>
                                                    </Select>
                                                </FormControl>
                                            </VStack>
                                        </CardBody>
                                    </Card>
                                </TabPanel>

                                {/* TAB 3: Growth & Development */}
                                <TabPanel>
                                    <Card>
                                        <CardHeader bg="medical.50">
                                            <Heading size="md">Growth & Development Assessment</Heading>
                                        </CardHeader>
                                        <CardBody>
                                            <VStack spacing={6}>
                                                <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing={4}>
                                                    <Stat>
                                                        <StatLabel>Height Percentile</StatLabel>
                                                        <StatNumber>{formData.heightPercentile}%</StatNumber>
                                                        <Progress value={formData.heightPercentile} size="sm" colorScheme="green" mt={2} />
                                                    </Stat>
                                                    <Stat>
                                                        <StatLabel>Weight Percentile</StatLabel>
                                                        <StatNumber>{formData.weightPercentile}%</StatNumber>
                                                        <Progress value={formData.weightPercentile} size="sm" colorScheme="blue" mt={2} />
                                                    </Stat>
                                                    <Stat>
                                                        <StatLabel>BMI Percentile</StatLabel>
                                                        <StatNumber>{formData.bmiPercentile}%</StatNumber>
                                                        <Progress value={formData.bmiPercentile} size="sm" colorScheme="purple" mt={2} />
                                                    </Stat>
                                                    <Stat>
                                                        <StatLabel>Head Circumference %ile</StatLabel>
                                                        <StatNumber>{formData.headPercentile}%</StatNumber>
                                                        <Progress value={formData.headPercentile} size="sm" colorScheme="orange" mt={2} />
                                                    </Stat>
                                                </SimpleGrid>

                                                <FormControl>
                                                    <FormLabel>Growth Trend</FormLabel>
                                                    <Textarea name="growthTrend" value={formData.growthTrend} onChange={handleChange} rows={2} />
                                                </FormControl>

                                                <Divider />

                                                <Heading size="sm">Developmental Milestones</Heading>
                                                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                                                    <FormControl>
                                                        <FormLabel>Gross Motor Skills</FormLabel>
                                                        <Textarea name="grossMotor" value={formData.grossMotor} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Fine Motor Skills</FormLabel>
                                                        <Textarea name="fineMotor" value={formData.fineMotor} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Speech & Language</FormLabel>
                                                        <Textarea name="speechLanguage" value={formData.speechLanguage} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Social & Emotional</FormLabel>
                                                        <Textarea name="socialEmotional" value={formData.socialEmotional} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                </SimpleGrid>

                                                <FormControl>
                                                    <FormLabel>Cognitive Development</FormLabel>
                                                    <Textarea name="cognitive" value={formData.cognitive} onChange={handleChange} rows={2} />
                                                </FormControl>

                                                <FormControl>
                                                    <FormLabel>Developmental Concerns</FormLabel>
                                                    <Textarea name="milestonesConcerns" value={formData.milestonesConcerns} onChange={handleChange} rows={2} />
                                                </FormControl>

                                                <Divider />

                                                <Heading size="sm">Pubertal Status (if applicable)</Heading>
                                                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                                                    <FormControl>
                                                        <FormLabel>Pubertal Status</FormLabel>
                                                        <Select name="pubertalStatus" value={formData.pubertalStatus} onChange={handleChange}>
                                                            <option value="Prepubertal">Prepubertal</option>
                                                            <option value="Early Puberty">Early Puberty</option>
                                                            <option value="Mid Puberty">Mid Puberty</option>
                                                            <option value="Late Puberty">Late Puberty</option>
                                                            <option value="Completed">Completed</option>
                                                        </Select>
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Tanner Stage</FormLabel>
                                                        <Select name="tannerStage" value={formData.tannerStage} onChange={handleChange}>
                                                            {tannerStages.map(stage => <option key={stage} value={stage}>{stage}</option>)}
                                                        </Select>
                                                    </FormControl>
                                                </SimpleGrid>
                                            </VStack>
                                        </CardBody>
                                    </Card>
                                </TabPanel>

                                {/* TAB 4: Vital Signs & Physical Exam */}
                                <TabPanel>
                                    <Card>
                                        <CardHeader bg="medical.50">
                                            <Heading size="md">Vital Signs & Physical Examination</Heading>
                                        </CardHeader>
                                        <CardBody>
                                            <VStack spacing={6}>
                                                <Heading size="sm">Vital Signs</Heading>
                                                <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={4}>
                                                    <FormControl>
                                                        <FormLabel>Temperature (°C)</FormLabel>
                                                        <NumberInput value={formData.temperature} step={0.1}>
                                                            <NumberInputField name="temperature" onChange={handleChange} />
                                                        </NumberInput>
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Heart Rate (bpm)</FormLabel>
                                                        <NumberInput value={formData.heartRate}>
                                                            <NumberInputField name="heartRate" onChange={handleChange} />
                                                        </NumberInput>
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Respiratory Rate (breaths/min)</FormLabel>
                                                        <NumberInput value={formData.respiratoryRate}>
                                                            <NumberInputField name="respiratoryRate" onChange={handleChange} />
                                                        </NumberInput>
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Blood Pressure</FormLabel>
                                                        <Input name="bloodPressure" value={formData.bloodPressure} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>O2 Saturation</FormLabel>
                                                        <Input name="oxygenSaturation" value={formData.oxygenSaturation} onChange={handleChange} />
                                                    </FormControl>
                                                </SimpleGrid>

                                                <Divider />

                                                <Heading size="sm">Physical Examination</Heading>
                                                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                                                    <FormControl>
                                                        <FormLabel>General Appearance</FormLabel>
                                                        <Textarea name="generalAppearance" value={formData.generalAppearance} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Hydration Status</FormLabel>
                                                        <Textarea name="hydrationStatus" value={formData.hydrationStatus} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Skin Findings</FormLabel>
                                                        <Textarea name="skinFindings" value={formData.skinFindings} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>HEENT Exam</FormLabel>
                                                        <Textarea name="heentExam" value={formData.heentExam} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Cardiovascular Exam</FormLabel>
                                                        <Textarea name="cardiovascularExam" value={formData.cardiovascularExam} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Respiratory Exam</FormLabel>
                                                        <Textarea name="respiratoryExam" value={formData.respiratoryExam} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Abdominal Exam</FormLabel>
                                                        <Textarea name="abdominalExam" value={formData.abdominalExam} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Musculoskeletal Exam</FormLabel>
                                                        <Textarea name="musculoskeletalExam" value={formData.musculoskeletalExam} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Neurological Exam</FormLabel>
                                                        <Textarea name="neurologicalExam" value={formData.neurologicalExam} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Nutrition Status</FormLabel>
                                                        <Textarea name="nutritionStatus" value={formData.nutritionStatus} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                </SimpleGrid>
                                            </VStack>
                                        </CardBody>
                                    </Card>
                                </TabPanel>

                                {/* TAB 5: Immunization & Preventive Status */}
                                <TabPanel>
                                    <Card>
                                        <CardHeader bg="medical.50">
                                            <Heading size="md">Immunization & Preventive Status</Heading>
                                        </CardHeader>
                                        <CardBody>
                                            <VStack spacing={6}>
                                                <Box>
                                                    <Heading size="sm" mb={4}>Vaccination History</Heading>
                                                    <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={3}>
                                                        {vaccineOptions.map(vaccine => (
                                                            <Checkbox
                                                                key={vaccine}
                                                                name="vaccinations"
                                                                value={vaccine}
                                                                isChecked={formData.vaccinations.includes(vaccine)}
                                                                onChange={handleChange}
                                                            >
                                                                {vaccine}
                                                            </Checkbox>
                                                        ))}
                                                    </SimpleGrid>
                                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4} mt={4}>
                                                        <FormControl>
                                                            <FormLabel>Last Vaccine Date</FormLabel>
                                                            <Input type="date" name="lastVaccineDate" value={formData.lastVaccineDate} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Next Vaccine Due</FormLabel>
                                                            <Input type="date" name="nextVaccineDue" value={formData.nextVaccineDue} onChange={handleChange} />
                                                        </FormControl>
                                                    </SimpleGrid>
                                                </Box>

                                                <Divider />

                                                <Box>
                                                    <Heading size="sm" mb={4}>Counseling & Surveillance</Heading>
                                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                                                        <FormControl>
                                                            <FormLabel>Growth Counseling</FormLabel>
                                                            <Input name="growthCounseling" value={formData.growthCounseling} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Nutrition Counseling</FormLabel>
                                                            <Input name="nutritionCounseling" value={formData.nutritionCounseling} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Developmental Surveillance</FormLabel>
                                                            <Input name="developmentalSurveillance" value={formData.developmentalSurveillance} onChange={handleChange} />
                                                        </FormControl>
                                                    </SimpleGrid>
                                                </Box>

                                                <Divider />

                                                <Box>
                                                    <Heading size="sm" mb={4}>Screening Tests</Heading>
                                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                                                        <FormControl>
                                                            <FormLabel>Hearing Screening</FormLabel>
                                                            <Input name="hearingScreening" value={formData.hearingScreening} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Vision Screening</FormLabel>
                                                            <Input name="visionScreening" value={formData.visionScreening} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Anemia Screening</FormLabel>
                                                            <Input name="anemiaScreening" value={formData.anemiaScreening} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Lead Screening</FormLabel>
                                                            <Input name="leadScreening" value={formData.leadScreening} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Newborn Screening</FormLabel>
                                                            <Input name="newbornScreening" value={formData.newbornScreening} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Other Screenings</FormLabel>
                                                            <Input name="otherScreenings" value={formData.otherScreenings} onChange={handleChange} />
                                                        </FormControl>
                                                    </SimpleGrid>
                                                </Box>
                                            </VStack>
                                        </CardBody>
                                    </Card>
                                </TabPanel>

                                {/* TAB 6: Preliminary Diagnosis */}
                                <TabPanel>
                                    <Card>
                                        <CardHeader bg="medical.50">
                                            <Heading size="md">Preliminary / Provisional Diagnosis</Heading>
                                        </CardHeader>
                                        <CardBody>
                                            <VStack spacing={6}>
                                                <FormControl>
                                                    <FormLabel>Suspected Illness/Condition</FormLabel>
                                                    <Textarea name="suspectedIllness" value={formData.suspectedIllness} onChange={handleChange} rows={2} />
                                                </FormControl>

                                                <FormControl>
                                                    <FormLabel>Differential Diagnosis</FormLabel>
                                                    <Wrap spacing={2} mb={2}>
                                                        {formData.differentialDiagnosis.map((dx, index) => (
                                                            <WrapItem key={index}>
                                                                <Tag size="md" variant="subtle" colorScheme="orange">
                                                                    <TagLabel>{dx}</TagLabel>
                                                                    <TagCloseButton onClick={() => {
                                                                        const updated = formData.differentialDiagnosis.filter((_, i) => i !== index);
                                                                        setFormData({ ...formData, differentialDiagnosis: updated });
                                                                    }} />
                                                                </Tag>
                                                            </WrapItem>
                                                        ))}
                                                    </Wrap>
                                                    <HStack>
                                                        <Input
                                                            placeholder="Add differential diagnosis"
                                                            onKeyPress={(e) => {
                                                                if (e.key === 'Enter' && e.target.value) {
                                                                    setFormData({
                                                                        ...formData,
                                                                        differentialDiagnosis: [...formData.differentialDiagnosis, e.target.value]
                                                                    });
                                                                    e.target.value = '';
                                                                }
                                                            }}
                                                        />
                                                        <Button onClick={() => {
                                                            const input = document.querySelector('input[placeholder="Add differential diagnosis"]');
                                                            if (input.value) {
                                                                setFormData({
                                                                    ...formData,
                                                                    differentialDiagnosis: [...formData.differentialDiagnosis, input.value]
                                                                });
                                                                input.value = '';
                                                            }
                                                        }}>Add</Button>
                                                    </HStack>
                                                </FormControl>

                                                <FormControl>
                                                    <FormLabel>Risk Stratification</FormLabel>
                                                    <Select name="riskStratification" value={formData.riskStratification} onChange={handleChange}>
                                                        <option value="Low">Low</option>
                                                        <option value="Moderate">Moderate</option>
                                                        <option value="High">High</option>
                                                        <option value="Critical">Critical</option>
                                                    </Select>
                                                </FormControl>

                                                <FormControl>
                                                    <FormLabel>Urgent Concerns</FormLabel>
                                                    <Textarea name="urgentConcerns" value={formData.urgentConcerns} onChange={handleChange} rows={2} />
                                                </FormControl>
                                            </VStack>
                                        </CardBody>
                                    </Card>
                                </TabPanel>

                                {/* TAB 7: Investigations Ordered */}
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
                                                        {["CBC", "ESR", "CRP", "Electrolytes", "Renal Function", "Liver Function", "Urinalysis", "Urine Culture", "Throat Culture", "Stool Tests"].map(test => (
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

                                                {/* Imaging */}
                                                <Box>
                                                    <Heading size="sm" mb={4}>Imaging Studies</Heading>
                                                    <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={3}>
                                                        {["Chest X-ray", "Abdominal X-ray", "Limb X-ray", "Ultrasound", "Echocardiography", "CT Scan", "MRI"].map(imaging => (
                                                            <Checkbox
                                                                key={imaging}
                                                                name="imagingOrdered"
                                                                value={imaging}
                                                                isChecked={formData.imagingOrdered.includes(imaging)}
                                                                onChange={handleChange}
                                                            >
                                                                {imaging}
                                                            </Checkbox>
                                                        ))}
                                                    </SimpleGrid>
                                                </Box>

                                                <Divider />

                                                {/* Other Tests */}
                                                <Box>
                                                    <Heading size="sm" mb={4}>Other Tests</Heading>
                                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                                                        <FormControl>
                                                            <FormLabel>ECG</FormLabel>
                                                            <Select name="ecg" value={formData.ecg} onChange={handleChange}>
                                                                <option value="No">No</option>
                                                                <option value="Yes">Yes</option>
                                                                <option value="Consider">Consider if symptoms persist</option>
                                                            </Select>
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Holter Monitor</FormLabel>
                                                            <Select name="holter" value={formData.holter} onChange={handleChange}>
                                                                <option value="No">No</option>
                                                                <option value="Yes">Yes</option>
                                                            </Select>
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Developmental Screening</FormLabel>
                                                            <Select name="developmentalScreening" value={formData.developmentalScreening} onChange={handleChange}>
                                                                <option value="No">No</option>
                                                                <option value="Yes">Yes</option>
                                                                <option value="Previous">Previously done</option>
                                                            </Select>
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Allergy Testing</FormLabel>
                                                            <Select name="allergyTesting" value={formData.allergyTesting} onChange={handleChange}>
                                                                <option value="No">No</option>
                                                                <option value="Yes">Yes</option>
                                                                <option value="Consider">Consider if indicated</option>
                                                            </Select>
                                                        </FormControl>
                                                    </SimpleGrid>
                                                </Box>
                                            </VStack>
                                        </CardBody>
                                    </Card>
                                </TabPanel>

                                {/* TAB 8: Investigation Analysis */}
                                <TabPanel>
                                    <Card>
                                        <CardHeader bg="medical.50">
                                            <Heading size="md">Analysis of Investigation Reports</Heading>
                                        </CardHeader>
                                        <CardBody>
                                            <VStack spacing={6}>
                                                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                                                    <FormControl>
                                                        <FormLabel>CBC Results</FormLabel>
                                                        <Textarea name="cbcResults" value={formData.cbcResults} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>ESR/CRP Results</FormLabel>
                                                        <Textarea name="esrCrp" value={formData.esrCrp} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Electrolyte Results</FormLabel>
                                                        <Textarea name="electrolyteResults" value={formData.electrolyteResults} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Renal Function Results</FormLabel>
                                                        <Textarea name="renalFunctionResults" value={formData.renalFunctionResults} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                </SimpleGrid>

                                                <FormControl>
                                                    <FormLabel>Urinalysis Results</FormLabel>
                                                    <Textarea name="urinalysisResults" value={formData.urinalysisResults} onChange={handleChange} rows={2} />
                                                </FormControl>

                                                <FormControl>
                                                    <FormLabel>Imaging Findings</FormLabel>
                                                    <Textarea name="imagingFindings" value={formData.imagingFindings} onChange={handleChange} rows={3} />
                                                </FormControl>

                                                <FormControl>
                                                    <FormLabel>Growth Trends Analysis</FormLabel>
                                                    <Textarea name="growthTrends" value={formData.growthTrends} onChange={handleChange} rows={2} />
                                                </FormControl>

                                                <FormControl>
                                                    <FormLabel>Comparison with Previous Visits</FormLabel>
                                                    <Textarea name="comparisonPrevious" value={formData.comparisonPrevious} onChange={handleChange} rows={2} />
                                                </FormControl>
                                            </VStack>
                                        </CardBody>
                                    </Card>
                                </TabPanel>

                                {/* TAB 9: Final Diagnosis */}
                                <TabPanel>
                                    <Card>
                                        <CardHeader bg="medical.50">
                                            <Heading size="md">Final Diagnosis</Heading>
                                        </CardHeader>
                                        <CardBody>
                                            <VStack spacing={6}>
                                                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                                                    <FormControl>
                                                        <FormLabel>Primary Diagnosis</FormLabel>
                                                        <Textarea name="primaryDiagnosis" value={formData.primaryDiagnosis} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Secondary Diagnosis</FormLabel>
                                                        <Textarea name="secondaryDiagnosis" value={formData.secondaryDiagnosis} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>ICD-10 Code</FormLabel>
                                                        <Input name="icd10Code" value={formData.icd10Code} onChange={handleChange} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Severity</FormLabel>
                                                        <Select name="severity" value={formData.severity} onChange={handleChange}>
                                                            {severityOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                                                        </Select>
                                                    </FormControl>
                                                </SimpleGrid>

                                                <FormControl>
                                                    <FormLabel>Comorbidities</FormLabel>
                                                    <Textarea name="comorbidities" value={formData.comorbidities} onChange={handleChange} rows={2} />
                                                </FormControl>

                                                <FormControl>
                                                    <FormLabel>Stage/Phase</FormLabel>
                                                    <Input name="stage" value={formData.stage} onChange={handleChange} />
                                                </FormControl>
                                            </VStack>
                                        </CardBody>
                                    </Card>
                                </TabPanel>

                                {/* TAB 10: Management Plan */}
                                <TabPanel>
                                    <Card>
                                        <CardHeader bg="medical.50">
                                            <Heading size="md">Management Plan</Heading>
                                        </CardHeader>
                                        <CardBody>
                                            <VStack spacing={8} align="stretch">
                                                {/* Medications */}
                                                <Box>
                                                    <Heading size="sm" mb={4}>Medications (Weight-based dosing)</Heading>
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
                                                                    <HStack mt={2}>
                                                                        <Checkbox
                                                                            isChecked={med.weightBased}
                                                                            onChange={(e) =>
                                                                                handleArrayChange(index, "weightBased", e.target.checked, "medications")
                                                                            }
                                                                            size="sm"
                                                                        >
                                                                            Weight-based dosing
                                                                        </Checkbox>
                                                                    </HStack>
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
                                                                    weightBased: false
                                                                })
                                                            }
                                                            variant="outline"
                                                            colorScheme="medical"
                                                        >
                                                            Add Medication
                                                        </Button>
                                                    </VStack>
                                                </Box>

                                                <Divider />

                                                {/* Procedures */}
                                                <Box>
                                                    <Heading size="sm" mb={4}>Procedures & Interventions</Heading>
                                                    <VStack spacing={4} align="stretch">
                                                        {formData.procedures.map((proc, index) => (
                                                            <Card key={index} variant="filled" size="sm">
                                                                <CardBody>
                                                                    <HStack justify="space-between" mb={3}>
                                                                        <Text fontWeight="bold">Procedure #{index + 1}</Text>
                                                                        <IconButton
                                                                            aria-label="Remove procedure"
                                                                            icon={<DeleteIcon />}
                                                                            size="sm"
                                                                            colorScheme="red"
                                                                            variant="ghost"
                                                                            onClick={() => removeArrayItem(index, "procedures")}
                                                                        />
                                                                    </HStack>
                                                                    <SimpleGrid columns={{ base: 1, md: 3 }} spacing={3}>
                                                                        <FormControl>
                                                                            <FormLabel fontSize="sm">Procedure Name</FormLabel>
                                                                            <Input
                                                                                value={proc.name}
                                                                                onChange={(e) =>
                                                                                    handleArrayChange(index, "name", e.target.value, "procedures")
                                                                                }
                                                                                size="sm"
                                                                            />
                                                                        </FormControl>
                                                                        <FormControl>
                                                                            <FormLabel fontSize="sm">Type</FormLabel>
                                                                            <Input
                                                                                value={proc.type}
                                                                                onChange={(e) =>
                                                                                    handleArrayChange(index, "type", e.target.value, "procedures")
                                                                                }
                                                                                size="sm"
                                                                            />
                                                                        </FormControl>
                                                                        <FormControl>
                                                                            <FormLabel fontSize="sm">Notes</FormLabel>
                                                                            <Input
                                                                                value={proc.notes}
                                                                                onChange={(e) =>
                                                                                    handleArrayChange(index, "notes", e.target.value, "procedures")
                                                                                }
                                                                                size="sm"
                                                                            />
                                                                        </FormControl>
                                                                    </SimpleGrid>
                                                                </CardBody>
                                                            </Card>
                                                        ))}
                                                        <Button
                                                            leftIcon={<AddIcon />}
                                                            onClick={() =>
                                                                addArrayItem("procedures", {
                                                                    name: "",
                                                                    type: "",
                                                                    notes: ""
                                                                })
                                                            }
                                                            variant="outline"
                                                            colorScheme="medical"
                                                        >
                                                            Add Procedure
                                                        </Button>
                                                    </VStack>
                                                </Box>

                                                <Divider />

                                                {/* Lifestyle & Counseling */}
                                                <Box>
                                                    <Heading size="sm" mb={4}>Lifestyle & Counseling</Heading>
                                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                                                        <FormControl>
                                                            <FormLabel>Nutrition Advice</FormLabel>
                                                            <Textarea name="nutritionAdvice" value={formData.nutritionAdvice} onChange={handleChange} rows={2} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Feeding Advice</FormLabel>
                                                            <Textarea name="feedingAdvice" value={formData.feedingAdvice} onChange={handleChange} rows={2} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Physical Activity</FormLabel>
                                                            <Textarea name="physicalActivity" value={formData.physicalActivity} onChange={handleChange} rows={2} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Sleep Guidance</FormLabel>
                                                            <Textarea name="sleepGuidance" value={formData.sleepGuidance} onChange={handleChange} rows={2} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Safety Advice</FormLabel>
                                                            <Textarea name="safetyAdvice" value={formData.safetyAdvice} onChange={handleChange} rows={2} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Developmental Guidance</FormLabel>
                                                            <Textarea name="developmentalGuidance" value={formData.developmentalGuidance} onChange={handleChange} rows={2} />
                                                        </FormControl>
                                                    </SimpleGrid>
                                                </Box>

                                                <Divider />

                                                {/* Follow-up */}
                                                <Box>
                                                    <Heading size="sm" mb={4}>Follow-up & Monitoring</Heading>
                                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                                                        <FormControl>
                                                            <FormLabel>Next Visit</FormLabel>
                                                            <Input type="date" name="nextVisit" value={formData.nextVisit} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Follow-up Instructions</FormLabel>
                                                            <Textarea name="followUpInstructions" value={formData.followUpInstructions} onChange={handleChange} rows={2} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Repeat Labs</FormLabel>
                                                            <Input name="repeatLabs" value={formData.repeatLabs} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Repeat Imaging</FormLabel>
                                                            <Input name="repeatImaging" value={formData.repeatImaging} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Growth Checks</FormLabel>
                                                            <Input name="growthChecks" value={formData.growthChecks} onChange={handleChange} />
                                                        </FormControl>
                                                        <FormControl>
                                                            <FormLabel>Red Flag Symptoms</FormLabel>
                                                            <Textarea name="redFlags" value={formData.redFlags} onChange={handleChange} rows={2} />
                                                        </FormControl>
                                                    </SimpleGrid>
                                                </Box>
                                            </VStack>
                                        </CardBody>
                                    </Card>
                                </TabPanel>

                                {/* TAB 11: Adverse Events */}
                                <TabPanel>
                                    <Card>
                                        <CardHeader bg="medical.50">
                                            <Heading size="md">Adverse Events & Complications</Heading>
                                        </CardHeader>
                                        <CardBody>
                                            <VStack spacing={6}>
                                                <FormControl>
                                                    <FormLabel>Drug Reactions</FormLabel>
                                                    <Textarea name="drugReactions" value={formData.drugReactions} onChange={handleChange} rows={2} />
                                                </FormControl>

                                                <FormControl>
                                                    <FormLabel>Previous Drug Reactions</FormLabel>
                                                    <Textarea name="previousReactions" value={formData.previousReactions} onChange={handleChange} rows={2} />
                                                </FormControl>

                                                <FormControl>
                                                    <FormLabel>Procedure Complications</FormLabel>
                                                    <Textarea name="procedureComplications" value={formData.procedureComplications} onChange={handleChange} rows={2} />
                                                </FormControl>

                                                <FormControl>
                                                    <FormLabel>Hospitalizations</FormLabel>
                                                    <Textarea name="hospitalizations" value={formData.hospitalizations} onChange={handleChange} rows={2} />
                                                </FormControl>

                                                <FormControl>
                                                    <FormLabel>Complications</FormLabel>
                                                    <Textarea name="complications" value={formData.complications} onChange={handleChange} rows={2} />
                                                </FormControl>
                                            </VStack>
                                        </CardBody>
                                    </Card>
                                </TabPanel>

                                {/* TAB 12: Physician Notes */}
                                <TabPanel>
                                    <Card>
                                        <CardHeader bg="medical.50">
                                            <Heading size="md">Physician Notes & Counseling</Heading>
                                        </CardHeader>
                                        <CardBody>
                                            <VStack spacing={6}>
                                                <FormControl>
                                                    <FormLabel>Parent/Guardian Questions & Concerns</FormLabel>
                                                    <Textarea name="parentQuestions" value={formData.parentQuestions} onChange={handleChange} rows={3} />
                                                </FormControl>

                                                <FormControl>
                                                    <FormLabel>Parent Concerns</FormLabel>
                                                    <Textarea name="parentConcerns" value={formData.parentConcerns} onChange={handleChange} rows={2} />
                                                </FormControl>

                                                <FormControl>
                                                    <FormLabel>Advice Given / Education Provided</FormLabel>
                                                    <Textarea name="adviceGiven" value={formData.adviceGiven} onChange={handleChange} rows={3} />
                                                </FormControl>

                                                <FormControl>
                                                    <FormLabel>Education Provided</FormLabel>
                                                    <Textarea name="educationProvided" value={formData.educationProvided} onChange={handleChange} rows={3} />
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

                                                <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4} width="100%">
                                                    <FormControl>
                                                        <FormLabel>Specialist Referrals</FormLabel>
                                                        <Textarea name="specialistReferrals" value={formData.specialistReferrals} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Therapy Referrals</FormLabel>
                                                        <Textarea name="therapyReferrals" value={formData.therapyReferrals} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                    <FormControl>
                                                        <FormLabel>Developmental Services</FormLabel>
                                                        <Textarea name="developmentalServices" value={formData.developmentalServices} onChange={handleChange} rows={2} />
                                                    </FormControl>
                                                </SimpleGrid>

                                                <FormControl>
                                                    <FormLabel>Follow-up Plan</FormLabel>
                                                    <Textarea name="followUpPlan" value={formData.followUpPlan} onChange={handleChange} rows={3} />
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
                            Step {activeTab + 1} of 12
                        </Text>
                    </HStack>

                    {activeTab < 11 ? (
                        <Button onClick={handleNextTab} colorScheme="medical" rightIcon={<CalendarIcon />}>
                            Next
                        </Button>
                    ) : (
                        <Button onClick={handleSubmit} colorScheme="medical" size="lg">
                            Submit Pediatric Form
                        </Button>
                    )}
                </HStack>
            </VStack>
        </Container>
    );
};

export default PediatricForm;