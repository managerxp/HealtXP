import pool from "../../config/database.js";
import fs from "fs";
import path from "path";

// Helper to get dedicated table name by document type
export const getTableName = (docType) => {
  if (docType === "lab_report") return "lab_report_print_templates";
  if (docType === "prescription") return "prescription_print_templates";
  if (docType === "bill_receipt") return "bill_print_templates";
  if (docType === "discharge_summary") return "discharge_summary_print_templates";
  return null;
};

// Helper to build default template data
const buildDefaultTemplate = (docType, hospitalInfo = {}) => {
  const baseHospitalName = hospitalInfo.hospital_name || "City Care Multispeciality Hospital";
  const baseTagline = "Excellence in Healthcare & Compassion";
  const baseAddress = hospitalInfo.address || "123 Healthcare Boulevard, Medical District, City - 560001";
  const baseContact = hospitalInfo.contact_number || "+91 98765 43210 / 080-23456789";
  const baseEmail = hospitalInfo.email || "care@cityhospital.com";
  const baseWebsite = "www.citycarehospital.org";
  const baseLogo = hospitalInfo.logo_url || "";

  const initialLogos = baseLogo
    ? [{ id: "logo-1", name: "Hospital Primary Logo", url: baseLogo, position: "left", width: 80, height: 80 }]
    : [];

  const commonBase = {
    template_name: docType === "lab_report" ? "Lab Report Template" : docType === "prescription" ? "Prescription Template" : "Bill & Receipt Template",
    is_active: true,
    page_size: "A4",
    page_orientation: "portrait",
    margin_top: 10,
    margin_bottom: 10,
    margin_left: 10,
    margin_right: 10,
    font_family: docType === "bill_receipt" ? "'Helvetica Neue', Arial, sans-serif" : "'Times New Roman', serif",
    font_size_base: "12px",
    header_enabled: true,
    header_bg_color: "#ffffff",
    hospital_name: baseHospitalName,
    hospital_tagline: baseTagline,
    hospital_address: baseAddress,
    hospital_contact: baseContact,
    hospital_email: baseEmail,
    hospital_website: baseWebsite,
    hospital_reg_no: "REG-HOSP-2024-9988",
    hospital_gstin: "29AAAAA0000A1Z5",
    header_custom_html: "",
    logos: initialLogos,
    badges: [],
    custom_elements: [],
    watermark_enabled: false,
    watermark_type: "text",
    watermark_text: docType === "bill_receipt" ? "PAID INVOICE" : "HOSPITAL RECORD",
    watermark_image_url: "",
    watermark_opacity: 0.08,
    watermark_size: 56,
    watermark_rotation: -35,
    watermark_color: docType === "lab_report" ? "#1a73e8" : "#000000",
    watermark_alignment: "center",
    patient_card_format_config: {
      layout_style: "bordered_grid", // bordered_grid | card_modern | clean_underline
      bg_color: "#fafafa",
      border_color: "#cbd5e1",
      date_format: "DD-MMM-YYYY",
      show_umr: true,
      show_visit_id: true,
      show_age_gender: true,
      show_patient_name: true,
      show_sample_date: true,
    },
    footer_format_config: {
      layout: "standard_split", // standard_split | centered
      signature_height: 34,
      disclaimer_align: "center",
    },
    footer_enabled: true,
    footer_custom_html: "",
    custom_css: "",
  };

  if (docType === "lab_report") {
    return {
      ...commonBase,
      primary_color: "#1a73e8",
      secondary_color: "#2c3e50",
      table_format_config: {
        border_style: "full_grid", // full_grid | horizontal_lines | subtle_box | striped | minimal
        border_color: "#cbd5e1",
        header_bg: "#f1f5f9",
        header_text_color: "#1e293b",
        density: "compact", // compact | regular | comfortable
        abnormal_style: "badge_pill", // badge_pill | bold_red | highlight_row
        show_unit: true,
        show_ref_range: true,
        show_status: true,
        show_interpretation: true,
      },
      footer_text: "This is a computer generated report. Correlate clinically.",
      terms_and_conditions: "1. The reported results relate strictly to the sample analyzed.\n2. Clinical correlation is recommended for definitive diagnosis.",
      signatures: [
        {
          id: "sig-1",
          title: "Dr. Rajesh K. Varma",
          designation: "Consultant Pathologist",
          signature_url: "",
        },
      ],
    };
  }

  if (docType === "prescription") {
    return {
      ...commonBase,
      primary_color: "#000000",
      secondary_color: "#2c3e50",
      footer_text: "This is a computer-generated document. Please bring this on your next visit.",
      terms_and_conditions: "1. Substitution of prescribed medicines should only be done upon consulting a doctor.\n2. In emergency, please visit the 24x7 Emergency Department.",
      signatures: [
        {
          id: "sig-1",
          title: "Dr. Arvind Ramesh",
          designation: "General Medicine | Reg No: MCI-2018-7744",
          signature_url: "",
        },
      ],
    };
  }

  if (docType === "discharge_summary") {
    return {
      ...commonBase,
      template_name: "Inpatient Discharge Summary Template",
      primary_color: "#1a73e8",
      secondary_color: "#1e293b",
      font_family: "'Helvetica Neue', Arial, sans-serif",
      font_size_base: "11.5px",
      watermark_text: "DISCHARGE SUMMARY",
      watermark_opacity: 0.06,
      table_format_config: {
        border_style: "full_grid", // full_grid | horizontal_lines | subtle_box | striped | minimal
        border_color: "#cbd5e1",
        header_bg: "#f8fafc",
        header_text_color: "#1e293b",
        density: "compact", // compact | regular | comfortable
        show_route: true,
        show_frequency: true,
        show_duration: true,
        show_instructions: true,
      },
      patient_card_format_config: {
        layout_style: "bordered_grid", // bordered_grid | card_modern | clean_underline
        bg_color: "#f8fafc",
        border_color: "#e2e8f0",
        show_umr: true,
        show_visit_id: true,
        show_age_gender: true,
        show_patient_name: true,
        show_admission_date: true,
        show_discharge_date: true,
        show_bed_ward: true,
        show_doctor: true,
        show_los: true,
      },
      discharge_sections_config: {
        show_chief_complaints: true,
        show_hpi: true,
        show_past_history: true,
        show_allergies: true,
        show_hospital_course: true,
        show_procedures: true,
        show_investigations: true,
        show_discharge_vitals: true,
        show_physical_exam: true,
        show_medications_table: true,
        show_diet_advice: true,
        show_wound_care: true,
        show_follow_up: true,
        show_emergency_red_flags: true,
      },
      footer_text: "This is an accredited hospital clinical discharge record. In case of emergency, contact the 24x7 Emergency Casualty Department.",
      terms_and_conditions: "1. Follow the prescribed discharge medication plan carefully.\n2. In case of acute warning symptoms (high fever, severe breathlessness, acute chest pain), report immediately to Emergency Casualty.\n3. Please bring this discharge summary and previous records during OPD follow-up consultations.",
      signatures: [
        {
          id: "sig-nurse",
          title: "Staff Nurse In-Charge",
          designation: "IPD Ward Services | Registered Nurse",
          signature_url: "",
        },
        {
          id: "sig-doctor",
          title: "Attending Consultant Doctor",
          designation: "Consultant Physician | Reg No: MCI-2018-7744",
          signature_url: "",
        },
      ],
    };
  }

  // Bill / Receipt
  return {
    ...commonBase,
    primary_color: "#000000",
    secondary_color: "#2c3e50",
    footer_text: "This is a computer generated invoice and does not require physical signature.",
    terms_and_conditions: "1. Payment once made is non-refundable.\n2. Please retain this invoice for tax/insurance claims.",
    bank_details: {
      bank_name: "State Bank of India",
      account_no: "338829910022",
      ifsc_code: "SBIN0001234",
      branch: "Medical District Branch",
      upi_id: "citycare@sbi",
    },
    signatures: [
      {
        id: "sig-1",
        title: "Authorized Signatory",
        designation: "Accounts Department",
        signature_url: "",
      },
    ],
  };
};

