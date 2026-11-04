import React from 'react';
import { useSelector } from 'react-redux';
import type { RootState } from '../../../store';
import AppHeader from '../../../components/AppHeader';

export default function DashboardHeader(_props: { navigation?: any }) {
  const user = useSelector((state: RootState) => state.auth.user);
  const fullName = user?.fullName?.trim() || user?.username?.trim() || 'Counsellor';
  const firstName = fullName.split(/\s+/)[0];
  const date = new Date().toLocaleDateString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long',
  });

  return <AppHeader title={`Hi, ${firstName}`} subtitle={date} />;
}
