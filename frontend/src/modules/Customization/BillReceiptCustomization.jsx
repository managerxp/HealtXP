import React from 'react';
import { FaReceipt } from 'react-icons/fa';
import TemplateCustomizerPage from './TemplateCustomizerPage';

const BillReceiptCustomization = () => {
  return (
    <TemplateCustomizerPage
      docType="bill_receipt"
      pageTitle="Bill & Tax Invoice Layout Customizer"
      icon={<FaReceipt />}
    />
  );
};

export default BillReceiptCustomization;
