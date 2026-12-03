import Appbar from '@/components/appbar';
import BottomBar from '@/components/bottombar';
import ToastHost from '@/components/toast-host';
import ConfirmDialogHost from '@/components/confirm-dialog-host';
import { store } from '@/store/store';
import { setAuth } from '@/store/slices/authSlice';
import { setCart } from '@/store/slices/cartSlice';
import { setFavourites } from '@/store/slices/favouriteSlice';
import { fetchBanners, setBanners } from '@/store/slices/bannerSlice';
import { fetchCategories, setCategories } from '@/store/slices/categorySlice';
import { fetchProducts, setProducts } from '@/store/slices/productSlice';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { loadSession } from '@/config/session';
import { getImageUrl, prefetchImages } from '@/config/image';
import {
  getCachedBanners,
  getCachedCategories,
  getCachedProducts,
  getSavedCart,
  getSavedFavourites,
  setSavedCart,
  setSavedFavourites,
} from '@/config/prefs';
import { useThemeColors } from '@/config/theme';
import { Stack, usePathname } from 'expo-router';
import Head from 'expo-router/head';
import React, { useEffect, useRef } from 'react';
import { Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';

function SessionLoader() {
  const dispatch = useAppDispatch();
  const cartItems = useAppSelector((state) => state.cart.items);
  const favItems = useAppSelector((state) => state.favourite.items);
  const hydratedRef = useRef(false);

  useEffect(() => {
    // Kick off live network fetches immediately at app launch in parallel with cache hydration
    dispatch(fetchBanners());
    dispatch(fetchCategories());
    dispatch(fetchProducts());

    Promise.all([
      loadSession(),
      getSavedCart(),
      getSavedFavourites(),
      getCachedBanners(),
      getCachedCategories(),
      getCachedProducts(),
    ]).then(([session, savedCart, savedFavs, cachedBanners, cachedCategories, cachedProducts]) => {
      if (session?.token && session?.user) {
        dispatch(
          setAuth({ user: session.user, token: session.token })
        );
      }
      if (savedCart.length > 0) {
        dispatch(setCart(savedCart));
      }
      if (savedFavs.length > 0) {
        dispatch(setFavourites(savedFavs));
      }
      if (cachedBanners.length > 0) {
        dispatch(setBanners(cachedBanners));
      }
      if (cachedCategories.length > 0) {
        dispatch(setCategories(cachedCategories));
      }
      if (cachedProducts.length > 0) {
        dispatch(setProducts(cachedProducts));
      }
      const urls = [
        ...cachedBanners.map((b) => getImageUrl(b.image, 720)),
        ...cachedCategories.map((c) => getImageUrl(c.image, 400)),
        ...cachedProducts.map((p) => getImageUrl(p.images?.[0], 400)),
      ];
      prefetchImages(urls);
      hydratedRef.current = true;
    });
  }, [dispatch]);

  useEffect(() => {
    if (hydratedRef.current) {
      setSavedCart(cartItems);
    }
  }, [cartItems]);

  useEffect(() => {
    if (hydratedRef.current) {
      setSavedFavourites(favItems);
    }
  }, [favItems]);

  return null;
}

function MainAppContent() {
  const theme = useThemeColors();
  const pathname = usePathname();

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.title = 'FOODHUB';
      try {
        const asset: any = require('../../assets/images/favicon.png');
        const href =
          typeof asset === 'string' ? asset : asset?.uri || asset?.default;
        if (href) {
          document
            .querySelectorAll('link[rel*="icon"]')
            .forEach((el) => el.remove());
          const link = document.createElement('link');
          link.rel = 'icon';
          link.type = 'image/png';
          link.href = href;
          document.head.appendChild(link);
        }
      } catch {
        // ignore
      }
    }
  }, [pathname]);

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Head>
        <title>FOODHUB</title>
      </Head>
      <Appbar />
      <Stack
        screenOptions={{
          headerShown: false,
          title: 'FOODHUB',
          contentStyle: {
            backgroundColor: theme.bg,
          },
        }}
      />
      <BottomBar />
      <ToastHost />
      <ConfirmDialogHost />
    </View>
  );
}

export default function TabLayout() {
  return (
    <SafeAreaProvider>
      <Provider store={store}>
        <SessionLoader />
        <MainAppContent />
      </Provider>
    </SafeAreaProvider>
  );
}
