const nodemailer = require("nodemailer");

const mailMode = process.env.MAIL_MODE;

if (!["test", "smtp", "brevo"].includes(mailMode)) {
  throw new Error("Set MAIL_MODE to test, smtp or brevo.");
}

if (mailMode === "test" && process.env.NODE_ENV === "production") {
  throw new Error("Test email mode cannot be used in production.");
}

let mailerPromise;

async function buildMailer() {
  if (mailMode === "brevo") {
    const key = process.env.BREVO_API_KEY?.trim();
    const from = process.env.MAIL_FROM?.trim();
    if (!key || !from) throw new Error("Brevo requires BREVO_API_KEY and MAIL_FROM.");
    return {
      from,
      transport: {
        async sendMail({ to, subject, text }) {
          const response = await fetch("https://api.brevo.com/v3/smtp/email", {
            method: "POST",
            redirect: "error",
            signal: AbortSignal.timeout(15000),
            headers: { "api-key": key, "Content-Type": "application/json" },
            body: JSON.stringify({
              sender: { name: "Dab Automotive", email: from },
              to: [{ email: to }],
              subject,
              textContent: text,
            }),
          });
          // Never include provider payloads, recipients or reset codes in errors.
          const result = response.status === 201
            ? await response.json().catch(() => null)
            : null;
          if (typeof result?.messageId !== "string" || !result.messageId.trim()) {
            const error = new Error("Email provider did not confirm acceptance.");
            error.code = "BREVO_HTTP_" + response.status;
            throw error;
          }
          return { accepted: [to] };
        },
      },
    };
  }
  if (mailMode === "test") {
    const account = await nodemailer.createTestAccount();

    const transport = nodemailer.createTransport({
      host: account.smtp.host,
      port: account.smtp.port,
      secure: account.smtp.secure,
      requireTLS: !account.smtp.secure,
      auth: {
        user: account.user,
        pass: account.pass,
      },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });

    return {
      transport,
      from: account.user,
    };
  }

  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM } = process.env;

  const port = Number(SMTP_PORT);

  if (
    !SMTP_HOST ||
    !SMTP_USER ||
    !SMTP_PASS ||
    !MAIL_FROM ||
    ![465, 587].includes(port)
  ) {
    throw new Error("SMTP configuration is missing or invalid.");
  }

  const transport = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465,
    requireTLS: port === 587,
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });

  return {
    transport,
    from: MAIL_FROM,
  };
}

async function getMailer() {
  if (!mailerPromise) {
    mailerPromise = buildMailer().catch((error) => {
      mailerPromise = undefined;
      throw error;
    });
  }

  return mailerPromise;
}

async function sendPasswordResetOtp(email, otp) {
  const { transport, from } = await getMailer();

  const info = await transport.sendMail({
    from: {
      name: "Dab Automotive",
      address: from,
    },
    to: email,
    subject: "Your Dab Automotive password-reset code",
    text: [
      "You requested a password reset for Dab Automotive.",
      "",
      `Your OTP is: ${otp}`,
      "",
      "This code expires 10 minutes after it was requested.",
      "It can be used once.",
      "If you did not request this, ignore this email.",
    ].join("\n"),
  });

  if (!info.accepted || info.accepted.length === 0) {
    throw new Error("The email server did not accept the message.");
  }

  if (mailMode === "test") {
    console.log("Open this test email:", nodemailer.getTestMessageUrl(info));
  }
}

async function sendEmailVerificationOtp(email, otp) {
  const { transport, from } = await getMailer();

  const info = await transport.sendMail({
    from: { name: "Dab Automotive", address: from },
    to: email,
    subject: "Confirm your email for Dab Automotive",
    text: [
      "Welcome to Dab Automotive.",
      "",
      `Your confirmation code is: ${otp}`,
      "",
      "This code expires in 10 minutes and can be used once.",
      "If you did not create this account, ignore this email.",
    ].join("\n"),
  });

  if (!info.accepted || info.accepted.length === 0) {
    throw new Error("The email server did not accept the message.");
  }

  if (mailMode === "test") {
    console.log("Open this test email:", nodemailer.getTestMessageUrl(info));
  }
}

async function sendStaffDecisionEmail(user) {
  const { transport, from } = await getMailer();

  const approved = user.status === "active";

  const info = await transport.sendMail({
    from: {
      name: "Dab Automotive",
      address: from,
    },
    to: user.email,
    subject: "Your Dab Automotive staff account request",
    text: approved
      ? `Your staff account has been approved as ${user.role}. You can now log in with your registered email and password.`
      : "Your staff account request has been rejected. Contact the workshop administrator for more information.",
  });

  if (!info.accepted || info.accepted.length === 0) {
    throw new Error("The email server did not accept the message.");
  }

  if (mailMode === "test") {
    console.log(
      "Open staff decision test email:",
      nodemailer.getTestMessageUrl(info),
    );
  }
}

module.exports = {
  sendPasswordResetOtp,
  sendEmailVerificationOtp,
  sendStaffDecisionEmail,
};

async function sendBookingReminder(r) {
 const {transport,from}=await getMailer();
 const info=await transport.sendMail({from,to:r.email,subject:`Booking reminder: ${r.bookingReference}`,text:`Hello ${r.fullName || ''}, your ${r.packageName} booking ${r.bookingReference} for ${r.make} ${r.model} starts at ${new Date(r.startTime).toLocaleString('en-PK',{timeZone:'Asia/Karachi'})}.`});
 if(!info.accepted?.length) throw new Error('Email was not accepted.');
 if(mailMode==='test') console.log('Open booking reminder test email:',nodemailer.getTestMessageUrl(info));
}
async function sendOwnerOperationalAlert(r) {
 const {transport,from}=await getMailer();
 const info=await transport.sendMail({from,to:r.email,subject:r.title,text:r.message});
 if(!info.accepted?.length) throw new Error('Email was not accepted.');
 if(mailMode==='test') console.log('Open operational test email:',nodemailer.getTestMessageUrl(info));
}
module.exports.sendBookingReminder=sendBookingReminder;
module.exports.sendOwnerOperationalAlert=sendOwnerOperationalAlert;
