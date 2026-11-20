export const ENV = {
  // 1. Localhost URLs:
  // AUTH_API_URL: 'https://localhost:57472/api',
  // LEAD_API_URL: 'https://localhost:7279/api',
  // TENANT_ID: 5,

  // 2. Staging URLs:
  AUTH_API_URL: 'http://114.143.208.204:9097/api',
  LEAD_API_URL: 'http://114.143.208.204:9098/api',
  TENANT_ID: 5,

  // 3. Production URLs:
  // AUTH_API_URL: 'https://app-auth-dev-ci-01-dvabgagudyh5dubj.centralindia-01.azurewebsites.net/api',
  // LEAD_API_URL: 'https://app-lead-dev-ci-01-hqf0c2dhargeekdp.centralindia-01.azurewebsites.net/api',
  // TENANT_ID: 10,

  // 4. Another URLs (Testing Environment 1 - eRelate):
  // AUTH_API_URL: 'https://eduauthapi.erelatelabs.com/api',
  // LEAD_API_URL: 'https://eduleadapi.erelatelabs.com/api',
  // TENANT_ID: 3,
};

export type Environment = typeof ENV;
