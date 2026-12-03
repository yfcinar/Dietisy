import { Global, Module } from "@nestjs/common";
import { AccessLogService } from "./access-log.service";

// Global: tracking/progress/diet-plans servisleri modül importu olmadan enjekte eder.
@Global()
@Module({
  providers: [AccessLogService],
  exports: [AccessLogService],
})
export class AccessLogModule {}
