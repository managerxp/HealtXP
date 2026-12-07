import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import {
  createGRN,
  getGRNs,
  getGRNById,
  getNextGRNNumber,
  getVariantSpecifications,
  getStockInventory,
  getAssetCodeSettings,
  updateAssetCodeSettings,
} from '../../../controllers/InventoryAndAssets/StoreManagement/grn.Controller.js';

const grnRouter = express.Router();

// ── Invoice Upload Multer Configuration ──
const invoiceUploadDir = path.join(process.cwd(), 'uploads', 'invoices');
if (!fs.existsSync(invoiceUploadDir)) {
  fs.mkdirSync(invoiceUploadDir, { recursive: true });
}

const invoiceStorage = multer.diskStorage({
  destination: function (_req, _file, cb) {
    if (!fs.existsSync(invoiceUploadDir)) {
      fs.mkdirSync(invoiceUploadDir, { recursive: true });
    }
    cb(null, invoiceUploadDir);
  },
  filename: function (_req, file, cb) {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, `invoice-${unique}${ext}`);
  },
});

const uploadInvoice = multer({
  storage: invoiceStorage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB max
  fileFilter: (_req, file, cb) => {
    const allowed = ['.pdf', '.png', '.jpg', '.jpeg', '.webp'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext) || file.mimetype.startsWith('image/') || file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF and image files (PNG, JPG, JPEG, WEBP) are allowed'));
    }
  },
});

// Dedicated invoice upload endpoint
grnRouter.post('/upload-invoice', uploadInvoice.single('invoice_file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, message: 'No invoice file uploaded' });
  }
  const fileUrl = `/uploads/invoices/${req.file.filename}`;
  return res.status(200).json({
    success: true,
    message: 'Invoice uploaded successfully',
    file_path: fileUrl,
    file_name: req.file.originalname,
    file_size: req.file.size,
  });
});

grnRouter.post('/', uploadInvoice.single('invoice_file'), createGRN);
grnRouter.get('/', getGRNs);
grnRouter.get('/next-number', getNextGRNNumber);
grnRouter.get('/asset-code-settings', getAssetCodeSettings);
grnRouter.put('/asset-code-settings', updateAssetCodeSettings);
grnRouter.get('/variant-specs/:varientId', getVariantSpecifications);
grnRouter.get('/stock', getStockInventory);
grnRouter.get('/:id', getGRNById);

export default grnRouter;
