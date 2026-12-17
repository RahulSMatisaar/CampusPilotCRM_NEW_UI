import { Platform } from 'react-native';

import { createMMKV } from 'react-native-mmkv';

import appConfig from '../../../../app.json';

const INSTALLATION_ID_KEY =
  'campusPilot.device.installationId';

const storage =
  createMMKV({
    id: 'campuspilot-device',
  });

/**
 * Random id for this app installation (not a hardware id). The Lead API keys device registrations
 * on it, so one phone maps to one registration however often the user logs in.
 */
export function getInstallationId(): string {
  const existing =
    storage.getString(
      INSTALLATION_ID_KEY,
    );

  if (existing) {
    return existing;
  }

  const random = () =>
    Math.random()
      .toString(36)
      .slice(2, 10);

  const id =
    `cp-${Platform.OS}-${Date.now().toString(36)}-${random()}${random()}`;

  storage.set(
    INSTALLATION_ID_KEY,
    id,
  );

  return id;
}

export interface DeviceDescription {
  platform: 'android' | 'ios';
  appVersion: string;
  osVersion: string;
  deviceModel?: string;
}

export function describeDevice(): DeviceDescription {
  if (Platform.OS === 'ios') {
    const constants =
      (Platform.constants ?? {}) as {
        systemName?: string;
        osVersion?: string;
        interfaceIdiom?: string;
        isMacCatalyst?: boolean;
      };

    const idiom = constants.interfaceIdiom?.toLowerCase();
    const systemName = constants.systemName?.trim();
    const deviceType =
      constants.isMacCatalyst || idiom === 'mac'
        ? 'Mac'
        : idiom === 'pad' || systemName === 'iPadOS'
          ? 'iPad'
          : idiom === 'phone' || !idiom
            ? 'iPhone'
            : constants.interfaceIdiom!;

    const model =
      ['Apple', deviceType]
        .filter(Boolean)
        .join(' ')
        .trim();

    return {
      platform: 'ios',
      appVersion:
        appConfig.expo.version,
      osVersion:
        String(
          constants.osVersion ??
            Platform.Version ??
            '',
        ),
      deviceModel:
        model || 'Apple iPhone',
    };
  }

  const constants =
    Platform.constants as {
      Model?: string;
      Manufacturer?: string;
      Release?: string;
    };

  const model =
    [constants.Manufacturer, constants.Model]
      .filter(Boolean)
      .join(' ')
      .trim();

  return {
    platform: 'android',
    appVersion:
      appConfig.expo.version,
    osVersion:
      String(
        constants.Release ??
          Platform.Version,
      ),
    deviceModel:
      model || undefined,
  };
}
