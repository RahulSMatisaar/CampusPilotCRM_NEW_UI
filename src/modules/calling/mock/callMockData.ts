import { CallInfo, CallLead } from '../types/calling.types';

export const mockCallInfo: CallInfo = {
  phone: '9876543210',
  callerName: 'Unknown',
  callType: 'incoming',
  callStatus: 'ongoing',
  startTime: '10:30 AM',
};

export const mockNewLead: CallLead = {
  phone: '9876543210',
  name: '',
  email: '',
  course: '',
  program: '',
  status: 'New',
  source: 'Call',
  exists: false,
};
// check git
export const mockExistingLead: CallLead = {
  id: '1',
  phone: '9876543210',
  name: 'Rahul Suryawanshi',
  email: 'suryawanshirahul@gmail.com',
  course: 'MCA',
  program: 'MCA',
  status: 'Hot',
  source: 'Call',
  exists: true,
};