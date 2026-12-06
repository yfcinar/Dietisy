import { Global, Module } from "@nestjs/common";
import { ContactService } from "./contact.service";

// Global: günlük saklama işi (RetentionJob) modül importu olmadan enjekte eder.
@Global()
@Module({
  providers: [ContactService],
  exports: [ContactService],
})
export class ContactModule {}
