export type DeploymentEnvironment = 'development' | 'staging' | 'production' | 'test';

export interface EnvValidationResult {
  valid: boolean;
  environment: DeploymentEnvironment;
  errors: string[];
  warnings: string[];
  checks: {
    requireApiAuth: boolean;
    hasGeminiKey: boolean;
    hasAppUrl: boolean;
    hasCorsAllowlist: boolean;
  };
}

export function validateServerEnvironment(
  env: Record<string, string | undefined>
): EnvValidationResult {
  const rawEnv = (env.NODE_ENV ?? 'development').toLowerCase();
  const environment: DeploymentEnvironment =
    rawEnv === 'production'
      ? 'production'
      : rawEnv === 'staging'
      ? 'staging'
      : rawEnv === 'test'
      ? 'test'
      : 'development';

  const errors: string[] = [];
  const warnings: string[] = [];

  const requireApiAuth = env.REQUIRE_API_AUTH === 'true';
  const hasGeminiKey = Boolean(env.GEMINI_API_KEY && env.GEMINI_API_KEY.trim().length > 0);
  const hasAppUrl = Boolean(env.APP_URL && env.APP_URL.trim().length > 0);
  const hasCorsAllowlist = Boolean(
    env.CORS_ALLOWED_ORIGINS && env.CORS_ALLOWED_ORIGINS.trim().length > 0
  );

  if (environment === 'production' || environment === 'staging') {
    if (!requireApiAuth) {
      errors.push(`${environment} requires REQUIRE_API_AUTH=true.`);
    }
    if (!hasAppUrl && !hasCorsAllowlist) {
      errors.push(`${environment} requires APP_URL or CORS_ALLOWED_ORIGINS to restrict CORS.`);
    }
    if (!hasGeminiKey) {
      warnings.push('GEMINI_API_KEY is not configured; AI research synthesis will return 503.');
    }
  } else {
    if (!hasGeminiKey) {
      warnings.push('GEMINI_API_KEY not set in local environment; AI endpoints run in unavailable/fallback mode.');
    }
  }

  return {
    valid: errors.length === 0,
    environment,
    errors,
    warnings,
    checks: {
      requireApiAuth,
      hasGeminiKey,
      hasAppUrl,
      hasCorsAllowlist,
    },
  };
}
