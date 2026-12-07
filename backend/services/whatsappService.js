import axios from 'axios';

export const sendWhatsAppTemplate = async ({ to, namespace, element_name, language, parameters }) => {
    const payload = {
        messages: {
            authentication: {
                producttoken: process.env.WHATSAPP_PRODUCT_TOKEN,
            },
            msg: [
                {
                    from: process.env.WHATSAPP_FROM_NUMBER,
                    to: [{ number: to }],
                    allowedChannels: ["WhatsApp"],
                    body: {
                        type: "auto",
                        content: "Your appointment has been booked successfully! Here are the details: {{1}}",
                    },
                    richContent: {
                        conversation: [
                            {
                                template: {
                                    whatsapp: {
                                        namespace,
                                        element_name,
                                        language: {
                                            policy: language.policy,
                                            code: language.code,
                                        },
                                        components: [
                                            {
                                                type: "body",
                                                parameters,
                                            },
                                        ],
                                    },
                                },
                            },
                        ],
                    },
                },
            ],
        },
    };

    const response = await axios.post(process.env.WHATSAPP_API_URL, payload, {
        headers: { "Content-Type": "application/json" },
    });

    return response.data;
};


export const sendAppointmentInvoiceTemplate = async ({
    to,
    invoiceUrl,
    invoiceNumber,
    patientName,
    bookingNumber,
}) => {
    console.log("Sending WhatsApp Invoice Template with data:", {
        to,
        invoiceUrl,
        invoiceNumber,
        patientName,
        bookingNumber,
    });
    const payload = {
        messages: {
            authentication: {
                producttoken:
                    process.env.WHATSAPP_PRODUCT_TOKEN,
            },

            msg: [
                {
                    from:
                        process.env.WHATSAPP_FROM_NUMBER,

                    to: [
                        {
                            number: to,
                        },
                    ],

                    allowedChannels: ["WhatsApp"],

                    body: {
                        type: "auto",
                        content:
                            "Appointment Invoice",
                    },

                    richContent: {
                        conversation: [
                            {
                                template: {
                                    whatsapp: {

                                        namespace:
                                            "6229e00f_b19c_46a7_ae0d_db6b43fca2e6",

                                        element_name:
                                            "appointment_invoice",

                                        language: {
                                            policy:
                                                "deterministic",

                                            code:
                                                "en_GB",
                                        },

                                        components: [

                                            // ---------------------------------
                                            // PDF HEADER
                                            // ---------------------------------
                                            {
                                                type: "header",

                                                parameters: [
                                                    {
                                                        type: "document",

                                                        media: {
                                                            mediaUri: invoiceUrl,

                                                            mimeType:
                                                                "application/pdf",

                                                            fileName:
                                                                `${invoiceNumber}.pdf`,
                                                        },
                                                    },
                                                ],
                                            },

                                            // ---------------------------------
                                            // BODY VARIABLES
                                            // ---------------------------------
                                            {
                                                type: "body",

                                                parameters: [
                                                    {
                                                        type:
                                                            "text",

                                                        text:
                                                            patientName,
                                                    },

                                                    {
                                                        type:
                                                            "text",

                                                        text:
                                                            bookingNumber,
                                                    },
                                                ],
                                            },
                                        ],
                                    },
                                },
                            },
                        ],
                    },
                },
            ],
        },
    };

    const response = await axios.post(
        process.env.WHATSAPP_API_URL,
        payload,
        {
            headers: {
                "Content-Type":
                    "application/json",
            },
        }
    );

    return response.data;
};

