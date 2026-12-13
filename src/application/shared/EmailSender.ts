/** Sends emails. The Communication layer implements it (NodemailerEmailSender). */
export interface EmailSender {
  sendWelcome(to: { email: string; displayName: string }): Promise<void>;
}
