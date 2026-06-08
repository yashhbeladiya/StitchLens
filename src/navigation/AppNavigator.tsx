import React, { useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Linking } from 'react-native';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import type { StackHeaderProps } from '@react-navigation/stack';
import HomeScreen from '../screens/HomeScreen';
import ViewerScreen from '../screens/ViewerScreen';
import EstimatorScreen from '../screens/EstimatorScreen';
import PricingSettingsScreen from '../screens/PricingSettingsScreen';
import JobHistoryScreen from '../screens/JobHistoryScreen';
import type { ColorThread, DstMetadata } from '../parsers/dstParser';
import { Colors, Typography, Shadows } from '../theme';

export type RootStackParamList = {
  Home: undefined;
  Viewer: { fileUri: string; fileName: string };
  Estimator: { fileName: string; threads: ColorThread[]; metadata: DstMetadata };
  PricingSettings: undefined;
  JobHistory: undefined;
};

const EMBROIDERY_EXTS = new Set(['dst', 'pes', 'jef', 'vp3', 'xxx', 'sew', 'hus']);

// Extracts a display filename from either a file:// or content:// URI.
// Content providers like Downloads encode the real path as raw:/…/file.dst inside the URI.
function fileNameFromUri(uri: string): string {
  try {
    const decoded = decodeURIComponent(uri);
    const rawMatch = decoded.match(/raw:[/\\]+.*[/\\]([^/\\?]+)$/);
    if (rawMatch) return rawMatch[1];
    const last = decoded.split('/').pop()?.split('?')[0] ?? '';
    return last || 'design';
  } catch {
    return 'design';
  }
}

function isEmbroideryUri(uri: string): boolean {
  const ext = fileNameFromUri(uri).split('.').pop()?.toLowerCase() ?? '';
  return EMBROIDERY_EXTS.has(ext);
}

const navRef = createNavigationContainerRef<RootStackParamList>();

const Stack = createStackNavigator<RootStackParamList>();

function SecondaryHeader({ navigation, route, options }: StackHeaderProps) {
  const title = options.title ?? route.name;
  const canGoBack = navigation.canGoBack();

  return (
    <View style={headerStyles.bar}>
      {canGoBack && (
        <TouchableOpacity onPress={() => navigation.goBack()} style={headerStyles.backBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={headerStyles.backArrow}>‹</Text>
        </TouchableOpacity>
      )}
      <Text style={headerStyles.title} numberOfLines={1}>{title}</Text>
      {/* Right spacer to keep title centred */}
      {canGoBack && <View style={headerStyles.rightSpacer} />}
    </View>
  );
}

export default function AppNavigator() {
  const pendingUri = useRef<string | null>(null);

  function openFileUri(uri: string) {
    const fileName = fileNameFromUri(uri);
    if (navRef.isReady()) {
      navRef.navigate('Viewer', { fileUri: uri, fileName });
    } else {
      pendingUri.current = uri;
    }
  }

  useEffect(() => {
    // Cold start: app was launched by tapping an embroidery file
    Linking.getInitialURL().then(url => {
      if (url && isEmbroideryUri(url)) openFileUri(url);
    });

    // Warm start: file tapped while app is already running
    const sub = Linking.addEventListener('url', ({ url }) => {
      if (isEmbroideryUri(url)) openFileUri(url);
    });

    return () => sub.remove();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleNavigationReady() {
    if (pendingUri.current) {
      openFileUri(pendingUri.current);
      pendingUri.current = null;
    }
  }

  return (
    <NavigationContainer ref={navRef} onReady={handleNavigationReady}>
      <Stack.Navigator
        initialRouteName="Home"
        screenOptions={{
          headerShown: false,
          cardStyle: { backgroundColor: Colors.background },
          gestureEnabled: true,
        }}>

        {/* Home has its own in-screen header */}
        <Stack.Screen name="Home" component={HomeScreen} />

        {/* All other screens use our SecondaryHeader */}
        <Stack.Screen
          name="Viewer"
          component={ViewerScreen}
          options={{ title: 'Design Viewer', headerShown: true, header: SecondaryHeader }}
        />
        <Stack.Screen
          name="Estimator"
          component={EstimatorScreen}
          options={{ title: 'Cost Estimator', headerShown: true, header: SecondaryHeader }}
        />
        <Stack.Screen
          name="PricingSettings"
          component={PricingSettingsScreen}
          options={{ title: 'Pricing Settings', headerShown: true, header: SecondaryHeader }}
        />
        <Stack.Screen
          name="JobHistory"
          component={JobHistoryScreen}
          options={{ title: 'Job History', headerShown: true, header: SecondaryHeader }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const headerStyles = StyleSheet.create({
  bar: {
    height: 56,
    backgroundColor: Colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    ...Shadows.sm,
  },
  backBtn: {
    width: 36,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  backArrow: {
    fontSize: 32,
    color: Colors.primary,
    lineHeight: 36,
    fontWeight: '300',
  },
  title: {
    flex: 1,
    ...Typography.h3,
    textAlign: 'center',
  },
  rightSpacer: {
    width: 36,
  },
});