export const sendAppointmentRescheduledTemplate = async ({
    to,
    patientName,
    doctorName,
    appointmentDate,
    startTime,
    endTime,
    department,
    bookingNumber,
}) => {
    console.log("Sending WhatsApp Reschedule Template with data:", {
        to,
        patientName,
        doctorName,
        appointmentDate,
        startTime,
        endTime,
        department,
        bookingNumber,
    });
    const payload = {
        messages: {
            authentication: {
                producttoken:
                    process.env.WHATSAPP_PRODUCT_TOKEN,
            },

            msg: [
                {
                    from:
                        process.env.WHATSAPP_FROM_NUMBER,

                    to: [
                        {
                            number: to,
                        },
                    ],

                    allowedChannels: ["WhatsApp"],

                    body: {
                        type: "auto",
                        content:
                            "Appointment Rescheduled",
                    },

                    richContent: {
                        conversation: [
                            {
                                template: {
                                    whatsapp: {

                                        namespace:
                                            "6229e00f_b19c_46a7_ae0d_db6b43fca2e6",

                                        element_name:
                                            "appointment_reschedule",

                                        language: {
                                            policy:
                                                "deterministic",

                                            code:
                                                "en_GB",
                                        },

                                        components: [
                                            {
                                                type: "body",

                                                parameters: [

                                                    {
                                                        type: "text",
                                                        text: patientName,
                                                    },

                                                    {
                                                        type: "text",
                                                        text: doctorName,
                                                    },

                                                    {
                                                        type: "text",
                                                        text: appointmentDate,
                                                    },

                                                    {
                                                        type: "text",
                                                        text: startTime,
                                                    },

                                                    {
                                                        type: "text",
                                                        text: endTime,
                                                    },

                                                    {
                                                        type: "text",
                                                        text: department,
                                                    },

                                                    {
                                                        type: "text",
                                                        text: bookingNumber,
                                                    },

                                                    {
                                                        type: "text",
                                                        text:
                                                            process.env.HOSPITAL_PHONE,
                                                    },
                                                ],
                                            },
                                        ],
                                    },
                                },
                            },
                        ],
                    },
                },
            ],
        },
    };

    try {

        const response = await axios.post(
            process.env.WHATSAPP_API_URL,
            payload,
            {
                headers: {
                    "Content-Type":
                        "application/json",
                },
            }
        );

        console.log(
            "Reschedule WhatsApp Success:",
            response.data
        );

        return response.data;

    } catch (error) {

        console.log(
            JSON.stringify(
                error.response?.data,
                null,
                2
            )
        );

        console.error(
            "Reschedule WhatsApp Error:",
            error.response?.data ||
            error.message ||
            error
        );

        throw error;
    }
    return response.data;
};

export const sendAppointmentCancelledTemplate = async ({
    to,
    patientName,
    refundAmount,
    cancellationReason,
}) => {

    console.log(
        "Sending WhatsApp Cancellation Template with data:",
        {
            to,
            patientName,
            refundAmount,
            cancellationReason,
        }
    );

    const payload = {
        messages: {
            authentication: {
                producttoken:
                    process.env.WHATSAPP_PRODUCT_TOKEN,
            },

            msg: [
                {
                    from:
                        process.env.WHATSAPP_FROM_NUMBER,

                    to: [
                        {
                            number: to,
                        },
                    ],

                    allowedChannels: ["WhatsApp"],

                    body: {
                        type: "auto",
                        content:
                            "Appointment Cancelled",
                    },

                    richContent: {
                        conversation: [
                            {
                                template: {
                                    whatsapp: {

                                        namespace:
                                            "6229e00f_b19c_46a7_ae0d_db6b43fca2e6",

                                        element_name:
                                            "appointment_cancel",

                                        language: {
                                            policy:
                                                "deterministic",

                                            code:
                                                "en_GB",
                                        },

                                        components: [
                                            {
                                                type: "body",

                                                parameters: [

                                                    {
                                                        type: "text",
                                                        text:
                                                            patientName,
                                                    },

                                                    {
                                                        type: "text",
                                                        text:
                                                            refundAmount.toString(),
                                                    },

                                                    {
                                                        type: "text",
                                                        text:
                                                            cancellationReason,
                                                    },

                                                    {
                                                        type: "text",
                                                        text:
                                                            process.env.HOSPITAL_PHONE,
                                                    },
                                                ],
                                            },
                                        ],
                                    },
                                },
                            },
                        ],
                    },
                },
            ],
        },
    };

    try {

        const response = await axios.post(
            process.env.WHATSAPP_API_URL,
            payload,
            {
                headers: {
                    "Content-Type":
                        "application/json",
                },
            }
        );

        console.log(
            "Cancellation WhatsApp Success:",
            response.data
        );

        return response.data;

    } catch (error) {

        console.error(
            "Cancellation WhatsApp Error:",
            JSON.stringify(
                error.response?.data,
                null,
                2
            )
        );

        throw error;
    }
};