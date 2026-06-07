import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import HomeScreen from '../screens/HomeScreen';
import ViewerScreen from '../screens/ViewerScreen';

export type RootStackParamList = {
  Home: undefined;
  Viewer: { fileUri: string; fileName: string };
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
      </Stack.Navigator>
    </NavigationContainer>
  );
}
