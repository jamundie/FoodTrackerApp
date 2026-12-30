import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';

interface PlaceholderCircleProps {
  backgroundColor?: string;
  size?: number;
  style?: ViewStyle;
  children?: React.ReactNode;
}

const PlaceholderCircle: React.FC<PlaceholderCircleProps> = ({
  backgroundColor = '#F9A8D4FF',
  size = 40,
  style,
  children,
}) => (
  <View
    style={[
      styles.circle,
      { width: size, height: size, borderRadius: size / 2, backgroundColor },
      style,
    ]}
  >
    {children}
  </View>
);

const styles = StyleSheet.create({
  circle: {
    marginBottom: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default PlaceholderCircle;
