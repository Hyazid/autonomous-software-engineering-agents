import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { LLM_PROVIDER } from './interfaces/llm-provider.interface';
import { CloudflareProvider } from './providers/cloudflare/cloudflare.provider';

@Module({
  imports: [ConfigModule],
  providers: [
    CloudflareProvider,
    {
      provide: LLM_PROVIDER,
      useExisting: CloudflareProvider,
    },
  ],
  exports: [LLM_PROVIDER],
})
export class LlmModule {}