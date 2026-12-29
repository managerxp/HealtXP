import { API_ORIGIN } from '../../utils/apiOrigin';
import React, { forwardRef } from 'react';
import {
  Box,
  Flex,
  HStack,
  VStack,
  Text,
  Heading,
  Image,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  SimpleGrid,
  Divider,
  Grid,
  Badge,
  TableContainer,
} from '@chakra-ui/react';
import { FiShield } from 'react-icons/fi';
import { QRCodeCanvas } from 'qrcode.react';
import { code128Svg } from '../../utils/code128';
import { layoutOf } from '../../utils/reportLayout';

const BaseUrl = import.meta.env.VITE_API_URL || `${API_ORIGIN}/api`;
const UploadBaseUrl = BaseUrl.replace(/\/api\/?$/, '');

const getAssetUrl = (url) => {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url;
  }
  return `${UploadBaseUrl}${url.startsWith('/') ? '' : '/'}${url}`;
};

const numberToWords = (num) => {
  if (!num || isNaN(num) || num === 0) return 'Zero Rupees Only';
  const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const inWords = (n) => {
    if (n < 20) return a[n];
    if (n < 100) return b[Math.floor(n / 10)] + (n % 10 !== 0 ? ' ' : '') + a[n % 10];
    if (n < 1000) return a[Math.floor(n / 100)] + ' Hundred' + (n % 100 !== 0 ? ' ' : '') + inWords(n % 100);
    if (n < 100000) return inWords(Math.floor(n / 1000)) + ' Thousand' + (n % 1000 !== 0 ? ' ' : '') + inWords(n % 1000);
    if (n < 10000000) return inWords(Math.floor(n / 100000)) + ' Lakh' + (n % 100000 !== 0 ? ' ' : '') + inWords(n % 100000);
    return inWords(Math.floor(n / 10000000)) + ' Crore' + (n % 10000000 !== 0 ? ' ' : '') + inWords(n % 10000000);
  };
  return inWords(Math.floor(num)) + ' Rupees Only';
};

