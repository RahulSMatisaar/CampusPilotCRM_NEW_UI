# Mixpanel source-only overlay

This is a narrow overlay for the current working project where `mixpanel-react-native@^4.1.0` is already installed. It intentionally omits package.json, package-lock.json, .env.example, config/env.ts, app.json, tsconfig.json, Firebase files, Android/iOS folders, and all unrelated project files. Copy these source files into the corresponding paths; do not replace the whole CRM project with this overlay.

The central module reads `EXPO_PUBLIC_MIXPANEL_TOKEN` and `EXPO_PUBLIC_MIXPANEL_SERVER_URL` at build time. The server defaults to `https://api-in.mixpanel.com`. Add the token through your own local/EAS configuration; this overlay contains no token.
