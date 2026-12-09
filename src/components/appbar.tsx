import React from 'react';
import {
  Image,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import Ionicons from '@react-native-vector-icons/ionicons';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppSelector } from '@/store/hooks';
import { useThemeColors } from '@/config/theme';

export default function Appbar() {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const theme = useThemeColors();
  const cartCount = useAppSelector((state) =>
    state.cart.items.reduce((total, item) => total + item.quantity, 0)
  );

  // Only show the store Appbar on the home screen; all sub-screens render
  // their own BackBar or full-screen layout.
  if (pathname !== '/' && pathname !== '/index') {
    return null;
  }

  return (
    <View
      style={[
        styles.appbar,
        {
          backgroundColor: theme.headerBg,
          paddingTop: insets.top,
          height: 52 + insets.top,
        },
      ]}
    >
      {/* Left Logo */}
      <Image
        source={require('../../assets/images/foodicon.png')}
        style={styles.logo}
      />

      {/* Center Title */}
      <View pointerEvents="none" style={[styles.titleContainer, { top: insets.top }]}>
        <Text style={[styles.title, { color: theme.headerText }]}>FOODHUB</Text>
      </View>

      {/* Right Icons */}
      <View style={styles.iconContainer}>
        <TouchableOpacity onPress={() => router.push('/favourite')}>
          <Ionicons
            name="heart-outline"
            size={24}
            color={theme.headerIcon}
            style={styles.icon}
          />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => router.push('/cart')}
          style={styles.cartButton}
        >
          <Ionicons
            name="cart-outline"
            size={24}
            color={theme.headerIcon}
          />
          {cartCount > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>
                {cartCount > 99 ? '99+' : cartCount}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  appbar: {
    height: 48,
    backgroundColor: '#000',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 15,
  },

  logo: {
    width: 40,
    height: 40,
    marginHorizontal: -5,
    resizeMode: 'contain',
  },

  titleContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },

  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },

  iconContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  icon: {
    marginRight: 18,
  },

  cartButton: {
    position: 'relative',
  },

  badge: {
    position: 'absolute',
    top: -6,
    right: -8,
    backgroundColor: '#ff6600',
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },

  badgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
});
