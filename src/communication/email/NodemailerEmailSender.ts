import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import Handlebars from "handlebars";
import nodemailer, { type Transporter } from "nodemailer";
import type { EmailSender } from "../../application/shared/EmailSender";
import type { Logger } from "../../infrastructure/logging/logger";

export interface SmtpConfig {
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
}

// Resolved from the project root, so it works for both `npm run dev` and `npm start`.
const WELCOME_TEMPLATE = resolve("src/communication/email/templates/welcome.hbs");

/**
 * Sends emails over SMTP with Nodemailer, rendered from Handlebars templates. Without an SMTP
 * user it creates an Ethereal test account: nothing is delivered, and the log shows a link to
 * view each email.
 */
export class NodemailerEmailSender implements EmailSender {
  private transporter?: Promise<Transporter>;
  private readonly welcome = Handlebars.compile(readFileSync(WELCOME_TEMPLATE, "utf8"));

  constructor(
    private readonly config: SmtpConfig,
    private readonly logger: Logger,
  ) {}

  async sendWelcome(to: { email: string; displayName: string }): Promise<void> {
    const transporter = await this.getTransporter();
    const info = await transporter.sendMail({
      from: this.config.from,
      to: to.email,
      subject: "Welcome to Cookta",
      html: this.welcome({ displayName: to.displayName }),
    });
    // The recipient isn't logged: an email address is personal data.
    this.logger.info({ previewUrl: nodemailer.getTestMessageUrl(info) || undefined }, "Welcome email sent");
  }

  private getTransporter(): Promise<Transporter> {
    this.transporter ??= this.createTransporter();
    return this.transporter;
  }

  private async createTransporter(): Promise<Transporter> {
    if (this.config.user) {
      return nodemailer.createTransport({
        host: this.config.host,
        port: this.config.port,
        auth: { user: this.config.user, pass: this.config.pass },
      });
    }
    const account = await nodemailer.createTestAccount();
    this.logger.info("Created an Ethereal test email account");
    return nodemailer.createTransport({
      host: account.smtp.host,
      port: account.smtp.port,
      secure: account.smtp.secure,
      auth: { user: account.user, pass: account.pass },
    });
  }
}
