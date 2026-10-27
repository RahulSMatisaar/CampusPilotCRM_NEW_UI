
import React from 'react';
import { TouchableOpacity, View, Text, StyleSheet } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import DashboardScreen from '../modules/dashboard/screens/DashboardScreen';
import LeadsScreen from '../modules/leads/screens/LeadsScreen';
import ActivitiesScreen from '../modules/activities/screens/ActivitiesScreen';
import WhatsAppScreen from '../modules/whatsapp/screens/WhatsAppScreen';
import AnalyticsScreen from '../modules/analytics/screens/AnalyticsScreen';

const Tab = createBottomTabNavigator();

// Temporary screen until the Follow-ups module is created.
// Replace this component with the real FollowUpsScreen import later.
function FollowUpsPlaceholderScreen() {
  return (
    <View style={styles.placeholderContainer}>
      <MaterialIcons name="event-available" size={42} color="#596AF0" />
      <Text style={styles.placeholderTitle}>Follow-ups</Text>
      <Text style={styles.placeholderText}>
        The Follow-ups screen will be added here.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  placeholderContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 24,
  },
  placeholderTitle: {
    marginTop: 12,
    fontSize: 20,
    fontWeight: '600',
    color: '#111827',
  },
  placeholderText: {
    marginTop: 6,
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
  },
});

export default function BottomTabNavigator() {
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      initialRouteName="Leads"
      screenOptions={({ route }) => ({
        headerShown: false,

        tabBarActiveTintColor: '#596AF0',
        tabBarInactiveTintColor: '#9CA3AF',

        // Replace the default Android ripple/highlight with no press shadow.
        tabBarButton: ({ delayLongPress, ...props }: any) => (
          <TouchableOpacity
            {...props}
            delayLongPress={delayLongPress ?? undefined}
            activeOpacity={1}
          />
        ),

        tabBarStyle: {
          height: 60 + insets.bottom,
          paddingBottom: Math.max(insets.bottom, 8),
          paddingTop: 8,
          elevation: 0,
          shadowOpacity: 0,
          borderTopWidth: 0,
        },

        tabBarIcon: ({ color, size }) => {
          // WhatsApp uses MaterialCommunityIcons
          if (route.name === 'WhatsApp') {
            return (
              <MaterialCommunityIcons
                name="whatsapp"
                size={size}
                color={color}
              />
            );
          }

          // All other tabs use MaterialIcons
          let iconName: React.ComponentProps<
            typeof MaterialIcons
          >['name'];

          switch (route.name) {
            case 'Dashboard':
              iconName = 'dashboard';
              break;

            case 'Leads':
              iconName = 'groups';
              break;

            case 'Activities':
              iconName = 'event-note';
              break;

            case 'FollowUps':
              iconName = 'event-available';
              break;

            case 'Analytics':
              iconName = 'analytics';
              break;

            default:
              iconName = 'dashboard';
          }

          return (
            <MaterialIcons
              name={iconName}
              size={size}
              color={color}
            />
          );
        },
      })}
    >
      {/*
      <Tab.Screen
        name="Dashboard"
        component={DashboardScreen}
      />
      */}

      <Tab.Screen
        name="Leads"
        component={LeadsScreen}
      />

      <Tab.Screen
        name="FollowUps"
        component={FollowUpsPlaceholderScreen}
        options={{ tabBarLabel: 'Follow-ups' }}
      />

      <Tab.Screen
        name="WhatsApp"
        component={WhatsAppScreen}
      />

      {/*
      <Tab.Screen
        name="Analytics"
        component={AnalyticsScreen}
      />
      */}
    </Tab.Navigator>
  );
}
