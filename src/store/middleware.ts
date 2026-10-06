import type {
  Middleware,
} from '@reduxjs/toolkit';

export const middleware: Middleware =
  _store =>
  next =>
  action => {
    return next(action);
  };