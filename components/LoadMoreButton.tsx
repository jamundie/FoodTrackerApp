import React from 'react';
import { TouchableOpacity, ActivityIndicator } from 'react-native';
import { ThemedText } from './ThemedText';
import { styles } from '../styles/food.styles';

export interface LoadMoreButtonProps {
  loading?: boolean;
  onPress: () => void;
  testID?: string;
}

export default function LoadMoreButton({ loading, onPress, testID }: LoadMoreButtonProps) {
  return (
    <TouchableOpacity
      style={styles.loadMoreButton}
      onPress={onPress}
      disabled={loading}
      testID={testID}
    >
      {loading ? (
        <ActivityIndicator />
      ) : (
        <ThemedText style={styles.loadMoreButtonText}>Load more</ThemedText>
      )}
    </TouchableOpacity>
  );
}
