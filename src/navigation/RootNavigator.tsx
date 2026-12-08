import React from 'react';
import { useSelector } from 'react-redux';
import { SafeAreaView } from 'react-native-safe-area-context';

import AuthNavigator from './AuthNavigator';
import CounselorNavigator from '../roles/counselor/navigation/CounselorNavigator';
import ReportingManagerNavigator from '../roles/reporting-manager/navigation/ReportingManagerNavigator';
import AdminNavigator from '../roles/admin/navigation/AdminNavigator';
import { useRole } from '../roles/useRole';

export default function RootNavigator() {
  const isAuthenticated = useSelector(
    (state: any) => state.auth.isAuthenticated
  );
  const role = useRole();

  // Opens the navigation that belongs to the logged-in role.
  const renderMain = () => {
    switch (role) {
      case 'admin':
        return <AdminNavigator />;
      case 'reporting-manager':
        return <ReportingManagerNavigator />;
      default:
        return <CounselorNavigator />;
    }
  };

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: '#FFFFFF' }}
      edges={['top']}
    >
      {isAuthenticated ? renderMain() : <AuthNavigator />}
    </SafeAreaView>
  );
}
