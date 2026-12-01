import {
  Injectable,
  InternalServerErrorException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import {
  LlmProvider,
  StructuredLlmRequest,
} from '../../interfaces/llm-provider.interface';

@Injectable()
export class CloudflareProvider implements LlmProvider {
  private readonly accountId: string;
  private readonly apiToken: string;
  private readonly model: string;

  constructor(private readonly config: ConfigService) {
    this.accountId = this.config.getOrThrow<string>(
      'CLOUDFLARE_ACCOUNT_ID',
    );

    this.apiToken = this.config.getOrThrow<string>(
      'CLOUDFLARE_API_TOKEN',
    );

    this.model = this.config.get<string>(
      'CLOUDFLARE_MODEL',
      '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
    );
  }

  async generateStructured(
    request: StructuredLlmRequest,
  ): Promise<unknown> {
    const url =
      `https://api.cloudflare.com/client/v4/accounts/` +
      `${this.accountId}/ai/v1/chat/completions`;

    let response: Response;

    try {
      response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiToken}`,
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(90000),
        body: JSON.stringify({
          model: this.model,
          messages: request.messages,
          temperature: request.temperature ?? 0.2,
          max_tokens: 4096,
          stream: false,
          response_format: {
            type: 'json_schema',
            json_schema: request.schema,
          },
        }),
      });
    } catch (error) {
      throw new ServiceUnavailableException(
        `Cloudflare AI request failed: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }

    if (!response.ok) {
      const errorBody = await response.text();

      throw new ServiceUnavailableException(
        `Cloudflare AI returned HTTP ${response.status}: ${errorBody}`,
      );
    }

    const result = await response.json() as {
      choices?: Array<{
        message?: {
          content?: string;
        };
      }>;
    };

    const content = result.choices?.[0]?.message?.content;

    if (!content) {
      throw new InternalServerErrorException(
        'Cloudflare AI returned an empty response',
      );
    }

    try {
      return JSON.parse(content);
    } catch {
      throw new InternalServerErrorException(
        'Cloudflare AI returned invalid JSON',
      );
    }
  }
}