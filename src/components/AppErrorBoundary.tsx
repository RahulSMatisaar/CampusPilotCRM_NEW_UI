import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { reportError } from '../firebase/crashlytics';

type Props = { children: React.ReactNode };
type State = { hasError: boolean };

/**
 * Last-resort catch for render errors: reports them to Crashlytics as non-fatals (with the component stack)
 * and shows a retry screen instead of a white screen / app close.
 */
export default class AppErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    reportError(error, `[ErrorBoundary] Render error${info.componentStack ? `\n${info.componentStack}` : ''}`);
  }

  private retry = () => this.setState({ hasError: false });

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <View style={styles.container}>
        <Text
          style={styles.title}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
        >
          Something went wrong
        </Text>
        <Text
          style={styles.message}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
        >
          The problem has been reported. Please try again.
        </Text>
        <TouchableOpacity
          style={styles.button}
          onPress={this.retry}
          activeOpacity={0.8}
          accessibilityRole={Platform.OS === 'ios' ? 'button' : undefined}
        >
          <Text
            style={styles.buttonText}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            Try again
          </Text>
        </TouchableOpacity>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: '#FFFFFF',
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 8,
  },
  message: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 24,
  },
  button: {
    backgroundColor: '#596AF0',
    borderRadius: 8,
    paddingHorizontal: 24,
    paddingVertical: 12,
    ...(Platform.OS === 'ios'
      ? {
          minHeight: 44,
          justifyContent: 'center',
          alignItems: 'center',
          shadowColor: '#596AF0',
          shadowOffset: { width: 0, height: 3 },
          shadowOpacity: 0.2,
          shadowRadius: 6,
        }
      : null),
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
});
