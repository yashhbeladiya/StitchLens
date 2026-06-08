import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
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
  return (
    <NavigationContainer>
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
