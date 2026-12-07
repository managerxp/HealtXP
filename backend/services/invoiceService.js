import PDFDocument from "pdfkit";
import fs from "fs";
import path from "path";

export const generateAppointmentInvoice = async (invoiceData) => {
    return new Promise((resolve, reject) => {
        try {

            // ---------------------------------------------------
            // Create invoices directory if not exists
            // ---------------------------------------------------
            const invoicesDir = path.join("uploads", "appointment_invoices");

            if (!fs.existsSync(invoicesDir)) {
                fs.mkdirSync(invoicesDir, { recursive: true });
            }

            // ---------------------------------------------------
            // PDF file name
            // ---------------------------------------------------
            const fileName = `${invoiceData.invoiceNumber}.pdf`;

            const filePath = path.join(invoicesDir, fileName);

            // ---------------------------------------------------
            // Create PDF document
            // ---------------------------------------------------
            const doc = new PDFDocument({
                margin: 50,
            });
            doc.info.Title =
                `Invoice ${invoiceData.invoiceNumber}`;
                
            doc.info.Producer =
                "VGHIMS Hospitals";

            doc.info.CreationDate =
                new Date();

            const stream = fs.createWriteStream(filePath);

            doc.pipe(stream);

            // ---------------------------------------------------
            // Hospital Header
            // ---------------------------------------------------
            doc
                .fontSize(24)
                .text("HOSPITAL INVOICE", {
                    align: "center",
                });

            doc.moveDown();

            // ---------------------------------------------------
            // Invoice Information
            // ---------------------------------------------------
            doc.fontSize(12);

            doc.text(`Invoice Number : ${invoiceData.invoiceNumber}`);
            doc.text(`Booking Number : ${invoiceData.bookingNumber}`);
            doc.text(`Invoice Date   : ${invoiceData.invoiceDate}`);

            doc.moveDown();

            // ---------------------------------------------------
            // Patient Information
            // ---------------------------------------------------
            doc
                .fontSize(16)
                .text("Patient Details");

            doc.moveDown(0.5);

            doc.fontSize(12);

            doc.text(`Patient Name : ${invoiceData.patientName}`);
            doc.text(`Doctor Name  : ${invoiceData.doctorName}`);
            doc.text(`Department   : ${invoiceData.department}`);
            doc.text(`Appointment Date : ${invoiceData.appointmentDate}`);
            doc.text(`Appointment Time : ${invoiceData.appointmentTime}`);

            doc.moveDown();

            // ---------------------------------------------------
            // Billing Section
            // ---------------------------------------------------
            doc
                .fontSize(16)
                .text("Billing Details");

            doc.moveDown(0.5);

            doc.fontSize(12);

            doc.text(
                `Consultation Fee : ₹${invoiceData.consultationFee}`
            );

            doc.text(
                `GST Amount       : ₹${invoiceData.gstAmount}`
            );

            doc.text(
                `Total Amount     : ₹${invoiceData.totalAmount}`
            );

            doc.moveDown();

            doc.text(
                `Payment Mode     : ${invoiceData.paymentMode}`
            );

            doc.text(
                `Payment Status   : ${invoiceData.paymentStatus}`
            );

            doc.moveDown(3);

            // ---------------------------------------------------
            // Footer
            // ---------------------------------------------------
            doc
                .fontSize(14)
                .text("Thank You For Visiting", {
                    align: "center",
                });

            doc.moveDown();

            doc
                .fontSize(10)
                .text(
                    "This is a system generated invoice.",
                    {
                        align: "center",
                    }
                );

            // ---------------------------------------------------
            // Finish PDF
            // ---------------------------------------------------
            doc.end();

            stream.on("finish", () => {
                resolve({
                    fileName,
                    filePath,
                });
            });

        } catch (error) {
            reject(error);
        }
    });
};