// Ensure default template rows exist across all 3 tables for a hospital
const ensureDefaultTemplates = async (hospitalId) => {
  const hospitalQuery = `
    SELECT hospital_id, hospital_name, address, contact_number, email, logo_url
    FROM hospital_info WHERE hospital_id = $1
  `;
  const hospitalRes = await pool.query(hospitalQuery, [hospitalId]);
  const hospitalInfo = hospitalRes.rows[0] || {};

  const docTypes = ["lab_report", "prescription", "bill_receipt", "discharge_summary"];

  for (const docType of docTypes) {
    const tableName = getTableName(docType);
    const checkQuery = `SELECT template_id FROM ${tableName} WHERE hospital_id = $1`;
    const checkRes = await pool.query(checkQuery, [hospitalId]);

    if (checkRes.rows.length === 0) {
      const def = buildDefaultTemplate(docType, hospitalInfo);

      if (docType === "lab_report") {
        await pool.query(
          `INSERT INTO lab_report_print_templates (
            hospital_id, template_name, is_active, page_size, page_orientation,
            margin_top, margin_bottom, margin_left, margin_right,
            primary_color, secondary_color, font_family, font_size_base,
            header_enabled, header_bg_color, hospital_name, hospital_tagline,
            hospital_address, hospital_contact, hospital_email, hospital_website,
            hospital_reg_no, hospital_gstin, header_custom_html, logos, badges, custom_elements,
            watermark_enabled, watermark_type, watermark_text, watermark_image_url, watermark_opacity,
            watermark_size, watermark_rotation, watermark_color, watermark_alignment,
            table_format_config, patient_card_format_config, footer_format_config,
            footer_enabled, footer_text, footer_custom_html, terms_and_conditions,
            signatures, custom_css
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
            $11, $12, $13, $14, $15, $16, $17, $18, $19, $20,
            $21, $22, $23, $24, $25, $26, $27, $28, $29, $30,
            $31, $32, $33, $34, $35, $36, $37, $38, $39, $40,
            $41, $42, $43, $44, $45
          ) ON CONFLICT (hospital_id) DO NOTHING`,
          [
            hospitalId, def.template_name, def.is_active, def.page_size, def.page_orientation,
            def.margin_top, def.margin_bottom, def.margin_left, def.margin_right,
            def.primary_color, def.secondary_color, def.font_family, def.font_size_base,
            def.header_enabled, def.header_bg_color, def.hospital_name, def.hospital_tagline,
            def.hospital_address, def.hospital_contact, def.hospital_email, def.hospital_website,
            def.hospital_reg_no, def.hospital_gstin, def.header_custom_html || "",
            JSON.stringify(def.logos || []), JSON.stringify(def.badges || []), JSON.stringify(def.custom_elements || []),
            def.watermark_enabled, def.watermark_type, def.watermark_text, def.watermark_image_url || "", def.watermark_opacity,
            def.watermark_size, def.watermark_rotation, def.watermark_color, def.watermark_alignment,
            JSON.stringify(def.table_format_config || {}), JSON.stringify(def.patient_card_format_config || {}), JSON.stringify(def.footer_format_config || {}),
            def.footer_enabled, def.footer_text || "", def.footer_custom_html || "", def.terms_and_conditions || "",
            JSON.stringify(def.signatures || []), def.custom_css || "",
          ]
        );
      } else if (docType === "bill_receipt") {
        await pool.query(
          `INSERT INTO bill_print_templates (
            hospital_id, template_name, is_active, page_size, page_orientation,
            margin_top, margin_bottom, margin_left, margin_right,
            primary_color, secondary_color, font_family, font_size_base,
            header_enabled, header_bg_color, hospital_name, hospital_tagline,
            hospital_address, hospital_contact, hospital_email, hospital_website,
            hospital_reg_no, hospital_gstin, header_custom_html, logos, badges, custom_elements,
            watermark_enabled, watermark_type, watermark_text, watermark_image_url, watermark_opacity,
            watermark_size, watermark_rotation, watermark_color, watermark_alignment,
            patient_card_format_config, footer_format_config,
            footer_enabled, footer_text, footer_custom_html, terms_and_conditions,
            bank_details, signatures, custom_css
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
            $11, $12, $13, $14, $15, $16, $17, $18, $19, $20,
            $21, $22, $23, $24, $25, $26, $27, $28, $29, $30,
            $31, $32, $33, $34, $35, $36, $37, $38, $39, $40,
            $41, $42, $43, $44, $45
          ) ON CONFLICT (hospital_id) DO NOTHING`,
          [
            hospitalId, def.template_name, def.is_active, def.page_size, def.page_orientation,
            def.margin_top, def.margin_bottom, def.margin_left, def.margin_right,
            def.primary_color, def.secondary_color, def.font_family, def.font_size_base,
            def.header_enabled, def.header_bg_color, def.hospital_name, def.hospital_tagline,
            def.hospital_address, def.hospital_contact, def.hospital_email, def.hospital_website,
            def.hospital_reg_no, def.hospital_gstin, def.header_custom_html || "",
            JSON.stringify(def.logos || []), JSON.stringify(def.badges || []), JSON.stringify(def.custom_elements || []),
            def.watermark_enabled, def.watermark_type, def.watermark_text, def.watermark_image_url || "", def.watermark_opacity,
            def.watermark_size, def.watermark_rotation, def.watermark_color, def.watermark_alignment,
            JSON.stringify(def.patient_card_format_config || {}), JSON.stringify(def.footer_format_config || {}),
            def.footer_enabled, def.footer_text || "", def.footer_custom_html || "", def.terms_and_conditions || "",
            JSON.stringify(def.bank_details || {}), JSON.stringify(def.signatures || []), def.custom_css || "",
          ]
        );
      } else if (docType === "discharge_summary") {
        await pool.query(
          `INSERT INTO discharge_summary_print_templates (
            hospital_id, template_name, is_active, page_size, page_orientation,
            margin_top, margin_bottom, margin_left, margin_right,
            primary_color, secondary_color, font_family, font_size_base,
            header_enabled, header_bg_color, hospital_name, hospital_tagline,
            hospital_address, hospital_contact, hospital_email, hospital_website,
            hospital_reg_no, hospital_gstin, header_custom_html, logos, badges, custom_elements,
            watermark_enabled, watermark_type, watermark_text, watermark_image_url, watermark_opacity,
            watermark_size, watermark_rotation, watermark_color, watermark_alignment,
            table_format_config, patient_card_format_config, discharge_sections_config, footer_format_config,
            footer_enabled, footer_text, footer_custom_html, terms_and_conditions,
            signatures, custom_css
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
            $11, $12, $13, $14, $15, $16, $17, $18, $19, $20,
            $21, $22, $23, $24, $25, $26, $27, $28, $29, $30,
            $31, $32, $33, $34, $35, $36, $37, $38, $39, $40,
            $41, $42, $43, $44, $45, $46
          ) ON CONFLICT (hospital_id) DO NOTHING`,
          [
            hospitalId, def.template_name, def.is_active, def.page_size, def.page_orientation,
            def.margin_top, def.margin_bottom, def.margin_left, def.margin_right,
            def.primary_color, def.secondary_color, def.font_family, def.font_size_base,
            def.header_enabled, def.header_bg_color, def.hospital_name, def.hospital_tagline,
            def.hospital_address, def.hospital_contact, def.hospital_email, def.hospital_website,
            def.hospital_reg_no, def.hospital_gstin, def.header_custom_html || "",
            JSON.stringify(def.logos || []), JSON.stringify(def.badges || []), JSON.stringify(def.custom_elements || []),
            def.watermark_enabled, def.watermark_type, def.watermark_text, def.watermark_image_url || "", def.watermark_opacity,
            def.watermark_size, def.watermark_rotation, def.watermark_color, def.watermark_alignment,
            JSON.stringify(def.table_format_config || {}), JSON.stringify(def.patient_card_format_config || {}), JSON.stringify(def.discharge_sections_config || {}), JSON.stringify(def.footer_format_config || {}),
            def.footer_enabled, def.footer_text || "", def.footer_custom_html || "", def.terms_and_conditions || "",
            JSON.stringify(def.signatures || []), def.custom_css || "",
          ]
        );
      } else {
        await pool.query(
          `INSERT INTO prescription_print_templates (
            hospital_id, template_name, is_active, page_size, page_orientation,
            margin_top, margin_bottom, margin_left, margin_right,
            primary_color, secondary_color, font_family, font_size_base,
            header_enabled, header_bg_color, hospital_name, hospital_tagline,
            hospital_address, hospital_contact, hospital_email, hospital_website,
            hospital_reg_no, hospital_gstin, header_custom_html, logos, badges, custom_elements,
            watermark_enabled, watermark_type, watermark_text, watermark_image_url, watermark_opacity,
            watermark_size, watermark_rotation, watermark_color, watermark_alignment,
            patient_card_format_config, footer_format_config,
            footer_enabled, footer_text, footer_custom_html, terms_and_conditions,
            signatures, custom_css
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
            $11, $12, $13, $14, $15, $16, $17, $18, $19, $20,
            $21, $22, $23, $24, $25, $26, $27, $28, $29, $30,
            $31, $32, $33, $34, $35, $36, $37, $38, $39, $40,
            $41, $42, $43, $44
          ) ON CONFLICT (hospital_id) DO NOTHING`,
          [
            hospitalId, def.template_name, def.is_active, def.page_size, def.page_orientation,
            def.margin_top, def.margin_bottom, def.margin_left, def.margin_right,
            def.primary_color, def.secondary_color, def.font_family, def.font_size_base,
            def.header_enabled, def.header_bg_color, def.hospital_name, def.hospital_tagline,
            def.hospital_address, def.hospital_contact, def.hospital_email, def.hospital_website,
            def.hospital_reg_no, def.hospital_gstin, def.header_custom_html || "",
            JSON.stringify(def.logos || []), JSON.stringify(def.badges || []), JSON.stringify(def.custom_elements || []),
            def.watermark_enabled, def.watermark_type, def.watermark_text, def.watermark_image_url || "", def.watermark_opacity,
            def.watermark_size, def.watermark_rotation, def.watermark_color, def.watermark_alignment,
            JSON.stringify(def.patient_card_format_config || {}), JSON.stringify(def.footer_format_config || {}),
            def.footer_enabled, def.footer_text || "", def.footer_custom_html || "", def.terms_and_conditions || "",
            JSON.stringify(def.signatures || []), def.custom_css || "",
          ]
        );
      }
    }
  }
};

