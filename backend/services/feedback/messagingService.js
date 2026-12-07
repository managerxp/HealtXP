import pool from "../../config/database.js";
import { logger } from "../../utils/feedback/logger.js";
import axios from "axios";

export const CHANNEL = {
  SMS: "SMS",
  WHATSAPP: "WHATSAPP",
};

/**
 * Compose the feedback message
 */
const composeMessage = (patientName, feedbackUrl, channel = CHANNEL.SMS) => {
  if (channel === CHANNEL.WHATSAPP) {
    return (
      `🏥 *City General Hospital*\n\n` +
      `Dear *${patientName}*, thank you for choosing our hospital.\n\n` +
      `We value your experience. Please take 2 minutes to share your feedback:\n` +
      `👉 ${feedbackUrl}\n\n` +
      `_This link is valid for 7 days and can be used only once._`
    );
  }

  // Default: SMS
  return (
    `Dear ${patientName}, thank you for visiting City General Hospital. ` +
    `Please share your feedback: ${feedbackUrl} ` +
    `(Link valid for 7 days)`
  );
};

/**
 * Internal mock dispatcher — simulates network call
 */
const _mockSend = async ({ to, message, channel }) => {
  // Simulate slight async delay (like a real HTTP call)
  await new Promise((res) => setTimeout(res, 100));

  const border = "═".repeat(60);
  console.log(`\n${border}`);
  console.log(`  📤  MOCK ${channel} MESSAGE SENT`);
  console.log(border);
  console.log(`  To      : ${to}`);
  console.log(`  Channel : ${channel}`);
  console.log(`  Message :`);
  console.log(`  ${message.replace(/\n/g, "\n  ")}`);
  console.log(`${border}\n`);

  return { success: true, messageId: `MOCK-${Date.now()}` };
};

export const sendFeedbackMessage = async ({
  patientId,
  casesheetId,
  patientName,
  mobile,
  feedbackUrl,
  channel = CHANNEL.WHATSAPP,
}) => {
  let result;

  if (channel === CHANNEL.WHATSAPP) {
    const payload = {
      messages: {
        authentication: {
          producttoken: process.env.WHATSAPP_PRODUCT_TOKEN,
        },

        msg: [
          {
            from: process.env.WHATSAPP_FROM_NUMBER,

            to: [
              {
                number: mobile,
              },
            ],

            allowedChannels: ["WhatsApp"],

            body: {
              type: "auto",
              content: "Feedback Request",
            },

            richContent: {
              conversation: [
                {
                  template: {
                    whatsapp: {
                      namespace: "6229e00f_b19c_46a7_ae0d_db6b43fca2e6",
                      element_name: "patient_feedback",

                      language: {
                        policy: "deterministic",
                        code: "en_GB",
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
                              text: process.env.HOSPITAL_NAME,
                            },
                            {
                              type: "text",
                              text: feedbackUrl,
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

    // console.log(JSON.stringify(payload, null, 2));

    const response = await axios.post(process.env.WHATSAPP_API_URL, payload, {
      headers: {
        "Content-Type": "application/json",
      },
    });

    result = response.data;
  } else {
    const message = composeMessage(patientName, feedbackUrl, channel);

    result = await _mockSend({
      to: mobile,
      message,
      channel,
    });
  }

  await pool.query(
    `INSERT INTO message_logs
   (
      patient_id,
      casesheet_id,
      mobile,
      channel,
      status, 
      message
   )
   VALUES ($1,$2,$3,$4,$5,$6)`,
    [patientId, casesheetId, mobile, "WHATSAPP", "SENT", feedbackUrl],
  );

  return {
    success: true,
    messageId: result.messageId,
    channel,
  };
};
