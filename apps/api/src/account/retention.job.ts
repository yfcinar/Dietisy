import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Queue, Worker } from "bullmq";
import IORedis from "ioredis";
import type { Env } from "../config/env.validation";
import { AccessLogService } from "../access-log/access-log.service";
import { ContactService } from "../contact/contact.service";
import { AccountService } from "./account.service";

export const RETENTION_QUEUE_NAME = "account-retention";
// Her gün 03:30: süresi dolan hesap silme istekleri anonimleştirilir, eski erişim kayıtları silinir.
export const RETENTION_CRON = "30 3 * * *";

@Injectable()
export class RetentionJob implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RetentionJob.name);
  private queue?: Queue;
  private worker?: Worker;

  constructor(
    private readonly config: ConfigService<Env, true>,
    private readonly account: AccountService,
    private readonly accessLog: AccessLogService,
    // opsiyonel: birim testlerde verilmeden de kurulabilir
    private readonly contact?: ContactService,
  ) {}

  onModuleInit(): void {
    const url = this.config.get("REDIS_URL", { infer: true });
    this.queue = new Queue(RETENTION_QUEUE_NAME, { connection: new IORedis(url, { maxRetriesPerRequest: null }) });
    // Başlangıcı bloklamaz: Redis geçici olarak yoksa API yine ayağa kalkar, hata loglanır.
    this.queue
      .upsertJobScheduler("daily-retention", { pattern: RETENTION_CRON }, { name: "retention" })
      .catch((error: Error) => this.logger.error(`Temizlik işi planlanamadı: ${error.message}`));
    this.worker = new Worker(RETENTION_QUEUE_NAME, () => this.run(), {
      connection: new IORedis(url, { maxRetriesPerRequest: null }),
    });
  }

  // Elle de çağrılabilir (bkz. purge-cli.ts) ve birim testlenir.
  async run(now: Date = new Date()): Promise<{ anonymized: number; accessLogsDeleted: number; contactMessagesDeleted: number }> {
    const anonymized = await this.account.purgeDue(now);
    const accessLogsDeleted = await this.accessLog.purgeExpired(now);
    const contactMessagesDeleted = (await this.contact?.purgeOld(now)) ?? 0;
    this.logger.log(
      `Saklama temizliği: ${anonymized} hesap anonimleştirildi, ${accessLogsDeleted} eski erişim kaydı, ${contactMessagesDeleted} eski iletişim mesajı silindi`,
    );
    return { anonymized, accessLogsDeleted, contactMessagesDeleted };
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
    await this.queue?.close();
  }
}
