import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  sendEmailConfirmation(email: string, token: string) {
    // TODO: replace with real email provider (Resend, SES, Postmark, etc.)
    const link = `APP_NAME://auth/confirm?token=${token}`;
    this.logger.log(`[EMAIL] Confirm email for ${email}: ${link}`);
  }

  sendPasswordReset(email: string, token: string) {
    // TODO: replace with real email provider
    const link = `APP_NAME://auth/reset-password?token=${token}`;
    this.logger.log(`[EMAIL] Password reset for ${email}: ${link}`);
  }
}
