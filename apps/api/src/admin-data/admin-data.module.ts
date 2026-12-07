import { Global, Module } from "@nestjs/common";
import { AdminDataService } from "./admin-data.service";

@Global()
@Module({
  providers: [AdminDataService],
  exports: [AdminDataService],
})
export class AdminDataModule {}
