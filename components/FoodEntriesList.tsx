import React from 'react';
import { View, TouchableOpacity, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemedText } from './ThemedText';
import { FoodEntry } from '@/types/tracking';
import LoadMoreButton from './LoadMoreButton';
import { styles } from '@/styles/food.styles';

export interface FoodEntriesListProps {
  foodEntries: FoodEntry[];
  onEditEntry?: (entry: FoodEntry) => void;
  onDeleteEntry?: (id: string) => void | Promise<void>;
  totalCount?: number;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
}

export default function FoodEntriesList({
  foodEntries,
  onEditEntry,
  onDeleteEntry,
  totalCount,
  hasMore,
  loadingMore,
  onLoadMore,
}: FoodEntriesListProps) {
  if (foodEntries.length === 0) {
    return null;
  }

  const handleDelete = (entry: FoodEntry) => {
    Alert.alert('Delete Entry', `Delete "${entry.mealName}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await onDeleteEntry?.(entry.id);
          } catch {
            Alert.alert('Error', 'Failed to delete entry. Please try again.');
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.recentSection}>
      <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
        Recent Entries ({totalCount ?? foodEntries.length})
      </ThemedText>
      {foodEntries
        .slice()
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
        .map((entry) => (
          <View key={entry.id} style={styles.entryCard}>
            <View style={styles.entryCardHeader} testID={`food-entry-header-${entry.id}`}>
              <ThemedText type="defaultSemiBold" style={styles.entryCardTitle}>
                {entry.mealName}
              </ThemedText>
              {(onEditEntry || onDeleteEntry) && (
                <View style={styles.entryCardActions}>
                  {onEditEntry && (
                    <TouchableOpacity
                      style={[styles.entryIconButton, styles.editButton]}
                      onPress={() => onEditEntry(entry)}
                      accessibilityLabel={`Edit ${entry.mealName}`}
                      testID={`edit-food-entry-${entry.id}`}
                    >
                      <Ionicons name="pencil" size={16} color="#007AFF" />
                    </TouchableOpacity>
                  )}
                  {onDeleteEntry && (
                    <TouchableOpacity
                      style={[styles.entryIconButton, styles.deleteButton]}
                      onPress={() => handleDelete(entry)}
                      accessibilityLabel={`Delete ${entry.mealName}`}
                      testID={`delete-food-entry-${entry.id}`}
                    >
                      <Ionicons name="trash" size={16} color="#ff4444" />
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </View>
            <ThemedText type="default" style={styles.hint}>
              {entry.category}
            </ThemedText>
            <ThemedText type="default" style={styles.hint}>
              {entry.ingredients.length} ingredients
              {entry.totalCalories && ` • ${Math.round(entry.totalCalories)} cal`}
            </ThemedText>
            <ThemedText type="default" style={styles.hint}>
              {new Date(entry.timestamp).toLocaleString()}
            </ThemedText>
          </View>
        ))}
      {hasMore && onLoadMore && (
        <LoadMoreButton loading={loadingMore} onPress={onLoadMore} testID="load-more-food" />
      )}
    </View>
  );
}
