import React from 'react';
import {
  createNativeStackNavigator,
} from '@react-navigation/native-stack';

import DrawerNavigator from './DrawerNavigator';
import EditLeadScreen from '../modules/leads/screens/EditLeadScreen';
import LeadDetailsScreen from '../modules/leads/screens/LeadDetailsScreen';
import AddLeadScreen from '../modules/leads/screens/AddLeadScreen';
import CalendarScreen from '../modules/calendar/screens/CalendarScreen';

import WhatsAppSendScreen from '../modules/whatsapp/screens/WhatsAppSendScreen';

export type AppStackParamList = {
  Main: undefined;

  LeadDetails: any;
  EditLead: any;
  AddLead: any;
  CalendarScreen: any;

  WhatsAppSend: {
    leadId: string;
  };
};

const Stack =
  createNativeStackNavigator<AppStackParamList>();

export default function AppStackNavigator() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen
        name="Main"
        component={DrawerNavigator}
      />

      <Stack.Screen
        name="LeadDetails"
        component={LeadDetailsScreen}
      />

      <Stack.Screen
        name="EditLead"
        component={EditLeadScreen}
      />

      <Stack.Screen
        name="AddLead"
        component={AddLeadScreen}
      />

      <Stack.Screen
        name="CalendarScreen"
        component={CalendarScreen}
      />

      <Stack.Screen
        name="WhatsAppSend"
        component={WhatsAppSendScreen}
      />
    </Stack.Navigator>
  );
}