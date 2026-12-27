import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LoRaStatusProvider } from '../loraStatus';
import { ThemeProvider, useTheme } from '../theme';

function RootStack() {
  const { mode } = useTheme();
  return (
    <>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }} />
    </>
  );
}

export default function Layout() {
  return (
    <ThemeProvider>
      <SafeAreaProvider>
        <LoRaStatusProvider>
          <RootStack />
        </LoRaStatusProvider>
      </SafeAreaProvider>
    </ThemeProvider>
  );
}
