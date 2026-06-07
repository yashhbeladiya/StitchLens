import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export default function ViewerScreen() {
  return (
    <View style={styles.container}>
      <Text>Viewer — stitch preview goes here</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center' },
});
