export interface PbxServerConfig {
  wsUri: string;
  sipDomain: string;
  reRegisterIntervalSec: number;
  reconnectTimeoutMs: number;
}

export const PBX_CONFIG = {
  wsUri:
    process.env.EXPO_PUBLIC_ASTERISK_WSS_URI ??
    'wss://localhost:8089/ws',

  sipDomain:
    process.env.EXPO_PUBLIC_ASTERISK_SIP_DOMAIN ??
    'localhost',

  reRegisterIntervalSec: 90,

  reconnectTimeoutMs: 8000,
};