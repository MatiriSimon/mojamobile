import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native'
import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import 'react-native-reanimated'

import { SplashScreenController } from '@/components/splashScreenController'

//import { useAuthContext } from '@/hooks/use-auth-context'
import { useColorScheme } from '@/hooks/useColorScheme'
import AuthProvider from '@/providers/authProvider'
import { appThemes } from '@/constants/colors'


// Separate RootNavigator so we can access the AuthContext
function RootNavigator() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="(dashboard)" />
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="+not-found" />
    </Stack>
  )
}

export default function RootLayout() {
  const colorScheme = useColorScheme()
  const navigationTheme = colorScheme === 'dark'
    ? {
        ...DarkTheme,
        colors: {
          ...DarkTheme.colors,
          primary: appThemes.dark.primary,
          background: appThemes.dark.background,
          card: appThemes.dark.surface,
          text: appThemes.dark.text,
          border: appThemes.dark.border,
          notification: appThemes.dark.primary,
        },
      }
    : {
        ...DefaultTheme,
        colors: {
          ...DefaultTheme.colors,
          primary: appThemes.light.primary,
          background: appThemes.light.background,
          card: appThemes.light.surface,
          text: appThemes.light.text,
          border: appThemes.light.border,
          notification: appThemes.light.primary,
        },
      }

  return (
    <ThemeProvider value={navigationTheme}>
      <AuthProvider>
        <SplashScreenController />
        <RootNavigator />
        <StatusBar style="auto" />
      </AuthProvider>
    </ThemeProvider>
  )
}