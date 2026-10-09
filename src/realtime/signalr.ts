import {
  HubConnection,
  HubConnectionBuilder,
  HubConnectionState,
  LogLevel,
} from '@microsoft/signalr';

import { API_ENDPOINTS } from '../../config/endpoints';

/*
 * CallingHub client (Lead API /hubs/calling) for the mobile call trigger.
 * While connected the device is "online": call requests from the web arrive instantly as
 * "TriggerCall", and a periodic Heartbeat keeps the online status fresh on the server.
 */

const RETRY_DELAY_MS = 15000;

export interface CallingHubOptions {
  deviceId: string;
  getAccessToken: () => string | null;
  heartbeatIntervalSeconds: number;
  onTriggerCall: (data: Record<string, unknown>) => void;
}

class CallingHubClient {
  private connection: HubConnection | null = null;

  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;

  private retryTimer: ReturnType<typeof setTimeout> | null = null;

  private stopped = true;

  get isConnected(): boolean {
    return this.connection?.state === HubConnectionState.Connected;
  }

  /** start() was called and stop() was not (the connection may be reconnecting). */
  get isStarted(): boolean {
    return !this.stopped && this.connection !== null;
  }

  async start(options: CallingHubOptions): Promise<void> {
    await this.stop();
    this.stopped = false;

    const url =
      `${API_ENDPOINTS.REALTIME.CALLING_HUB}?clientType=mobile&deviceId=${encodeURIComponent(options.deviceId)}`;

    const connection =
      new HubConnectionBuilder()
        .withUrl(url, {
          // Read on every (re)connect so a newer token is used.
          accessTokenFactory: () => options.getAccessToken() ?? '',
        })
        .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
        .configureLogging(LogLevel.Warning)
        .build();

    connection.on('TriggerCall', options.onTriggerCall);

    connection.onclose(() => {
      if (!this.stopped) {
        this.scheduleRetry();
      }
    });

    this.connection = connection;

    await this.connect();

    const intervalMs =
      Math.max(options.heartbeatIntervalSeconds, 10) * 1000;

    this.heartbeatTimer = setInterval(() => {
      if (this.isConnected) {
        this.connection
          ?.invoke('Heartbeat')
          .catch(error => console.warn('[CallingHub] Heartbeat failed:', error));
      }
    }, intervalMs);
  }

  /** Reconnects after the OS suspended the app (call when it returns to the foreground). */
  ensureConnected(): void {
    if (
      !this.stopped &&
      this.connection?.state === HubConnectionState.Disconnected
    ) {
      void this.connect();
    }
  }

  async stop(): Promise<void> {
    this.stopped = true;

    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }

    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }

    const connection = this.connection;
    this.connection = null;

    if (connection) {
      try {
        await connection.stop();
      } catch {
        // Already closed.
      }
    }
  }

  private async connect(): Promise<void> {
    const connection = this.connection;
    if (!connection || connection.state !== HubConnectionState.Disconnected) {
      return;
    }

    try {
      await connection.start();
    } catch (error) {
      console.warn('[CallingHub] Connection failed; retrying:', error);
      this.scheduleRetry();
    }
  }

  private scheduleRetry(): void {
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
    }

    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      if (!this.stopped) {
        void this.connect();
      }
    }, RETRY_DELAY_MS);
  }
}

export const callingHubClient =
  new CallingHubClient();
