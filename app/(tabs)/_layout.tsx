import { Tabs } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { View, Text } from 'react-native';
import LoadErrorBanner from '@/components/LoadErrorBanner';
import { lockableTabListeners } from '@/hooks/useLockNavigation';
import { styles } from '@/styles/layout.styles';

export default function TabLayout() {
  return (
    <View style={styles.container}>
      {/* Global Banner */}
      <View style={styles.banner}>
        <Text style={styles.bannerText}>🥗 Food Tracker</Text>
      </View>

      <LoadErrorBanner />

      {/* Tab Navigator Below */}
      <Tabs screenOptions={{ headerShown: false }} screenListeners={lockableTabListeners}>
        <Tabs.Screen
          name="index"
          options={{
            title: 'Home',
            tabBarButtonTestID: 'tab-home',
            tabBarIcon: ({ color, size }) => <Ionicons name="home" color={color} size={size} />,
          }}
        />
        <Tabs.Screen
          name="food"
          options={{
            title: 'Food',
            tabBarButtonTestID: 'tab-food',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="fast-food" color={color} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="water"
          options={{
            title: 'Water',
            tabBarButtonTestID: 'tab-water',
            tabBarIcon: ({ color, size }) => <Ionicons name="water" color={color} size={size} />,
          }}
        />
        <Tabs.Screen
          name="bowel"
          options={{
            title: 'Bowel',
            tabBarButtonTestID: 'tab-bowel',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="analytics" color={color} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: 'Profile',
            tabBarButtonTestID: 'tab-profile',
            tabBarIcon: ({ color, size }) => <Ionicons name="person" color={color} size={size} />,
          }}
        />
        <Tabs.Screen
          name="stats"
          options={{
            title: 'Stats',
            tabBarButtonTestID: 'tab-stats',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="bar-chart" color={color} size={size} />
            ),
          }}
        />
      </Tabs>
    </View>
  );
}
