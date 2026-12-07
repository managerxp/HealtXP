import React from 'react';
import { FaFileMedical } from 'react-icons/fa';
import TemplateCustomizerPage from './TemplateCustomizerPage';

const DischargeSummaryCustomization = () => {
  return (
    <TemplateCustomizerPage
      docType="discharge_summary"
      pageTitle="Inpatient Discharge Summary Layout Customizer"
      icon={<FaFileMedical />}
    />
  );
};

export default DischargeSummaryCustomization;
