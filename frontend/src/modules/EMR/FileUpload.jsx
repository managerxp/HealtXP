import React, { useState, useCallback } from 'react';
import {
  ChakraProvider,
  Box,
  Container,
  Heading,
  Text,
  Button,
  VStack,
  HStack,
  useToast,
  Progress,
  Textarea,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  Card,
  CardHeader,
  CardBody,
  Badge,
  IconButton,
  Code,
  Divider,
  Image as ChakraImage,
  Spinner,
  Center,
  Input,
  FormControl,
  FormLabel,
} from '@chakra-ui/react';
import { createWorker } from 'tesseract.js';
import * as pdfjsLib from 'pdfjs-dist';

// Configure PDF.js worker - use jsDelivr CDN (more reliable)
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.js`;

const OCRApp = () => {
  const [selectedFile, setSelectedFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [extractedText, setExtractedText] = useState('');
  const [jsonOutput, setJsonOutput] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [fileType, setFileType] = useState('');
  const toast = useToast();

  // ============ UNIVERSAL DOCUMENT PARSER ============
  const UniversalDocumentParser = {
    analyzeStructure: (text, originalItems) => {
      const lines = text.split('\n').filter(l => l.trim().length > 0);
      
      if (lines.length === 0) {
        return { documentType: 'Empty', content: {}, metadata: { empty: true } };
      }

      const positions = this.extractPositions(originalItems);
      const structure = this.detectAndGroupContent(lines, positions);

      return {
        documentType: 'Universal Document',
        autoDetectedStructure: structure.type,
        score: structure.confidence,
        content: structure.data,
        rawLines: lines.slice(0, 10),
        metadata: {
          totalLines: lines.length,
          avgLineLength: Math.round(lines.reduce((a, l) => a + l.length, 0) / lines.length),
          maxLineLength: Math.max(...lines.map(l => l.length)),
          detectedPatterns: structure.patterns
        }
      };
    },

    extractPositions: (items) => {
      if (!items || items.length === 0) return { hasLayout: false, columns: [] };
      const positions = items.map(item => ({
        text: item.str,
        x: Math.round(item.transform[4]),
        y: Math.round(item.transform[5])
      }));
      const xCoords = [...new Set(positions.map(p => p.x))].sort((a, b) => a - b);
      const columns = xCoords.map(x => ({
        x,
        items: positions.filter(p => Math.abs(p.x - x) < 20)
      }));
      return { hasLayout: true, columns: columns.filter(c => c.items.length > 0), rows: this.groupByRows(positions) };
    },

    groupByRows: (items) => {
      const rowMap = {};
      items.forEach(item => {
        let foundRow = Object.keys(rowMap).find(key => Math.abs(parseInt(key) - item.y) <= 5);
        if (!foundRow) {
          foundRow = item.y.toString();
          rowMap[foundRow] = [];
        }
        rowMap[foundRow].push(item);
      });
      return Object.values(rowMap).sort((a, b) => parseInt(a[0].y) - parseInt(b[0].y)).map(row => row.sort((a, b) => a.x - b.x));
    },

    detectAndGroupContent: (lines, positions) => {
      const patterns = [];
      let structure = { type: 'unknown', data: {} };

      if (this.detectMixedContent(lines)) {
        patterns.push('mixed');
        structure = this.parseAsMixed(lines, positions);
      } else if (this.detectTabular(lines, positions) && !this.hasRepeatingHeaders(lines)) {
        patterns.push('tabular');
        structure = this.parseAsTable(lines, positions);
      } else if (this.detectKeyValue(lines)) {
        patterns.push('key-value');
        structure = this.parseAsKeyValue(lines);
      } else if (this.detectListStructure(lines)) {
        patterns.push('list');
        structure = this.parseAsList(lines);
      } else if (this.detectSections(lines)) {
        patterns.push('sections');
        structure = this.parseAsSections(lines);
      } else {
        patterns.push('prose');
        structure = this.groupByContentDensity(lines);
      }

      return {
        ...structure,
        patterns,
        confidence: this.calculateConfidence(lines, structure)
      };
    },

    detectMixedContent: (lines) => {
      let hasKeyValue = false, hasTable = false, hasList = false;
      const kvPattern = /^[^:=]+[:=].+$/;
      const tablePattern = /\s{2,}|[|]/;
      const listPattern = /^[\s]*([-•*]|\d+\.?|\[.\])\s+/;
      lines.forEach(line => {
        if (kvPattern.test(line) && line.length < 100) hasKeyValue = true;
        if (tablePattern.test(line)) hasTable = true;
        if (listPattern.test(line)) hasList = true;
      });
      return [hasKeyValue, hasTable, hasList].filter(x => x).length >= 2;
    },

    hasRepeatingHeaders: (lines) => {
      const lineFrequency = {};
      lines.forEach(line => {
        const trimmed = line.trim();
        if (trimmed.length > 20) {
          lineFrequency[trimmed] = (lineFrequency[trimmed] || 0) + 1;
        }
      });
      return Object.values(lineFrequency).some(count => count >= 3);
    },

    parseAsMixed: (lines) => {
      const sections = {};
      let currentSection = 'introduction';
      let sectionContent = [];
      const sectionPattern = /^[A-Z][A-Za-z\s]*:?\s*$/;
      
      lines.forEach((line) => {
        if (sectionPattern.test(line) && line.length <= 60) {
          if (sectionContent.length > 0) {
            sections[currentSection] = sectionContent.join('\n');
            sectionContent = [];
          }
          currentSection = line.replace(':', '').trim();
        } else if (line.trim().length > 0) {
          sectionContent.push(line);
        }
      });
      
      if (sectionContent.length > 0) {
        sections[currentSection] = sectionContent.join('\n');
      }

      const tables = this.extractEmbeddedTables(lines);
      return {
        type: 'mixed',
        data: {
          sections,
          tables: tables.length > 0 ? tables : undefined,
          sectionCount: Object.keys(sections).length
        }
      };
    },

    extractEmbeddedTables: (lines) => {
      const tables = [];
      let tableLines = [];
      let inTable = false;
      
      lines.forEach(line => {
        const hasTablePattern = /\s{2,}|[|]/.test(line);
        if (hasTablePattern && line.trim().length > 20) {
          if (!inTable) inTable = true;
          tableLines.push(line);
        } else if (inTable && line.trim().length === 0) {
          if (tableLines.length > 1) {
            const table = this.parseTableLines(tableLines);
            if (table) tables.push(table);
          }
          tableLines = [];
          inTable = false;
        } else if (inTable) {
          tableLines.push(line);
        }
      });
      
      if (tableLines.length > 1) {
        const table = this.parseTableLines(tableLines);
        if (table) tables.push(table);
      }
      return tables;
    },

    parseTableLines: (tableLines) => {
      if (tableLines.length < 2) return null;
      const headerLine = tableLines[0];
      const delimiter = headerLine.includes('|') ? '|' : /\s{2,}/;
      const headers = headerLine.split(delimiter).map(h => h.trim()).filter(h => h);
      if (headers.length < 2) return null;
      const rows = tableLines.slice(1).filter(line => line.trim().length > 0).map(line => {
        const values = line.split(delimiter).map(v => v.trim());
        const row = {};
        headers.forEach((header, idx) => {
          row[header] = values[idx] || '';
        });
        return row;
      });
      return { headers, rows };
    },

    detectTabular: (lines, positions) => {
      if (lines.length < 3) return false;
      if (positions.hasLayout && positions.columns.length >= 2) return true;
      const spacingLines = lines.filter(l => /\s{2,}/.test(l));
      const pipeLines = lines.filter(l => l.includes('|'));
      return (pipeLines.length > lines.length * 0.3) || (spacingLines.length > lines.length * 0.7);
    },

    detectKeyValue: (lines) => {
      const kvPattern = /^[^:=]+[:=].+$/;
      const kvMatches = lines.filter(l => kvPattern.test(l) && l.length < 150).length;
      return kvMatches > Math.max(2, lines.length * 0.3);
    },

    detectListStructure: (lines) => {
      const listPattern = /^[\s]*([-•*]|\d+\.?|\[.\])\s+/;
      const matches = lines.filter(l => listPattern.test(l)).length;
      return matches > Math.max(3, lines.length * 0.3);
    },

    detectSections: (lines) => {
      const sectionPattern = /^[A-Z][A-Za-z\s]*:?\s*$/;
      const matches = lines.filter((l, idx) => {
        const isBold = l === l.toUpperCase() && l.length > 3;
        const isHeader = sectionPattern.test(l);
        const hasContent = idx < lines.length - 1;
        return (isBold || isHeader) && hasContent;
      }).length;
      return matches >= 2;
    },

    parseAsTable: (lines) => {
      const headerLine = lines[0];
      const delimiter = headerLine.includes('|') ? '|' : /\s{2,}/;
      const columns = headerLine.split(delimiter).map(h => ({ header: h.trim() })).filter(c => c.header);
      const rows = lines.slice(1).map(line => {
        const values = line.split(delimiter).map(v => v.trim());
        const obj = {};
        columns.forEach((col, idx) => {
          obj[col.header] = values[idx] || '';
        });
        return obj;
      });
      return { type: 'table', data: { columns: columns.map(c => c.header), rows } };
    },

    parseAsKeyValue: (lines) => {
      const sections = {};
      let currentSection = 'metadata';
      lines.forEach(line => {
        if (/^[A-Z][A-Za-z\s]*:?\s*$/.test(line) && line.length <= 60) {
          currentSection = line.replace(':', '').trim();
          sections[currentSection] = {};
        } else if (/[:=]/.test(line)) {
          const [key, ...valueParts] = line.split(/[:=]/);
          const value = valueParts.join(':').trim();
          if (!sections[currentSection]) sections[currentSection] = {};
          sections[currentSection][key.trim()] = value;
        }
      });
      return { type: 'key-value', data: sections };
    },

    parseAsList: (lines) => {
      const items = [];
      const groups = {};
      lines.forEach(line => {
        const match = line.match(/^[\s]*([-•*]|\d+\.?|\[.\])\s+(.+)$/);
        if (match) {
          const content = match[2];
          items.push(content);
          const words = content.split(/\s+/);
          const prefix = words[0];
          if (!groups[prefix]) groups[prefix] = [];
          groups[prefix].push(content);
        }
      });
      return { type: 'list', data: { items, itemCount: items.length, groups: Object.keys(groups).length > 1 ? groups : null } };
    },

    parseAsSections: (lines) => {
      const sections = {};
      let currentSection = 'introduction';
      let content = [];
      lines.forEach(line => {
        if (/^[A-Z][A-Za-z\s]*:?\s*$/.test(line) && line.length <= 60) {
          if (content.length > 0) {
            sections[currentSection] = content.join('\n');
            content = [];
          }
          currentSection = line.replace(':', '').trim();
        } else {
          content.push(line);
        }
      });
      if (content.length > 0) {
        sections[currentSection] = content.join('\n');
      }
      return { type: 'sections', data: sections };
    },

    groupByContentDensity: (lines) => {
      const paragraphs = [];
      let current = [];
      lines.forEach(line => {
        if (line.trim().length > 0) {
          current.push(line);
        } else if (current.length > 0) {
          paragraphs.push(current.join(' '));
          current = [];
        }
      });
      if (current.length > 0) {
        paragraphs.push(current.join(' '));
      }
      return { type: 'prose', data: { paragraphs, paragraphCount: paragraphs.length } };
    },

    calculateConfidence: (lines, structure) => {
      if (!lines || lines.length === 0) return 0;
      let matchCount = 0;
      let totalRelevantLines = 0;
      
      switch (structure.type) {
        case 'mixed':
          matchCount = lines.length;
          totalRelevantLines = lines.length;
          break;
        case 'table':
          matchCount = lines.filter(l => /\s{2,}|[|]/.test(l)).length;
          totalRelevantLines = lines.length;
          break;
        case 'key-value':
          matchCount = lines.filter(l => /[:=]/.test(l)).length;
          totalRelevantLines = lines.filter(l => l.length < 150).length;
          break;
        case 'list':
          matchCount = lines.filter(l => /^[\s]*([-•*]|\d+\.?|\[.\])/.test(l)).length;
          totalRelevantLines = lines.length;
          break;
        case 'sections':
          matchCount = lines.filter(l => /^[A-Z][A-Za-z\s]*:?\s*$/.test(l)).length;
          totalRelevantLines = lines.length;
          break;
        default:
          matchCount = lines.filter(l => l.trim().length > 10).length;
          totalRelevantLines = lines.length;
      }
      
      const confidence = totalRelevantLines > 0 ? (matchCount / totalRelevantLines) * 100 : 0;
      return parseFloat(Math.min(99.9, Math.max(20, confidence)).toFixed(1));
    }
  };

  // Handle file selection
  const handleFileSelect = useCallback((event) => {
    const file = event.target.files[0];
    if (!file) return;

    // Validate file type
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/bmp', 'application/pdf'];
    if (!validTypes.includes(file.type)) {
      toast({
        title: 'Invalid file type',
        description: 'Please upload an image (JPEG, PNG, GIF, BMP) or PDF file',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    setSelectedFile(file);
    setFileType(file.type);
    setExtractedText('');
    setJsonOutput(null);
    setProgress(0);

    // Create preview
    if (file.type === 'application/pdf') {
      setPreview(null);
      // For PDFs, we'll show a placeholder
      setPreview('pdf');
    } else {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  }, [toast]);

  // Extract text from image using Tesseract.js
  const extractFromImage = async (imageFile) => {
    const worker = await createWorker('eng');
    
    try {
      worker.onProgress = (progressInfo) => {
        const percentage = Math.round(progressInfo.progress * 100);
        setProgress(percentage);
      };

      const { data: { text } } = await worker.recognize(imageFile);
      await worker.terminate();
      return { text: text.trim(), items: [] }; // No layout items for images
    } catch (error) {
      await worker.terminate();
      throw error;
    }
  };

  // Extract text from PDF using PDF.js
  const extractFromPDF = async (pdfFile) => {
    const arrayBuffer = await pdfFile.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    let fullText = '';
    let allItems = [];
    
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      
      // Preserve items for structure analysis
      allItems.push(...textContent.items);
      
      // IMPROVED: Use Y-coordinates to preserve line breaks
      const itemsByY = {};
      textContent.items.forEach(item => {
        const y = Math.round(item.transform[5]); // Y coordinate
        if (!itemsByY[y]) itemsByY[y] = [];
        itemsByY[y].push(item);
      });

      // Sort by Y position (top to bottom) and extract lines
      const lines = Object.keys(itemsByY)
        .map(Number)
        .sort((a, b) => b - a) // Descending (top to bottom in PDF)
        .map(y => {
          return itemsByY[y]
            .sort((a, b) => a.transform[4] - b.transform[4]) // Left to right
            .map(item => item.str)
            .join(' ');
        });

      fullText += lines.join('\n') + '\n';
      setProgress(Math.round((i / pdf.numPages) * 100));
    }
    
    return { text: fullText.trim(), items: allItems };
  };

  // Process the uploaded file
  const processFile = async () => {
    if (!selectedFile) {
      toast({
        title: 'No file selected',
        description: 'Please select a file to process',
        status: 'warning',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    setIsProcessing(true);
    setProgress(0);
    
    try {
      let extractedData = {};
      
      if (fileType === 'application/pdf') {
        extractedData = await extractFromPDF(selectedFile);
      } else {
        extractedData = await extractFromImage(selectedFile);
      }
      
      setExtractedText(extractedData.text);
      
      // Use Universal Parser to analyze structure
      const structuredOutput = UniversalDocumentParser.analyzeStructure(
        extractedData.text,
        extractedData.items
      );
      
      // Add file metadata
      structuredOutput.metadata.fileName = selectedFile.name;
      structuredOutput.metadata.fileType = fileType;
      structuredOutput.metadata.fileSize = `${(selectedFile.size / 1024).toFixed(2)} KB`;
      structuredOutput.metadata.processingDate = new Date().toISOString();
      
      setJsonOutput(structuredOutput);
      
      toast({
        title: '✅ Extraction Complete!',
        description: `Document analyzed as: ${structuredOutput.autoDetectedStructure}`,
        status: 'success',
        duration: 4000,
        isClosable: true,
      });
    } catch (error) {
      console.error('OCR Error:', error);
      toast({
        title: '❌ OCR Failed',
        description: error.message || 'Failed to extract text from the file',
        status: 'error',
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setIsProcessing(false);
      setProgress(0);
    }
  };

  // Reset everything
  const handleReset = () => {
    setSelectedFile(null);
    setPreview(null);
    setExtractedText('');
    setJsonOutput(null);
    setProgress(0);
    setFileType('');
    // Reset file input
    const fileInput = document.getElementById('file-upload');
    if (fileInput) fileInput.value = '';
  };

  // Copy JSON to clipboard
  const copyToClipboard = () => {
    if (jsonOutput) {
      navigator.clipboard.writeText(JSON.stringify(jsonOutput, null, 2));
      toast({
        title: 'Copied!',
        description: 'JSON data copied to clipboard',
        status: 'success',
        duration: 2000,
        isClosable: true,
      });
    }
  };

  return (
    <ChakraProvider>
      <Box minH="100vh" bg="gray.50" py={8}>
        <Container maxW="container.xl">
          <VStack spacing={6} align="stretch">
            
            {/* Header */}
            <Box textAlign="center">
              <Heading as="h1" size="2xl" color="blue.600" mb={2}>
                OCR Document Extractor
              </Heading>
              <Text fontSize="lg" color="gray.600">
                Upload an image or PDF to extract text using OCR technology
              </Text>
            </Box>

            {/* Upload Section */}
            <Card>
              <CardBody>
                <VStack spacing={4}>
                  <FormControl>
                    <FormLabel htmlFor="file-upload">
                      <Button as="span" colorScheme="blue" size="lg" cursor="pointer">
                        Choose File
                      </Button>
                    </FormLabel>
                    <Input
                      id="file-upload"
                      type="file"
                      accept="image/*,.pdf"
                      onChange={handleFileSelect}
                      display="none"
                    />
                  </FormControl>
                  
                  {selectedFile && (
                    <Box w="100%">
                      <Text fontWeight="bold">Selected File:</Text>
                      <HStack justify="space-between" mt={2}>
                        <VStack align="start" spacing={1}>
                          <Text>{selectedFile.name}</Text>
                          <Badge colorScheme="blue">{fileType === 'application/pdf' ? 'PDF Document' : 'Image'}</Badge>
                          <Text fontSize="sm" color="gray.500">
                            Size: {(selectedFile.size / 1024).toFixed(2)} KB
                          </Text>
                        </VStack>
                        <Button size="sm" colorScheme="red" onClick={handleReset}>
                          Clear
                        </Button>
                      </HStack>
                    </Box>
                  )}

                  {/* Preview */}
                  {preview && preview !== 'pdf' && (
                    <Box mt={4}>
                      <Text fontWeight="bold" mb={2}>Preview:</Text>
                      <ChakraImage 
                        src={preview} 
                        alt="Preview" 
                        maxH="300px" 
                        objectFit="contain"
                        borderRadius="md"
                        border="1px solid"
                        borderColor="gray.200"
                      />
                    </Box>
                  )}
                  
                  {preview === 'pdf' && selectedFile && (
                    <Alert status="info" mt={4}>
                      <AlertIcon />
                      <Box>
                        <AlertTitle>PDF Document Ready</AlertTitle>
                        <AlertDescription>
                          Your PDF "{selectedFile.name}" is ready for text extraction.
                        </AlertDescription>
                      </Box>
                    </Alert>
                  )}

                  {/* Process Button */}
                  {selectedFile && !isProcessing && (
                    <Button
                      colorScheme="green"
                      size="lg"
                      onClick={processFile}
                      width="full"
                      mt={4}
                    >
                      Extract Text with OCR
                    </Button>
                  )}

                  {/* Progress Bar */}
                  {isProcessing && (
                    <Box w="100%" mt={4}>
                      <Text mb={2}>Processing... {progress}%</Text>
                      <Progress value={progress} size="lg" colorScheme="blue" hasStripe isAnimated />
                      <Center mt={4}>
                        <Spinner size="xl" />
                      </Center>
                    </Box>
                  )}
                </VStack>
              </CardBody>
            </Card>

            {/* Extracted Text Section */}
            {extractedText && (
              <Card>
                <CardHeader>
                  <HStack justify="space-between">
                    <Heading size="md">Extracted Text</Heading>
                    <Badge colorScheme="green" fontSize="sm">
                      OCR Complete
                    </Badge>
                  </HStack>
                </CardHeader>
                <CardBody>
                  <Textarea
                    value={extractedText}
                    readOnly
                    rows={10}
                    fontSize="sm"
                    fontFamily="monospace"
                    bg="gray.50"
                  />
                </CardBody>
              </Card>
            )}

            {/* JSON Output Section */}
            {jsonOutput && (
              <Card>
                <CardHeader>
                  <HStack justify="space-between">
                    <Heading size="md">JSON Format Output</Heading>
                    <HStack>
                      <Button size="sm" colorScheme="blue" onClick={copyToClipboard}>
                        Copy JSON
                      </Button>
                      <IconButton
                        size="sm"
                        aria-label="Download JSON"
                        icon={<span>📥</span>}
                        onClick={() => {
                          const dataStr = JSON.stringify(jsonOutput, null, 2);
                          const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
                          const exportFileDefaultName = `ocr_${jsonOutput.fileName.replace(/\.[^/.]+$/, "")}.json`;
                          const linkElement = document.createElement('a');
                          linkElement.setAttribute('href', dataUri);
                          linkElement.setAttribute('download', exportFileDefaultName);
                          linkElement.click();
                        }}
                      />
                    </HStack>
                  </HStack>
                </CardHeader>
                <CardBody>
                  <Box
                    bg="gray.900"
                    color="green.400"
                    p={4}
                    borderRadius="md"
                    overflowX="auto"
                  >
                    <Code
                      display="block"
                      whiteSpace="pre"
                      bg="transparent"
                      color="inherit"
                      fontSize="sm"
                      fontFamily="monospace"
                    >
                      {JSON.stringify(jsonOutput, null, 2)}
                    </Code>
                  </Box>
                  
                  <Divider my={4} />
                  
                  <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
                    <StatCard 
                      label="Total Words" 
                      value={jsonOutput.wordCount} 
                      color="blue"
                    />
                    <StatCard 
                      label="Characters" 
                      value={jsonOutput.textLength} 
                      color="green"
                    />
                    <StatCard 
                      label="Lines" 
                      value={jsonOutput.lineCount} 
                      color="purple"
                    />
                  </SimpleGrid>
                </CardBody>
              </Card>
            )}

            {/* Instructions */}
            {!selectedFile && !extractedText && (
              <Alert status="info" variant="subtle">
                <AlertIcon />
                <Box>
                  <AlertTitle>How to use:</AlertTitle>
                  <AlertDescription>
                    1. Click "Choose File" to upload an image (JPG, PNG, GIF, BMP) or PDF document<br />
                    2. Click "Extract Text with OCR" to process the document<br />
                    3. View the extracted text and structured JSON output below<br />
                    4. Copy or download the JSON data for your use
                  </AlertDescription>
                </Box>
              </Alert>
            )}
          </VStack>
        </Container>
      </Box>
    </ChakraProvider>
  );
};

// Simple Grid component for stats
const SimpleGrid = ({ columns, spacing, children }) => {
  const gridStyle = {
    display: 'grid',
    gridTemplateColumns: `repeat(${columns}, 1fr)`,
    gap: spacing,
  };
  return <div style={gridStyle}>{children}</div>;
};

// Stat Card component
const StatCard = ({ label, value, color }) => {
  const colors = {
    blue: { bg: 'blue.50', text: 'blue.600' },
    green: { bg: 'green.50', text: 'green.600' },
    purple: { bg: 'purple.50', text: 'purple.600' },
  };
  
  const colorScheme = colors[color] || colors.blue;
  
  return (
    <Box
      bg={colorScheme.bg}
      p={4}
      borderRadius="lg"
      textAlign="center"
    >
      <Text fontSize="2xl" fontWeight="bold" color={colorScheme.text}>
        {value}
      </Text>
      <Text fontSize="sm" color="gray.600">
        {label}
      </Text>
    </Box>
  );
};

export default OCRApp;