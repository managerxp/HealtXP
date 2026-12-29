// "Design your lab report": pick a look, drag the parts into order, add your logo and awards. The preview is the real report.
import { useEffect, useState } from 'react';
import axios from 'axios';
import { Box, Button, Flex, Grid, Heading, HStack, IconButton, Image, Input, SimpleGrid, Spinner, Switch, Text, useToast } from '@chakra-ui/react';
import { FiArrowDown, FiArrowUp, FiMenu, FiSave, FiTrash2, FiUpload } from 'react-icons/fi';
import { useAuth } from '../../context/AuthContext';
import { API_ORIGIN } from '../../utils/apiOrigin';
import { BLOCKS, LOOKS, layoutOf, move, withLayout, withLook } from '../../utils/reportLayout';
import DocumentPrintRenderer from './DocumentPrintRenderer';
import { asData, fetchTemplate } from './ReportPdf';

const BaseUrl = import.meta.env.VITE_API_URL || `${API_ORIGIN}/api`;
const NAMES = Object.fromEntries(BLOCKS);
const DETAILS = [['hospital_name', 'Hospital name'], ['hospital_tagline', 'Line under the name'], ['hospital_address', 'Address'], ['hospital_contact', 'Phone'], ['hospital_email', 'Email'], ['hospital_website', 'Website']];

// made-up values, only to show the design
const SAMPLE = {
  report_url: window.location.origin, sample_id: 'BLD000123', collected_time: '05 Jan 2027, 9:10 am', reported_time: '05 Jan 2027, 2:30 pm', test_name: 'Complete Blood Count',
  patient: { patient_name: 'Sample Patient', umr_no: 'UMR000001', visit_id: 'OPD-0001', age: 34, gender: 'Female' },
  parameters: [
    { name: 'Haemoglobin', method: 'Photometry', result: '10.2', unit: 'g/dL', ref_range: '12 - 15', status: 'abnormal' },
    { name: 'Total WBC count', method: 'Flow cytometry', result: '7390', unit: '/cumm', ref_range: '4000 - 10000', status: 'normal' },
    { name: 'Platelet count', method: 'Optical', result: '264000', unit: '/cumm', ref_range: '150000 - 410000', status: 'normal' },
  ],
  clinical_interpretation: 'Sample note from the pathologist.', verified_by: 'Name of pathologist', verified_by_designation: 'Consultant Pathologist',
};

const Step = ({ n, title, children }) => (
  <Box bg="white" borderRadius="xl" border="1px solid" borderColor="gray.200" p={4}>
    <Heading size="sm" mb={3}>{n}. {title}</Heading>
    {children}
  </Box>
);

