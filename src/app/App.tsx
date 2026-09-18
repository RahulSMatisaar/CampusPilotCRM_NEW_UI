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
import {  recordingDetector,} from '../modules/calling/services/recordingDetector';
function PhoneCallMonitor() {
  useEffect(() => {
    const initialize = async () => {
      try {
        await recordingEngine.initializeStorage();
      
        await phoneCallService.initialize();
        await recordingDetector.start();
      } catch (error) {
        console.warn(
          '[App] Failed to initialize recording storage:',
          error,
        );
        
      }
    };

    void initialize();

    return () => {
  recordingDetector.stop();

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
              backgroundColor: '#596AF0',
              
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