// GET all templates for hospital
export const getAllTemplates = async (req, res) => {
  try {
    const hospitalId = req.query.hospital_id || req.user?.hospital_id || 1;
    await ensureDefaultTemplates(hospitalId);

    const [labRes, rxRes, billRes, disRes] = await Promise.all([
      pool.query(`SELECT *, 'lab_report' as document_type FROM lab_report_print_templates WHERE hospital_id = $1`, [hospitalId]),
      pool.query(`SELECT *, 'prescription' as document_type FROM prescription_print_templates WHERE hospital_id = $1`, [hospitalId]),
      pool.query(`SELECT *, 'bill_receipt' as document_type FROM bill_print_templates WHERE hospital_id = $1`, [hospitalId]),
      pool.query(`SELECT *, 'discharge_summary' as document_type FROM discharge_summary_print_templates WHERE hospital_id = $1`, [hospitalId]),
    ]);

    const results = [
      ...(labRes.rows[0] ? [labRes.rows[0]] : []),
      ...(rxRes.rows[0] ? [rxRes.rows[0]] : []),
      ...(billRes.rows[0] ? [billRes.rows[0]] : []),
      ...(disRes.rows[0] ? [disRes.rows[0]] : []),
    ];

    return res.status(200).json({
      success: true,
      data: results,
    });
  } catch (error) {
    console.error("Error in getAllTemplates:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch document print templates",
      error: error.message,
    });
  }
};

// GET single template by docType
export const getTemplateByType = async (req, res) => {
  try {
    const hospitalId = req.query.hospital_id || req.user?.hospital_id || 1;
    const { docType } = req.params;

    const tableName = getTableName(docType);
    if (!tableName) {
      return res.status(400).json({
        success: false,
        message: "Invalid document type. Allowed: lab_report, prescription, bill_receipt",
      });
    }

    await ensureDefaultTemplates(hospitalId);

    const query = `SELECT *, $2::text as document_type FROM ${tableName} WHERE hospital_id = $1`;
    const result = await pool.query(query, [hospitalId, docType]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: `Template for ${docType} not found`,
      });
    }

    return res.status(200).json({
      success: true,
      data: result.rows[0],
    });
  } catch (error) {
    console.error(`Error in getTemplateByType (${req.params.docType}):`, error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch document template",
      error: error.message,
    });
  }
};

