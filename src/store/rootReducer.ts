import authReducer from './slices/authSlice';
import callReducer from './slices/callSlice';
import { combineReducers } from '@reduxjs/toolkit';
 
export const rootReducer = combineReducers({
  auth: authReducer,
  call: callReducer,
});
export type RootState = ReturnType<typeof rootReducer>;