import React from 'react';
import { FaReceipt } from 'react-icons/fa';
import TemplateCustomizerPage from './TemplateCustomizerPage';
import ReceiptPrinterSettings from './ReceiptPrinterSettings';

const BillReceiptCustomization = () => {
  return (
    <>
    <ReceiptPrinterSettings />
    <TemplateCustomizerPage
      docType="bill_receipt"
      pageTitle="Bill & Tax Invoice Layout Customizer"
      icon={<FaReceipt />}
    />
    </>
  );
};

export default BillReceiptCustomization;
