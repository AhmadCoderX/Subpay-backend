import nodemailer from "nodemailer";
import ejs from "ejs";
import path from "path";

interface EmailOptions {
  to: string;
  subject: string;
  template: string; // template file name without .ejs
  data: Record<string, any>;
}

export class Email {
  private transporter: nodemailer.Transporter;

  constructor() {
    const user = process.env.SMTP_USER || process.env.GMAIL_USER || "your_email@example.com";
    const pass = process.env.SMTP_PASS || process.env.GMAIL_PASS || "your_app_password";
    const host = process.env.SMTP_HOST || "smtp.gmail.com";
    const port = parseInt(process.env.SMTP_PORT || "587", 10);
    const secure = process.env.SMTP_SECURE === "true";

    // Gmail: port 587 needs STARTTLS; port 465 uses implicit SSL
    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
      ...(port === 587 && !secure && { requireTLS: true }),
    });
  }

  async send({ to, subject, template, data }: EmailOptions) {
    // Path to the template file (absolute path for Docker compatibility)
    const templatePath = path.join(
      process.cwd(),
      "src/templates",
      `${template}.ejs`
    );
    // Render the template
    const html = await ejs.renderFile(templatePath, data);
    // Send the email
    const from = process.env.SMTP_USER || process.env.GMAIL_USER || "noreply@example.com";
    const info = await this.transporter.sendMail({
      from: `Subpay <${from}>`,
      to,
      subject,
      html,
    });
    return info;
  }
}
