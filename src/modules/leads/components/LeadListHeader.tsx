import React from 'react';

import AppHeader from '../../../components/AppHeader';

interface Props {
  navigation?: any;
  totalRecords: number;
}

export default function LeadListHeader({ totalRecords }: Props) {
  return (
    <AppHeader
      title="Leads"
      subtitle={`${Number(totalRecords || 0).toLocaleString('en-IN')} Total Leads`}
    />
  );
}
