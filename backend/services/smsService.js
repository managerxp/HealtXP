import axios from "axios";

export const sendSmsOtp = async (phoneNumber, patientName, otp) => {
  const message = `Dear ${patientName} Your OTP for secure login to the Patient Portal is ${otp}. This OTP will expire in 5 minutes. Thank you. VOICEGATE TECHNOLOGIES INDIA PVT LTD`;
console.log("Sending SMS OTP:", { phoneNumber, patientName, otp });
  const response = await axios.get(process.env.SMS_BASE_URL, {
    params: {
      username: process.env.SMS_USERNAME,
      password: process.env.SMS_PASSWORD,
      unicode: false,
      from: process.env.SMS_SENDER_ID,
      to: phoneNumber,
      text: message,
      dltContentId: "1707178047335676933"
    },
  });

  return response.data;
};