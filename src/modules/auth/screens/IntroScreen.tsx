import React, {
  useRef,
  useState,
} from 'react';

import * as SecureStore from 'expo-secure-store';
import {
  View,
  StyleSheet,
  FlatList,
  Dimensions,
  Text,
  TouchableOpacity,
} from 'react-native';

import OnboardingSlide from '../components/OnboardingSlide';
import PaginationDots from '../components/PaginationDots';
import { onboardingData } from '../constants/onboardingData';

const { width } = Dimensions.get('window');

export default function IntroScreen({ navigation }: any) {
  const flatListRef = useRef<FlatList>(null);

  const [currentIndex, setCurrentIndex] = useState(0);

  const onViewableItemsChanged = useRef(
    ({ viewableItems }: any) => {
      if (viewableItems[0]) {
        setCurrentIndex(viewableItems[0].index);
      }
    }
  ).current;

const nextSlide = async () => {
  if (
    currentIndex <
    onboardingData.length - 1
  ) {
    flatListRef.current?.scrollToIndex({
      index: currentIndex + 1,
    });

    return;
  }

  await SecureStore.setItemAsync(
    'onboardingCompleted',
    'true',
  );

  navigation.replace('Login');
};

 const skip = async () => {
  await SecureStore.setItemAsync(
    'onboardingCompleted',
    'true',
  );

  navigation.replace('Login');
};

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={styles.skipButton}
        onPress={skip}
      >
        <Text style={styles.skipText}>Skip</Text>
      </TouchableOpacity>

      <FlatList
        ref={flatListRef}
        data={onboardingData}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(item) => item.id}
        onViewableItemsChanged={onViewableItemsChanged}
        renderItem={({ item }) => (
          <View style={{ width }}>
            <OnboardingSlide
              title={item.title}
              description={item.description}
              image={item.image}
            />
          </View>
        )}
      />

      <PaginationDots
        total={onboardingData.length}
        activeIndex={currentIndex}
      />

      <TouchableOpacity
        style={styles.button}
        onPress={nextSlide}
      >
        <Text style={styles.buttonText}>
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
    marginTop: 60,
    marginRight: 24,
  },

  skipText: {
    color: '#6B7280',
    fontSize: 16,
  },

  button: {
    backgroundColor: '#596AF0',
    marginHorizontal: 24,
    marginBottom: 40,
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