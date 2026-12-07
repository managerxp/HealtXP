import React from 'react';
import { FaFlask } from 'react-icons/fa';
import TemplateCustomizerPage from './TemplateCustomizerPage';

const LabReportCustomization = () => {
  return (
    <TemplateCustomizerPage
      docType="lab_report"
      pageTitle="Lab Report Layout Customizer"
      icon={<FaFlask />}
    />
  );
};

export default LabReportCustomization;