export default function ReportDesigner({ onMore }) {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id;
  const toast = useToast();
  const [template, setTemplate] = useState(null);
  const [pictures, setPictures] = useState({});
  const [dragged, setDragged] = useState(null);
  const [saving, setSaving] = useState(false);
  const [changed, setChanged] = useState(false);

  useEffect(() => { if (hospitalId) fetchTemplate(hospitalId).then(setTemplate).catch(() => toast({ title: 'Could not load your design', status: 'error' })); }, [hospitalId]);

  // uploaded pictures need the sign-in, so the preview gets them as data
  const urls = [template?.logos?.[0]?.url, ...(template?.badges || []).map((b) => b.url)].filter(Boolean).join('|');
  useEffect(() => { urls.split('|').filter(Boolean).forEach((u) => asData(u).then((d) => setPictures((p) => ({ ...p, [u]: d })))); }, [urls]);

  useEffect(() => {
    if (!changed) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [changed]);

  if (!template) return <Flex justify="center" py={20}><Spinner size="xl" /></Flex>;

  const layout = layoutOf(template);
  const badges = Array.isArray(template.badges) ? template.badges : [];
  const logo = template.logos?.[0]?.url;
  const edit = (next) => { setTemplate(next); setChanged(true); };
  const layoutChange = (change) => edit(withLayout(template, change));
  const reorder = (from, to) => layoutChange({ order: move(layout.order, from, to) });

  const upload = async (file, then) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast({ title: 'Please choose a picture (PNG or JPG)', status: 'warning' }); return; }
    const form = new FormData();
    form.append('file', file);
    try {
      const { data } = await axios.post(`${BaseUrl}/customization/print-templates/upload-asset`, form, { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } });
      then(data.url);
    } catch { toast({ title: 'The picture could not be uploaded', status: 'error' }); }
  };

  const save = async () => {
    setSaving(true);
    try {
      await axios.post(`${BaseUrl}/customization/print-templates/lab_report`, { ...template, hospital_id: hospitalId }, { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } });
      setChanged(false);
      toast({ title: 'Saved. New reports will look like this.', status: 'success' });
    } catch { toast({ title: 'Could not save. Please try again.', status: 'error' }); }
    setSaving(false);
  };

  const preview = {
    ...template,
    logos: logo ? [{ url: pictures[logo] || '' }] : [],
    badges: badges.map((b) => ({ ...b, url: pictures[b.url] || '' })),
  };
  const pick = (label, onFile) => (
    <Button as="label" size="sm" leftIcon={<FiUpload />} cursor="pointer">
      {label}
      <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { onFile(e.target.files[0]); e.target.value = ''; }} />
    </Button>
  );

  return (
    <Box bg="gray.50" minH="100vh" p={{ base: 3, md: 5 }}>
      <Flex justify="space-between" align="center" wrap="wrap" gap={3} mb={4}>
        <Box>
          <Heading size="md">Design your lab report</Heading>
          <Text fontSize="sm" color="gray.600">Changes show on the right at once. Nothing changes for patients until you press Save.</Text>
        </Box>
        <HStack>
          {onMore && <Button variant="ghost" size="sm" onClick={onMore}>More settings</Button>}
          <Button colorScheme="teal" leftIcon={<FiSave />} onClick={save} isLoading={saving} isDisabled={!changed}>Save</Button>
        </HStack>
      </Flex>

      <Grid templateColumns={{ base: 'minmax(0, 1fr)', lg: '380px minmax(0, 1fr)' }} gap={4} alignItems="start">
        <Flex direction="column" gap={4}>
          <Step n={1} title="Pick a look">
            <SimpleGrid columns={3} spacing={2}>
              {Object.entries(LOOKS).map(([key, look]) => (
                <Box as="button" type="button" key={key} onClick={() => edit(withLook(template, key))} aria-pressed={layout.look === key} textAlign="left" p={2} borderRadius="lg" border="2px solid" borderColor={layout.look === key ? 'teal.500' : 'gray.200'}>
                  <Box h="8px" borderRadius="sm" bg={look.primary_color} mb={2} />
                  <Text fontSize="sm" fontWeight="bold">{look.name}</Text>
                  <Text fontSize="11px" color="gray.600" lineHeight="1.3">{look.hint}</Text>
                </Box>
              ))}
            </SimpleGrid>
            <HStack mt={3}>
              <Text fontSize="sm">Main colour</Text>
              <Input type="color" aria-label="Main colour" w="60px" h="34px" p={1} value={template.primary_color || '#111111'} onChange={(e) => edit({ ...template, primary_color: e.target.value })} />
            </HStack>
          </Step>

          <Step n={2} title="Arrange the parts">
            <Text fontSize="xs" color="gray.600" mb={2}>Drag a row, or use the arrows. Switch a part off to hide it.</Text>
            {layout.order.map((id, i) => (
              <Flex key={id} align="center" gap={2} p={2} mb={1} borderRadius="md" border="1px solid" borderColor={dragged === i ? 'teal.400' : 'gray.200'} bg="white" cursor="grab" draggable
                onDragStart={(e) => { e.dataTransfer.setData('text/plain', id); setDragged(i); }} onDragEnd={() => setDragged(null)}
                onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (dragged !== null) reorder(dragged, i); setDragged(null); }}>
                <FiMenu aria-hidden="true" />
                <Text flex="1" fontSize="sm" color={layout.hidden.includes(id) ? 'gray.400' : 'gray.800'}>{NAMES[id]}</Text>
                <IconButton size="xs" variant="ghost" aria-label={`Move ${NAMES[id]} up`} icon={<FiArrowUp />} isDisabled={i === 0} onClick={() => reorder(i, i - 1)} />
                <IconButton size="xs" variant="ghost" aria-label={`Move ${NAMES[id]} down`} icon={<FiArrowDown />} isDisabled={i === layout.order.length - 1} onClick={() => reorder(i, i + 1)} />
                <Switch size="sm" aria-label={`Show ${NAMES[id]}`} isChecked={!layout.hidden.includes(id)} onChange={(e) => layoutChange({ hidden: e.target.checked ? layout.hidden.filter((h) => h !== id) : [...layout.hidden, id] })} />
              </Flex>
            ))}
            <Flex justify="space-between" mt={3}><Text fontSize="sm">Barcode of the sample ID</Text><Switch aria-label="Barcode of the sample ID" isChecked={layout.barcode} onChange={(e) => layoutChange({ barcode: e.target.checked })} /></Flex>
            <Flex justify="space-between" mt={2}><Text fontSize="sm">QR code to the patient portal</Text><Switch aria-label="QR code to the patient portal" isChecked={layout.qr} onChange={(e) => layoutChange({ qr: e.target.checked })} /></Flex>
          </Step>

          <Step n={3} title="Logo and awards">
            <HStack mb={3}>
              {pictures[logo] && <Image src={pictures[logo]} alt="Your logo" h="40px" />}
              {pick(logo ? 'Change logo' : 'Add logo', (f) => upload(f, (url) => edit({ ...template, logos: [{ url }] })))}
              {logo && <IconButton size="sm" variant="ghost" aria-label="Remove logo" icon={<FiTrash2 />} onClick={() => edit({ ...template, logos: [] })} />}
            </HStack>
            <Text fontSize="xs" color="gray.600" mb={2}>Awards, accreditations or recognitions your hospital really holds. Add a picture, a name, or both.</Text>
            {badges.map((b, i) => (
              <HStack key={i} mb={2}>
                {pictures[b.url] ? <Image src={pictures[b.url]} alt="" h="30px" w="30px" objectFit="contain" /> : pick('Picture', (f) => upload(f, (url) => edit({ ...template, badges: badges.map((x, j) => (j === i ? { ...x, url } : x)) })))}
                <Input size="sm" aria-label="Award name" placeholder="Name of the award" maxLength={60} value={b.title || ''} onChange={(e) => edit({ ...template, badges: badges.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) })} />
                <IconButton size="sm" variant="ghost" aria-label="Remove award" icon={<FiTrash2 />} onClick={() => edit({ ...template, badges: badges.filter((_, j) => j !== i) })} />
              </HStack>
            ))}
            {badges.length < 5 && <Button size="sm" variant="outline" onClick={() => edit({ ...template, badges: [...badges, { title: '', url: '' }] })}>Add an award</Button>}
          </Step>

          <Step n={4} title="Hospital details">
            {DETAILS.map(([key, label]) => (
              <Input key={key} size="sm" mb={2} aria-label={label} placeholder={label} value={template[key] || ''} onChange={(e) => edit({ ...template, [key]: e.target.value })} />
            ))}
          </Step>
        </Flex>

        <Box overflow="auto" bg="gray.200" borderRadius="xl" p={3} position={{ lg: 'sticky' }} top={{ lg: '12px' }} maxH={{ lg: '90vh' }}>
          <Box w="210mm" mx="auto" sx={{ zoom: { base: 0.45, md: 0.8, lg: 0.75, '2xl': 1 } }}>
            <DocumentPrintRenderer documentType="lab_report" template={preview} data={SAMPLE} isPrintView />
          </Box>
        </Box>
      </Grid>
    </Box>
  );
}
