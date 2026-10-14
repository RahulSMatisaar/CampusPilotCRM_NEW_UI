import React from 'react';

import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';

import {
  createDrawerNavigator,
  DrawerContentScrollView,
  DrawerItemList,
} from '@react-navigation/drawer';

import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import SettingsScreen from '../modules/settings/screens/SettingsScreen';

import BottomTabNavigator from './BottomTabNavigator';

import {
  useDispatch,
  useSelector,
} from 'react-redux';

import type {
  AppDispatch,
  RootState,
} from '../store';

import { logoutApi } from '../api/authApi';
import { mobileCallingSession } from '../modules/calling/services/mobileCallingSession';
import { CacheManager } from '../services/cache';

import {
  logout,
} from '../store/slices/authSlice';

import LogoutSheet from '../modules/auth/screens/LogoutSheet';

import {
  SafeAreaView,
} from 'react-native-safe-area-context';


const Drawer =
  createDrawerNavigator();


function CustomDrawerContent(
  props: any,
) {

  const dispatch =
    useDispatch<AppDispatch>();

  const [
    logoutVisible,
    setLogoutVisible,
  ] = React.useState(false);

  const refreshToken =
    useSelector(
      (state: RootState) =>
        state.auth.refreshToken,
    );


  const handleLogout =
    async () => {

      try {

        // Stop routing web "Call" clicks to this phone (needs the still-valid token).
        await mobileCallingSession.stop({
          unregister: true,
        });

        if (refreshToken) {

          await logoutApi(
            refreshToken,
          );

        }

      } catch (error) {

        console.log(
          'Logout API Error:',
          error,
        );

      } finally {

        CacheManager.clearAll();

        setLogoutVisible(false);

        dispatch(logout());
      }
    };


  return (
    <View style={styles.container}>

      <DrawerContentScrollView
        {...props}
        contentContainerStyle={
          styles.drawerContent
        }
      >
        <DrawerItemList
          {...props}
        />
      </DrawerContentScrollView>


      {/* Logout */}

      <SafeAreaView
        edges={['bottom']}
        style={styles.bottomSafeArea}
      >

        <View
          style={styles.bottomSection}
        >

          <TouchableOpacity
            style={styles.logoutButton}
            onPress={() =>
              setLogoutVisible(true)
            }
            activeOpacity={0.7}
          >

            <MaterialIcons
              name="logout"
              size={24}
              color="#DC2626"
            />

            <Text
              style={styles.logoutText}
            >
              Logout
            </Text>

          </TouchableOpacity>

        </View>

      </SafeAreaView>


      {/* Logout confirmation */}

      <LogoutSheet
        visible={logoutVisible}
        onCancel={() =>
          setLogoutVisible(false)
        }
        onLogout={handleLogout}
      />

    </View>
  );
}


export default function DrawerNavigator() {

  return (
    <Drawer.Navigator
      drawerContent={(props) => (
        <CustomDrawerContent
          {...props}
        />
      )}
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


const styles =
  StyleSheet.create({

    container: {
      flex: 1,
    },


    drawerContent: {
      flexGrow: 1,
    },


    /*
     * Safe area for the
     * bottom drawer section.
     */

    bottomSafeArea: {
      backgroundColor: '#FFFFFF',
    },


    bottomSection: {
      borderTopWidth: 1,
      borderTopColor: '#E5E7EB',
      paddingHorizontal: 16,
      paddingVertical: 16,
    },


    logoutButton: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 12,
      paddingHorizontal: 8,
    },


    logoutText: {
      marginLeft: 16,
      fontSize: 16,
      fontWeight: '600',
      color: '#DC2626',
    },

  });