import React from 'react';

import AppStackNavigator from '../../../navigation/AppStackNavigator';

/*
 * The counselor's navigation. Today this is exactly the app as it
 * already works. The counselor's own tab list will live here later
 * (step 2: Home, Leads, Follow-ups, Reports, Profile).
 */
export default function CounselorNavigator() {
  return <AppStackNavigator />;
}
