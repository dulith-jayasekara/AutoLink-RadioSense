import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../theme';

export default function TabsLayout() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          height: 70 + insets.bottom,
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          paddingTop: 8,
          paddingBottom: Math.max(insets.bottom, 8),
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: ({ color, size }) => <Ionicons name="grid-outline" size={size} color={typeof color === 'string' ? color : colors.textMuted} /> }} />
      <Tabs.Screen name="map" options={{ title: 'Map', tabBarIcon: ({ color, size }) => <Ionicons name="map-outline" size={size} color={typeof color === 'string' ? color : colors.textMuted} /> }} />
      <Tabs.Screen name="hazards" options={{ title: 'Hazards', tabBarIcon: ({ color, size }) => <Ionicons name="warning-outline" size={size} color={typeof color === 'string' ? color : colors.textMuted} /> }} />
      <Tabs.Screen name="neighbours" options={{ title: 'Neighbours', tabBarIcon: ({ color, size }) => <Ionicons name="git-network-outline" size={size} color={typeof color === 'string' ? color : colors.textMuted} /> }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: ({ color, size }) => <Ionicons name="person-outline" size={size} color={typeof color === 'string' ? color : colors.textMuted} /> }} />
    </Tabs>
  );
}