// SAVE / UPDATE template
export const saveTemplate = async (req, res) => {
  try {
    const hospitalId = req.body.hospital_id || req.user?.hospital_id || 1;
    const { docType } = req.params;
    const payload = req.body;

    const tableName = getTableName(docType);
    if (!tableName) {
      return res.status(400).json({
        success: false,
        message: "Invalid document type. Allowed: lab_report, prescription, bill_receipt",
      });
    }

    if (docType === "lab_report") {
      const query = `
        INSERT INTO lab_report_print_templates (
          hospital_id, template_name, is_active, page_size, page_orientation,
          margin_top, margin_bottom, margin_left, margin_right,
          primary_color, secondary_color, font_family, font_size_base,
          header_enabled, header_bg_color, hospital_name, hospital_tagline,
          hospital_address, hospital_contact, hospital_email, hospital_website,
          hospital_reg_no, hospital_gstin, header_custom_html, logos, badges, custom_elements,
          watermark_enabled, watermark_type, watermark_text, watermark_image_url, watermark_opacity,
          watermark_size, watermark_rotation, watermark_color, watermark_alignment,
          table_format_config, patient_card_format_config, footer_format_config,
          footer_enabled, footer_text, footer_custom_html, terms_and_conditions,
          signatures, custom_css, updated_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
          $11, $12, $13, $14, $15, $16, $17, $18, $19, $20,
          $21, $22, $23, $24, $25, $26, $27, $28, $29, $30,
          $31, $32, $33, $34, $35, $36, $37, $38, $39, $40,
          $41, $42, $43, $44, $45, CURRENT_TIMESTAMP
        )
        ON CONFLICT (hospital_id) DO UPDATE SET
          template_name = EXCLUDED.template_name,
          is_active = EXCLUDED.is_active,
          page_size = EXCLUDED.page_size,
          page_orientation = EXCLUDED.page_orientation,
          margin_top = EXCLUDED.margin_top,
          margin_bottom = EXCLUDED.margin_bottom,
          margin_left = EXCLUDED.margin_left,
          margin_right = EXCLUDED.margin_right,
          primary_color = EXCLUDED.primary_color,
          secondary_color = EXCLUDED.secondary_color,
          font_family = EXCLUDED.font_family,
          font_size_base = EXCLUDED.font_size_base,
          header_enabled = EXCLUDED.header_enabled,
          header_bg_color = EXCLUDED.header_bg_color,
          hospital_name = EXCLUDED.hospital_name,
          hospital_tagline = EXCLUDED.hospital_tagline,
          hospital_address = EXCLUDED.hospital_address,
          hospital_contact = EXCLUDED.hospital_contact,
          hospital_email = EXCLUDED.hospital_email,
          hospital_website = EXCLUDED.hospital_website,
          hospital_reg_no = EXCLUDED.hospital_reg_no,
          hospital_gstin = EXCLUDED.hospital_gstin,
          header_custom_html = EXCLUDED.header_custom_html,
          logos = EXCLUDED.logos,
          badges = EXCLUDED.badges,
          custom_elements = EXCLUDED.custom_elements,
          watermark_enabled = EXCLUDED.watermark_enabled,
          watermark_type = EXCLUDED.watermark_type,
          watermark_text = EXCLUDED.watermark_text,
          watermark_image_url = EXCLUDED.watermark_image_url,
          watermark_opacity = EXCLUDED.watermark_opacity,
          watermark_size = EXCLUDED.watermark_size,
          watermark_rotation = EXCLUDED.watermark_rotation,
          watermark_color = EXCLUDED.watermark_color,
          watermark_alignment = EXCLUDED.watermark_alignment,
          table_format_config = EXCLUDED.table_format_config,
          patient_card_format_config = EXCLUDED.patient_card_format_config,
          footer_format_config = EXCLUDED.footer_format_config,
          footer_enabled = EXCLUDED.footer_enabled,
          footer_text = EXCLUDED.footer_text,
          footer_custom_html = EXCLUDED.footer_custom_html,
          terms_and_conditions = EXCLUDED.terms_and_conditions,
          signatures = EXCLUDED.signatures,
          custom_css = EXCLUDED.custom_css,
          updated_at = CURRENT_TIMESTAMP
        RETURNING *
      `;

      const values = [
        hospitalId,
        payload.template_name || "Lab Report Template",
        payload.is_active !== undefined ? payload.is_active : true,
        payload.page_size || "A4",
        payload.page_orientation || "portrait",
        payload.margin_top || 10,
        payload.margin_bottom || 10,
        payload.margin_left || 10,
        payload.margin_right || 10,
        payload.primary_color || "#1a73e8",
        payload.secondary_color || "#2c3e50",
        payload.font_family || "'Times New Roman', serif",
        payload.font_size_base || "12px",
        payload.header_enabled !== undefined ? payload.header_enabled : true,
        payload.header_bg_color || "#ffffff",
        payload.hospital_name || "",
        payload.hospital_tagline || "",
        payload.hospital_address || "",
        payload.hospital_contact || "",
        payload.hospital_email || "",
        payload.hospital_website || "",
        payload.hospital_reg_no || "",
        payload.hospital_gstin || "",
        payload.header_custom_html || "",
        JSON.stringify(payload.logos || []),
        JSON.stringify(payload.badges || []),
        JSON.stringify(payload.custom_elements || []),
        payload.watermark_enabled || false,
        payload.watermark_type || "text",
        payload.watermark_text || "HOSPITAL RECORD",
        payload.watermark_image_url || "",
        payload.watermark_opacity !== undefined ? payload.watermark_opacity : 0.08,
        payload.watermark_size || 56,
        payload.watermark_rotation !== undefined ? payload.watermark_rotation : -35,
        payload.watermark_color || "#1a73e8",
        payload.watermark_alignment || "center",
        JSON.stringify(payload.table_format_config || {}),
        JSON.stringify(payload.patient_card_format_config || {}),
        JSON.stringify(payload.footer_format_config || {}),
        payload.footer_enabled !== undefined ? payload.footer_enabled : true,
        payload.footer_text || "",
        payload.footer_custom_html || "",
        payload.terms_and_conditions || "",
        JSON.stringify(payload.signatures || []),
        payload.custom_css || "",
      ];

      const result = await pool.query(query, values);
      return res.status(200).json({
        success: true,
        message: "Lab report template saved successfully",
        data: { ...result.rows[0], document_type: "lab_report" },
      });
    }

    if (docType === "bill_receipt") {
      const query = `
        INSERT INTO bill_print_templates (
          hospital_id, template_name, is_active, page_size, page_orientation,
          margin_top, margin_bottom, margin_left, margin_right,
          primary_color, secondary_color, font_family, font_size_base,
          header_enabled, header_bg_color, hospital_name, hospital_tagline,
          hospital_address, hospital_contact, hospital_email, hospital_website,
          hospital_reg_no, hospital_gstin, header_custom_html, logos, badges, custom_elements,
          watermark_enabled, watermark_type, watermark_text, watermark_image_url, watermark_opacity,
          watermark_size, watermark_rotation, watermark_color, watermark_alignment,
          patient_card_format_config, footer_format_config,
          footer_enabled, footer_text, footer_custom_html, terms_and_conditions,
          bank_details, signatures, custom_css, updated_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
          $11, $12, $13, $14, $15, $16, $17, $18, $19, $20,
          $21, $22, $23, $24, $25, $26, $27, $28, $29, $30,
          $31, $32, $33, $34, $35, $36, $37, $38, $39, $40,
          $41, $42, $43, $44, $45, CURRENT_TIMESTAMP
        )
        ON CONFLICT (hospital_id) DO UPDATE SET
          template_name = EXCLUDED.template_name,
          is_active = EXCLUDED.is_active,
          page_size = EXCLUDED.page_size,
          page_orientation = EXCLUDED.page_orientation,
          margin_top = EXCLUDED.margin_top,
          margin_bottom = EXCLUDED.margin_bottom,
          margin_left = EXCLUDED.margin_left,
          margin_right = EXCLUDED.margin_right,
          primary_color = EXCLUDED.primary_color,
          secondary_color = EXCLUDED.secondary_color,
          font_family = EXCLUDED.font_family,
          font_size_base = EXCLUDED.font_size_base,
          header_enabled = EXCLUDED.header_enabled,
          header_bg_color = EXCLUDED.header_bg_color,
          hospital_name = EXCLUDED.hospital_name,
          hospital_tagline = EXCLUDED.hospital_tagline,
          hospital_address = EXCLUDED.hospital_address,
          hospital_contact = EXCLUDED.hospital_contact,
          hospital_email = EXCLUDED.hospital_email,
          hospital_website = EXCLUDED.hospital_website,
          hospital_reg_no = EXCLUDED.hospital_reg_no,
          hospital_gstin = EXCLUDED.hospital_gstin,
          header_custom_html = EXCLUDED.header_custom_html,
          logos = EXCLUDED.logos,
          badges = EXCLUDED.badges,
          custom_elements = EXCLUDED.custom_elements,
          watermark_enabled = EXCLUDED.watermark_enabled,
          watermark_type = EXCLUDED.watermark_type,
          watermark_text = EXCLUDED.watermark_text,
          watermark_image_url = EXCLUDED.watermark_image_url,
          watermark_opacity = EXCLUDED.watermark_opacity,
          watermark_size = EXCLUDED.watermark_size,
          watermark_rotation = EXCLUDED.watermark_rotation,
          watermark_color = EXCLUDED.watermark_color,
          watermark_alignment = EXCLUDED.watermark_alignment,
          patient_card_format_config = EXCLUDED.patient_card_format_config,
          footer_format_config = EXCLUDED.footer_format_config,
          footer_enabled = EXCLUDED.footer_enabled,
          footer_text = EXCLUDED.footer_text,
          footer_custom_html = EXCLUDED.footer_custom_html,
          terms_and_conditions = EXCLUDED.terms_and_conditions,
          bank_details = EXCLUDED.bank_details,
          signatures = EXCLUDED.signatures,
          custom_css = EXCLUDED.custom_css,
          updated_at = CURRENT_TIMESTAMP
        RETURNING *
      `;

      const values = [
        hospitalId,
        payload.template_name || "Bill and Receipt Template",
        payload.is_active !== undefined ? payload.is_active : true,
        payload.page_size || "A4",
        payload.page_orientation || "portrait",
        payload.margin_top || 10,
        payload.margin_bottom || 10,
        payload.margin_left || 10,
        payload.margin_right || 10,
        payload.primary_color || "#000000",
        payload.secondary_color || "#2c3e50",
        payload.font_family || "'Helvetica Neue', Arial, sans-serif",
        payload.font_size_base || "12px",
        payload.header_enabled !== undefined ? payload.header_enabled : true,
        payload.header_bg_color || "#ffffff",
        payload.hospital_name || "",
        payload.hospital_tagline || "",
        payload.hospital_address || "",
        payload.hospital_contact || "",
        payload.hospital_email || "",
        payload.hospital_website || "",
        payload.hospital_reg_no || "",
        payload.hospital_gstin || "",
        payload.header_custom_html || "",
        JSON.stringify(payload.logos || []),
        JSON.stringify(payload.badges || []),
        JSON.stringify(payload.custom_elements || []),
        payload.watermark_enabled || false,
        payload.watermark_type || "text",
        payload.watermark_text || "PAID INVOICE",
        payload.watermark_image_url || "",
        payload.watermark_opacity !== undefined ? payload.watermark_opacity : 0.08,
        payload.watermark_size || 56,
        payload.watermark_rotation !== undefined ? payload.watermark_rotation : -35,
        payload.watermark_color || "#000000",
        payload.watermark_alignment || "center",
        JSON.stringify(payload.patient_card_format_config || {}),
        JSON.stringify(payload.footer_format_config || {}),
        payload.footer_enabled !== undefined ? payload.footer_enabled : true,
        payload.footer_text || "",
        payload.footer_custom_html || "",
        payload.terms_and_conditions || "",
        JSON.stringify(payload.bank_details || {}),
        JSON.stringify(payload.signatures || []),
        payload.custom_css || "",
      ];

      const result = await pool.query(query, values);
      return res.status(200).json({
        success: true,
        message: "Bill template saved successfully",
        data: { ...result.rows[0], document_type: "bill_receipt" },
      });
    }

    if (docType === "discharge_summary") {
      const query = `
        INSERT INTO discharge_summary_print_templates (
          hospital_id, template_name, is_active, page_size, page_orientation,
          margin_top, margin_bottom, margin_left, margin_right,
          primary_color, secondary_color, font_family, font_size_base,
          header_enabled, header_bg_color, hospital_name, hospital_tagline,
          hospital_address, hospital_contact, hospital_email, hospital_website,
          hospital_reg_no, hospital_gstin, header_custom_html, logos, badges, custom_elements,
          watermark_enabled, watermark_type, watermark_text, watermark_image_url, watermark_opacity,
          watermark_size, watermark_rotation, watermark_color, watermark_alignment,
          table_format_config, patient_card_format_config, discharge_sections_config, footer_format_config,
          footer_enabled, footer_text, footer_custom_html, terms_and_conditions,
          signatures, custom_css, updated_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
          $11, $12, $13, $14, $15, $16, $17, $18, $19, $20,
          $21, $22, $23, $24, $25, $26, $27, $28, $29, $30,
          $31, $32, $33, $34, $35, $36, $37, $38, $39, $40,
          $41, $42, $43, $44, $45, $46, CURRENT_TIMESTAMP
        )
        ON CONFLICT (hospital_id) DO UPDATE SET
          template_name = EXCLUDED.template_name,
          is_active = EXCLUDED.is_active,
          page_size = EXCLUDED.page_size,
          page_orientation = EXCLUDED.page_orientation,
          margin_top = EXCLUDED.margin_top,
          margin_bottom = EXCLUDED.margin_bottom,
          margin_left = EXCLUDED.margin_left,
          margin_right = EXCLUDED.margin_right,
          primary_color = EXCLUDED.primary_color,
          secondary_color = EXCLUDED.secondary_color,
          font_family = EXCLUDED.font_family,
          font_size_base = EXCLUDED.font_size_base,
          header_enabled = EXCLUDED.header_enabled,
          header_bg_color = EXCLUDED.header_bg_color,
          hospital_name = EXCLUDED.hospital_name,
          hospital_tagline = EXCLUDED.hospital_tagline,
          hospital_address = EXCLUDED.hospital_address,
          hospital_contact = EXCLUDED.hospital_contact,
          hospital_email = EXCLUDED.hospital_email,
          hospital_website = EXCLUDED.hospital_website,
          hospital_reg_no = EXCLUDED.hospital_reg_no,
          hospital_gstin = EXCLUDED.hospital_gstin,
          header_custom_html = EXCLUDED.header_custom_html,
          logos = EXCLUDED.logos,
          badges = EXCLUDED.badges,
          custom_elements = EXCLUDED.custom_elements,
          watermark_enabled = EXCLUDED.watermark_enabled,
          watermark_type = EXCLUDED.watermark_type,
          watermark_text = EXCLUDED.watermark_text,
          watermark_image_url = EXCLUDED.watermark_image_url,
          watermark_opacity = EXCLUDED.watermark_opacity,
          watermark_size = EXCLUDED.watermark_size,
          watermark_rotation = EXCLUDED.watermark_rotation,
          watermark_color = EXCLUDED.watermark_color,
          watermark_alignment = EXCLUDED.watermark_alignment,
          table_format_config = EXCLUDED.table_format_config,
          patient_card_format_config = EXCLUDED.patient_card_format_config,
          discharge_sections_config = EXCLUDED.discharge_sections_config,
          footer_format_config = EXCLUDED.footer_format_config,
          footer_enabled = EXCLUDED.footer_enabled,
          footer_text = EXCLUDED.footer_text,
          footer_custom_html = EXCLUDED.footer_custom_html,
          terms_and_conditions = EXCLUDED.terms_and_conditions,
          signatures = EXCLUDED.signatures,
          custom_css = EXCLUDED.custom_css,
          updated_at = CURRENT_TIMESTAMP
        RETURNING *
      `;

      const values = [
        hospitalId,
        payload.template_name || "Discharge Summary Template",
        payload.is_active !== undefined ? payload.is_active : true,
        payload.page_size || "A4",
        payload.page_orientation || "portrait",
        payload.margin_top || 10,
        payload.margin_bottom || 10,
        payload.margin_left || 10,
        payload.margin_right || 10,
        payload.primary_color || "#1a73e8",
        payload.secondary_color || "#1e293b",
        payload.font_family || "'Helvetica Neue', Arial, sans-serif",
        payload.font_size_base || "11.5px",
        payload.header_enabled !== undefined ? payload.header_enabled : true,
        payload.header_bg_color || "#ffffff",
        payload.hospital_name || "",
        payload.hospital_tagline || "",
        payload.hospital_address || "",
        payload.hospital_contact || "",
        payload.hospital_email || "",
        payload.hospital_website || "",
        payload.hospital_reg_no || "",
        payload.hospital_gstin || "",
        payload.header_custom_html || "",
        JSON.stringify(payload.logos || []),
        JSON.stringify(payload.badges || []),
        JSON.stringify(payload.custom_elements || []),
        payload.watermark_enabled || false,
        payload.watermark_type || "text",
        payload.watermark_text || "DISCHARGE SUMMARY",
        payload.watermark_image_url || "",
        payload.watermark_opacity !== undefined ? payload.watermark_opacity : 0.06,
        payload.watermark_size || 52,
        payload.watermark_rotation !== undefined ? payload.watermark_rotation : -35,
        payload.watermark_color || "#1a73e8",
        payload.watermark_alignment || "center",
        JSON.stringify(payload.table_format_config || {}),
        JSON.stringify(payload.patient_card_format_config || {}),
        JSON.stringify(payload.discharge_sections_config || {}),
        JSON.stringify(payload.footer_format_config || {}),
        payload.footer_enabled !== undefined ? payload.footer_enabled : true,
        payload.footer_text || "",
        payload.footer_custom_html || "",
        payload.terms_and_conditions || "",
        JSON.stringify(payload.signatures || []),
        payload.custom_css || "",
      ];

      const result = await pool.query(query, values);
      return res.status(200).json({
        success: true,
        message: "Discharge summary template saved successfully",
        data: { ...result.rows[0], document_type: "discharge_summary" },
      });
    }

    // Prescription
    const query = `
      INSERT INTO prescription_print_templates (
        hospital_id, template_name, is_active, page_size, page_orientation,
        margin_top, margin_bottom, margin_left, margin_right,
        primary_color, secondary_color, font_family, font_size_base,
        header_enabled, header_bg_color, hospital_name, hospital_tagline,
        hospital_address, hospital_contact, hospital_email, hospital_website,
        hospital_reg_no, hospital_gstin, header_custom_html, logos, badges, custom_elements,
        watermark_enabled, watermark_type, watermark_text, watermark_image_url, watermark_opacity,
        watermark_size, watermark_rotation, watermark_color, watermark_alignment,
        patient_card_format_config, footer_format_config,
        footer_enabled, footer_text, footer_custom_html, terms_and_conditions,
        signatures, custom_css, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
        $11, $12, $13, $14, $15, $16, $17, $18, $19, $20,
        $21, $22, $23, $24, $25, $26, $27, $28, $29, $30,
        $31, $32, $33, $34, $35, $36, $37, $38, $39, $40,
        $41, $42, $43, $44, CURRENT_TIMESTAMP
      )
      ON CONFLICT (hospital_id) DO UPDATE SET
        template_name = EXCLUDED.template_name,
        is_active = EXCLUDED.is_active,
        page_size = EXCLUDED.page_size,
        page_orientation = EXCLUDED.page_orientation,
        margin_top = EXCLUDED.margin_top,
        margin_bottom = EXCLUDED.margin_bottom,
        margin_left = EXCLUDED.margin_left,
        margin_right = EXCLUDED.margin_right,
        primary_color = EXCLUDED.primary_color,
        secondary_color = EXCLUDED.secondary_color,
        font_family = EXCLUDED.font_family,
        font_size_base = EXCLUDED.font_size_base,
        header_enabled = EXCLUDED.header_enabled,
        header_bg_color = EXCLUDED.header_bg_color,
        hospital_name = EXCLUDED.hospital_name,
        hospital_tagline = EXCLUDED.hospital_tagline,
        hospital_address = EXCLUDED.hospital_address,
        hospital_contact = EXCLUDED.hospital_contact,
        hospital_email = EXCLUDED.hospital_email,
        hospital_website = EXCLUDED.hospital_website,
        hospital_reg_no = EXCLUDED.hospital_reg_no,
        hospital_gstin = EXCLUDED.hospital_gstin,
        header_custom_html = EXCLUDED.header_custom_html,
        logos = EXCLUDED.logos,
        badges = EXCLUDED.badges,
        custom_elements = EXCLUDED.custom_elements,
        watermark_enabled = EXCLUDED.watermark_enabled,
        watermark_type = EXCLUDED.watermark_type,
        watermark_text = EXCLUDED.watermark_text,
        watermark_image_url = EXCLUDED.watermark_image_url,
        watermark_opacity = EXCLUDED.watermark_opacity,
        watermark_size = EXCLUDED.watermark_size,
        watermark_rotation = EXCLUDED.watermark_rotation,
        watermark_color = EXCLUDED.watermark_color,
        watermark_alignment = EXCLUDED.watermark_alignment,
        patient_card_format_config = EXCLUDED.patient_card_format_config,
        footer_format_config = EXCLUDED.footer_format_config,
        footer_enabled = EXCLUDED.footer_enabled,
        footer_text = EXCLUDED.footer_text,
        footer_custom_html = EXCLUDED.footer_custom_html,
        terms_and_conditions = EXCLUDED.terms_and_conditions,
        signatures = EXCLUDED.signatures,
        custom_css = EXCLUDED.custom_css,
        updated_at = CURRENT_TIMESTAMP
      RETURNING *
    `;

    const values = [
      hospitalId,
      payload.template_name || "Prescription Template",
      payload.is_active !== undefined ? payload.is_active : true,
      payload.page_size || "A4",
      payload.page_orientation || "portrait",
      payload.margin_top || 10,
      payload.margin_bottom || 10,
      payload.margin_left || 10,
      payload.margin_right || 10,
      payload.primary_color || "#000000",
      payload.secondary_color || "#2c3e50",
      payload.font_family || "'Times New Roman', serif",
      payload.font_size_base || "12px",
      payload.header_enabled !== undefined ? payload.header_enabled : true,
      payload.header_bg_color || "#ffffff",
      payload.hospital_name || "",
      payload.hospital_tagline || "",
      payload.hospital_address || "",
      payload.hospital_contact || "",
      payload.hospital_email || "",
      payload.hospital_website || "",
      payload.hospital_reg_no || "",
      payload.hospital_gstin || "",
      payload.header_custom_html || "",
      JSON.stringify(payload.logos || []),
      JSON.stringify(payload.badges || []),
      JSON.stringify(payload.custom_elements || []),
      payload.watermark_enabled || false,
      payload.watermark_type || "text",
      payload.watermark_text || "HOSPITAL RECORD",
      payload.watermark_image_url || "",
      payload.watermark_opacity !== undefined ? payload.watermark_opacity : 0.08,
      payload.watermark_size || 56,
      payload.watermark_rotation !== undefined ? payload.watermark_rotation : -35,
      payload.watermark_color || "#000000",
      payload.watermark_alignment || "center",
      JSON.stringify(payload.patient_card_format_config || {}),
      JSON.stringify(payload.footer_format_config || {}),
      payload.footer_enabled !== undefined ? payload.footer_enabled : true,
      payload.footer_text || "",
      payload.footer_custom_html || "",
      payload.terms_and_conditions || "",
      JSON.stringify(payload.signatures || []),
      payload.custom_css || "",
    ];

    const result = await pool.query(query, values);

    return res.status(200).json({
      success: true,
      message: "Prescription template saved successfully",
      data: { ...result.rows[0], document_type: "prescription" },
    });
  } catch (error) {
    console.error(`Error in saveTemplate (${req.params.docType}):`, error);
    return res.status(500).json({
      success: false,
      message: "Failed to save template",
      error: error.message,
    });
  }
};

