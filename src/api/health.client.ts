import { expect, type APIRequestContext } from '@playwright/test';

export interface HealthCheckResult {
  url: string;
  status: number;
  ok: boolean;
  latencyMs: number;
}

/**
 * Lightweight API client for deterministic pre-flight health checks and
 * environment verification. Helps separate infra outages from product bugs.
 */
export class HealthClient {
  private readonly request: APIRequestContext;
  private readonly healthUrl: string;

  constructor(request: APIRequestContext, healthUrl?: string) {
    this.request = request;
    this.healthUrl =
      healthUrl ??
      process.env.API_HEALTH_URL ??
      process.env.BASE_URL ??
      'https://www.saucedemo.com';
  }

  async checkAvailability(): Promise<HealthCheckResult> {
    const start = Date.now();
    const response = await this.request.get(this.healthUrl);
    return {
      url: this.healthUrl,
      status: response.status(),
      ok: response.ok(),
      latencyMs: Date.now() - start,
    };
  }

  async assertHealthy(): Promise<HealthCheckResult> {
    const result = await this.checkAvailability();
    expect(result.ok, `SUT health check failed for ${result.url} (HTTP ${result.status})`).toBe(
      true,
    );
    return result;
  }
}
