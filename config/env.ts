/**
 * LeadNest Environment Configuration
 *
 * Values are injected at bundle/build time via:
 * 1. Local .env file (for local development, excluded from Git)
 * 2. EAS Build profile environment variables in eas.json
 * 3. Safe fallback defaults for development and staging
 *
 * PRODUCTION BUILDS FAIL CLOSED:
 * When EXPO_PUBLIC_APP_ENV is set to 'production', all production variables
 * (AUTH_API_URL, LEAD_API_URL, and TENANT_ID === 10) must be explicitly provided
 * and validated with HTTPS. Missing or invalid production variables trigger an immediate
 * fatal error, preventing silent fallback to staging endpoints.
 */

type AppEnvironment = 'development' | 'staging' | 'production';

// Direct static access for Expo/Metro build-time replacement
const RAW_APP_ENV = process.env.EXPO_PUBLIC_APP_ENV;
const RAW_AUTH_URL = process.env.EXPO_PUBLIC_AUTH_API_URL;
const RAW_LEAD_URL = process.env.EXPO_PUBLIC_LEAD_API_URL;
const RAW_TENANT_ID = process.env.EXPO_PUBLIC_TENANT_ID;

const APP_ENV: AppEnvironment = (
  RAW_APP_ENV && RAW_APP_ENV.trim()
    ? RAW_APP_ENV.trim().toLowerCase()
    : 'staging'
) as AppEnvironment;

function resolveConfig() {
  const isProduction = APP_ENV === 'production';

  if (isProduction) {
    const authUrl = RAW_AUTH_URL?.trim();
    const leadUrl = RAW_LEAD_URL?.trim();
    const tenantIdStr = RAW_TENANT_ID?.trim();
    const tenantIdNum = tenantIdStr ? Number(tenantIdStr) : NaN;

    if (!authUrl) {
      throw new Error(
        '[LeadNest Config] Fatal: EXPO_PUBLIC_AUTH_API_URL is required for production builds.',
      );
    }
    if (!authUrl.startsWith('https://')) {
      throw new Error(
        `[LeadNest Config] Fatal: Production AUTH_API_URL must use HTTPS. Received: ${authUrl}`,
      );
    }

    if (!leadUrl) {
      throw new Error(
        '[LeadNest Config] Fatal: EXPO_PUBLIC_LEAD_API_URL is required for production builds.',
      );
    }
    if (!leadUrl.startsWith('https://')) {
      throw new Error(
        `[LeadNest Config] Fatal: Production LEAD_API_URL must use HTTPS. Received: ${leadUrl}`,
      );
    }

    if (!tenantIdStr || (tenantIdNum !== 10 && tenantIdStr !== '10')) {
      throw new Error(
        `[LeadNest Config] Fatal: Production EXPO_PUBLIC_TENANT_ID must be 10. Received: ${tenantIdStr || 'undefined'}`,
      );
    }

    return {
      APP_ENV: 'production' as const,
      AUTH_API_URL: authUrl,
      LEAD_API_URL: leadUrl,
      TENANT_ID: 10,
    };
  }

  // Development and Staging fallback defaults (Testing Environment 2 - Staging Server)
  const authUrl =
    RAW_AUTH_URL && RAW_AUTH_URL.trim()
      ? RAW_AUTH_URL.trim()
      : 'http://114.143.208.204:9097/api';

  const leadUrl =
    RAW_LEAD_URL && RAW_LEAD_URL.trim()
      ? RAW_LEAD_URL.trim()
      : 'http://114.143.208.204:9098/api';

  const rawTenant = RAW_TENANT_ID && RAW_TENANT_ID.trim();
  const tenantId = rawTenant
    ? isNaN(Number(rawTenant))
      ? rawTenant
      : Number(rawTenant)
    : 5;

  return {
    APP_ENV,
    AUTH_API_URL: authUrl,
    LEAD_API_URL: leadUrl,
    TENANT_ID: tenantId,
  };
}

export const ENV = resolveConfig();

export type Environment = typeof ENV;
