import type { ConfigService } from "@nestjs/config";
import type { AccessLogService } from "../access-log/access-log.service";
import type { AccountService } from "./account.service";
import { RetentionJob } from "./retention.job";

describe("RetentionJob.run", () => {
  it("süresi dolan hesapları anonimleştirir ve eski erişim kayıtlarını siler", async () => {
    const now = new Date("2026-12-10T03:30:00Z");
    const account = { purgeDue: jest.fn().mockResolvedValue(2) };
    const accessLog = { purgeExpired: jest.fn().mockResolvedValue(7) };
    const job = new RetentionJob({} as ConfigService<never, true>, account as unknown as AccountService, accessLog as unknown as AccessLogService);

    const result = await job.run(now);

    expect(account.purgeDue).toHaveBeenCalledWith(now);
    expect(accessLog.purgeExpired).toHaveBeenCalledWith(now);
    expect(result).toEqual({ anonymized: 2, accessLogsDeleted: 7, contactMessagesDeleted: 0 });
  });
});
