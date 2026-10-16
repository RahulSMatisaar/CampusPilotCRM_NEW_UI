import React, { createContext, useContext, useEffect, useRef } from 'react';
import {
  Animated,
  DimensionValue,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';

// Shared animation context for synchronized pulsing across multiple skeletons
interface SkeletonContextType {
  animatedValue: Animated.Value;
}

const SkeletonContext = createContext<SkeletonContextType | null>(null);

export interface SkeletonGroupProps {
  children: React.ReactNode;
  duration?: number;
}

/**
 * Synchronizes the animation clock across all child Skeleton elements.
 * Runs 1 single 60fps native animation loop instead of N separate loops.
 */
export function SkeletonGroup({ children, duration = 1200 }: SkeletonGroupProps) {
  const animatedValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(animatedValue, {
          toValue: 1,
          duration,
          useNativeDriver: true,
        }),
        Animated.timing(animatedValue, {
          toValue: 0,
          duration,
          useNativeDriver: true,
        }),
      ]),
    );

    animation.start();

    return () => {
      animation.stop();
    };
  }, [animatedValue, duration]);

  return (
    <SkeletonContext.Provider value={{ animatedValue }}>
      {children}
    </SkeletonContext.Provider>
  );
}

export type SkeletonVariant = 'rectangular' | 'circular' | 'rounded' | 'text';

export interface SkeletonProps {
  width?: DimensionValue;
  height?: DimensionValue;
  borderRadius?: number;
  variant?: SkeletonVariant;
  style?: StyleProp<ViewStyle>;
  color?: string;
  highlightColor?: string;
  duration?: number;
}

/**
 * High performance atomic Skeleton bone component.
 * Uses native driver for buttery smooth 60fps animations with zero jank.
 */
export function Skeleton({
  width = '100%',
  height = 16,
  borderRadius,
  variant = 'rounded',
  style,
  color = '#E6E8EF',
  highlightColor = '#F2F4F8',
  duration = 1200,
}: SkeletonProps) {
  const groupContext = useContext(SkeletonContext);
  const localAnimatedValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (groupContext) return;

    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(localAnimatedValue, {
          toValue: 1,
          duration,
          useNativeDriver: true,
        }),
        Animated.timing(localAnimatedValue, {
          toValue: 0,
          duration,
          useNativeDriver: true,
        }),
      ]),
    );

    animation.start();

    return () => {
      animation.stop();
    };
  }, [groupContext, localAnimatedValue, duration]);

  const activeAnimatedValue = groupContext ? groupContext.animatedValue : localAnimatedValue;

  const opacity = activeAnimatedValue.interpolate({
    inputRange: [0, 1],
    outputRange: [0.45, 1],
  });

  const getBorderRadius = (): number => {
    if (borderRadius !== undefined) return borderRadius;
    switch (variant) {
      case 'circular':
        return typeof height === 'number' ? height / 2 : 9999;
      case 'text':
        return 4;
      case 'rounded':
        return 8;
      case 'rectangular':
      default:
        return 0;
    }
  };

  const computedBorderRadius = getBorderRadius();

  return (
    <View
      style={[
        styles.base,
        {
          width,
          height,
          borderRadius: computedBorderRadius,
          backgroundColor: color,
        },
        style,
      ]}
    >
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: highlightColor,
            borderRadius: computedBorderRadius,
            opacity,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    overflow: 'hidden',
  },
});