const DocumentPrintRenderer = forwardRef(({
  documentType = 'lab_report',
  template = {},
  data = {},
  isPrintView = false,
  customElements = [],
  selectedElementId = null,
  onSelectElement = () => {},
  onElementPointerDown = () => {},
}, ref) => {
  // Made-up filler is for the template preview only; a real document leaves missing values blank.
  const sample = (value) => (isPrintView ? '' : value);
  const primaryColor = template.primary_color || (documentType === 'lab_report' ? '#111111' : '#000000');
  const secondaryColor = template.secondary_color || '#161616';
  const fontFamily = template.font_family || (documentType === 'bill_receipt' ? "'Helvetica Neue', Arial, sans-serif" : "'Times New Roman', serif");
  const fontSizeBase = template.font_size_base || '12px';

  const marginTop = template.margin_top !== undefined ? `${template.margin_top}mm` : '10mm';
  const marginBottom = template.margin_bottom !== undefined ? `${template.margin_bottom}mm` : '10mm';
  const marginLeft = template.margin_left !== undefined ? `${template.margin_left}mm` : '10mm';
  const marginRight = template.margin_right !== undefined ? `${template.margin_right}mm` : '10mm';

  const hospitalName = template.hospital_name || data.hospital_name || 'Hospital';
  const hospitalTagline = template.hospital_tagline || '';
  const hospitalAddress = template.hospital_address || '';
  const hospitalContact = template.hospital_contact || '';
  const hospitalEmail = template.hospital_email || '';
  const hospitalWebsite = template.hospital_website || '';
  const hospitalRegNo = template.hospital_reg_no || '';
  const hospitalGstin = template.hospital_gstin || '';

  const signatures = Array.isArray(template.signatures) ? template.signatures : [];
  const bankDetails = template.bank_details || {};

  // Formats Config
  const patientCardConfig = template.patient_card_format_config || {};
  const tableConfig = template.table_format_config || {};
  const footerConfig = template.footer_format_config || {};

  // Patient Card format settings
  const patientCardLayout = patientCardConfig.layout_style || 'bordered_grid'; // bordered_grid | card_modern | clean_underline
  const patientCardBg = patientCardConfig.bg_color || '#fafafa';
  const patientCardBorderColor = patientCardConfig.border_color || '#cbd5e1';

  // Middle Results Table format settings
  const borderStyle = tableConfig.border_style || 'full_grid'; // full_grid | horizontal_lines | subtle_box | striped | minimal
  const borderColor = tableConfig.border_color || '#cbd5e1';
  const headerBg = tableConfig.header_bg || '#f1f5f9';
  const headerTextColor = tableConfig.header_text_color || '#161616';
  const tableDensity = tableConfig.density || 'compact'; // compact (4px) | regular (7px) | comfortable (10px)
  const cellPaddingY = tableDensity === 'compact' ? '4px' : tableDensity === 'comfortable' ? '10px' : '7px';
  const abnormalStyle = tableConfig.abnormal_style || 'badge_pill'; // badge_pill | bold_red | highlight_row

  const showUnit = tableConfig.show_unit !== false;
  const showRefRange = tableConfig.show_ref_range !== false;
  const showStatus = tableConfig.show_status !== false;
  const showInterpretation = tableConfig.show_interpretation !== false;

  // Footer format settings
  const footerLayout = footerConfig.layout || 'standard_split'; // standard_split | centered
  const sigHeight = footerConfig.signature_height || 34;
  const disclaimerAlign = footerConfig.disclaimer_align || 'center';

  // Watermark Customization Settings
  const watermarkEnabled = template.watermark_enabled;
  const watermarkType = template.watermark_type || 'text';
  const watermarkText = template.watermark_text || 'HOSPITAL RECORD';
  const watermarkImageUrl = template.watermark_image_url || '';
  const watermarkOpacity = template.watermark_opacity !== undefined ? template.watermark_opacity : 0.08;
  const watermarkSize = template.watermark_size || 56;
  const watermarkRotation = template.watermark_rotation !== undefined ? template.watermark_rotation : -35;
  const watermarkColor = template.watermark_color || primaryColor;
  const watermarkAlignment = template.watermark_alignment || 'center';

  // Page Dimensions
  const pageMinHeight =
    template.page_size === 'A5' ? '210mm' : template.page_size === 'Letter' ? '279mm' : '297mm';
  const pageWidth =
    template.page_size === 'A5' ? '148mm' : template.page_size === 'Letter' ? '216mm' : '210mm';

  // Watermark position
  const getWatermarkPositionStyle = () => {
    let top = '50%';
    if (watermarkAlignment === 'top') top = '30%';
    if (watermarkAlignment === 'bottom') top = '70%';

    return {
      top,
      left: '50%',
      transform: `translate(-50%, -50%) rotate(${watermarkRotation}deg)`,
    };
  };

  const hasStrip = documentType === 'lab_report' && !layoutOf(template).hidden.includes('contact');

  // Render Hospital Header (Pinned at top)
  const renderCustomHeader = () => {
    if (template.header_enabled === false) {
      return <Box h="50px" mb="10px" className="letterhead-space" />;
    }

    if (template.header_custom_html && template.header_custom_html.trim().length > 0) {
      return (
        <Box
          mb="12px"
          pb="8px"
          borderBottom="2px solid #000"
          dangerouslySetInnerHTML={{ __html: template.header_custom_html }}
        />
      );
    }

    return (
      <Box mb="12px" pb="10px" borderBottom="2px solid #000" bg={template.header_bg_color || 'transparent'}>
        <Flex justify="center" align="center">
          {template.logos?.[0]?.url && <Image src={getAssetUrl(template.logos[0].url)} alt="" h="54px" maxW="120px" objectFit="contain" mr="10px" />}
          <Box textAlign="center" flex="1">
            <Heading fontSize="19px" fontWeight="bold" textTransform="uppercase" letterSpacing="1px" color={primaryColor}>
              {hospitalName}
            </Heading>
            {hospitalTagline && (
              <Text fontSize="10.5px" fontStyle="italic" color="gray.600" mt="1px">
                {hospitalTagline}
              </Text>
            )}
            {/* the bottom strip already says where to find the hospital */}
            {!hasStrip && <Text fontSize="10px" color="#333" mt="2px">
              {hospitalAddress}
            </Text>}
            <Flex justify="center" gap="8px" fontSize="9px" color="#444" mt="2px" wrap="wrap">
              {!hasStrip && hospitalContact && <Text>Ph: {hospitalContact}</Text>}
              {!hasStrip && hospitalEmail && <Text>Email: {hospitalEmail}</Text>}
              {!hasStrip && hospitalWebsite && <Text>Web: {hospitalWebsite}</Text>}
              {hospitalRegNo && <Text>Reg: {hospitalRegNo}</Text>}
              {hospitalGstin && <Text>GSTIN: {hospitalGstin}</Text>}
            </Flex>
          </Box>
        </Flex>
      </Box>
    );
  };

  /* =========================================================================
     1. DYNAMIC LAB REPORT (Footer strictly pinned to lowest bottom edge of page)
     ========================================================================= */
  const renderLabReport = () => {
    const patient = data.patient || {};
    const parameters = data.parameters || [];

    const getTableContainerBorder = () => {
      if (borderStyle === 'minimal') return 'none';
      if (borderStyle === 'horizontal_lines') return `1px solid ${borderColor}`;
      return `1px solid ${borderColor}`;
    };

    const layout = layoutOf(template);
    const awardList = (Array.isArray(template.badges) ? template.badges : []).filter((aw) => aw && (aw.url || aw.title));
    const blocks = {
      header: renderCustomHeader(),
      awards: awardList.length ? (
        <>
          {awardList.length > 0 && (
            <Flex justify="center" align="flex-start" gap="18px" wrap="wrap" mb="10px">
              {awardList.map((aw, i) => (
                <Box key={i} textAlign="center" maxW="120px">
                  {aw.url && <Image src={getAssetUrl(aw.url)} alt={aw.title || 'Award'} h="42px" objectFit="contain" mx="auto" />}
                  {aw.title && <Text fontSize="8.5px" fontWeight="bold" color={primaryColor} lineHeight="1.2">{aw.title}</Text>}
                </Box>
              ))}
            </Flex>
          )}
        </>
      ) : null,
      title: (
        <>
          {/* Title Bar */}
          <Box textAlign="center" borderBottom="2px solid" borderColor={borderColor} pb="6px" mb="10px">
            <Heading fontSize="15px" letterSpacing="widest" fontWeight="bold" color="gray.900" textTransform="uppercase">
              LABORATORY TEST REPORT
            </Heading>
          </Box>
        </>
      ),
      patient: (
        <>
          {/* Above: Patient Demographics Card */}
          <Box
            mb="10px"
            p={patientCardLayout === 'clean_underline' ? '4px 0' : '8px 10px'}
            borderRadius={patientCardLayout === 'clean_underline' ? '0' : '4px'}
            border={
              patientCardLayout === 'clean_underline'
                ? 'none'
                : `1px solid ${patientCardBorderColor}`
            }
            borderBottom={
              patientCardLayout === 'clean_underline'
                ? `2px solid ${patientCardBorderColor}`
                : `1px solid ${patientCardBorderColor}`
            }
            bg={patientCardLayout === 'clean_underline' ? 'transparent' : patientCardBg}
            boxShadow={patientCardLayout === 'card_modern' ? '0 1px 3px rgba(0,0,0,0.05)' : 'none'}
          >
            <Flex gap="12px" align="center">
            <SimpleGrid flex="1" columns={data.collected_time ? 3 : 4} spacing="8px" fontSize="11px">
              {patientCardConfig.show_patient_name !== false && (
                <Box>
                  <Text fontSize="9px" color="gray.500" fontWeight="bold" textTransform="uppercase">Patient Name</Text>
                  <Text fontSize="12px" fontWeight="bold">{patient.patient_name || sample('Sample Patient')}</Text>
                </Box>
              )}
              {patientCardConfig.show_umr !== false && (
                <Box>
                  <Text fontSize="9px" color="gray.500" fontWeight="bold" textTransform="uppercase">UMR / Visit ID</Text>
                  <Text fontSize="12px" fontWeight="600">{[patient.umr_no || sample('UMR-882910'), patient.visit_id || sample('OPD-4412')].filter(Boolean).join(' / ')}</Text>
                </Box>
              )}
              {patientCardConfig.show_age_gender !== false && (
                <Box>
                  <Text fontSize="9px" color="gray.500" fontWeight="bold" textTransform="uppercase">Age / Gender</Text>
                  <Text fontSize="12px" fontWeight="600">{patient.age || sample('34')}{(patient.age || !isPrintView) && ' Y'} / {patient.gender || sample('Male')}</Text>
                </Box>
              )}
              {data.collected_time && (
                <Box>
                  <Text fontSize="9px" color="gray.500" fontWeight="bold" textTransform="uppercase">Sample Collected</Text>
                  <Text fontSize="12px" fontWeight="600">{data.collected_time}</Text>
                </Box>
              )}
              {patientCardConfig.show_sample_date !== false && (
                <Box textAlign="right">
                  <Text fontSize="9px" color="gray.500" fontWeight="bold" textTransform="uppercase">Reported Date</Text>
                  <Text fontSize="12px" fontWeight="600">{data.reported_time || sample('03-Sep-2026')}</Text>
                </Box>
              )}
            </SimpleGrid>
            {layout.barcode && data.sample_id && (
              <Box textAlign="center" flexShrink={0}>
                <img alt="" width="150" height="34" src={`data:image/svg+xml;utf8,${encodeURIComponent(code128Svg(data.sample_id).replace('<svg ', '<svg width="300" height="68" '))}`} />
                <Text fontSize="9px" fontWeight="600">Sample ID {data.sample_id}</Text>
              </Box>
            )}
            </Flex>
          </Box>
        </>
      ),
      results: (
        <>
          {/* Middle: Test Name Bar */}
          <Flex justify="space-between" align="center" mb="6px" px="2px">
            <Text fontSize="11px" fontWeight="bold" color="gray.800">
              TEST: {data.test_name || 'Laboratory Investigation Report'}
            </Text>
            <Text fontSize="10px" color="gray.500">
              {data.sample_id && !layout.barcode ? `Sample ID: ${data.sample_id} | ` : ''}{patient.ref_by ? `Ref By: ${patient.ref_by}` : ''}
            </Text>
          </Flex>

          {/* Middle: Main Results Table */}
          <TableContainer
            border={getTableContainerBorder()}
            borderRadius={borderStyle === 'minimal' ? '0' : '4px'}
            overflow="hidden"
            mb="10px"
          >
            <Table size="sm" variant="unstyled" sx={{ borderCollapse: 'collapse', width: '100%' }}>
              <Thead bg={headerBg} borderBottom={`2px solid ${borderColor}`}>
                <Tr>
                  <Th
                    py={cellPaddingY}
                    px="8px"
                    fontWeight="bold"
                    color={headerTextColor}
                    fontSize="10.5px"
                    textTransform="uppercase"
                    borderRight={borderStyle === 'full_grid' ? `1px solid ${borderColor}` : 'none'}
                    width="30%"
                  >
                    Investigation Parameter
                  </Th>
                  <Th
                    py={cellPaddingY}
                    px="8px"
                    fontWeight="bold"
                    color={headerTextColor}
                    fontSize="10.5px"
                    textTransform="uppercase"
                    borderRight={borderStyle === 'full_grid' ? `1px solid ${borderColor}` : 'none'}
                    width="18%"
                  >
                    Observed Result
                  </Th>
                  {showUnit && (
                    <Th
                      py={cellPaddingY}
                      px="8px"
                      fontWeight="bold"
                      color={headerTextColor}
                      fontSize="10.5px"
                      textTransform="uppercase"
                      borderRight={borderStyle === 'full_grid' ? `1px solid ${borderColor}` : 'none'}
                      width="14%"
                    >
                      Unit
                    </Th>
                  )}
                  {showRefRange && (
                    <Th
                      py={cellPaddingY}
                      px="8px"
                      fontWeight="bold"
                      color={headerTextColor}
                      fontSize="10.5px"
                      textTransform="uppercase"
                      borderRight={borderStyle === 'full_grid' ? `1px solid ${borderColor}` : 'none'}
                      width="24%"
                    >
                      Biological Ref Range
                    </Th>
                  )}
                  {showStatus && (
                    <Th
                      py={cellPaddingY}
                      px="8px"
                      fontWeight="bold"
                      color={headerTextColor}
                      fontSize="10.5px"
                      textTransform="uppercase"
                      textAlign="center"
                      width="14%"
                    >
                      Status
                    </Th>
                  )}
                </Tr>
              </Thead>
              <Tbody>
                {parameters.map((param, idx) => {
                  const isAbnormal = param.status === 'abnormal' || param.status === 'ABNORMAL';
                  const rowBg =
                    borderStyle === 'striped' && idx % 2 === 1
                      ? '#F1F1F1'
                      : isAbnormal && abnormalStyle === 'highlight_row'
                      ? '#fef2f2'
                      : 'transparent';

                  return (
                    <Tr
                      key={idx}
                      bg={rowBg}
                      borderBottom={
                        borderStyle === 'minimal'
                          ? idx === parameters.length - 1
                            ? `1px solid ${borderColor}`
                            : 'none'
                          : `1px solid ${borderColor}`
                      }
                    >
                      <Td
                        py={cellPaddingY}
                        px="8px"
                        fontSize="11.5px"
                        fontWeight="500"
                        borderRight={borderStyle === 'full_grid' ? `1px solid ${borderColor}` : 'none'}
                      >
                        {param.name}
                        {param.method && <Text fontSize="8.5px" fontWeight="400" color="#4b5563">Method: {param.method}</Text>}
                      </Td>
                      <Td
                        py={cellPaddingY}
                        px="8px"
                        fontSize="11.5px"
                        fontWeight={isAbnormal ? 'bold' : '600'}
                        color={isAbnormal && abnormalStyle === 'bold_red' ? '#B91C1C' : '#111827'}
                        borderRight={borderStyle === 'full_grid' ? `1px solid ${borderColor}` : 'none'}
                      >
                        {param.result}
                      </Td>
                      {showUnit && (
                        <Td
                          py={cellPaddingY}
                          px="8px"
                          fontSize="11px"
                          color="#4b5563"
                          borderRight={borderStyle === 'full_grid' ? `1px solid ${borderColor}` : 'none'}
                        >
                          {param.unit || '-'}
                        </Td>
                      )}
                      {showRefRange && (
                        <Td
                          py={cellPaddingY}
                          px="8px"
                          fontSize="11px"
                          color="#4b5563"
                          borderRight={borderStyle === 'full_grid' ? `1px solid ${borderColor}` : 'none'}
                        >
                          {param.ref_range || '-'}
                        </Td>
                      )}
                      {showStatus && (
                        <Td
                          py={cellPaddingY}
                          px="8px"
                          textAlign="center"
                        >
                          {!param.status && isPrintView ? '-' : abnormalStyle === 'badge_pill' ? (
                            // one element, not a flex box around text: the PDF capture paints that over its own words
                            <Text
                              display="inline-block"
                              bg={isAbnormal ? '#fef2f2' : '#f0fdf4'}
                              border={`1px solid ${isAbnormal ? '#fecaca' : '#bbf7d0'}`}
                              borderRadius="3px"
                              px="6px"
                              py="1px"
                              fontSize="9.5px"
                              fontWeight="bold"
                              color={isAbnormal ? '#B91C1C' : '#16a34a'}
                            >
                              {isAbnormal ? 'ABNORMAL' : param.status ? 'NORMAL' : sample('NORMAL')}
                            </Text>
                          ) : (
                            <Text
                              fontSize="10px"
                              fontWeight="bold"
                              color={isAbnormal ? '#B91C1C' : '#16a34a'}
                            >
                              {isAbnormal ? 'ABNORMAL' : param.status ? 'NORMAL' : sample('NORMAL')}
                            </Text>
                          )}
                        </Td>
                      )}
                    </Tr>
                  );
                })}
              </Tbody>
            </Table>
          </TableContainer>
        </>
      ),
      notes: (
        <>
          {/* Middle: Clinical Interpretation & Remarks */}
          {showInterpretation && (data.clinical_interpretation || parameters.some(p => p.interpretation || p.recommendation)) && (
            <Box mb="10px" p="6px 8px" bg="#f9fafb" borderRadius="4px" border={`1px solid ${borderColor}`}>
              <Text fontSize="9.5px" fontWeight="bold" color="gray.700" textTransform="uppercase" mb="2px">
                Clinical Interpretation & Remarks
              </Text>
              {data.clinical_interpretation && (
                <Text fontSize="11px" color="gray.800" lineHeight="1.35">
                  {data.clinical_interpretation}
                </Text>
              )}
              {parameters.filter(p => p.interpretation || p.recommendation).map((p, pIdx) => (
                <Box key={pIdx} mt={1} pt={1} borderTop="1px dashed #E5E5E5" fontSize="10px">
                  <Text fontWeight="bold" color="blue.700">{p.name}:</Text>
                  {p.interpretation && <Text color="gray.700">Interpretation: {p.interpretation}</Text>}
                  {p.recommendation && <Text color="teal.700">Recommendation: {p.recommendation}</Text>}
                </Box>
              ))}
            </Box>
          )}
        </>
      ),
      signature: (
        <>
          <Flex gap="12px" align="flex-end" pt="10px">
            {layout.qr && data.report_url && (
              <Box textAlign="center" flexShrink={0}>
                <QRCodeCanvas value={data.report_url} size={192} style={{ width: 64, height: 64 }} />
                <Text fontSize="8px">Scan to see your reports</Text>
              </Box>
            )}
            <Box flex="1">
          {/* Signatures Block */}
          <Box pt="8px" borderTop={`2px solid ${borderColor}`}>
            {footerLayout === 'centered' ? (
              <Box textAlign="center">
                {(data.signature_url || signatures[0]?.signature_url) && (
                  <Image
                    src={getAssetUrl(data.signature_url || signatures[0]?.signature_url)}
                    alt="Signature"
                    height={`${sigHeight}px`}
                    objectFit="contain"
                    mx="auto"
                  />
                )}
                <Text fontSize="11.5px" fontWeight="bold">{data.verified_by || signatures[0]?.title || sample('Dr. Rajesh K. Varma')}</Text>
                <Text fontSize="9.5px" color="gray.600">{data.verified_by_designation || signatures[0]?.designation || sample('Consultant Pathologist & Lab Director')}</Text>
              </Box>
            ) : (
              <SimpleGrid columns={2} spacing="12px" align="center">
                <Box>
                  <Text fontSize="8.5px" color="gray.500" fontWeight="bold" textTransform="uppercase">Validated By</Text>
                  <Text fontSize="11.5px" fontWeight="bold">{data.verified_by || sample('Dr. Rajesh K. Varma')}</Text>
                  <Text fontSize="9.5px" color="gray.600">{data.verified_by_designation || sample('Consultant Pathologist')}</Text>
                </Box>
                <Box textAlign="right">
                  <Text fontSize="8.5px" color="gray.500" fontWeight="bold" textTransform="uppercase">Authorized Signatory</Text>
                  {(data.signature_url || signatures[0]?.signature_url) ? (
                    <Image
                      src={getAssetUrl(data.signature_url || signatures[0]?.signature_url)}
                      alt="Signature"
                      height={`${sigHeight}px`}
                      objectFit="contain"
                      ml="auto"
                    />
                  ) : (
                    <Box h="24px" borderBottom="1px dashed #999" w="110px" ml="auto" />
                  )}
                  <Text fontSize="10px" fontWeight="bold" color="gray.800" mt="1px">
                    {data.verified_by || signatures[0]?.title || sample('Dr. Rajesh K. Varma')}
                  </Text>
                  <Text fontSize="8.5px" color="gray.600">
                    {data.verified_by_designation || signatures[0]?.designation || sample('Consultant Pathologist & Lab Director')}
                  </Text>
                </Box>
              </SimpleGrid>
            )}
          </Box>
            </Box>
          </Flex>
          {/* Footer Disclaimer & Terms */}
          <Box mt="8px" pt="4px" borderTop={`1px solid ${borderColor}`} textAlign={disclaimerAlign}>
            <Text fontSize="9px" color="gray.500">
              {template.footer_text || 'This is a computer generated report. Correlate clinically.'}
            </Text>
          </Box>
        </>
      ),
      contact: (
        <>
          {(hospitalAddress || hospitalContact || hospitalEmail || hospitalWebsite) && (
            <Flex justify="center" gap="14px" wrap="wrap" mt="6px" py="4px" borderTop={`3px solid ${primaryColor}`} fontSize="9.5px">
              {hospitalContact && <Text>Ph: {hospitalContact}</Text>}
              {hospitalEmail && <Text>{hospitalEmail}</Text>}
              {hospitalWebsite && <Text>{hospitalWebsite}</Text>}
              {hospitalAddress && <Text>{hospitalAddress}</Text>}
            </Flex>
          )}
        </>
      ),
    };
    const shown = layout.order.filter((id) => !layout.hidden.includes(id) && blocks[id]);
    // signature and contact strip left at the end stay at the foot of the page
    let foot = shown.length;
    while (foot > 0 && ['signature', 'contact'].includes(shown[foot - 1])) foot -= 1;

    return (
      <Flex direction="column" minH="100%" flex="1">
        {shown.map((id, i) => (
          <Box key={id} mt={i === foot ? 'auto' : 0} data-block={id}>{blocks[id]}</Box>
        ))}
      </Flex>
    );
  };

  /* =========================================================================
     2. DYNAMIC PRESCRIPTION (With Ordered Lab Investigations & Doctor Signature)
     ========================================================================= */
  const renderPrescription = () => {
    const patient = data.patient || {};
    const doctor = data.doctor || {};
    const vitals = data.vitals || {};
    const medicines = data.medicines || [];
    const investigations = Array.isArray(data.investigations) ? data.investigations : [];

    // the template's saved signatory belongs to someone else once the real prescriber is known
    const saved = doctor.name ? {} : signatures[0] || {};
    const rxDoctorName = doctor.name
      ? (doctor.name.startsWith('Dr.') ? doctor.name : `Dr. ${doctor.name}`)
      : (saved.title || sample('Dr. Arvind Ramesh'));
    const rxDoctorDept = doctor.department || saved.designation || sample('General Medicine');
    const rxSignatureUrl = data.signature_url || doctor.signature_url || saved.signature_url || '';

    return (
      <Flex direction="column" justify="space-between" minH="100%" flex="1">
        {/* Top & Middle Section */}
        <Box flex="1">
          {renderCustomHeader()}

          <Box textAlign="center" mb={3} pb={1.5} borderBottom="2px solid #000">
            <Text fontSize="13px" fontWeight="bold" textTransform="uppercase" letterSpacing="1px">
              OPD Consultation & Prescription Record
            </Text>
          </Box>

          {/* Meta Info */}
          <Flex justify="space-between" mb={3} fontSize="11px">
            <Box>
              <Text><strong>Date:</strong> {data.prescription_date || '-'}</Text>
              <Text><strong>Visit ID:</strong> {data.visit_id || patient.visit_id || '-'}</Text>
            </Box>
            <Box textAlign="right">
              <Text><strong>Prescription No:</strong> {data.prescription_id || '-'}</Text>
              <Text><strong>UMR No:</strong> {patient.umr_no || '-'}</Text>
            </Box>
          </Flex>

          {/* Patient Demographics */}
          <Box mb={3} p={2.5} border="1px solid #000" bg={patientCardBg}>
            <SimpleGrid columns={4} spacing={2} fontSize="11px">
              <Box>
                <Text fontSize="9px" textTransform="uppercase" fontWeight="bold" opacity={0.8}>Patient Name</Text>
                <Text fontSize="12px" fontWeight="bold">{patient.patient_name || '-'}</Text>
              </Box>
              <Box>
                <Text fontSize="9px" textTransform="uppercase" fontWeight="bold" opacity={0.8}>Age / Gender</Text>
                <Text fontSize="11.5px">{patient.age ? `${patient.age} Y` : '-'} / {patient.gender || '-'}</Text>
              </Box>
              <Box>
                <Text fontSize="9px" textTransform="uppercase" fontWeight="bold" opacity={0.8}>Blood Group</Text>
                <Text fontSize="11.5px">{patient.blood_group || '-'}</Text>
              </Box>
              <Box>
                <Text fontSize="9px" textTransform="uppercase" fontWeight="bold" opacity={0.8}>Consultant</Text>
                <Text fontSize="11.5px">{rxDoctorName}</Text>
              </Box>
            </SimpleGrid>
          </Box>

          {/* Clinical Findings & Vitals */}
          {(data.chief_complaints || data.diagnosis || (vitals && Object.values(vitals).some(Boolean))) && (
            <Box mb={3}>
              <SimpleGrid columns={{ base: 1, md: 2 }} spacing={2} fontSize="11px">
                <Box>
                  {data.chief_complaints && <Text><strong>Chief Complaint:</strong> {data.chief_complaints}</Text>}
                  {data.diagnosis && <Text><strong>Diagnosis:</strong> {data.diagnosis}</Text>}
                </Box>
                {vitals && Object.values(vitals).some(Boolean) && (
                  <Box>
                    <Text>
                      <strong>Vitals:</strong>{' '}
                      {[
                        vitals.blood_pressure ? `BP: ${vitals.blood_pressure}` : null,
                        vitals.pulse_rate ? `HR: ${vitals.pulse_rate}` : null,
                        vitals.temperature ? `Temp: ${vitals.temperature}` : null,
                        vitals.sp_o2 ? `SpO2: ${vitals.sp_o2}` : null,
                        vitals.weight ? `Wt: ${vitals.weight}` : null,
                      ].filter(Boolean).join(', ')}
                    </Text>
                  </Box>
                )}
              </SimpleGrid>
            </Box>
          )}

          {/* Specialty findings recorded in the consultation (paediatric growth, eye exam, dental findings and so on) */}
          {(data.specialty_sections || []).map((sec) => (
            <Box key={sec.key} mb={3} fontSize="11px">
              <Text fontSize="11px" fontWeight="bold" textTransform="uppercase" borderBottom="1px solid #000" mb={1}>
                {sec.title}{sec.status === 'draft' ? ' (draft)' : ''}
              </Text>
              {sec.lines.map((l, i) => <Text key={i}>{l}</Text>)}
            </Box>
          ))}

          {/* Ordered Lab Investigations (Tabular Structure) */}
          {investigations && investigations.length > 0 && (
            <Box mb={3.5}>
              <Flex align="center" gap={2} mb={1}>
                <Text fontSize="14px" fontWeight="bold" fontFamily="serif" lineHeight="1">🔬</Text>
                <Text fontSize="11px" fontWeight="bold" textTransform="uppercase" borderBottom="1.5px solid #000" flex="1">
                  Ordered Laboratory & Diagnostic Investigations
                </Text>
              </Flex>

              <Table size="sm" variant="unstyled">
                <Thead>
                  <Tr borderBottom="1.5px solid #000">
                    <Th fontSize="9.5px" py={1} w="28px" color="#111827">#</Th>
                    <Th fontSize="9.5px" py={1} color="#111827">Test / Investigation Name</Th>
                    <Th fontSize="9.5px" py={1} color="#111827">Department / Category</Th>
                    <Th fontSize="9.5px" py={1} color="#111827">Instructions / Remarks</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {investigations.map((inv, idx) => {
                    const testName = typeof inv === 'string' ? inv : inv.test_name || inv.order_name || inv.investigation_name || inv.name || 'Lab Test';
                    const dept = typeof inv === 'object' ? inv.department || inv.order_type || inv.category || inv.sample_type || '-' : '-';
                    const notes = typeof inv === 'object' ? inv.instructions || inv.notes || inv.remark || '-' : '-';

                    return (
                      <Tr key={idx} borderBottom="1px solid #ddd">
                        <Td fontSize="11px" py={1} color="#555">{idx + 1}</Td>
                        <Td fontSize="11px" fontWeight="bold" py={1} color="#111827">{testName}</Td>
                        <Td fontSize="11px" py={1} color="#4b5563">{dept}</Td>
                        <Td fontSize="11px" py={1} color="#4b5563">{notes}</Td>
                      </Tr>
                    );
                  })}
                </Tbody>
              </Table>
            </Box>
          )}

          {/* Prescribed Medications */}
          <Box mb={3}>
            <Flex align="center" gap={2} mb={1}>
              <Text fontSize="18px" fontWeight="bold" fontFamily="serif" lineHeight="1">℞</Text>
              <Text fontSize="11px" fontWeight="bold" textTransform="uppercase" borderBottom="1px solid #000" flex="1">
                Prescribed Medications
              </Text>
            </Flex>

            {medicines && medicines.length > 0 ? (
              <Table size="sm" variant="unstyled">
                <Thead>
                  <Tr borderBottom="1.5px solid #000">
                    <Th fontSize="9.5px" py={1} w="24px">#</Th>
                    <Th fontSize="9.5px" py={1}>Medicine Name</Th>
                    <Th fontSize="9.5px" py={1}>Dosage / Frequency</Th>
                    <Th fontSize="9.5px" py={1}>Duration</Th>
                    <Th fontSize="9.5px" py={1}>Instructions</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {medicines.map((med, idx) => (
                    <Tr key={idx} borderBottom="1px solid #ddd">
                      <Td fontSize="11px" py={1}>{idx + 1}</Td>
                      <Td fontSize="11px" fontWeight="bold" py={1}>{med.name || med.drug_name || med.medicine_name || 'Medicine'}</Td>
                      <Td fontSize="11px" py={1}>{med.dosage || med.dose || '-'} ({med.schedule || med.frequency || med.timing || '-'})</Td>
                      <Td fontSize="11px" py={1}>{med.duration || '-'}</Td>
                      <Td fontSize="11px" py={1}>{med.instructions || med.instruction || '-'}</Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            ) : (
              <Text fontSize="11px" fontStyle="italic" color="gray.500" py={1}>
                No medications prescribed for this visit.
              </Text>
            )}
          </Box>

          {/* Advice */}
          {(data.diet_advice || data.general_advice) && (
            <Box mb={4} fontSize="11px">
              <Text fontSize="11px" fontWeight="bold" textTransform="uppercase" borderBottom="1px solid #000" mb={1}>
                Advice & Instructions
              </Text>
              {data.diet_advice && <Text><strong>Diet:</strong> {data.diet_advice}</Text>}
              {data.general_advice && <Text><strong>General:</strong> {data.general_advice}</Text>}
              {data.next_visit && <Text><strong>Next Review:</strong> {data.next_visit}</Text>}
            </Box>
          )}
        </Box>

        {/* Footer Section: STRICTLY PINNED AT LOWEST SIDE */}
        <Box mt="auto" pt="10px">
          {/* Doctor Signature */}
          <Flex justify="flex-end" mb={3}>
            <Box textAlign="right">
              <Text fontSize="10px" opacity={0.8}>Consulted By</Text>
              {rxSignatureUrl ? (
                <Image
                  src={getAssetUrl(rxSignatureUrl)}
                  alt="Doctor Signature"
                  h={`${sigHeight}px`}
                  objectFit="contain"
                  ml="auto"
                  mb="1px"
                />
              ) : (
                <Box h="24px" borderBottom="1px dashed #666" w="100px" ml="auto" mb="2px" />
              )}
              <Text fontSize="12px" fontWeight="bold">{rxDoctorName}</Text>
              <Text fontSize="10.5px" fontStyle="italic">{rxDoctorDept}</Text>
            </Box>
          </Flex>

          <Box pt={2} borderTop="1px solid #000" textAlign={disclaimerAlign}>
            <Text fontSize="9px" opacity={0.7}>
              {template.footer_text || 'This is a computer-generated document. Please bring this on your next visit.'}
            </Text>
          </Box>
        </Box>
      </Flex>
    );
  };

  /* =========================================================================
     3. DYNAMIC TAX INVOICE / BILLING (Footer strictly pinned to lowest bottom edge)
     ========================================================================= */
  const renderBillReceipt = () => {
    const patient = data.patient || {};
    const items = data.items || [];

    return (
      <Flex direction="column" justify="space-between" minH="100%" flex="1" className="tally-invoice">
        {/* Top & Middle Section */}
        <Box flex="1">
          {renderCustomHeader()}

          <Flex justify="space-between" align="flex-end" mb="10px">
            <Box>
              <Text fontSize="16px" fontWeight="bold" color="#000" textTransform="uppercase">
                Tax Invoice
              </Text>
            </Box>
            <Box textAlign="right" fontSize="10.5px">
              <Text><strong>Invoice No:</strong> {data.invoice_number || sample('INV-2026-004812')}</Text>
              <Text><strong>Date:</strong> {data.invoice_date || sample('03-Sep-2026')}</Text>
            </Box>
          </Flex>

          {/* Buyer Details */}
          <Grid templateColumns="1fr 1fr" gap="0" border="1px solid #000" mb="10px" fontSize="10.5px">
            <Box p="8px" borderRight="1px solid #000" bg={patientCardBg}>
              <Text fontSize="9.5px" fontWeight="bold" mb="2px" textTransform="uppercase" borderBottom="1px solid #ccc" pb="1px">Buyer Details</Text>
              <Text fontWeight="bold" fontSize="12px">{patient.patient_name || sample('Sample Patient')}</Text>
              <Text>Patient ID: {patient.umr_no || sample('UMR-882910')}</Text>
              <Text>Visit ID: {patient.visit_id || sample('OPD-2026-4412')}</Text>
            </Box>
            <Box p="8px" bg={patientCardBg}>
              <Text fontSize="9.5px" fontWeight="bold" mb="2px" textTransform="uppercase" borderBottom="1px solid #ccc" pb="1px">Other Details</Text>
              <Text><strong>Status:</strong> <span style={{ color: '#166534', fontWeight: 'bold' }}>{data.payment_status || sample('PAID')}</span></Text>
              <Text><strong>Payment Mode:</strong> {data.payment_mode || sample('Cash / UPI')}</Text>
              <Text><strong>Currency:</strong> INR (₹)</Text>
            </Box>
          </Grid>

          {/* Items Table */}
          <Table className="tally-table" variant="simple" size="sm" border="1px solid #000" mb="10px">
            <Thead bg="#f0f0f0" borderBottom="1px solid #000">
              <Tr>
                <Th borderRight="1px solid #000" textAlign="center" color="#000" fontWeight="bold" width="8%" py={1.5}>Sl No</Th>
                <Th borderRight="1px solid #000" color="#000" fontWeight="bold" width="48%" py={1.5}>Item Details</Th>
                <Th borderRight="1px solid #000" textAlign="right" color="#000" fontWeight="bold" width="12%" py={1.5}>Qty</Th>
                <Th borderRight="1px solid #000" textAlign="right" color="#000" fontWeight="bold" width="16%" py={1.5}>Rate</Th>
                <Th textAlign="right" color="#000" fontWeight="bold" width="16%">Amount</Th>
              </Tr>
            </Thead>
            <Tbody>
              {items.map((item, index) => (
                <Tr key={index} borderBottom="1px solid #ccc">
                  <Td borderRight="1px solid #ccc" textAlign="center" fontSize="10.5px" py={1}>{index + 1}</Td>
                  <Td borderRight="1px solid #ccc" fontSize="10.5px" py={1}>{item.description}</Td>
                  <Td borderRight="1px solid #ccc" textAlign="right" fontSize="10.5px" py={1}>{item.qty || 1}</Td>
                  <Td borderRight="1px solid #ccc" textAlign="right" fontSize="10.5px" py={1}>₹{(Number(item.rate) || 0).toFixed(2)}</Td>
                  <Td textAlign="right" fontSize="10.5px" py={1}>₹{(Number(item.net_amount) || (Number(item.rate) * Number(item.qty || 1))).toFixed(2)}</Td>
                </Tr>
              ))}
            </Tbody>
          </Table>

          {/* Totals */}
          <Flex justify="space-between" align="stretch" mb="10px">
            <Box width="60%" p="8px" border="1px solid #000" mr="10px" fontSize="10px">
              <Text fontWeight="bold" mb="1px">Amount in Words:</Text>
              <Text fontSize="11px" fontStyle="italic">{data.amount_in_words || numberToWords(Number(data.grand_total ?? sample(2880)) || 0)}</Text>
              {bankDetails.bank_name && (
                <Box mt="4px" pt="2px" borderTop="1px dashed #999" fontSize="9px">
                  <Text fontWeight="bold">Bank: {bankDetails.bank_name} | A/C: {bankDetails.account_no} | IFSC: {bankDetails.ifsc_code}</Text>
                </Box>
              )}
            </Box>

            <Box width="40%">
              <Flex justify="space-between" p="4px 8px" border="1px solid #000" borderBottom="none" fontSize="10.5px">
                <Text fontWeight="medium">Subtotal:</Text>
                <Text fontWeight="medium">₹{(Number(data.subtotal ?? sample(2880)) || 0).toFixed(2)}</Text>
              </Flex>
              <Flex justify="space-between" p="8px" border="1px solid #000" bg="#f0fdf4" fontSize="11.5px">
                <Text fontWeight="bold">Grand Total:</Text>
                <Text fontWeight="bold" color="#166534">₹{(Number(data.grand_total ?? sample(2880)) || 0).toFixed(2)}</Text>
              </Flex>
            </Box>
          </Flex>
        </Box>

        {/* Footer Section: STRICTLY PINNED AT LOWEST SIDE */}
        <Box mt="auto" pt="10px">
          <Flex justify="space-between" align="flex-end" borderTop="1px solid #000" pt="8px">
            <Box fontSize="9px" color="#555" maxW="60%">
              <Text>{template.footer_text || 'This is a computer generated invoice and does not require physical signature.'}</Text>
            </Box>
            <Box textAlign="center">
              <Text fontSize="10px" fontWeight="medium">For {hospitalName}</Text>
              {signatures[0]?.signature_url ? (
                <Image src={getAssetUrl(signatures[0].signature_url)} alt="Signature" h={`${sigHeight}px`} objectFit="contain" mx="auto" my="1px" />
              ) : (
                <Box h="24px" />
              )}
              <Text fontSize="10px" fontWeight="bold" borderTop="1px solid #000" pt="1px" width="120px" textAlign="center">
                {signatures[0]?.title || 'Authorized Signatory'}
              </Text>
            </Box>
          </Flex>
        </Box>
      </Flex>
    );
  };

  /* =========================================================================
     4. DYNAMIC INPATIENT DISCHARGE SUMMARY (standard format)
     ========================================================================= */
  const renderDischargeSummary = () => {
    const patient = data.patient || {
      patient_name: `${data.patient_first_name || ''} ${data.patient_last_name || ''}`.trim() || 'Patient Name',
      umr_no: data.umr_no || 'N/A',
      admission_number: data.admission_number || (data.admission_id ? `ADM-${data.admission_id}` : 'ADM-Pending'),
      age: data.age,
      gender: data.gender,
      blood_group: data.blood_group || '',
      bed_number: data.bed_number,
      ward_name: data.ward_name,
      doctor_name: data.doctor_name,
    };

    const admissionDate = data.admission_time
      ? new Date(data.admission_time).toLocaleString()
      : 'N/A';
    const dischargeDate = data.discharge_date
      ? new Date(data.discharge_date).toLocaleDateString()
      : data.created_at
      ? new Date(data.created_at).toLocaleDateString()
      : 'N/A';
    const dischargeTime = data.discharge_time || '';

    const diagnosisText =
      typeof data.final_diagnosis_text === 'object'
        ? JSON.stringify(data.final_diagnosis_text)
        : data.final_diagnosis_text || '—';

    let vitals = {};
    try {
      vitals =
        typeof data.discharge_vitals === 'string'
          ? JSON.parse(data.discharge_vitals)
          : data.discharge_vitals || {};
    } catch (e) {}

    let meds = [];
    try {
      meds =
        typeof data.medications_prescribed === 'string'
          ? JSON.parse(data.medications_prescribed)
          : data.medications_prescribed || [];
    } catch (e) {}

    const doctorName =
      patient.doctor_name ||
      data.doctor?.name ||
      data.doctor_name ||
      signatures[1]?.title ||
      'Attending Consultant Physician';

    const doctorSignatureUrl =
      data.doctor?.signature_url ||
      data.doctor_signature_url ||
      signatures[1]?.signature_url ||
      '';

    const nurseSignatureUrl =
      data.nurse_signature_url ||
      signatures[0]?.signature_url ||
      '';

    const getDischargeTypeColor = (type) => {
      switch (type?.toLowerCase()) {
        case 'normal':
          return '#16a34a';
        case 'lama':
        case 'dama':
          return '#B91C1C';
        case 'transfer':
          return '#C2410C';
        case 'death':
          return '#4b5563';
        default:
          return primaryColor;
      }
    };

    return (
      <Flex direction="column" justify="space-between" minH="100%" flex="1" className="discharge-summary-sheet">
        {/* Top & Middle Clinical Content */}
        <Box flex="1">
          {renderCustomHeader()}

          {/* Document Title Header Bar */}
          <Flex justify="space-between" align="center" borderBottom="2px solid" borderColor={primaryColor} pb="6px" mb="10px">
            <Box>
              <Heading fontSize="15px" letterSpacing="widest" fontWeight="bold" color={primaryColor} textTransform="uppercase">
                INPATIENT CLINICAL DISCHARGE SUMMARY
              </Heading>
              <Text fontSize="9.5px" color="gray.600">
                Medical Record & Post-Discharge Prescription Card
              </Text>
            </Box>
            <Box textAlign="right" fontSize="10.5px">
              <Text fontWeight="bold" color="gray.800">
                Summary No: <span style={{ color: primaryColor }}>SUM-{data.summary_id || data.admission_id || sample('2026-01')}</span>
              </Text>
              <Text fontSize="9.5px" color="gray.500">
                Issued: {dischargeDate} {dischargeTime}
              </Text>
            </Box>
          </Flex>

          {/* Patient Demographics & Stay Card */}
          <Box
            mb="10px"
            p={patientCardLayout === 'clean_underline' ? '4px 0' : '8px 10px'}
            borderRadius={patientCardLayout === 'clean_underline' ? '0' : '4px'}
            border={
              patientCardLayout === 'clean_underline'
                ? 'none'
                : `1px solid ${patientCardBorderColor}`
            }
            borderBottom={
              patientCardLayout === 'clean_underline'
                ? `2px solid ${patientCardBorderColor}`
                : `1px solid ${patientCardBorderColor}`
            }
            bg={patientCardLayout === 'clean_underline' ? 'transparent' : patientCardBg}
            boxShadow={patientCardLayout === 'card_modern' ? '0 1px 3px rgba(0,0,0,0.05)' : 'none'}
          >
            <SimpleGrid columns={4} spacing="8px" fontSize="11px">
              <Box>
                <Text fontSize="9px" color="gray.500" fontWeight="bold" textTransform="uppercase">Patient Name</Text>
                <Text fontSize="12.5px" fontWeight="bold" color="gray.900">
                  {patient.patient_name}
                </Text>
              </Box>
              <Box>
                <Text fontSize="9px" color="gray.500" fontWeight="bold" textTransform="uppercase">UMR No / IP No</Text>
                <Text fontSize="11.5px" fontWeight="600" color="gray.800">
                  {patient.umr_no} • {patient.admission_number}
                </Text>
              </Box>
              <Box>
                <Text fontSize="9px" color="gray.500" fontWeight="bold" textTransform="uppercase">Age / Sex / Blood Group</Text>
                <Text fontSize="11.5px" fontWeight="600" color="gray.800">
                  {patient.age ? `${patient.age} Y` : '—'} / {patient.gender || '—'} {patient.blood_group ? `(${patient.blood_group})` : ''}
                </Text>
              </Box>
              <Box textAlign="right">
                <Text fontSize="9px" color="gray.500" fontWeight="bold" textTransform="uppercase">Bed Location</Text>
                <Text fontSize="11.5px" fontWeight="bold" color="gray.800">
                  {patient.bed_number ? `Bed ${patient.bed_number}` : '—'} {patient.ward_name ? `(${patient.ward_name})` : ''}
                </Text>
              </Box>

              <Box>
                <Text fontSize="9px" color="gray.500" fontWeight="bold" textTransform="uppercase">Admission Date</Text>
                <Text fontSize="11px" fontWeight="600" color="gray.800">{admissionDate}</Text>
              </Box>
              <Box>
                <Text fontSize="9px" color="gray.500" fontWeight="bold" textTransform="uppercase">Discharge Date</Text>
                <Text fontSize="11px" fontWeight="600" color="gray.800">{dischargeDate} {dischargeTime}</Text>
              </Box>
              <Box>
                <Text fontSize="9px" color="gray.500" fontWeight="bold" textTransform="uppercase">Length of Stay</Text>
                <Text fontSize="11px" fontWeight="bold" color="purple.700">
                  {data.length_of_stay_days ?? '—'} Days, {data.length_of_stay_hours ?? '—'} Hours
                </Text>
              </Box>
              <Box textAlign="right">
                <Text fontSize="9px" color="gray.500" fontWeight="bold" textTransform="uppercase">Discharge Status</Text>
                <HStack spacing={1} justify="flex-end">
                  <Badge
                    fontSize="9.5px"
                    px="6px"
                    py="1px"
                    borderRadius="3px"
                    color="white"
                    bg={getDischargeTypeColor(data.discharge_type)}
                  >
                    {data.discharge_type || sample('Normal')}
                  </Badge>
                  <Badge fontSize="9.5px" px="5px" py="1px" borderRadius="3px" colorScheme="teal">
                    {data.condition_at_discharge || sample('Stable')}
                  </Badge>
                </HStack>
              </Box>
            </SimpleGrid>

            {/* Additional Transfer or Death specifics */}
            {data.discharge_type === 'Transfer' && data.referral_facility && (
              <Box mt="6px" pt="4px" borderTop="1px dashed #cbd5e1" fontSize="10.5px">
                <Text color="orange.800">
                  <strong>Referred / Transferred to:</strong> {data.referral_facility}
                </Text>
              </Box>
            )}
            {data.discharge_type === 'Death' && (
              <Box mt="6px" pt="4px" borderTop="1px dashed #cbd5e1" fontSize="10.5px" color="red.800">
                <Text>
                  <strong>Cause of Death:</strong> {data.cause_of_death || '—'}
                  {data.death_time ? ` | Certified at: ${new Date(data.death_time).toLocaleString()}` : ''}
                </Text>
              </Box>
            )}
          </Box>

          {/* Primary Diagnosis Box */}
          <Box mb="8px" p="6px 10px" borderRadius="4px" border="1px solid" borderColor={`${primaryColor}55`} bg={`${primaryColor}08`}>
            <Flex justify="space-between" align="flex-start" wrap="wrap" gap={1}>
              <Box flex="1">
                <Text fontSize="9px" fontWeight="bold" color={primaryColor} textTransform="uppercase" letterSpacing="0.05em">
                  Final Clinical Diagnosis
                </Text>
                <Text fontSize="12px" fontWeight="bold" color="gray.900" mt="1px">
                  {diagnosisText}
                </Text>
                {data.secondary_diagnosis && (
                  <Text fontSize="10.5px" color="gray.700" mt="2px">
                    <strong>Co-morbidities / Secondary:</strong> {data.secondary_diagnosis}
                  </Text>
                )}
              </Box>
              {data.icd_code && (
                <Badge colorScheme="blue" fontSize="10px" px="6px" py="1px" borderRadius="3px">
                  ICD-10: {data.icd_code}
                </Badge>
              )}
            </Flex>
          </Box>

          {/* Presentation, HPI & Allergies */}
          {(data.chief_complaints || data.history_of_present_illness || data.allergies) && (
            <Box mb="8px" p="6px 8px" bg="#f9fafb" borderRadius="4px" border={`1px solid ${borderColor}`}>
              <SimpleGrid columns={{ base: 1, md: 2 }} spacing="6px" fontSize="10.5px">
                {data.chief_complaints && (
                  <Box>
                    <Text fontSize="8.5px" fontWeight="bold" color="gray.500" textTransform="uppercase">Chief Complaints on Admission</Text>
                    <Text color="gray.900" mt="1px">{data.chief_complaints}</Text>
                  </Box>
                )}
                {data.allergies && (
                  <Box>
                    <Text fontSize="8.5px" fontWeight="bold" color="red.600" textTransform="uppercase">Allergies & Drug Reactions</Text>
                    <Text fontWeight="600" color="red.700" mt="1px">{data.allergies}</Text>
                  </Box>
                )}
                {data.history_of_present_illness && (
                  <Box gridColumn={{ base: 'span 1', md: 'span 2' }}>
                    <Text fontSize="8.5px" fontWeight="bold" color="gray.500" textTransform="uppercase">History of Present Illness (HPI)</Text>
                    <Text color="gray.800" mt="1px">{data.history_of_present_illness}</Text>
                  </Box>
                )}
                {data.past_medical_surgical_history && (
                  <Box gridColumn={{ base: 'span 1', md: 'span 2' }}>
                    <Text fontSize="8.5px" fontWeight="bold" color="gray.500" textTransform="uppercase">Past Medical & Surgical History</Text>
                    <Text color="gray.800" mt="1px">{data.past_medical_surgical_history}</Text>
                  </Box>
                )}
              </SimpleGrid>
            </Box>
          )}

          {/* Clinical Hospital Course & Treatment Summary */}
          {data.treatment_summary && (
            <Box mb="8px" p="6px 8px" bg="#ffffff" borderRadius="4px" border={`1px solid ${borderColor}`}>
              <Text fontSize="8.5px" fontWeight="bold" color="gray.500" textTransform="uppercase" mb="2px">
                Hospital Course & Clinical Treatment Summary
              </Text>
              <Text fontSize="10.5px" color="gray.800" lineHeight="1.4" whiteSpace="pre-line">
                {data.treatment_summary}
              </Text>
            </Box>
          )}

          {/* Procedures & Investigations */}
          {(data.procedures_done || data.lab_investigations_summary) && (
            <SimpleGrid columns={2} spacing="8px" mb="8px">
              {data.procedures_done && (
                <Box p="6px 8px" bg="#f9fafb" borderRadius="4px" border={`1px solid ${borderColor}`}>
                  <Text fontSize="8.5px" fontWeight="bold" color="gray.600" textTransform="uppercase">
                    Procedures & Surgeries Performed
                  </Text>
                  <Text fontSize="10.5px" color="gray.800" mt="2px">
                    {typeof data.procedures_done === 'object'
                      ? JSON.stringify(data.procedures_done)
                      : data.procedures_done}
                  </Text>
                </Box>
              )}
              {data.lab_investigations_summary && (
                <Box p="6px 8px" bg="#f9fafb" borderRadius="4px" border={`1px solid ${borderColor}`}>
                  <Text fontSize="8.5px" fontWeight="bold" color="gray.600" textTransform="uppercase">
                    Key Diagnostic & Laboratory Findings
                  </Text>
                  <Text fontSize="10.5px" color="gray.800" mt="2px">
                    {data.lab_investigations_summary}
                  </Text>
                </Box>
              )}
            </SimpleGrid>
          )}

          {/* Discharge Vitals Box */}
          {Object.keys(vitals).length > 0 && (
            <Box mb="8px" p="6px 8px" bg="#F1F1F1" borderRadius="4px" border={`1px solid ${borderColor}`}>
              <Text fontSize="8.5px" fontWeight="bold" color="gray.500" textTransform="uppercase" mb="4px">
                Vitals Recorded at Discharge Clearance
              </Text>
              <SimpleGrid columns={7} spacing="4px" fontSize="10.5px" textAlign="center">
                <Box p="3px" bg="white" border={`1px solid ${borderColor}`} borderRadius="3px">
                  <Text fontSize="8px" color="gray.500">BP</Text>
                  <Text fontWeight="bold" fontSize="10px">{vitals.blood_pressure || '—'}</Text>
                </Box>
                <Box p="3px" bg="white" border={`1px solid ${borderColor}`} borderRadius="3px">
                  <Text fontSize="8px" color="gray.500">Pulse</Text>
                  <Text fontWeight="bold" fontSize="10px">{vitals.pulse_rate || '—'}</Text>
                </Box>
                <Box p="3px" bg="white" border={`1px solid ${borderColor}`} borderRadius="3px">
                  <Text fontSize="8px" color="gray.500">Temp</Text>
                  <Text fontWeight="bold" fontSize="10px">{vitals.temperature || '—'}</Text>
                </Box>
                <Box p="3px" bg="white" border={`1px solid ${borderColor}`} borderRadius="3px">
                  <Text fontSize="8px" color="gray.500">SpO2</Text>
                  <Text fontWeight="bold" fontSize="10px">{vitals.spo2 || '—'}</Text>
                </Box>
                <Box p="3px" bg="white" border={`1px solid ${borderColor}`} borderRadius="3px">
                  <Text fontSize="8px" color="gray.500">Resp Rate</Text>
                  <Text fontWeight="bold" fontSize="10px">{vitals.respiratory_rate || '—'}</Text>
                </Box>
                <Box p="3px" bg="white" border={`1px solid ${borderColor}`} borderRadius="3px">
                  <Text fontSize="8px" color="gray.500">Glucose</Text>
                  <Text fontWeight="bold" fontSize="10px">{vitals.blood_glucose || '—'}</Text>
                </Box>
                <Box p="3px" bg="white" border={`1px solid ${borderColor}`} borderRadius="3px">
                  <Text fontSize="8px" color="gray.500">Weight</Text>
                  <Text fontWeight="bold" fontSize="10px">{vitals.weight || '—'}</Text>
                </Box>
              </SimpleGrid>
            </Box>
          )}

          {/* Discharge Prescription Table */}
          <Box mb="8px">
            <Flex justify="space-between" align="center" mb="3px">
              <Text fontSize="9.5px" fontWeight="bold" color="gray.800" textTransform="uppercase" letterSpacing="0.05em">
                ℞ Discharge Prescription (Medicines to Continue at Home)
              </Text>
            </Flex>

            <TableContainer border={`1px solid ${borderColor}`} borderRadius="4px" overflow="hidden">
              <Table size="sm" variant="unstyled" sx={{ borderCollapse: 'collapse', width: '100%' }}>
                <Thead bg={headerBg} borderBottom={`2px solid ${borderColor}`}>
                  <Tr>
                    <Th py={cellPaddingY} px="6px" w="24px" fontSize="9px" color={headerTextColor} borderRight={`1px solid ${borderColor}`}>#</Th>
                    <Th py={cellPaddingY} px="6px" fontSize="9px" color={headerTextColor} borderRight={`1px solid ${borderColor}`}>Medicine Name & Strength</Th>
                    <Th py={cellPaddingY} px="6px" w="90px" fontSize="9px" color={headerTextColor} borderRight={`1px solid ${borderColor}`}>Dosage</Th>
                    <Th py={cellPaddingY} px="6px" w="80px" fontSize="9px" color={headerTextColor} borderRight={`1px solid ${borderColor}`}>Route</Th>
                    <Th py={cellPaddingY} px="6px" w="100px" fontSize="9px" color={headerTextColor} borderRight={`1px solid ${borderColor}`}>Frequency</Th>
                    <Th py={cellPaddingY} px="6px" w="80px" fontSize="9px" color={headerTextColor} borderRight={`1px solid ${borderColor}`}>Duration</Th>
                    <Th py={cellPaddingY} px="6px" fontSize="9px" color={headerTextColor}>Special Instructions</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {meds.length > 0 ? (
                    meds.map((m, idx) => (
                      <Tr key={idx} borderBottom={`1px solid ${borderColor}`} bg={idx % 2 === 1 && borderStyle === 'striped' ? '#F1F1F1' : 'transparent'}>
                        <Td py={cellPaddingY} px="6px" fontSize="10.5px" color="gray.500" borderRight={`1px solid ${borderColor}`}>{idx + 1}</Td>
                        <Td py={cellPaddingY} px="6px" fontSize="11px" fontWeight="bold" color="gray.900" borderRight={`1px solid ${borderColor}`}>
                          {m.medicine_name || m.name || '—'}
                        </Td>
                        <Td py={cellPaddingY} px="6px" fontSize="10.5px" color="gray.700" borderRight={`1px solid ${borderColor}`}>{m.dosage || m.dose || '—'}</Td>
                        <Td py={cellPaddingY} px="6px" fontSize="10.5px" color="gray.700" borderRight={`1px solid ${borderColor}`}>{m.route || '—'}</Td>
                        <Td py={cellPaddingY} px="6px" fontSize="10.5px" fontWeight="600" color="blue.700" borderRight={`1px solid ${borderColor}`}>
                          <Badge fontSize="9.5px" colorScheme="blue">{m.frequency || m.schedule || '—'}</Badge>
                        </Td>
                        <Td py={cellPaddingY} px="6px" fontSize="10.5px" color="gray.700" borderRight={`1px solid ${borderColor}`}>{m.duration || '—'}</Td>
                        <Td py={cellPaddingY} px="6px" fontSize="10.5px" color="gray.700">{m.instructions || m.instruction || '—'}</Td>
                      </Tr>
                    ))
                  ) : (
                    <Tr>
                      <Td colSpan={7} py={2} textAlign="center" fontSize="10.5px" color="gray.500">
                        No discharge medications prescribed.
                      </Td>
                    </Tr>
                  )}
                </Tbody>
              </Table>
            </TableContainer>
          </Box>

          {/* Care Instructions, Follow-up & Red Flags */}
          <Box mb="8px" p="6px 8px" bg="#F1F1F1" borderRadius="4px" border={`1px solid ${borderColor}`} fontSize="10.5px">
            <SimpleGrid columns={3} spacing="6px">
              <Box>
                <Text fontSize="8.5px" fontWeight="bold" color="gray.500" textTransform="uppercase">Diet & Nutrition</Text>
                <Text color="gray.800" mt="1px">{data.diet_advice || '—'}</Text>
              </Box>
              <Box>
                <Text fontSize="8.5px" fontWeight="bold" color="gray.500" textTransform="uppercase">Follow-up Review</Text>
                <Text fontWeight="bold" color={primaryColor} mt="1px">
                  {data.follow_up_date ? new Date(data.follow_up_date).toLocaleDateString() : '—'}
                </Text>
                <Text fontSize="9.5px" color="gray.600">{data.follow_up_instructions || ''}</Text>
              </Box>
              <Box>
                <Text fontSize="8.5px" fontWeight="bold" color="gray.500" textTransform="uppercase">Wound Care / Dressing</Text>
                <Text color="gray.800" mt="1px">{data.wound_care_instructions || '—'}</Text>
              </Box>
            </SimpleGrid>

            {/* Highlighted Emergency Warning Signs */}
            {(data.emergency_warning_signs || data.advice_on_discharge) && (
              <Box mt="6px" p="4px 6px" bg="#fff1f2" border="1px solid #fecdd3" borderRadius="3px">
                <Text fontSize="8.5px" fontWeight="bold" color="red.700" textTransform="uppercase">
                  ⚠️ EMERGENCY WARNING SIGNS (Seek Immediate Medical Care If):
                </Text>
                <Text fontSize="10px" color="red.800" fontWeight="500" mt="1px">
                  {data.emergency_warning_signs || data.advice_on_discharge}
                </Text>
              </Box>
            )}
          </Box>
        </Box>

        {/* Footer Section: STRICTLY PINNED AT LOWEST SIDE OF PAGE */}
        <Box mt="auto" pt="8px">
          {/* Dual Signatures Block */}
          <Box pt="6px" borderTop={`2px solid ${borderColor}`}>
            <SimpleGrid columns={2} spacing="16px" align="center">
              <Box>
                <Text fontSize="8.5px" color="gray.500" fontWeight="bold" textTransform="uppercase">Verified & Handed Over By</Text>
                {nurseSignatureUrl ? (
                  <Image src={getAssetUrl(nurseSignatureUrl)} alt="Nurse Signature" h={`${sigHeight}px`} objectFit="contain" my="1px" />
                ) : (
                  <Box h="22px" borderBottom="1px dashed #999" w="120px" my="2px" />
                )}
                <Text fontSize="10.5px" fontWeight="bold" color="gray.800">
                  {signatures[0]?.title || 'Staff Nurse In-Charge'}
                </Text>
                <Text fontSize="8.5px" color="gray.500">
                  {signatures[0]?.designation || 'IPD Ward Nursing Services'}
                </Text>
              </Box>

              <Box textAlign="right">
                <Text fontSize="8.5px" color="gray.500" fontWeight="bold" textTransform="uppercase">Attending Consultant Signature</Text>
                {doctorSignatureUrl ? (
                  <Image src={getAssetUrl(doctorSignatureUrl)} alt="Doctor Signature" h={`${sigHeight}px`} objectFit="contain" ml="auto" my="1px" />
                ) : (
                  <Box h="22px" borderBottom="1px dashed #999" w="140px" ml="auto" my="2px" />
                )}
                <Text fontSize="10.5px" fontWeight="bold" color="gray.800">
                  {doctorName}
                </Text>
                <Text fontSize="8.5px" color="gray.500">
                  {signatures[1]?.designation || 'Consultant Physician / Surgeon'}
                </Text>
              </Box>
            </SimpleGrid>
          </Box>

          {/* Footer Disclaimer & Terms */}
          <Box mt="6px" pt="4px" borderTop={`1px solid ${borderColor}`} textAlign={disclaimerAlign}>
            <Text fontSize="8.5px" color="gray.500">
              {template.footer_text || 'This is a hospital clinical record. For medical emergency, call hospital hotline.'}
            </Text>
          </Box>
        </Box>
      </Flex>
    );
  };

  /* =========================================================================
     5. CANVA DRAGGABLE OVERLAY ELEMENTS
     ========================================================================= */
  const renderDraggableCustomElements = () => {
    return customElements.map((el) => {
      const isSelected = selectedElementId === el.id;

      return (
        <Box
          key={el.id}
          position="absolute"
          top={`${el.y}px`}
          left={`${el.x}px`}
          width={el.width ? `${el.width}px` : 'auto'}
          height={el.height ? `${el.height}px` : 'auto'}
          cursor={isPrintView ? 'default' : 'grab'}
          zIndex={isSelected ? 20 : 10}
          userSelect="none"
          onPointerDown={(e) => {
            if (!isPrintView) {
              onElementPointerDown(e, el.id);
            }
          }}
          onClick={(e) => {
            e.stopPropagation();
            if (!isPrintView) {
              onSelectElement(el.id);
            }
          }}
          border={!isPrintView && isSelected ? '2px solid #2563eb' : !isPrintView ? '1px dashed rgba(37, 99, 235, 0.35)' : 'none'}
          borderRadius="4px"
          p={el.type === 'text' || el.type === 'badge' ? '3px 6px' : '2px'}
          bg={!isPrintView && isSelected ? 'rgba(37, 99, 235, 0.04)' : 'transparent'}
          boxShadow={!isPrintView && isSelected ? '0 0 0 2px rgba(37,99,235,0.2)' : 'none'}
          className="canva-draggable-item"
        >
          {/* Corner resize & drag handles visual cue */}
          {!isPrintView && isSelected && (
            <>
              <Box position="absolute" top="-4px" left="-4px" w="7px" h="7px" bg="#2563eb" borderRadius="full" />
              <Box position="absolute" top="-4px" right="-4px" w="7px" h="7px" bg="#2563eb" borderRadius="full" />
              <Box position="absolute" bottom="-4px" left="-4px" w="7px" h="7px" bg="#2563eb" borderRadius="full" />
              <Box position="absolute" bottom="-4px" right="-4px" w="7px" h="7px" bg="#2563eb" borderRadius="full" />
            </>
          )}

          {/* Logo Element */}
          {el.type === 'logo' && (
            <Image
              src={getAssetUrl(el.url)}
              alt="Logo"
              w="100%"
              h="100%"
              objectFit={el.objectFit || 'contain'}
              pointerEvents="none"
              fallbackSrc="https://placehold.co/80x80?text=LOGO"
            />
          )}

          {/* Badge Element */}
          {el.type === 'badge' && (
            <Flex
              align="center"
              gap="5px"
              bg={el.bg || 'rgba(0, 0, 0, 0.04)'}
              border={`1px solid ${el.color || primaryColor}`}
              borderRadius="4px"
              px="7px"
              py="3px"
              pointerEvents="none"
            >
              {el.url ? (
                <Image src={getAssetUrl(el.url)} alt="Badge" boxSize="24px" objectFit="contain" />
              ) : (
                <Box color={el.color || primaryColor} fontSize="14px">
                  <FiShield />
                </Box>
              )}
              <Box textAlign="left">
                <Text fontSize="9px" fontWeight="800" color={el.color || primaryColor} lineHeight="1.1">
                  {el.badge_text || sample('NABH')}
                </Text>
                {el.title && (
                  <Text fontSize="7px" color="gray.700" lineHeight="1.1">
                    {el.title}
                  </Text>
                )}
              </Box>
            </Flex>
          )}

          {/* Header Text Element */}
          {el.type === 'text' && (
            <Text
              fontSize={`${el.fontSize || 11}px`}
              fontWeight={el.fontWeight || 'normal'}
              color={el.color || '#000000'}
              textAlign={el.textAlign || 'left'}
              lineHeight="1.3"
              fontFamily={fontFamily}
              pointerEvents="none"
            >
              {el.content || 'Sample Header Note'}
            </Text>
          )}

          {/* Stamp / Seal Element */}
          {el.type === 'stamp' && (
            <Box
              border={`2px solid ${el.color || '#2563eb'}`}
              borderRadius={el.shape === 'circle' ? 'full' : '6px'}
              p="5px 10px"
              textAlign="center"
              color={el.color || '#2563eb'}
              transform={`rotate(${el.rotation || -5}deg)`}
              opacity={el.opacity || 0.85}
              pointerEvents="none"
            >
              <Text fontSize="8.5px" fontWeight="800" textTransform="uppercase">
                {hospitalName}
              </Text>
              <Text fontSize="9.5px" fontWeight="900" textTransform="uppercase" my="1px">
                {el.content || 'OFFICIALLY VERIFIED'}
              </Text>
              <Text fontSize="7.5px">{data.reported_time || sample('03-Sep-2026')}</Text>
            </Box>
          )}

          {/* Signature Element */}
          {el.type === 'signature' && (
            <Box textAlign="center" pointerEvents="none">
              {el.url ? (
                <Image src={getAssetUrl(el.url)} alt="Signature" h={`${sigHeight}px`} objectFit="contain" mx="auto" mb="1px" />
              ) : (
                <Box h="24px" borderBottom="1px dashed #666" mb="1px" />
              )}
              <Text fontSize="9.5px" fontWeight="bold" color="#000">
                {el.content || 'Dr. Authorized Signatory'}
              </Text>
              {el.subtext && <Text fontSize="8px" color="gray.600">{el.subtext}</Text>}
            </Box>
          )}
        </Box>
      );
    });
  };

  return (
    <Box
      ref={ref}
      className="document-print-wrapper"
      bg="#ffffff"
      color="#000000"
      fontFamily={fontFamily}
      fontSize={fontSizeBase}
      p={`${marginTop} ${marginRight} ${marginBottom} ${marginLeft}`}
      maxW={pageWidth}
      minH={pageMinHeight}
      h={isPrintView ? 'auto' : pageMinHeight}
      w={pageWidth}
      mx="auto"
      position="relative"
      display="flex"
      flexDirection="column"
      justifyContent="space-between"
      boxShadow={isPrintView ? 'none' : '0 4px 16px rgba(0, 0, 0, 0.1)'}
      border={isPrintView ? 'none' : '1px solid #cbd5e1'}
      overflow="visible"
      onClick={() => onSelectElement(null)}
      sx={{
        '@media print': {
          boxShadow: 'none',
          padding: `${marginTop} ${marginRight} ${marginBottom} ${marginLeft}`,
          maxWidth: '100% !important',
          width: '100% !important',
          minHeight: '100vh !important',
          height: '100vh !important',
          display: 'flex !important',
          flexDirection: 'column !important',
          justifyContent: 'space-between !important',
          margin: '0 !important',
          WebkitPrintColorAdjust: 'exact',
          printColorAdjust: 'exact',
          '.canva-draggable-item': {
            border: 'none !important',
            boxShadow: 'none !important',
          },
        },
      }}
    >
      {/* Background Watermark */}
      {watermarkEnabled && (
        <Box
          position="absolute"
          pointerEvents="none"
          zIndex={0}
          opacity={watermarkOpacity}
          textAlign="center"
          userSelect="none"
          style={getWatermarkPositionStyle()}
        >
          {watermarkType === 'image' && watermarkImageUrl ? (
            <Image
              src={getAssetUrl(watermarkImageUrl)}
              alt="Watermark"
              maxW={`${watermarkSize * 6}px`}
              maxH={`${watermarkSize * 6}px`}
              objectFit="contain"
            />
          ) : (
            <Text
              fontSize={`${watermarkSize}px`}
              fontWeight="900"
              color={watermarkColor}
              letterSpacing="6px"
              textTransform="uppercase"
              whiteSpace="nowrap"
            >
              {watermarkText}
            </Text>
          )}
        </Box>
      )}

      {/* Main Single Page Document Layout with Footer Pinned to Lowest Side */}
      <Box position="relative" zIndex={1} display="flex" flexDirection="column" flex="1" h="100%">
        {documentType === 'lab_report' && renderLabReport()}
        {documentType === 'prescription' && renderPrescription()}
        {documentType === 'bill_receipt' && renderBillReceipt()}
        {documentType === 'discharge_summary' && renderDischargeSummary()}
      </Box>

      {/* Canva Draggable & Editable Overlay Elements */}
      {renderDraggableCustomElements()}

      {template.custom_css && (
        <style dangerouslySetInnerHTML={{ __html: template.custom_css }} />
      )}
    </Box>
  );
});

export default DocumentPrintRenderer;
