import { SmtpProvider } from './smtpProvider.js';
import { GmailOAuthProvider } from './gmailOAuthProvider.js';
import { OutlookOAuthProvider } from './outlookOAuthProvider.js';

export function createProviderAdapter(mailbox, decryptedCredentials) {
  switch (mailbox.provider) {
    case 'smtp':
      return new SmtpProvider(mailbox, decryptedCredentials);
    case 'gmail_oauth':
      return new GmailOAuthProvider(mailbox, decryptedCredentials);
    case 'outlook_oauth':
      return new OutlookOAuthProvider(mailbox, decryptedCredentials);
    default:
      throw new Error(`Unsupported mailbox provider: ${mailbox.provider}`);
  }
}
