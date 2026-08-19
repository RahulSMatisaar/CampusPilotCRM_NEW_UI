import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import DrawerNavigator from './DrawerNavigator';
import EditLeadScreen from '../modules/leads/screens/EditLeadScreen';
import LeadDetailsScreen from '../modules/leads/screens/LeadDetailsScreen';
import AddLeadScreen from '../modules/leads/screens/AddLeadScreen';
import CalendarScreen from '../modules/calendar/screens/CalendarScreen';
const Stack = createNativeStackNavigator();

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
    </Stack.Navigator>
  );
}