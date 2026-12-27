import axios from 'axios';
import { clinicCredentials } from './clinicWhatsapp.js';
import { recordMessage, recordUsage } from './whatsappInbox.js';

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
// ---- Plain template messages (login code, report ready) ----
// Two ways to send: the older gateway (WHATSAPP_API_URL + PRODUCT_TOKEN + FROM_NUMBER), or Meta's own Cloud API
// (WHATSAPP_TOKEN + WHATSAPP_PHONE_ID). The gateway wins if both are set, so nothing changes where it is already in use.
const gatewayReady = () =>
    Boolean(process.env.WHATSAPP_API_URL && process.env.WHATSAPP_PRODUCT_TOKEN && process.env.WHATSAPP_FROM_NUMBER);
const metaReady = () => Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID);
export const whatsappReady = () => gatewayReady() || metaReady();

// 10 digit Indian numbers get the 91 prefix; anything longer is taken as already international
export const toWhatsAppNumber = (phone) => {
    const digits = String(phone ?? "").replace(/\D/g, "");
    return digits.length === 10 ? `91${digits}` : digits;
};

// Templates must be approved by WhatsApp first; name them in .env (see deploy/backend.env.example).
// buttons: one value per dynamic-link button, in order (Meta path only); it fills the {{1}} at the end of the button address
// hospitalId (optional): a clinic with its own connected number sends from it; everyone else uses the server's number
const metaCreds = async (hospitalId, viaGateway) =>
    (await clinicCredentials(hospitalId)) ?? (!viaGateway && metaReady() ? { phoneId: process.env.WHATSAPP_PHONE_ID, token: process.env.WHATSAPP_TOKEN } : null);

const deliverTemplate = async ({ to, template, params = [], buttons = [], hospitalId, language }) => {
    const meta = await metaCreds(hospitalId, gatewayReady());
    if (meta) {
        const base = process.env.WHATSAPP_GRAPH_URL || "https://graph.facebook.com"; // the override is for tests
        const res = await axios.post(
            `${base}/${process.env.WHATSAPP_API_VERSION || "v21.0"}/${meta.phoneId}/messages`,
            {
                messaging_product: "whatsapp",
                to: toWhatsAppNumber(to),
                type: "template",
                template: {
                    name: template,
                    language: { code: language || process.env.WHATSAPP_TEMPLATE_LANG || "en" },
                    components: [
                        ...(params.length ? [{ type: "body", parameters: params.map((text) => ({ type: "text", text: String(text) })) }] : []),
                        ...buttons.map((text, index) => ({ type: "button", sub_type: "url", index: String(index), parameters: [{ type: "text", text: String(text) }] })),
                    ],
                },
            },
            { headers: { Authorization: `Bearer ${meta.token}`, "Content-Type": "application/json" }, timeout: 15000 },
        );
        await recordMessage({ hospitalId, phone: toWhatsAppNumber(to), direction: 'out', body: `[Template ${template}] ${params.join(' | ')}`, waId: res.data?.messages?.[0]?.id });
        return res.data;
    }
    const payload = {
        messages: {
            authentication: { producttoken: process.env.WHATSAPP_PRODUCT_TOKEN },
            msg: [{
                from: process.env.WHATSAPP_FROM_NUMBER,
                to: [{ number: toWhatsAppNumber(to) }],
                allowedChannels: ["WhatsApp"],
                body: { type: "auto", content: params.join(" ") },
                richContent: {
                    conversation: [{
                        template: {
                            whatsapp: {
                                namespace: process.env.WHATSAPP_NAMESPACE || "6229e00f_b19c_46a7_ae0d_db6b43fca2e6",
                                element_name: template,
                                language: { policy: "deterministic", code: process.env.WHATSAPP_LANGUAGE || "en_GB" },
                                components: [{ type: "body", parameters: params.map((text) => ({ type: "text", text: String(text) })) }],
                            },
                        },
                    }],
                },
            }],
        },
    };
    return (await axios.post(process.env.WHATSAPP_API_URL, payload, { headers: { "Content-Type": "application/json" } })).data;
};

// every send is counted per clinic (hospitalId empty = the platform itself, e.g. login codes), failures too
export const sendTemplateText = async (args) => {
    try {
        const res = await deliverTemplate(args);
        await recordUsage({ hospitalId: args.hospitalId, kind: "template", template: args.template });
        return res;
    } catch (e) {
        await recordUsage({ hospitalId: args.hospitalId, kind: "template", template: args.template, ok: false });
        throw e;
    }
};

// A plain reply, allowed by WhatsApp only within 24 hours of the patient's own message (so only used to answer one). Meta path only.
export const sendFreeText = async ({ to, text, hospitalId }) => {
    const meta = await metaCreds(hospitalId, false);
    if (!meta) return null;
    const base = process.env.WHATSAPP_GRAPH_URL || "https://graph.facebook.com";
    const res = await axios.post(
        `${base}/${process.env.WHATSAPP_API_VERSION || "v21.0"}/${meta.phoneId}/messages`,
        { messaging_product: "whatsapp", to: toWhatsAppNumber(to), type: "text", text: { body: text } },
        { headers: { Authorization: `Bearer ${meta.token}`, "Content-Type": "application/json" }, timeout: 15000 },
    );
    await recordMessage({ hospitalId, phone: toWhatsAppNumber(to), direction: 'out', body: text, waId: res.data?.messages?.[0]?.id });
    await recordUsage({ hospitalId, kind: "reply" });
    return res.data;
};

// A photo a patient sent, as a data URL (never saved). Meta path only; null when the clinic has no Meta sender. Photos over 5 MB are refused.
export const downloadMedia = async (mediaId, hospitalId) => {
    const meta = await metaCreds(hospitalId, false);
    if (!meta) return null;
    const base = process.env.WHATSAPP_GRAPH_URL || "https://graph.facebook.com";
    const auth = { headers: { Authorization: `Bearer ${meta.token}` }, timeout: 20000 };
    const info = await axios.get(`${base}/${process.env.WHATSAPP_API_VERSION || "v21.0"}/${mediaId}`, auth);
    const img = await axios.get(info.data.url, { ...auth, responseType: "arraybuffer", maxContentLength: 5 * 1024 * 1024 });
    return `data:${info.data.mime_type || "image/jpeg"};base64,${Buffer.from(img.data).toString("base64")}`;
};

// What Meta says about the number a clinic sends from (its own, or the server's). Throws Meta's error if the call fails.
export const phoneHealth = async (hospitalId) => {
    const meta = await metaCreds(hospitalId, false);
    if (!meta) return null;
    const base = process.env.WHATSAPP_GRAPH_URL || "https://graph.facebook.com";
    return (await axios.get(`${base}/${process.env.WHATSAPP_API_VERSION || "v21.0"}/${meta.phoneId}`, {
        params: { fields: "display_phone_number,verified_name,quality_rating,status,name_status,messaging_limit_tier" },
        headers: { Authorization: `Bearer ${meta.token}` }, timeout: 15000,
    })).data;
};
