type InviteError = { code?: string; status?: number };

export function inviteErrorMessage(error: InviteError): string {
  if (error.code === "email_exists" || error.code === "user_already_exists") {
    return "This person already has access.";
  }
  if (error.code === "email_address_invalid") return "This email address was rejected.";
  if (error.status === 429) return "Too many emails sent. Wait a while and try again.";
  return "The invitation could not be sent. Try again shortly.";
}
