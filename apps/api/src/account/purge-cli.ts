import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "../app.module";
import { PrismaService } from "../prisma/prisma.service";
import { RetentionJob } from "./retention.job";

// Elle çalıştırma: `pnpm db:purge-deleted` (süresi dolan hesap silme isteklerini anonimleştirir ve
// 2 yıldan eski erişim kayıtlarını siler). `--dry-run`: yalnızca kaç hesabın işleneceğini yazar.
// DİKKAT: anonimleştirme geri alınamaz.
async function main() {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ["error", "warn", "log"] });
  try {
    if (process.argv.includes("--dry-run")) {
      const due = await app.get(PrismaService).user.count({
        where: { deletionScheduledFor: { lte: new Date() }, anonymizedAt: null },
      });
      // eslint-disable-next-line no-console
      console.log(`Anonimleştirilecek hesap sayısı (dry-run, hiçbir şey değişmedi): ${due}`);
      return;
    }
    const result = await app.get(RetentionJob).run();
    // eslint-disable-next-line no-console
    console.log(`Tamam: ${result.anonymized} hesap anonimleştirildi, ${result.accessLogsDeleted} eski erişim kaydı, ${result.contactMessagesDeleted} eski iletişim mesajı silindi.`);
  } finally {
    await app.close();
  }
}

// Redis bağlantıları (BullMQ) açık kalıp süreci asılı bırakmasın diye iş bitince açıkça çıkılır.
main()
  .then(() => process.exit(0))
  .catch((error) => {
    // eslint-disable-next-line no-console
    console.error(error);
    process.exit(1);
  });
