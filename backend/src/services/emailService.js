import net from 'net';
import tls from 'tls';

const isSmtpConfigured = () =>
  Boolean(process.env.SMTP_HOST && process.env.SMTP_HOST.trim() !== '');

const readSmtpLine = (socket) =>
  new Promise((resolve, reject) => {
    let buffer = '';
    const onData = (chunk) => {
      buffer += chunk.toString('utf8');
      const lines = buffer.split(/\r?\n/).filter(Boolean);
      const last = lines[lines.length - 1];
      if (last && /^\d{3} /.test(last)) {
        socket.removeListener('data', onData);
        socket.removeListener('error', onError);
        resolve(lines.join('\n'));
      }
    };
    const onError = (err) => {
      socket.removeListener('data', onData);
      reject(err);
    };
    socket.on('data', onData);
    socket.once('error', onError);
  });

const sendCommand = async (socket, command) => {
  socket.write(`${command}\r\n`);
  return readSmtpLine(socket);
};

/**
 * Lightweight zero-dependency SMTP client (supports SMTPS port 465 or STARTTLS port 587).
 * Never logs raw tokens, reset links, or SMTP credentials.
 */
export const sendEmail = async ({ to, subject, text }) => {
  if (!isSmtpConfigured()) {
    return { status: 'SMTP_NOT_CONFIGURED', sent: false };
  }

  const host = process.env.SMTP_HOST.trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;
  const user = (process.env.SMTP_USER || '').trim();
  const pass = process.env.SMTP_PASS || '';
  const from = (process.env.SMTP_FROM || user || 'no-reply@mediflow.ai').trim();

  let socket;
  try {
    socket = secure
      ? tls.connect({ host, port, servername: host })
      : net.connect({ host, port });

    socket.setTimeout(10000);
    await readSmtpLine(socket);
    await sendCommand(socket, `EHLO mediflow.ai`);

    if (!secure && port !== 25) {
      const startTlsResp = await sendCommand(socket, 'STARTTLS');
      if (startTlsResp.startsWith('220')) {
        socket = tls.connect({ socket, servername: host });
        await sendCommand(socket, `EHLO mediflow.ai`);
      }
    }

    if (user && pass) {
      await sendCommand(socket, 'AUTH LOGIN');
      await sendCommand(socket, Buffer.from(user).toString('base64'));
      const authResp = await sendCommand(socket, Buffer.from(pass).toString('base64'));
      if (!authResp.startsWith('235')) {
        throw new Error('SMTP authentication rejected.');
      }
    }

    await sendCommand(socket, `MAIL FROM:<${from}>`);
    await sendCommand(socket, `RCPT TO:<${to}>`);
    await sendCommand(socket, 'DATA');

    const message = [
      `From: MediFlow AI <${from}>`,
      `To: <${to}>`,
      `Subject: ${subject}`,
      `MIME-Version: 1.0`,
      `Content-Type: text/plain; charset=utf-8`,
      '',
      text,
      '.'
    ].join('\r\n');

    const dataResp = await sendCommand(socket, message);
    await sendCommand(socket, 'QUIT');
    socket.end();

    return {
      status: dataResp.startsWith('250') ? 'DISPATCHED' : 'DELIVERY_FAILED',
      sent: dataResp.startsWith('250')
    };
  } catch (err) {
    if (socket && !socket.destroyed) socket.destroy();
    return {
      status: 'DELIVERY_FAILED',
      sent: false,
      reason: err.message
    };
  }
};

export const sendVerificationEmail = async ({ email, name, verificationToken }) => {
  const appUrl = (process.env.WEB_APP_URL || 'http://localhost:3000').replace(/\/$/, '');
  return sendEmail({
    to: email,
    subject: 'Verify your MediFlow AI email address',
    text: [
      `Hello ${name || 'Patient'},`,
      '',
      'Thank you for registering with MediFlow AI.',
      `Please verify your email address within 24 hours using this link or token:`,
      `${appUrl}/verify-email?email=${encodeURIComponent(email)}&token=${verificationToken}`,
      '',
      'If you did not create this account, you may safely ignore this email.'
    ].join('\n')
  });
};

export const sendPasswordResetEmail = async ({ email, name, resetToken }) => {
  const appUrl = (process.env.WEB_APP_URL || 'http://localhost:3000').replace(/\/$/, '');
  return sendEmail({
    to: email,
    subject: 'MediFlow AI Password Reset Request',
    text: [
      `Hello ${name || 'User'},`,
      '',
      'We received a request to reset your MediFlow AI password.',
      'This single-use token expires in 30 minutes:',
      resetToken,
      '',
      `You can complete the reset on the sign-in page at: ${appUrl}/login`,
      '',
      'If you did not request a password reset, please ignore this email.'
    ].join('\n')
  });
};

export const getEmailStatus = () => ({
  configured: isSmtpConfigured(),
  provider: isSmtpConfigured() ? 'SMTP' : 'SMTP_NOT_CONFIGURED'
});

export default {
  sendEmail,
  sendVerificationEmail,
  sendPasswordResetEmail,
  getEmailStatus
};