// RESET template to clean factory default
export const resetTemplate = async (req, res) => {
  try {
    const hospitalId = req.body.hospital_id || req.user?.hospital_id || 1;
    const { docType } = req.params;

    const tableName = getTableName(docType);
    if (!tableName) {
      return res.status(400).json({
        success: false,
        message: "Invalid document type",
      });
    }

    const hospitalQuery = `
      SELECT hospital_id, hospital_name, address, contact_number, email, logo_url
      FROM hospital_info WHERE hospital_id = $1
    `;
    const hospitalRes = await pool.query(hospitalQuery, [hospitalId]);
    const hospitalInfo = hospitalRes.rows[0] || {};

    const def = buildDefaultTemplate(docType, hospitalInfo);

    if (docType === "lab_report") {
      const query = `
        UPDATE lab_report_print_templates SET
          template_name = $1, is_active = $2, page_size = $3, page_orientation = $4,
          margin_top = $5, margin_bottom = $6, margin_left = $7, margin_right = $8,
          primary_color = $9, secondary_color = $10,
          font_family = $11, font_size_base = $12, header_enabled = $13,
          header_bg_color = $14, hospital_name = $15, hospital_tagline = $16,
          hospital_address = $17, hospital_contact = $18, hospital_email = $19,
          hospital_website = $20, hospital_reg_no = $21, hospital_gstin = $22,
          header_custom_html = $23, logos = $24, badges = $25, custom_elements = $26,
          watermark_enabled = $27, watermark_type = $28, watermark_text = $29,
          watermark_image_url = $30, watermark_opacity = $31, watermark_size = $32,
          watermark_rotation = $33, watermark_color = $34, watermark_alignment = $35,
          table_format_config = $36, patient_card_format_config = $37, footer_format_config = $38,
          footer_enabled = $39, footer_text = $40, footer_custom_html = $41,
          terms_and_conditions = $42, signatures = $43,
          custom_css = $44, updated_at = CURRENT_TIMESTAMP
        WHERE hospital_id = $45
        RETURNING *
      `;

      const values = [
        def.template_name, def.is_active, def.page_size, def.page_orientation,
        def.margin_top, def.margin_bottom, def.margin_left, def.margin_right,
        def.primary_color, def.secondary_color,
        def.font_family, def.font_size_base, def.header_enabled,
        def.header_bg_color, def.hospital_name, def.hospital_tagline,
        def.hospital_address, def.hospital_contact, def.hospital_email,
        def.hospital_website, def.hospital_reg_no, def.hospital_gstin,
        def.header_custom_html || "",
        JSON.stringify(def.logos || []), JSON.stringify(def.badges || []), JSON.stringify(def.custom_elements || []),
        def.watermark_enabled, def.watermark_type, def.watermark_text,
        def.watermark_image_url || "", def.watermark_opacity, def.watermark_size,
        def.watermark_rotation, def.watermark_color, def.watermark_alignment,
        JSON.stringify(def.table_format_config || {}), JSON.stringify(def.patient_card_format_config || {}), JSON.stringify(def.footer_format_config || {}),
        def.footer_enabled, def.footer_text || "", def.footer_custom_html || "",
        def.terms_and_conditions || "",
        JSON.stringify(def.signatures || []),
        def.custom_css || "",
        hospitalId,
      ];

      const result = await pool.query(query, values);
      return res.status(200).json({
        success: true,
        message: "Lab report template reset to default successfully",
        data: { ...result.rows[0], document_type: "lab_report" },
      });
    }

    if (docType === "bill_receipt") {
      const query = `
        UPDATE bill_print_templates SET
          template_name = $1, is_active = $2, page_size = $3, page_orientation = $4,
          margin_top = $5, margin_bottom = $6, margin_left = $7, margin_right = $8,
          primary_color = $9, secondary_color = $10,
          font_family = $11, font_size_base = $12, header_enabled = $13,
          header_bg_color = $14, hospital_name = $15, hospital_tagline = $16,
          hospital_address = $17, hospital_contact = $18, hospital_email = $19,
          hospital_website = $20, hospital_reg_no = $21, hospital_gstin = $22,
          header_custom_html = $23, logos = $24, badges = $25, custom_elements = $26,
          watermark_enabled = $27, watermark_type = $28, watermark_text = $29,
          watermark_image_url = $30, watermark_opacity = $31, watermark_size = $32,
          watermark_rotation = $33, watermark_color = $34, watermark_alignment = $35,
          patient_card_format_config = $36, footer_format_config = $37,
          footer_enabled = $38, footer_text = $39, footer_custom_html = $40,
          terms_and_conditions = $41, bank_details = $42, signatures = $43,
          custom_css = $44, updated_at = CURRENT_TIMESTAMP
        WHERE hospital_id = $45
        RETURNING *
      `;

      const values = [
        def.template_name, def.is_active, def.page_size, def.page_orientation,
        def.margin_top, def.margin_bottom, def.margin_left, def.margin_right,
        def.primary_color, def.secondary_color,
        def.font_family, def.font_size_base, def.header_enabled,
        def.header_bg_color, def.hospital_name, def.hospital_tagline,
        def.hospital_address, def.hospital_contact, def.hospital_email,
        def.hospital_website, def.hospital_reg_no, def.hospital_gstin,
        def.header_custom_html || "",
        JSON.stringify(def.logos || []), JSON.stringify(def.badges || []), JSON.stringify(def.custom_elements || []),
        def.watermark_enabled, def.watermark_type, def.watermark_text,
        def.watermark_image_url || "", def.watermark_opacity, def.watermark_size,
        def.watermark_rotation, def.watermark_color, def.watermark_alignment,
        JSON.stringify(def.patient_card_format_config || {}), JSON.stringify(def.footer_format_config || {}),
        def.footer_enabled, def.footer_text || "", def.footer_custom_html || "",
        def.terms_and_conditions || "",
        JSON.stringify(def.bank_details || {}), JSON.stringify(def.signatures || []),
        def.custom_css || "",
        hospitalId,
      ];

      const result = await pool.query(query, values);
      return res.status(200).json({
        success: true,
        message: "Bill template reset to default successfully",
        data: { ...result.rows[0], document_type: "bill_receipt" },
      });
    }

    if (docType === "discharge_summary") {
      const query = `
        UPDATE discharge_summary_print_templates SET
          template_name = $1, is_active = $2, page_size = $3, page_orientation = $4,
          margin_top = $5, margin_bottom = $6, margin_left = $7, margin_right = $8,
          primary_color = $9, secondary_color = $10,
          font_family = $11, font_size_base = $12, header_enabled = $13,
          header_bg_color = $14, hospital_name = $15, hospital_tagline = $16,
          hospital_address = $17, hospital_contact = $18, hospital_email = $19,
          hospital_website = $20, hospital_reg_no = $21, hospital_gstin = $22,
          header_custom_html = $23, logos = $24, badges = $25, custom_elements = $26,
          watermark_enabled = $27, watermark_type = $28, watermark_text = $29,
          watermark_image_url = $30, watermark_opacity = $31, watermark_size = $32,
          watermark_rotation = $33, watermark_color = $34, watermark_alignment = $35,
          table_format_config = $36, patient_card_format_config = $37, discharge_sections_config = $38, footer_format_config = $39,
          footer_enabled = $40, footer_text = $41, footer_custom_html = $42,
          terms_and_conditions = $43, signatures = $44,
          custom_css = $45, updated_at = CURRENT_TIMESTAMP
        WHERE hospital_id = $46
        RETURNING *
      `;

      const values = [
        def.template_name, def.is_active, def.page_size, def.page_orientation,
        def.margin_top, def.margin_bottom, def.margin_left, def.margin_right,
        def.primary_color, def.secondary_color,
        def.font_family, def.font_size_base, def.header_enabled,
        def.header_bg_color, def.hospital_name, def.hospital_tagline,
        def.hospital_address, def.hospital_contact, def.hospital_email,
        def.hospital_website, def.hospital_reg_no, def.hospital_gstin,
        def.header_custom_html || "",
        JSON.stringify(def.logos || []), JSON.stringify(def.badges || []), JSON.stringify(def.custom_elements || []),
        def.watermark_enabled, def.watermark_type, def.watermark_text,
        def.watermark_image_url || "", def.watermark_opacity, def.watermark_size,
        def.watermark_rotation, def.watermark_color, def.watermark_alignment,
        JSON.stringify(def.table_format_config || {}), JSON.stringify(def.patient_card_format_config || {}), JSON.stringify(def.discharge_sections_config || {}), JSON.stringify(def.footer_format_config || {}),
        def.footer_enabled, def.footer_text || "", def.footer_custom_html || "",
        def.terms_and_conditions || "",
        JSON.stringify(def.signatures || []),
        def.custom_css || "",
        hospitalId,
      ];

      const result = await pool.query(query, values);
      return res.status(200).json({
        success: true,
        message: "Discharge summary template reset to default successfully",
        data: { ...result.rows[0], document_type: "discharge_summary" },
      });
    }

    const query = `
      UPDATE prescription_print_templates SET
        template_name = $1, is_active = $2, page_size = $3, page_orientation = $4,
        margin_top = $5, margin_bottom = $6, margin_left = $7, margin_right = $8,
        primary_color = $9, secondary_color = $10,
        font_family = $11, font_size_base = $12, header_enabled = $13,
        header_bg_color = $14, hospital_name = $15, hospital_tagline = $16,
        hospital_address = $17, hospital_contact = $18, hospital_email = $19,
        hospital_website = $20, hospital_reg_no = $21, hospital_gstin = $22,
        header_custom_html = $23, logos = $24, badges = $25, custom_elements = $26,
        watermark_enabled = $27, watermark_type = $28, watermark_text = $29,
        watermark_image_url = $30, watermark_opacity = $31, watermark_size = $32,
        watermark_rotation = $33, watermark_color = $34, watermark_alignment = $35,
        patient_card_format_config = $36, footer_format_config = $37,
        footer_enabled = $38, footer_text = $39, footer_custom_html = $40,
        terms_and_conditions = $41, signatures = $42,
        custom_css = $43, updated_at = CURRENT_TIMESTAMP
      WHERE hospital_id = $44
      RETURNING *
    `;

    const values = [
      def.template_name, def.is_active, def.page_size, def.page_orientation,
      def.margin_top, def.margin_bottom, def.margin_left, def.margin_right,
      def.primary_color, def.secondary_color,
      def.font_family, def.font_size_base, def.header_enabled,
      def.header_bg_color, def.hospital_name, def.hospital_tagline,
      def.hospital_address, def.hospital_contact, def.hospital_email,
      def.hospital_website, def.hospital_reg_no, def.hospital_gstin,
      def.header_custom_html || "",
      JSON.stringify(def.logos || []), JSON.stringify(def.badges || []), JSON.stringify(def.custom_elements || []),
      def.watermark_enabled, def.watermark_type, def.watermark_text,
      def.watermark_image_url || "", def.watermark_opacity, def.watermark_size,
      def.watermark_rotation, def.watermark_color, def.watermark_alignment,
      JSON.stringify(def.patient_card_format_config || {}), JSON.stringify(def.footer_format_config || {}),
      def.footer_enabled, def.footer_text || "", def.footer_custom_html || "",
      def.terms_and_conditions || "",
      JSON.stringify(def.signatures || []),
      def.custom_css || "",
      hospitalId,
    ];

    const result = await pool.query(query, values);

    return res.status(200).json({
      success: true,
      message: "Prescription template reset to default successfully",
      data: { ...result.rows[0], document_type: "prescription" },
    });
  } catch (error) {
    console.error("Error in resetTemplate:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to reset template",
      error: error.message,
    });
  }
};

