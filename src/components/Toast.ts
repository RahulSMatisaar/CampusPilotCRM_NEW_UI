import { Platform, ToastAndroid } from 'react-native';

export const showToast = (message: string) => {
  if (Platform.OS === 'android') {
    ToastAndroid.showWithGravity(
      message,
      ToastAndroid.SHORT,
      ToastAndroid.BOTTOM,
    );
    return;
  }

  console.warn(`[Toast] ${message}`);
};
