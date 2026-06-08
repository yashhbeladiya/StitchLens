import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { pick, types } from '@react-native-documents/picker';
import { useNavigation } from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import type { RootStackParamList } from '../navigation/AppNavigator';

type HomeNavProp = StackNavigationProp<RootStackParamList, 'Home'>;

export default function HomeScreen() {
  const navigation = useNavigation<HomeNavProp>();
  const [picking, setPicking] = useState(false);

  async function handlePickFile() {
    setPicking(true);
    try {
      const [file] = await pick({ type: [types.allFiles] });
      if (file.uri && file.name) {
        navigation.navigate('Viewer', {
          fileUri: file.uri,
          fileName: file.name,
        });
      }
    } catch {
      // user cancelled — do nothing
    } finally {
      setPicking(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>StitchLens</Text>
      <Text style={styles.subtitle}>
        Supported formats:{'\n'}DST · PES · JEF · VP3 · XXX · SEW · HUS
      </Text>

      <TouchableOpacity
        style={styles.button}
        onPress={handlePickFile}
        disabled={picking}>
        {picking ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.buttonText}>Open Embroidery File</Text>
        )}
      </TouchableOpacity>

      <View style={styles.secondaryRow}>
        <TouchableOpacity
          style={styles.secondaryBtn}
          onPress={() => navigation.navigate('JobHistory')}>
          <Text style={styles.secondaryBtnText}>Job History</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.secondaryBtn}
          onPress={() => navigation.navigate('PricingSettings')}>
          <Text style={styles.secondaryBtnText}>Pricing Settings</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    padding: 24,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    marginBottom: 8,
    color: '#1a1a1a',
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 40,
    textAlign: 'center',
  },
  button: {
    backgroundColor: '#2563eb',
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 12,
    minWidth: 180,
    alignItems: 'center',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  secondaryRow: {
    flexDirection: 'row',
    marginTop: 16,
    gap: 12,
  },
  secondaryBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#2563eb',
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: '#2563eb',
    fontSize: 14,
    fontWeight: '600',
  },
});
