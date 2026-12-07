import { Inject, Injectable, Logger } from "@nestjs/common";
import { MAIL_PROVIDER, type MailProvider } from "./mail.provider";
import { appointmentReminderEmail, dietPlanReadyEmail, welcomeEmail } from "./mail.templates";

// Olay e-postaları (hoş geldin, yeni plan, randevu hatırlatma). Hepsi en iyi çabadır:
// e-posta gönderilemezse asıl işlem (doğrulama, plan gönderimi, hatırlatma) etkilenmez, yalnızca loglanır.
@Injectable()
export class MailNotifier {
  private readonly logger = new Logger(MailNotifier.name);

  constructor(@Inject(MAIL_PROVIDER) private readonly mail: MailProvider) {}

  private async safely(label: string, to: string, template: ReturnType<typeof welcomeEmail>): Promise<void> {
    try {
      await this.mail.send({ to, ...template });
    } catch (error) {
      this.logger.warn(`${label} e-postası gönderilemedi: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  welcome(to: string, input: Parameters<typeof welcomeEmail>[0]): Promise<void> {
    return this.safely("Hoş geldin", to, welcomeEmail(input));
  }

  dietPlanReady(to: string, input: Parameters<typeof dietPlanReadyEmail>[0]): Promise<void> {
    return this.safely("Yeni plan", to, dietPlanReadyEmail(input));
  }

  appointmentReminder(to: string, input: Parameters<typeof appointmentReminderEmail>[0]): Promise<void> {
    return this.safely("Randevu hatırlatma", to, appointmentReminderEmail(input));
  }
}
