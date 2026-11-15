import React from 'react';
import { View, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { Skeleton, SkeletonGroup, SkeletonProps, SkeletonGroupProps } from './Skeleton';

export interface AutoSkeletonProps {
  loading: boolean;
  skeleton: React.ReactNode;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * AutoSkeleton seamlessly swaps between the loading skeleton layout and real content.
 * Wraps the skeleton tree with a synchronized SkeletonGroup.
 */
export function AutoSkeleton({
  loading,
  skeleton,
  children,
  style,
}: AutoSkeletonProps) {
  if (loading) {
    return (
      <View style={[styles.container, style]}>
        <SkeletonGroup>{skeleton}</SkeletonGroup>
      </View>
    );
  }

  return <>{children}</>;
}

AutoSkeleton.Bone = Skeleton;
AutoSkeleton.Group = SkeletonGroup;

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
});
