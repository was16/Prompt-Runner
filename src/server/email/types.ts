export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  attachment?: { filename: string; contentType: string; content: Buffer };
  /** The same key is never delivered twice, which makes a retry safe. */
  idempotencyKey: string;
};

/** `logged`: email is turned off, so nothing was sent. */
export type EmailReceipt = { status: "sent"; messageId: string } | { status: "logged" };

export interface EmailTransport {
  /** Throws EmailError when the message was not accepted. */
  send(message: EmailMessage): Promise<EmailReceipt>;
}

/** Carries only a code: provider messages can contain email addresses. */
export class EmailError extends Error {
  constructor(readonly code: string) {
    super(`Sending an email failed: ${code}`);
    this.name = "EmailError";
  }
}
