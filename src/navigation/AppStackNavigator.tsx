import React from 'react';
import {
  createNativeStackNavigator, 
} from '@react-navigation/native-stack';
import { useNavigation, useRoute } from '@react-navigation/native';

import DrawerNavigator from './DrawerNavigator';
import EditLeadScreen from '../modules/leads/screens/EditLeadScreen';
import LeadDetailsScreen from '../modules/leads/screens/LeadDetailsScreen';
import AddLeadScreen from '../modules/leads/screens/AddLeadScreen';
import QuickLeadScreen from '../modules/leads/screens/QuickLeadScreen';
import LeadFilterScreen from '../modules/leads/components/LeadFilterScreen';
import CalendarScreen from '../modules/calendar/screens/CalendarScreen';
import WhatsAppSendScreen from '../modules/whatsapp/screens/WhatsAppSendScreen';
import EmailScreen from '../modules/email/screens/EmailScreen';
import EmailPreviewScreen from '../modules/email/screens/EmailPreviewScreen';
import SmsSendScreen from '../modules/sms/screens/SmsSendScreen';
import NotificationsScreen from '../modules/notifications/screens/NotificationsScreen';

export type AppStackParamList = {
  Main: undefined;
  Alerts: undefined;

  LeadFilterScreen: {
    initialFilters?: any;
    onApply?: (filters: any) => void;
  } | undefined;

  LeadDetails: any;
  EditLead: any;
  AddLead: any;
  QuickLead: undefined;
  CalendarScreen: any;

  WhatsAppSend: {
    leadId: string;
  };

  SmsSend: {
    leadId: string | number;
    leadMobile?: string;
    leadName?: string;
  };

  Email: {
    leadId: string;
    leadEmail?: string;
    leadName?: string;
  };

  EmailPreview: {
    leadId: string;
    leadEmail?: string;
    templateId: string;
    templateName: string;
  };
};

const Stack =
  createNativeStackNavigator<AppStackParamList>();

/*
 * Wrapper for LeadFilterScreen so it always receives
 * the required `onBack` and `onApply` props.
 */
function LeadFilterScreenWrapper() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();

  const externalOnApply = route.params?.onApply;
  const initialFilters = route.params?.initialFilters;

  const handleBack = () => {
    navigation.goBack();
  };

  const handleApply = (filters: any) => {
    if (typeof externalOnApply === 'function') {
      externalOnApply(filters);
    }

    /*
     * Just go back to the previous screen (LeadsScreen).
     * The parent already updated its state via externalOnApply.
     */
    navigation.goBack();
  };

  return (
    <LeadFilterScreen
      onBack={handleBack}
      onApply={handleApply}
      initialFilters={initialFilters}
    />
  );
}

export default function AppStackNavigator() {
  return (
    <Stack.Navigator
      initialRouteName="Main"
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen
        name="Main"
        component={DrawerNavigator}
      />

      <Stack.Screen
        name="Alerts"
        component={NotificationsScreen}
      />

      <Stack.Screen
        name="LeadDetails"
        component={LeadDetailsScreen}
      />

      <Stack.Screen
        name="LeadFilterScreen"
        component={LeadFilterScreenWrapper}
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
        name="QuickLead"
        component={QuickLeadScreen}
      />
      
      

      <Stack.Screen
        name="CalendarScreen"
        component={CalendarScreen}
      />

      <Stack.Screen
        name="WhatsAppSend"
        component={WhatsAppSendScreen}
      />

      <Stack.Screen
        name="Email"
        component={EmailScreen}
      />

      <Stack.Screen
        name="SmsSend"
        component={SmsSendScreen}
      />

      <Stack.Screen
        name="EmailPreview"
        component={EmailPreviewScreen}
      />
    </Stack.Navigator>
  );
}