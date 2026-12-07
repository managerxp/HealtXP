import React from 'react';
import { FaPills } from 'react-icons/fa';
import TemplateCustomizerPage from './TemplateCustomizerPage';

const PrescriptionCustomization = () => {
  return (
    <TemplateCustomizerPage
      docType="prescription"
      pageTitle="Prescription Layout Customizer"
      icon={<FaPills />}
    />
  );
};

export default PrescriptionCustomization;
