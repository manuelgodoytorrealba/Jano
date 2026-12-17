import { randomUUID } from 'node:crypto';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

type PasswordResetMail = {
  locale?: string;
  to: string;
  resetUrl: string;
  expiresInMinutes: number;
};
type EmailVerificationMail = {
  locale?: string;
  to: string;
  verificationUrl: string;
  expiresInHours: number;
};

@Injectable()
export class MailService {
  private latestTestPasswordReset: PasswordResetMail | null = null;
  private latestTestEmailVerification: EmailVerificationMail | null = null;

  constructor(private readonly config: ConfigService) {}

  async sendCommerce(
    id: string,
    to: string,
    locale: string,
    kind: string,
    origin: string,
    title?: string,
    until?: Date | null,
  ) {
    const subjects: Record<string, string[]> = {
      edition: ['Tu edición ya está en la biblioteca', 'Your edition is in your library'],
      membership: ['Tu suscripción está activa', 'Your membership is active'],
      renewed: ['Tu suscripción se ha renovado', 'Your membership has renewed'],
      failed: ['Revisa tu método de pago', 'Check your payment method'],
      expired: ['Ha finalizado tu suscripción', 'Your membership has ended'],
      cancel: [
        'Renovación cancelada. Conservas tus compras',
        'Renewal cancelled. You keep your purchases',
      ],
      resumed: ['Renovación reactivada', 'Renewal restored'],
      recovered: ['Acceso recuperado', 'Access restored'],
      refunded: ['Se ha registrado una devolución', 'A refund has been recorded'],
      disputed: ['Pago en revisión', 'Payment under review'],
    };
    const en = locale === 'en';
    const subject = subjects[kind][en ? 1 : 0];
    const period =
      until && ['cancel', 'membership', 'renewed', 'resumed', 'recovered'].includes(kind)
        ? (en ? 'Paid through ' : 'Periodo pagado hasta ') +
          until.toLocaleDateString(en ? 'en-GB' : 'es-ES', { timeZone: 'Europe/Madrid' })
        : '';
    const text = [
      subject,
      title,
      period,
      (en ? 'Subscription and payments' : 'Suscripción y pagos') + ' · ' + origin + '/membership',
    ]
      .filter(Boolean)
      .join('\n\n');
    await this.deliver(id, to, 'JANO · ' + subject, text);
  }

  async editorial(
    id: string,
    to: string,
    locale: string,
    origin: string,
    projectId: string,
    title: string,
  ) {
    const en = locale === 'en';
    const subject = en ? 'New edition at JANO' : 'Nueva edición en JANO';
    const text = [
      title,
      origin + '/research/' + encodeURIComponent(projectId),
      en ? 'Manage or stop editorial alerts' : 'Gestionar o desactivar avisos editoriales',
      origin + '/membership',
    ].join('\n\n');
    return this.deliver(id, to, subject, text);
  }

  private async deliver(id: string, to: string, subject: string, text: string) {
    if (this.config.get('NODE_ENV') === 'test') return;
    if (this.config.get('MAIL_PROVIDER') === 'console') {
      const directory = await mkdtemp(join(tmpdir(), 'jano-mail-'));
      await writeFile(join(directory, 'message.txt'), subject + '\n\n' + text, { mode: 0o600 });
      console.info('[mail:development] ' + directory + '/message.txt');
      return;
    }
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      signal: AbortSignal.timeout(8000),
      headers: {
        authorization: 'Bearer ' + this.config.getOrThrow<string>('RESEND_API_KEY'),
        'content-type': 'application/json',
        'Idempotency-Key': id,
      },
      body: JSON.stringify({
        from: this.config.getOrThrow<string>('MAIL_FROM'),
        to: [to],
        subject,
        text,
      }),
    });
    if (!response.ok) throw new Error('Email delivery failed');
  }

  async sendPasswordReset(message: PasswordResetMail): Promise<void> {
    const environment = this.config.getOrThrow<string>('NODE_ENV');
    if (environment === 'test') {
      this.latestTestPasswordReset = message;
      return;
    }

    const subject =
      message.locale === 'en' ? 'Reset your JANO password' : 'Restablece tu contraseña de JANO';
    const text =
      message.locale === 'en'
        ? `Reset your JANO password using this link. It expires in ${message.expiresInMinutes} minutes. If you did not request this, ignore this message.\n\n${message.resetUrl}`
        : `Has solicitado restablecer tu contraseña de JANO. Usa este enlace: ${message.resetUrl}\n\nEl enlace expira en ${message.expiresInMinutes} minutos. Si no fuiste tú, puedes ignorar este mensaje.`;
    await this.deliver(randomUUID(), message.to, subject, text);
  }

  getLatestTestPasswordReset(): PasswordResetMail | null {
    return this.latestTestPasswordReset;
  }

  async sendEmailVerification(message: EmailVerificationMail): Promise<void> {
    if (this.config.getOrThrow<string>('NODE_ENV') === 'test') {
      this.latestTestEmailVerification = message;
      return;
    }
    const subject =
      message.locale === 'en' ? 'Verify your JANO email' : 'Verifica tu correo de JANO';
    const text =
      message.locale === 'en'
        ? `Verify your email address within ${message.expiresInHours} hours. If you did not request this, ignore this message.\n\n${message.verificationUrl}`
        : `Verifica tu dirección de correo: ${message.verificationUrl}\n\nEste enlace expira en ${message.expiresInHours} horas. Si no fuiste tú, puedes ignorar este mensaje.`;
    await this.deliver(randomUUID(), message.to, subject, text);
  }

  getLatestTestEmailVerification(): EmailVerificationMail | null {
    return this.latestTestEmailVerification;
  }
}
