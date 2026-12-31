import nodemailer from "nodemailer";

let cachedTransporter = null;

function getTransporter() {
  const host = process.env.SMTP_HOST?.trim();
  if (!host) {
    return null;
  }

  if (cachedTransporter) {
    return cachedTransporter;
  }

  const port = parseInt(process.env.SMTP_PORT || "587", 10);
  const user = process.env.SMTP_USER?.trim();
  const pass = (process.env.SMTP_PASS || process.env.SMTP_PASSWORD)?.trim(); // .env files use either name

  cachedTransporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: user && pass ? { user, pass } : undefined,
  });

  return cachedTransporter;
}

export async function sendEmail({ to, subject, html, text, replyTo }) {
  if (!to || !String(to).trim()) {
    return { sent: false, skipped: true, reason: "missing_recipient" };
  }

  const from =
    process.env.MAIL_FROM?.trim() ||
    process.env.MAIL_FROM_ADDRESS?.trim() ||
    process.env.SMTP_USER?.trim() ||
    "noreply@healthxp.local";

  const transporter = getTransporter();
  if (!transporter) {
    console.log(
      `📧 [MAILER LOG ONLY] To: ${to} | From: ${from} | Subject: ${subject}\n${text || ""}`
    );
    return { sent: false, logged: true };
  }

  try {
    const info = await transporter.sendMail({
      from,
      replyTo: replyTo || undefined,
      to: String(to).trim(),
      subject,
      text: text || undefined,
      html: html || undefined,
    });
    console.log(`📧 [MAIL SENT] To: ${to} | Subject: ${subject} | MessageId: ${info.messageId}`);
    return { sent: true, messageId: info.messageId };
  } catch (error) {
    console.error(`❌ [MAIL ERROR] Failed to send "${subject}" to ${to}:`, error.message);
    return { sent: false, error: error.message };
  }
}

const wrapEmailShell = ({ badgeText, title, bodyHtml }) => `
  <div style="font-family: 'Plus Jakarta Sans', Arial, sans-serif; background: #F1F1F1; padding: 28px 16px; color: #161616;">
    <div style="max-width: 560px; margin: 0 auto; background: #FFFFFF; border-radius: 20px; border: 1px solid #EFEFEF; overflow: hidden;">
      <div style="background: #0D0B16; color: #FFFFFF; padding: 24px 28px;">
        <div style="display: inline-block; background: #A6E89B; color: #161616; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 999px; margin-bottom: 10px;">
          ${badgeText}
        </div>
        <h1 style="margin: 0; font-size: 20px; font-weight: 700; line-height: 1.3;">${title}</h1>
        <p style="margin: 4px 0 0; font-size: 12px; color: rgba(255,255,255,0.68);">HealthXP · powered by ManagerXP</p>
      </div>
      <div style="padding: 24px 28px; font-size: 14px; line-height: 1.6; color: #2C2C35;">
        ${bodyHtml}
      </div>
      <div style="padding: 14px 28px; background: #FAFAFC; border-top: 1px solid #EFEFEF; font-size: 11.5px; color: #969696;">
        This is an automated message from HealthXP HIMS. Please do not share your login credentials or OTP with anyone.
      </div>
    </div>
  </div>
`;

export async function sendWelcomeUserEmail({
  to,
  name,
  role,
  hospitalName,
  temporaryPassword,
}) {
  const subject = "Welcome to HealthXP";
  const text = `Hello ${name || "User"},\n\nWelcome to HealthXP${hospitalName ? ` (${hospitalName})` : ""}!\nYour account has been created.\nLogin Email: ${to}\nRole: ${role || "Staff"}\n${temporaryPassword ? `Temporary Password: ${temporaryPassword}\nPlease change your password after signing in.` : ""}\n`;
  const html = wrapEmailShell({
    badgeText: "NEW USER ACCOUNT",
    title: "Welcome to HealthXP",
    bodyHtml: `
      <p>Hello <strong>${name || "Team Member"}</strong>,</p>
      <p>Your staff account has been set up in <strong>${hospitalName || "HealthXP Workspace"}</strong>.</p>
      <div style="background: #F7F7FA; border: 1px solid #EFEFEF; border-radius: 14px; padding: 14px 16px; margin: 16px 0;">
        <div><strong>Login Email:</strong> ${to}</div>
        <div><strong>Assigned Role:</strong> ${role || "Staff"}</div>
        ${temporaryPassword ? `<div><strong>Temporary Password:</strong> ${temporaryPassword}</div>` : ""}
      </div>
      <p>Please sign in and update your password immediately for security.</p>
    `,
  });
  return sendEmail({ to, subject, text, html });
}

export async function sendHospitalOnboardingEmail({
  to,
  hospitalName,
  adminName,
  hospitalId,
}) {
  const subject = "Welcome to HealthXP — Hospital Onboarding Confirmed";
  const text = `Hello ${adminName || "Hospital Administrator"},\n\nWelcome to HealthXP! Your hospital "${hospitalName}" (Hospital ID: #${hospitalId}) has been onboarded.\nLogin Email: ${to}\n\nNext step: Sign in and select your 14-day Free Trial or subscription plan to launch your workspace.\n`;
  const html = wrapEmailShell({
    badgeText: "HOSPITAL ONBOARDED",
    title: `Welcome to HealthXP, ${hospitalName}!`,
    bodyHtml: `
      <p>Hello <strong>${adminName || "Administrator"}</strong>,</p>
      <p>Congratulations! Your hospital <strong>${hospitalName}</strong> has been successfully registered on HealthXP.</p>
      <div style="background: #EAF9E7; border: 1px solid #D3F2CD; border-radius: 14px; padding: 14px 16px; margin: 16px 0;">
        <div><strong>Hospital Name:</strong> ${hospitalName}</div>
        <div><strong>Hospital ID:</strong> #${hospitalId}</div>
        <div><strong>Admin Login Email:</strong> ${to}</div>
      </div>
      <p>You can activate your <strong>14-day Free Trial</strong> or choose a subscription plan right after sign-in to start managing OPD, IPD, Lab, Pharmacy, and Billing.</p>
    `,
  });
  return sendEmail({ to, subject, text, html });
}

