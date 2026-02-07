import "dotenv/config";
import nodemailer from "nodemailer";

async function main() {
  const user = process.env.SMTP_USER || process.env.GMAIL_USER;
  const pass = process.env.SMTP_PASS || process.env.GMAIL_PASS;
  const host = process.env.SMTP_HOST || "smtp.gmail.com";
  const port = parseInt(process.env.SMTP_PORT || "465", 10);
  const secure = process.env.SMTP_SECURE === "true";

  console.log("SMTP config:", { host, port, secure, user: user ? `${user.slice(0, 3)}***` : "missing" });
  if (!user || !pass) {
    console.error("Set SMTP_USER and SMTP_PASS (or GMAIL_*) in .env");
    process.exit(1);
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
    ...(port === 587 && !secure && { requireTLS: true }),
  });

  try {
    await transporter.verify();
    console.log("SMTP connection verified.");
  } catch (err: any) {
    console.error("SMTP verify failed:");
    console.error("  message:", err?.message);
    console.error("  code:", err?.code);
    console.error("  response:", err?.response);
    process.exit(1);
  }

  const to = process.env.TEST_EMAIL_TO || user;
  console.log("Sending test email to:", to);
  try {
    const info = await transporter.sendMail({
      from: `Subpay <${user}>`,
      to,
      subject: "Subpay test email",
      html: "<p>If you see this, SMTP is working.</p>",
    });
    console.log("Email sent:", info.messageId);
  } catch (err: any) {
    console.error("Send failed:");
    console.error("  message:", err?.message);
    console.error("  code:", err?.code);
    console.error("  response:", err?.response);
    process.exit(1);
  }
}

main(); 