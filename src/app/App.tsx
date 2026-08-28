import React, { useEffect } from 'react';
import { View } from 'react-native';
import {Provider,} from 'react-redux';
import {  NavigationContainer,} from '@react-navigation/native';
import {  SafeAreaProvider,} from 'react-native-safe-area-context';
import {  StatusBar,} from 'expo-status-bar';
import {  store,} from '../store';
import RootNavigator from '../navigation/RootNavigator';
import {phoneCallService,} from '../modules/calling/services/phoneCallService';
import {recordingEngine,} from '../modules/calling/services/recordingEngine';
import { dialerService,} from '../modules/calling/services/dialerService';

function PhoneCallMonitor() {
  useEffect(() => {
    const initialize = async () => {
      try {
        await recordingEngine.initializeStorage();

        await phoneCallService.initialize();
        const recentRecordings =
  await dialerService.getRecentAudioRecordings(
    Date.now() - 10 * 60 * 1000,
  );

console.log(
  '[TEST] Recent MediaStore recordings:',
  JSON.stringify(
    recentRecordings,
    null,
    2,
  ),
);
      } catch (error) {
        console.warn(
          '[App] Failed to initialize recording storage:',
          error,
        );
      }
    };

    void initialize();

    return () => {
      void phoneCallService.dispose();
    };
  }, []);

  return null;
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Provider store={store}>
        <PhoneCallMonitor />

        <NavigationContainer>
          <View
            style={{
              flex: 1,
              backgroundColor: '#FF8A3D',
            }}
          >
            <StatusBar style="light" />

            <RootNavigator />
          </View>
        </NavigationContainer>
      </Provider>
    </SafeAreaProvider>
  );
}