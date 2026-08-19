import React from 'react';
import { View } from 'react-native';
import { Provider } from 'react-redux';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { store } from '../store';
import RootNavigator from '../navigation/RootNavigator';

export default function App() {
  return (
    <SafeAreaProvider>
      <Provider store={store}>
        <NavigationContainer>
          <View style={{ flex: 1, backgroundColor: '#FF8A3D' }}>
            <StatusBar style="light" />
            <RootNavigator />
          </View>
        </NavigationContainer>
      </Provider>
    </SafeAreaProvider>
  );
}