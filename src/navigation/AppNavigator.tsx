import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import HomeScreen from '../screens/HomeScreen';
import ViewerScreen from '../screens/ViewerScreen';
import EstimatorScreen from '../screens/EstimatorScreen';
import PricingSettingsScreen from '../screens/PricingSettingsScreen';
import JobHistoryScreen from '../screens/JobHistoryScreen';
import type { ColorThread, DstMetadata } from '../parsers/dstParser';

export type RootStackParamList = {
  Home: undefined;
  Viewer: { fileUri: string; fileName: string };
  Estimator: { fileName: string; threads: ColorThread[]; metadata: DstMetadata };
  PricingSettings: undefined;
  JobHistory: undefined;
};

const Stack = createStackNavigator<RootStackParamList>();

export default function AppNavigator() {
  return (
    <NavigationContainer>
      <Stack.Navigator initialRouteName="Home">
        <Stack.Screen name="Home" component={HomeScreen} />
        <Stack.Screen
          name="Viewer"
          component={ViewerScreen}
          options={{ title: 'Design Viewer' }}
        />
        <Stack.Screen
          name="Estimator"
          component={EstimatorScreen}
          options={{ title: 'Cost Estimator' }}
        />
        <Stack.Screen
          name="PricingSettings"
          component={PricingSettingsScreen}
          options={{ title: 'Pricing Settings' }}
        />
        <Stack.Screen
          name="JobHistory"
          component={JobHistoryScreen}
          options={{ title: 'Job History' }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
