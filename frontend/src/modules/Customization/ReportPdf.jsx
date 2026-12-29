// Turns the hospital's own report design into the PDF that is saved and sent to the patient.
import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import axios from 'axios';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { API_ORIGIN } from '../../utils/apiOrigin';
import { layoutOf, pageBreaks } from '../../utils/reportLayout';
import DocumentPrintRenderer from './DocumentPrintRenderer';

const BaseUrl = import.meta.env.VITE_API_URL || `${API_ORIGIN}/api`;
const origin = BaseUrl.replace(/\/api\/?$/, '');

export const fetchTemplate = async (hospitalId) => {
  const token = localStorage.getItem('token');
  const res = await axios.get(`${BaseUrl}/customization/print-templates/lab_report?hospital_id=${hospitalId}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  return res.data.data || {};
};

// pictures are read with the sign-in cookie first, then placed in the page as data, so the capture can draw them
export const asData = async (url) => {
  if (!url || url.startsWith('data:')) return url || '';
  try {
    const full = /^https?:/.test(url) ? url : `${origin}${url.startsWith('/') ? '' : '/'}${url}`;
    const blob = await (await fetch(full, { credentials: 'include' })).blob();
    if (!blob.type.startsWith('image/')) return '';
    return await new Promise((done) => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(blob); });
  } catch { return ''; }
};

const withPictures = async (template, data) => ({
  template: {
    ...template,
    logos: await Promise.all((template.logos || []).map(async (l) => ({ ...l, url: await asData(l.url) }))),
    badges: await Promise.all((template.badges || []).map(async (b) => ({ ...b, url: await asData(b.url) }))),
    signatures: await Promise.all((template.signatures || []).map(async (s) => ({ ...s, signature_url: await asData(s.signature_url) }))),
    watermark_image_url: await asData(template.watermark_image_url),
  },
  data: { ...data, signature_url: await asData(data.signature_url) },
});

const ReportPdf = forwardRef(function ReportPdf(_, ref) {
  const [job, setJob] = useState(null);
  const node = useRef();

  useImperativeHandle(ref, () => ({
    async make(data, hospitalId, options = {}) {
      let template = await fetchTemplate(hospitalId);
      const layout = layoutOf(template);
      const hidden = [...layout.hidden, ...(options.includeHeader === false ? ['header'] : []), ...(options.includeInterpretation === false ? ['notes'] : [])];
      template = {
        ...template,
        table_format_config: { ...template.table_format_config, layout: { ...layout, hidden, qr: layout.qr && options.includeQRCode !== false }, ...(options.includeRanges === false ? { show_ref_range: false } : {}) },
      };
      flushSync(() => setJob(null));
      const ready = await withPictures(template, data);
      flushSync(() => setJob(ready));
      await Promise.all([...node.current.querySelectorAll('img')].map((i) => i.decode().catch(() => {})));
      const page = node.current.firstElementChild;
      // html2canvas measures text with an inline picture; our page reset makes pictures blocks, which drops every line of text
      const fix = document.head.appendChild(document.createElement('style'));
      fix.textContent = 'body > div > img { display: inline-block !important; }';
      const canvas = await html2canvas(page, { scale: 2, backgroundColor: '#ffffff' }).finally(() => fix.remove());
      const top = page.getBoundingClientRect().top;
      const edges = [...page.querySelectorAll('tr, [data-block]')].map((e) => Math.round((e.getBoundingClientRect().bottom - top) * 2));
      const pdf = new jsPDF('p', 'mm', 'a4');
      const mm = 210 / canvas.width;
      // ponytail: later pages repeat no header, only a top margin; repeat it here if labs ask
      // the sheet on screen is a whole A4 page, so anything that fits one stays on one
      const pages = canvas.height * mm <= 300 ? [[0, canvas.height]] : pageBreaks(canvas.height, 287 / mm, edges);
      pages.forEach(([start, end], i) => {
        const slice = document.createElement('canvas');
        slice.width = canvas.width;
        slice.height = Math.round(end - start);
        const pen = slice.getContext('2d');
        pen.drawImage(canvas, 0, start, canvas.width, slice.height, 0, 0, canvas.width, slice.height);
        if (i) pdf.addPage();
        pdf.addImage(slice.toDataURL('image/jpeg', 0.92), 'JPEG', 0, i ? 8 : 0, 210, Math.min(slice.height * mm, 297));
      });
      flushSync(() => setJob(null));
      return pdf;
    },
  }), []);

  return (
    <div ref={node} style={{ position: 'fixed', left: -10000, top: 0 }} aria-hidden="true">
      {job && <DocumentPrintRenderer documentType="lab_report" template={job.template} data={job.data} isPrintView />}
    </div>
  );
});

export default ReportPdf;
