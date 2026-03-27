import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { FlowDetailScreen } from './FlowDetailScreen';
import { FlowIndexScreen } from './FlowIndexScreen';

export type FlowStackParamList = {
  FlowIndex: undefined;
  FlowDetail: { flowId: number };
};

const Stack = createNativeStackNavigator<FlowStackParamList>();

export function FlowNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="FlowIndex" component={FlowIndexScreen} />
      <Stack.Screen name="FlowDetail" component={FlowDetailScreen} />
    </Stack.Navigator>
  );
}

