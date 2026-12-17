import React, {
  useRef,
  useState,
} from 'react';

import * as SecureStore from 'expo-secure-store';
import {
  View,
  StyleSheet,
  FlatList,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  ViewToken,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import OnboardingSlide from '../components/OnboardingSlide';
import PaginationDots from '../components/PaginationDots';
import { onboardingData } from '../constants/onboardingData';
import { trackGoogleAnalyticsEvent } from '../../../firebase/analytics';

export default function IntroScreen({ navigation }: any) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const flatListRef = useRef<FlatList>(null);

  const [currentIndex, setCurrentIndex] = useState(0);

  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      if (viewableItems[0] && viewableItems[0].index !== null) {
        setCurrentIndex(viewableItems[0].index);
      }
    }
  ).current;

  const viewabilityConfig = useRef({
    viewAreaCoveragePercentThreshold: 50,
  }).current;

  const persistOnboardingCompleted = async () => {
    try {
      await SecureStore.setItemAsync(
        'onboardingCompleted',
        'true',
      );
    } catch (error) {
      console.warn(
        '[IntroScreen] Failed to persist onboarding state to SecureStore:',
        error,
      );
    }
  };

  const nextSlide = async () => {
    if (
      currentIndex <
      onboardingData.length - 1
    ) {
      flatListRef.current?.scrollToIndex({
        index: currentIndex + 1,
        animated: true,
      });

      return;
    }

    await persistOnboardingCompleted();
    void trackGoogleAnalyticsEvent('intro_completed', { skipped: false });

    navigation.replace('Login');
  };

  const skip = async () => {
    await persistOnboardingCompleted();
    void trackGoogleAnalyticsEvent('intro_completed', { skipped: true });

    navigation.replace('Login');
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={[
          styles.skipButton,
          { marginTop: Platform.OS === 'ios' ? 12 : Math.max(insets.top + 8, 48) },
        ]}
        hitSlop={
          Platform.OS === 'ios'
            ? { top: 8, bottom: 8, left: 8, right: 8 }
            : undefined
        }
        onPress={skip}
        accessibilityRole="button"
        accessibilityLabel="Skip intro"
      >
        <Text
          style={styles.skipText}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
        >
          Skip
        </Text>
      </TouchableOpacity>

      <FlatList
        ref={flatListRef}
        data={onboardingData}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        bounces={false}
        keyExtractor={(item) => item.id}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        getItemLayout={(_, index) => ({
          length: width,
          offset: width * index,
          index,
        })}
        renderItem={({ item }) => (
          <View style={{ width }}>
            <OnboardingSlide
              title={item.title}
              description={item.description}
              animation={item.animation}
            />
          </View>
        )}
      />

      <PaginationDots
        total={onboardingData.length}
        activeIndex={currentIndex}
      />

      <TouchableOpacity
        style={[
          styles.button,
          { marginBottom: Math.max(insets.bottom + 16, 36) },
        ]}
        onPress={nextSlide}
        accessibilityRole="button"
        accessibilityLabel={
          currentIndex === onboardingData.length - 1
            ? 'Get Started'
            : 'Next'
        }
      >
        <Text
          style={styles.buttonText}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
        >
          {currentIndex === onboardingData.length - 1
            ? 'Get Started'
            : 'Next'}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },

  skipButton: {
    alignSelf: 'flex-end',
    marginRight: 24,
    paddingVertical: 6,
    paddingHorizontal: 10,
  },

  skipText: {
    color: '#6B7280',
    fontSize: 16,
  },

  button: {
    backgroundColor: '#596AF0',
    marginHorizontal: 24,
    height: 52,
    borderRadius: 26,
    justifyContent: 'center',
    alignItems: 'center',
  },

  buttonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 16,
  },
});
