import { Module } from "@nestjs/common";
import { AccountService } from "./account.service";
import { RetentionJob } from "./retention.job";

@Module({
  providers: [AccountService, RetentionJob],
  exports: [AccountService, RetentionJob],
})
export class AccountModule {}