// UPLOAD Asset
export const uploadAsset = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "No file uploaded",
      });
    }

    const relativeUrl = `/uploads/customization/${req.file.filename}`;

    return res.status(200).json({
      success: true,
      message: "Asset uploaded successfully",
      url: relativeUrl,
      filename: req.file.filename,
    });
  } catch (error) {
    console.error("Error in uploadAsset:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to upload asset",
      error: error.message,
    });
  }
};

// Realistic Dynamic Preview Datasets
export const getSamplePreviewData = async (req, res) => {
  const { docType } = req.params;

  if (docType === "lab_report") {
    return res.status(200).json({
      success: true,
      data: {
        report_id: "10482",
        order_id: "ORD-9421",
        sample_id: "SMP-10482",
        reported_time: "03-Sep-2026 10:45 AM",
        test_name: "Complete Blood Count (CBC) & Lipid Profile",
        patient: {
          patient_name: "Vikash Sharma",
          umr_no: "UMR-882910",
          visit_id: "OPD-2026-4412",
          age: "34",
          gender: "Male",
          ref_by: "Dr. Arvind Ramesh",
        },
        parameters: [
          { name: "Hemoglobin (Hb)", result: "13.8", unit: "g/dL", ref_range: "13.0 - 17.0", status: "normal" },
          { name: "Total WBC Count", result: "11,400", unit: "cells/mcL", ref_range: "4,000 - 10,000", status: "abnormal" },
          { name: "Platelet Count", result: "2.45", unit: "lakh/mcL", ref_range: "1.50 - 4.50", status: "normal" },
          { name: "Serum Total Cholesterol", result: "228", unit: "mg/dL", ref_range: "125 - 200", status: "abnormal" },
          { name: "Serum Triglycerides", result: "162", unit: "mg/dL", ref_range: "50 - 150", status: "abnormal" },
          { name: "HDL Cholesterol", result: "42", unit: "mg/dL", ref_range: "40 - 60", status: "normal" },
          { name: "LDL Cholesterol", result: "148", unit: "mg/dL", ref_range: "< 100", status: "abnormal" },
        ],
        clinical_interpretation: "Laboratory test findings reveal mild leukocytosis and elevated lipid parameters. Clinical correlation and lifestyle dietary moderation advised.",
        verified_by: "Dr. Rajesh K. Varma",
        verified_by_designation: "Consultant Pathologist & Lab Director",
      },
    });
  }

  if (docType === "prescription") {
    return res.status(200).json({
      success: true,
      data: {
        prescription_id: "RX-2026-7819",
        prescription_date: "03-Sep-2026",
        visit_id: "OPD-2026-4412",
        patient: {
          patient_name: "Vikash Sharma",
          umr_no: "UMR-882910",
          age: "34",
          gender: "Male",
          blood_group: "O+",
        },
        doctor: {
          name: "Arvind Ramesh",
          department: "General Medicine",
          reg_no: "Reg No: MCI-2018-7744",
        },
        chief_complaints: "Fever and mild dry cough for 3 days.",
        diagnosis: "Acute Viral Upper Respiratory Infection",
        vitals: {
          blood_pressure: "124/82",
          pulse_rate: "76 bpm",
          sp_o2: "99%",
          temperature: "98.4°F",
          weight: "72 kg",
        },
        medicines: [
          { name: "Tab. Paracetamol 650mg", dosage: "650mg", schedule: "1-0-1", duration: "5 Days", instructions: "After food" },
          { name: "Tab. Levocetirizine 5mg", dosage: "5mg", schedule: "0-0-1", duration: "5 Days", instructions: "At bedtime" },
          { name: "Syp. Dextromethorphan (100ml)", dosage: "10ml", schedule: "1-1-1", duration: "5 Days", instructions: "After food" },
        ],
        investigations: [
          { test_name: "Complete Blood Count (CBC)", department: "Hematology / Pathology", instructions: "Fasting not required" },
          { test_name: "Serum Creatinine & Electrolytes", department: "Clinical Biochemistry", instructions: "Morning fasting sample" },
          { test_name: "Chest X-Ray (PA View)", department: "Radiology & Imaging", instructions: "Take with deep inspiration" },
        ],
        diet_advice: "Warm fluids, adequate hydration, soft balanced diet.",
        general_advice: "Take adequate rest. Steam inhalation twice daily.",
        next_visit: "10-Sep-2026 or SOS if symptoms persist",
      },
    });
  }

  if (docType === "discharge_summary") {
    return res.status(200).json({
      success: true,
      data: {
        summary_id: 108,
        admission_id: 204,
        admission_number: "ADM-2026-0812",
        admission_time: "18-Nov-2026 09:30 AM",
        discharge_date: "23-Nov-2026",
        discharge_time: "02:30 PM",
        discharge_type: "Normal",
        condition_at_discharge: "Stable & Ambulatory",
        length_of_stay_days: 5,
        length_of_stay_hours: 5,
        patient: {
          patient_name: "Vikash Sharma",
          umr_no: "UMR-882910",
          admission_number: "ADM-2026-0812",
          age: "34",
          gender: "Male",
          blood_group: "O+",
          bed_number: "204",
          bed_type: "Semi-Private Deluxe",
          ward_name: "Medical Inpatient Ward",
          phone_number: "+91 98765 43210",
          doctor_name: "Dr. Arvind Ramesh (MD, General Medicine)",
        },
        doctor: {
          name: "Arvind Ramesh",
          department: "Internal Medicine & Critical Care",
          reg_no: "MCI-2018-7744",
        },
        final_diagnosis_text: "Acute Community-Acquired Lobar Pneumonia (Resolved)",
        icd_code: "J18.9",
        secondary_diagnosis: "Type 2 Diabetes Mellitus (Under Good Glycemic Control), Essential Hypertension",
        chief_complaints: "High grade fever with chills x 4 days, productive cough with purulent sputum x 3 days, acute shortness of breath on exertion.",
        history_of_present_illness: "Patient was in usual state of health until 4 days prior to admission when he developed acute febrile illness accompanied by pleuritic right-sided chest discomfort and productive cough. Evaluated in ER with SpO2 91% on room air, subsequently admitted to IPD ward for parenteral antibiotics and respiratory support.",
        past_medical_surgical_history: "Known Type 2 Diabetes Mellitus x 6 years on oral hypoglycemics. Essential Hypertension x 4 years. No past surgeries.",
        allergies: "No Known Drug Allergies (NKDA)",
        discharge_vitals: {
          blood_pressure: "120/80 mmHg",
          pulse_rate: "74 bpm",
          temperature: "98.4 °F",
          spo2: "99% on room air",
          respiratory_rate: "16 /min",
          blood_glucose: "116 mg/dL",
          weight: "68 kg",
        },
        physical_examination: "Alert, conscious, oriented to time, place, and person. No pallor, icterus, cyanosis, or pedal edema. Chest: Bilateral vesicular breath sounds, coarse crepitations in right lower zone markedly resolved. CVS: S1, S2 heard regular, no murmurs. Abdomen: Soft, non-tender, bowel sounds active.",
        treatment_summary: "Patient received intravenous Ceftriaxone 1g BID, Clarithromycin 500mg BID, supplemental oxygen via nasal prongs, and nebulization with Duolin & Budecort. Supportive hydration and antipyretics administered. Serial vitals and inflammatory markers monitored. Patient showed prompt defervescence within 48 hours with steady symptomatic improvement and normalized chest auscultation.",
        procedures_done: "Pleural Ultrasound (No effusion detected), High Flow Oxygen Therapy, Serial Peak Flow Monitoring.",
        lab_investigations_summary: "Hb: 13.6 g/dL, TLC: 7,800/mcL (down from 14,200), Platelets: 2.45 Lakhs. Serum Creatinine: 0.9 mg/dL. CRP: 4.2 mg/L (normalized). Blood & Sputum Cultures: Sterile after 48 hours. Serial Chest X-Ray: Clearance of right basal consolidation.",
        medications_prescribed: [
          { medicine_name: "Tab Augmentin 625mg", dosage: "1 Tablet", route: "Oral", frequency: "1-0-1", duration: "5 days", instructions: "After food" },
          { medicine_name: "Tab Pantoprazole 40mg", dosage: "1 Tablet", route: "Oral", frequency: "1-0-0", duration: "7 days", instructions: "Before breakfast" },
          { medicine_name: "Tab Paracetamol 650mg", dosage: "1 Tablet", route: "Oral", frequency: "SOS", duration: "3 days", instructions: "Only if body ache or temp > 100°F" },
          { medicine_name: "Tab Metformin 500mg", dosage: "1 Tablet", route: "Oral", frequency: "1-0-1", duration: "Continue regular", instructions: "After meals" },
          { medicine_name: "Syp Ascoril D (100ml)", dosage: "10ml", route: "Oral", frequency: "1-1-1", duration: "5 days", instructions: "After food" },
        ],
        diet_advice: "High-protein balanced home diet. Drink 2 to 2.5 liters of warm fluids daily. Low sugar diabetic diet.",
        wound_care_instructions: "Not applicable. Keep IV cannula site clean and dry.",
        follow_up_date: "30-Nov-2026",
        follow_up_instructions: "Review in Pulmonology OPD with Dr. Arvind Ramesh on Monday, 30-Nov-2026 at 10:30 AM with fresh CBC report.",
        emergency_warning_signs: "Report immediately to 24x7 Emergency Casualty if experiencing high fever (>101°F), recurrence of acute breathlessness, chest pain, haemoptysis, or sudden dizziness.",
        signatures: [
          {
            id: "sig-nurse",
            title: "Staff Nurse In-Charge",
            designation: "IPD Ward Services | Registered Nurse",
            signature_url: "",
          },
          {
            id: "sig-doctor",
            title: "Dr. Arvind Ramesh",
            designation: "Consultant Physician | Reg No: MCI-2018-7744",
            signature_url: "",
          },
        ],
      },
    });
  }

  // Bill / Receipt
  return res.status(200).json({
    success: true,
    data: {
      invoice_number: "INV-2026-004812",
      invoice_date: "03-Sep-2026",
      visit_id: "OPD-2026-4412",
      payment_status: "PAID",
      payment_mode: "Cash / UPI",
      patient: {
        patient_name: "Vikash Sharma",
        umr_no: "UMR-882910",
        visit_id: "OPD-2026-4412",
      },
      items: [
        { description: "General Physician Consultation Fee", qty: 1, rate: 600.0, net_amount: 600.0 },
        { description: "Complete Blood Count (CBC) Profile", qty: 1, rate: 450.0, net_amount: 450.0 },
        { description: "Serum Lipid Profile Test", qty: 1, rate: 850.0, net_amount: 850.0 },
        { description: "Pharmacy Medication Pack", qty: 1, rate: 980.0, net_amount: 980.0 },
      ],
      subtotal: 2880.0,
      total_discount: 0.0,
      grand_total: 2880.0,
      amount_in_words: "Two Thousand Eight Hundred Eighty Rupees Only",
    },
  });
};
