import React from 'react';
import { createDrawerNavigator } from '@react-navigation/drawer';

import DashboardScreen from '../modules/dashboard/screens/DashboardScreen';
import LeadsScreen from '../modules/leads/screens/LeadsScreen';
import ActivitiesScreen from '../modules/activities/screens/ActivitiesScreen';
import WhatsAppScreen from '../modules/whatsapp/screens/WhatsAppScreen';
import AnalyticsScreen from '../modules/analytics/screens/AnalyticsScreen';
import SettingsScreen from '../modules/settings/screens/SettingsScreen';
import BottomTabNavigator from './BottomTabNavigator';

const Drawer = createDrawerNavigator();

export default function DrawerNavigator() {
  return (
    <Drawer.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      <Drawer.Screen
  name="Home"
  component={BottomTabNavigator}
  options={{
    headerShown: false,
  }}
/>
      {/* <Drawer.Screen
        name="Leads"
        component={LeadsScreen}
        options={{
          headerShown: false,
        }}
      />

      <Drawer.Screen
        name="Activities"
        component={ActivitiesScreen}
         options={{
    headerShown: false,
  }}
      />

      <Drawer.Screen
        name="WhatsApp"
        component={WhatsAppScreen}
         options={{
    headerShown: false,
  }}
      />

      <Drawer.Screen
        name="Analytics"
        component={AnalyticsScreen}
         options={{
    headerShown: false,
  }}
      /> */}

      <Drawer.Screen
        name="Settings"
        component={SettingsScreen}
         options={{
    headerShown: false,
  }}
      />
    </Drawer.Navigator>
  );
}