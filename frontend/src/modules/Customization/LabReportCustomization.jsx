import React, { useState } from 'react';
import { FaFlask } from 'react-icons/fa';
import { Button } from '@chakra-ui/react';
import TemplateCustomizerPage from './TemplateCustomizerPage';
import ReportDesigner from './ReportDesigner';

const LabReportCustomization = () => {
  const [more, setMore] = useState(false);
  if (!more) return <ReportDesigner onMore={() => setMore(true)} />;
  return (
    <>
      <Button m={3} size="sm" onClick={() => setMore(false)}>Back to the simple designer</Button>
      <TemplateCustomizerPage
        docType="lab_report"
        pageTitle="Lab Report Layout Customizer"
        icon={<FaFlask />}
      />
    </>
  );
};

export default LabReportCustomization;
