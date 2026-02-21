const twilio = require('twilio');
const nodemailer = require('nodemailer');

const twilioAccountSid = process.env.TWILIO_ACCOUNT_SID;
const twilioAuthToken = process.env.TWILIO_AUTH_TOKEN;
const twilioFromNumber = process.env.TWILIO_FROM_NUMBER || process.env.TWILIO_PHONE_NUMBER;

const canSendSmsViaTwilio = Boolean(twilioAccountSid && twilioAuthToken && twilioFromNumber);
const twilioClient = canSendSmsViaTwilio ? twilio(twilioAccountSid, twilioAuthToken) : null;

const smtpHost = process.env.SMTP_HOST;
const smtpPort = Number(process.env.SMTP_PORT || 587);
const smtpUser = process.env.SMTP_USER;
const smtpPass = process.env.SMTP_PASS;
const emailFrom = process.env.EMAIL_FROM || smtpUser;

const canSendEmail = Boolean(smtpHost && smtpPort && smtpUser && smtpPass && emailFrom);
const mailTransporter = canSendEmail
  ? nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: { user: smtpUser, pass: smtpPass }
    })
  : null;

function normalizePhoneNumber(input) {
  if (!input) return null;
  const cleaned = String(input).trim();
  if (!cleaned) return null;

  if (cleaned.startsWith('+')) return cleaned;

  const digitsOnly = cleaned.replace(/\D/g, '');
  if (!digitsOnly) return null;

  if (digitsOnly.length === 10) {
    return `+91${digitsOnly}`;
  }

  return `+${digitsOnly}`;
}

async function sendSmsNotification({ to, message, metadata }) {
  const normalizedTo = normalizePhoneNumber(to);
  if (!normalizedTo) {
    return { ok: false, channel: 'sms', reason: 'Missing or invalid phone number', metadata };
  }

  if (!canSendSmsViaTwilio) {
    return {
      ok: false,
      channel: 'sms',
      reason:
        'Twilio is not configured. Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM_NUMBER or TWILIO_PHONE_NUMBER.',
      metadata
    };
  }

  const result = await twilioClient.messages.create({
    body: message,
    from: twilioFromNumber,
    to: normalizedTo
  });

  return {
    ok: true,
    channel: 'sms',
    sid: result.sid,
    status: result.status,
    to: normalizedTo,
    metadata
  };
}

async function sendPushNotification({ to, title, message, metadata }) {
  const payload = {
    channel: 'push',
    to,
    title,
    message,
    metadata,
    sentAt: new Date().toISOString()
  };

  if (!to) {
    return { ok: false, channel: 'push', reason: 'Missing push recipient', payload };
  }

  console.log('[Notification:push]', JSON.stringify(payload));
  return { ok: true, channel: 'push', payload };
}

async function sendEmailNotification({ to, title, message, metadata }) {
  if (!to || typeof to !== 'string') {
    return { ok: false, channel: 'email', reason: 'Missing recipient email', metadata };
  }

  if (!canSendEmail) {
    return {
      ok: false,
      channel: 'email',
      reason: 'Email is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, EMAIL_FROM.',
      metadata
    };
  }

  const result = await mailTransporter.sendMail({
    from: emailFrom,
    to: to.trim(),
    subject: title || 'Smart Train Alert',
    text: message
  });

  return {
    ok: true,
    channel: 'email',
    messageId: result.messageId,
    accepted: result.accepted,
    rejected: result.rejected,
    metadata
  };
}

async function sendNotification({ channel = 'push', to, title, message, metadata = {} }) {
  if (channel === 'sms') {
    return sendSmsNotification({ to, message, metadata });
  }

  if (channel === 'email') {
    return sendEmailNotification({ to, title, message, metadata });
  }

  return sendPushNotification({ to, title, message, metadata });
}

module.exports = { sendNotification };
