import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { useAppSession } from '../../app-context';
import { AdminScreen } from '../AdminScreen';
import { GrowthScreen } from '../GrowthScreen';
import { ProfileScreen } from '../ProfileScreen';
import { SafetyScreen } from '../SafetyScreen';
import { WalletScreen } from '../WalletScreen';
import { FlowNavigator } from '../flows/FlowNavigator';
import { MoreHubScreen } from './MoreHubScreen';

export type MoreStackParamList = {
  MoreHome: undefined;
  Insights: undefined;
  Billing: undefined;
  Safety: undefined;
  Profile: undefined;
  Admin: undefined;
  Flows: undefined;
};

const Stack = createNativeStackNavigator<MoreStackParamList>();

export function MoreNavigator() {
  const { session } = useAppSession();
  const isAdmin = session.user.role !== 'user';

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="MoreHome" component={MoreHubScreen} />
      <Stack.Screen name="Insights" component={GrowthScreen} />
      <Stack.Screen name="Billing" component={WalletScreen} />
      <Stack.Screen name="Safety" component={SafetyScreen} />
      <Stack.Screen name="Profile" component={ProfileScreen} />
      {isAdmin ? <Stack.Screen name="Admin" component={AdminScreen} /> : null}
      {isAdmin ? <Stack.Screen name="Flows" component={FlowNavigator} /> : null}
    </Stack.Navigator>
  );
}

