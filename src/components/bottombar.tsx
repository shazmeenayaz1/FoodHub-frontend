import React from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import Ionicons from '@react-native-vector-icons/ionicons';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppSelector } from '@/store/hooks';
import { useThemeColors } from '@/config/theme';

// Auth, checkout, and detail/form screens have their own bottom action bar or
// full-screen layout. Hiding the store bottom bar prevents the floating Home
// button from overlapping buttons or inputs near the bottom of the screen.
const HIDDEN_ROUTES = [
  '/login',
  '/register',
  '/verify',
  '/forgot',
  '/reset',
  '/cart',
  '/checkout',
  '/shippingaddress',
  '/paymentmethod',
  '/ordersucces',
  '/editprofile',
  '/productdes',
  '/chat',
];

export default function BottomBar() {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const theme = useThemeColors();
  const user = useAppSelector((state) => state.auth.user);

  if (
    pathname &&
    (pathname.startsWith('/admin') ||
      HIDDEN_ROUTES.some((r) => pathname === r || pathname.startsWith(r + '/')))
  ) {
    return null;
  }
  const iconColor = theme.isDark ? '#666' : '#aaa';

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.bottomBg,
          paddingBottom: insets.bottom,
          height: 58 + insets.bottom,
        },
      ]}
    >
      <TouchableOpacity
        style={styles.tab}
        onPress={() => router.push(user ? '/profile' : '/login')}
      >
        <Ionicons
          name={user ? 'person' : 'person-outline'}
          size={26}
          color={pathname === '/profile' ? theme.accent : iconColor}
        />
      </TouchableOpacity>

      <TouchableOpacity style={styles.tab} onPress={() => router.push('/favourite')}>
        <Ionicons
          name={pathname === '/favourite' ? 'heart' : 'heart-outline'}
          size={26}
          color={pathname === '/favourite' ? theme.accent : iconColor}
        />
      </TouchableOpacity>

      {/* Spacer for center button */}
      <View style={styles.spacer} />

      <TouchableOpacity style={styles.tab} onPress={() => router.push('/cart')}>
        <Ionicons name="cart-outline" size={26} color={iconColor} />
      </TouchableOpacity>

      <TouchableOpacity style={styles.tab} onPress={() => router.push('/orders')}>
        <Ionicons
          name={pathname === '/orders' ? 'receipt' : 'receipt-outline'}
          size={25}
          color={pathname === '/orders' ? theme.accent : iconColor}
        />
      </TouchableOpacity>

      {/* Center Home Button */}
      <View style={styles.homeButtonWrapper}>
        <TouchableOpacity
          style={[
            styles.homeButton,
            {
              backgroundColor: theme.bottomBg,
              borderColor: theme.isDark ? '#333333' : '#000000',
            },
          ]}
          onPress={() => router.push('/')}
        >
          <Ionicons name="home" size={26} color={theme.bottomIcon} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 58,
    backgroundColor: '#000',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 10,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.1,
    shadowRadius: 5,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
  },
  spacer: {
    width: 60,
  },
  homeButtonWrapper: {
    position: 'absolute',
    left: '50%',
    marginLeft: -29,
    top: -23,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  homeButton: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: '#000',
  },
});