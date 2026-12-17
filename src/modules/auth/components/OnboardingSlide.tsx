import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  useWindowDimensions,
  Platform,
} from 'react-native';
import LottieView from 'lottie-react-native';

interface Props {
  title: string;
  description: string;
  animation: any;
}

export default function OnboardingSlide({
  title,
  description,
  animation,
}: Props) {
  const { width, height } = useWindowDimensions();

  // Responsive scaling to fit different screen sizes without distortion or overflow
  const animationHeight = Math.min(Math.max(height * 0.35, 200), 320);
  const animationWidth = Math.min(width * 0.85, 340);

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.animationWrapper,
          {
            width: animationWidth,
            height: animationHeight,
          },
        ]}
      >
        <LottieView
          source={animation}
          autoPlay
          loop
          style={styles.animation}
          resizeMode="contain"
        />
      </View>

      <Text
        style={styles.title}
        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
      >
        {title}
      </Text>
      <Text
        style={styles.description}
        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
      >
        {description}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    backgroundColor: '#FFFFFF',
  },

  animationWrapper: {
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },

  animation: {
    width: '100%',
    height: '100%',
  },

  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 12,
    textAlign: 'center',
  },

  description: {
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
    color: '#6B7280',
    paddingHorizontal: 8,
  },
});
