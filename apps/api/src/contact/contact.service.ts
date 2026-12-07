import { Inject, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  CONTACT_MESSAGE_RETENTION_DAYS,
  type ContactMessage,
  type ListContactMessagesInput,
  type SendContactMessageInput,
  type SetContactHandledInput,
} from "@dietisy/shared";
import { PrismaService } from "../prisma/prisma.service";
import type { Env } from "../config/env.validation";
import { MAIL_PROVIDER, type MailProvider } from "../mail/mail.provider";
import { contactNotificationEmail } from "../mail/mail.templates";
import { ContactMessageNotFoundError } from "./contact.errors";

const DAY_MS = 86_400_000;

function toMessage(row: {
  id: string;
  name: string;
  email: string;
  topic: ContactMessage["topic"];
  message: string;
  handledAt: Date | null;
  createdAt: Date;
}): ContactMessage {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    topic: row.topic,
    message: row.message,
    handledAt: row.handledAt ? row.handledAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

@Injectable()
export class ContactService {
  private readonly logger = new Logger(ContactService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(MAIL_PROVIDER) private readonly mail: MailProvider,
    private readonly config: ConfigService<Env, true>,
  ) {}

  // Herkese açık form. Bal küpü alanı doluysa (bot) mesaj kaydedilmez ama istemciye başarı döner,
  // böylece bot neyin yakalandığını öğrenemez.
  async send(input: SendContactMessageInput): Promise<{ success: true }> {
    if (input.website && input.website.trim().length > 0) {
      return { success: true };
    }
    await this.prisma.contactMessage.create({
      data: {
        name: input.name,
        email: input.email.toLowerCase(),
        topic: input.topic,
        message: input.message,
      },
    });
    await this.notifyTeam(input);
    return { success: true };
  }

  // Ekibe e-posta bildirimi: en iyi çaba. Gönderim hata verse de mesaj kaydedilmiştir ve form başarılı döner.
  private async notifyTeam(input: SendContactMessageInput): Promise<void> {
    try {
      const to = this.config.get("CONTACT_NOTIFY_EMAIL", { infer: true });
      await this.mail.send({
        to,
        ...contactNotificationEmail({
          name: input.name,
          email: input.email.toLowerCase(),
          topic: input.topic,
          message: input.message,
        }),
      });
    } catch (error) {
      this.logger.error(`İletişim bildirimi gönderilemedi: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  // Yönetici: en yeni önce; çözülmemişler isteğe bağlı olarak ayrı listelenir.
  async list(input: ListContactMessagesInput): Promise<ContactMessage[]> {
    const rows = await this.prisma.contactMessage.findMany({
      where: input.onlyOpen ? { handledAt: null } : {},
      orderBy: { createdAt: "desc" },
      take: input.limit,
    });
    return rows.map(toMessage);
  }

  async setHandled(input: SetContactHandledInput, now: Date = new Date()): Promise<ContactMessage> {
    const existing = await this.prisma.contactMessage.findUnique({ where: { id: input.id } });
    if (!existing) {
      throw new ContactMessageNotFoundError();
    }
    const row = await this.prisma.contactMessage.update({
      where: { id: input.id },
      data: { handledAt: input.handled ? now : null },
    });
    return toMessage(row);
  }

  // Çözümlenmiş mesajlar saklama süresi (1 yıl) dolunca silinir; açık mesajlara dokunulmaz.
  async purgeOld(now: Date = new Date()): Promise<number> {
    const cutoff = new Date(now.getTime() - CONTACT_MESSAGE_RETENTION_DAYS * DAY_MS);
    const result = await this.prisma.contactMessage.deleteMany({ where: { handledAt: { lt: cutoff } } });
    return result.count;
  }
}