export async function sendPlanActivatedEmail({
  to,
  hospitalName,
  adminName,
  planName,
  price,
  currency,
  durationDays,
  startsAt,
  endsAt,
  isFreeTrial,
}) {
  const formattedEnd = endsAt ? new Date(endsAt).toDateString() : "";
  const formattedStart = startsAt ? new Date(startsAt).toDateString() : "";
  const priceDisplay =
    Number(price) === 0 ? "Free" : `${currency || "INR"} ${Number(price).toLocaleString()}`;
  const subject = `HealthXP Subscription Activated — ${planName}`;
  const text = `Hello ${adminName || "Administrator"},\n\nYour subscription plan "${planName}" is now active for ${hospitalName || "your hospital"}.\nPlan: ${planName}${isFreeTrial ? " (Free Trial)" : ""}\nPrice: ${priceDisplay}\nDuration: ${durationDays} days\nValid From: ${formattedStart}\nValid Until: ${formattedEnd}\n`;
  const html = wrapEmailShell({
    badgeText: isFreeTrial ? "FREE TRIAL ACTIVATED" : "SUBSCRIPTION ACTIVE",
    title: `${planName} Plan Activated`,
    bodyHtml: `
      <p>Hello <strong>${adminName || "Administrator"}</strong>,</p>
      <p>Your <strong>${planName}</strong> subscription for <strong>${hospitalName || "your hospital"}</strong> is now active.</p>
      <div style="background: #F0EEFE; border: 1px solid #E1DDFA; border-radius: 14px; padding: 14px 16px; margin: 16px 0;">
        <div><strong>Plan:</strong> ${planName}</div>
        <div><strong>Amount:</strong> ${priceDisplay}</div>
        <div><strong>Duration:</strong> ${durationDays} Days</div>
        <div><strong>Start Date:</strong> ${formattedStart}</div>
        <div><strong>Expiry Date:</strong> ${formattedEnd}</div>
      </div>
      <p>Thank you for choosing HealthXP!</p>
    `,
  });
  return sendEmail({ to, subject, text, html });
}

export async function sendPasswordResetOtpEmail({ to, name, otp }) {
  const subject = "HealthXP Password Reset OTP";
  const text = `Hello ${name || "User"},\n\nYour HealthXP password reset OTP is: ${otp}\nThis code expires in 10 minutes. If you did not request this, please ignore this email.\n`;
  const html = wrapEmailShell({
    badgeText: "PASSWORD RESET",
    title: "Your Password Reset OTP",
    bodyHtml: `
      <p>Hello <strong>${name || "User"}</strong>,</p>
      <p>Use the verification code below to reset your HealthXP password. This OTP is valid for <strong>10 minutes</strong>.</p>
      <div style="text-align: center; margin: 20px 0;">
        <div style="display: inline-block; background: #0D0B16; color: #FFFFFF; font-size: 28px; font-weight: 800; letter-spacing: 6px; padding: 14px 26px; border-radius: 16px;">
          ${otp}
        </div>
      </div>
      <p style="font-size: 12.5px; color: #5F6B7A;">If you did not request a password reset, you can safely ignore this message.</p>
    `,
  });
  return sendEmail({ to, subject, text, html });
}

export async function sendPlanExpiringEmail({
  to,
  hospitalName,
  adminName,
  planName,
  daysRemaining,
  endsAt,
}) {
  const formattedEnd = endsAt ? new Date(endsAt).toDateString() : "";
  const dayLabel = daysRemaining === 1 ? "1 day" : `${daysRemaining} days`;
  const subject = `Action Required: ${planName} expires in ${dayLabel}`;
  const text = `Hello ${adminName || "Administrator"},\n\nYour ${planName} subscription for ${hospitalName} is expiring in ${dayLabel} (on ${formattedEnd}).\nPlease sign in as Hospital Admin and open "My Plan" to renew or upgrade your subscription.\n`;
  const html = wrapEmailShell({
    badgeText: "EXPIRY ALERT",
    title: `Subscription expiring in ${dayLabel}`,
    bodyHtml: `
      <p>Hello <strong>${adminName || "Administrator"}</strong>,</p>
      <p>This is a reminder that the active <strong>${planName}</strong> subscription for <strong>${hospitalName}</strong> will expire soon.</p>
      <div style="background: #FFFBEB; border: 1px solid #FDE68A; border-radius: 14px; padding: 14px 16px; margin: 16px 0; color: #92400E;">
        <div><strong>Time Remaining:</strong> ${dayLabel}</div>
        <div><strong>Plan:</strong> ${planName}</div>
        <div><strong>Expiry Date:</strong> ${formattedEnd}</div>
      </div>
      <p>Please sign in to your Hospital Admin account and open <strong>My Plan</strong> to renew or upgrade before expiry.</p>
    `,
  });
  return sendEmail({ to, subject, text, html });
}
