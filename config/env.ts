export interface EnvConfig {
  AUTH_API_URL: string;
  LEAD_API_URL: string;
  TENANT_ID: string;
}

/**
 * Predefined environment configurations
 */
const ENV_PRESETS: Record<string, EnvConfig> = {
  // 1. Azure Dev / Production (Active user credentials work here)
  azure: {
    AUTH_API_URL: 'https://app-auth-dev-ci-01-dvabgagudyh5dubj.centralindia-01.azurewebsites.net/api',
    LEAD_API_URL: 'https://app-lead-dev-ci-01-hqf0c2dhargeekdp.centralindia-01.azurewebsites.net/api',
    TENANT_ID: '39aff0e7-794e-11f1-b7bc-022bd3b73325',
  },

  // 2. Staging Server (114.143.208.204)
  staging: {
    AUTH_API_URL: 'http://114.143.208.204:9096/api',
    LEAD_API_URL: 'http://114.143.208.204:9094/api',
    TENANT_ID: '39aff0e7-794e-11f1-b7bc-022bd3b73325',
  },

  // 3. Erelate Labs
  erelate: {
    AUTH_API_URL: 'https://eduauthapi.erelatelabs.com/api',
    LEAD_API_URL: 'https://eduleadapi.erelatelabs.com/api',
    TENANT_ID: '3',
  },

  // 4. Localhost
  localhost: {
    AUTH_API_URL: 'https://localhost:57472/api',
    LEAD_API_URL: 'https://localhost:7279/api',
    TENANT_ID: '39aff0e7-794e-11f1-b7bc-022bd3b73325',
  },
};

/**
 * -------------------------------------------------------------------
 * HOW TO CHANGE URLS:
 * -------------------------------------------------------------------
 * Option 1: Choose an environment preset:
 *   'azure' | 'staging' | 'erelate' | 'localhost'
 *
 * Option 2: Set ACTIVE_ENV to 'custom' and edit the custom block below.
 * -------------------------------------------------------------------
 */
const ACTIVE_ENV: string = 'azure';

const CUSTOM_CONFIG: EnvConfig = {
  AUTH_API_URL: 'https://app-auth-dev-ci-01-dvabgagudyh5dubj.centralindia-01.azurewebsites.net/api',
  LEAD_API_URL: 'https://app-lead-dev-ci-01-hqf0c2dhargeekdp.centralindia-01.azurewebsites.net/api',
  TENANT_ID: '39aff0e7-794e-11f1-b7bc-022bd3b73325',
};

function sanitizeUrl(url: string): string {
  return (url || '').trim().replace(/\/+$/, '');
}

const selectedConfig: EnvConfig =
  ACTIVE_ENV === 'custom' || !ENV_PRESETS[ACTIVE_ENV]
    ? CUSTOM_CONFIG
    : ENV_PRESETS[ACTIVE_ENV];

export const ENV: EnvConfig = {
  AUTH_API_URL: sanitizeUrl(selectedConfig.AUTH_API_URL),
  LEAD_API_URL: sanitizeUrl(selectedConfig.LEAD_API_URL),
  TENANT_ID: (selectedConfig.TENANT_ID || '').trim(),
};

console.log(
  `[ENV] Active Target: "${ACTIVE_ENV}" -> Auth: ${ENV.AUTH_API_URL} | Lead: ${ENV.LEAD_API_URL}`
);
