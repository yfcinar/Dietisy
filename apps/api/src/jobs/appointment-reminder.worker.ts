import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Worker, type Job } from "bullmq";
import IORedis from "ioredis";
import { PrismaService } from "../prisma/prisma.service";
import { NotificationsService } from "../notifications/notifications.service";
import { MailNotifier } from "../mail/mail.notifier";
import type { Env } from "../config/env.validation";
import { APPOINTMENT_REMINDER_QUEUE_NAME, type AppointmentReminderJobData } from "./appointment-reminder.queue";

@Injectable()
export class AppointmentReminderWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AppointmentReminderWorker.name);
  private worker?: Worker<AppointmentReminderJobData>;

  constructor(
    private readonly config: ConfigService<Env, true>,
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly mailer: MailNotifier,
  ) {}

  onModuleInit(): void {
    const connection = new IORedis(this.config.get("REDIS_URL", { infer: true }), { maxRetriesPerRequest: null });
    this.worker = new Worker<AppointmentReminderJobData>(
      APPOINTMENT_REMINDER_QUEUE_NAME,
      (job: Job<AppointmentReminderJobData>) => this.processJob(job.data.appointmentId),
      { connection },
    );
  }

  private async processJob(appointmentId: string): Promise<void> {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: { client: true, dietitian: true },
    });
    // Randevu bu arada iptal edilmiş/durumu değişmiş olabilir; sadece hâlâ
    // SCHEDULED olan randevular için hatırlatma gönderilir.
    if (!appointment || appointment.status !== "SCHEDULED") {
      return;
    }

    const payload = { appointmentId: appointment.id, scheduledAt: appointment.scheduledAt.toISOString() };
    await this.notifications.create(appointment.client.userId, "APPOINTMENT_REMINDER", payload);
    await this.notifications.create(appointment.dietitian.userId, "APPOINTMENT_REMINDER", payload);
    await this.emailReminder(appointment);
  }

  // Her iki tarafa da randevu hatırlatma e-postası (en iyi çaba).
  private async emailReminder(appointment: {
    scheduledAt: Date;
    type: string;
    meetingLink: string | null;
    client: { userId: string };
    dietitian: { userId: string };
  }): Promise<void> {
    try {
      const users = await this.prisma.user.findMany({
        where: { id: { in: [appointment.client.userId, appointment.dietitian.userId] } },
      });
      const clientUser = users.find((u) => u.id === appointment.client.userId);
      const dietitianUser = users.find((u) => u.id === appointment.dietitian.userId);
      if (!clientUser || !dietitianUser) return;
      const whenText = new Intl.DateTimeFormat("tr-TR", {
        weekday: "long",
        day: "numeric",
        month: "long",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Europe/Istanbul",
      }).format(appointment.scheduledAt);
      const kind = appointment.type === "ONLINE" ? ("ONLINE" as const) : ("YÜZ YÜZE" as const);
      const meetingLink = appointment.meetingLink ?? undefined;
      await this.mailer.appointmentReminder(clientUser.email, {
        firstName: clientUser.firstName,
        dietitianName: `Dyt. ${dietitianUser.firstName} ${dietitianUser.lastName}`,
        whenText,
        kind,
        meetingLink,
        appointmentsPath: "/danisan/randevular",
      });
      await this.mailer.appointmentReminder(dietitianUser.email, {
        firstName: dietitianUser.firstName,
        dietitianName: `${clientUser.firstName} ${clientUser.lastName}`,
        whenText,
        kind,
        meetingLink,
        appointmentsPath: "/diyetisyen/randevular",
      });
    } catch (error) {
      this.logger.warn(`Randevu hatırlatma e-postası hazırlanamadı: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
  }
}
