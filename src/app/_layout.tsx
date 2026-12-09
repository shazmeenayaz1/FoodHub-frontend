import Appbar from '@/components/appbar';
import BottomBar from '@/components/bottombar';
import ToastHost from '@/components/toast-host';
import ConfirmDialogHost from '@/components/confirm-dialog-host';
import MaintenanceScreen from '@/components/maintenance-screen';
import { store } from '@/store/store';
import { setAuth } from '@/store/slices/authSlice';
import { startShoppingPersistence } from '@/store/shoppingPersistence';
import { fetchBanners, setBanners } from '@/store/slices/bannerSlice';
import { fetchCategories, setCategories } from '@/store/slices/categorySlice';
import { fetchProducts, setProducts } from '@/store/slices/productSlice';
import { useAppDispatch } from '@/store/hooks';
import { loadSession } from '@/config/session';
import { getImageUrl, prefetchImages } from '@/config/image';
import {
  getCachedBanners,
  getCachedCategories,
  getCachedProducts,
} from '@/config/prefs';
import { useThemeColors } from '@/config/theme';
import { Stack, usePathname, useRootNavigationState, useRouter } from 'expo-router';
import Head from 'expo-router/head';
import React, { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';

const AUTH_PATHS = new Set(['/login', '/register', '/verify', '/forgot', '/reset']);

function SessionLoader() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const pathname = usePathname();
  const navigationKey = useRootNavigationState()?.key;
  const checkedLogin = useRef(false);
  const [sessionLoaded, setSessionLoaded] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'web' || !navigationKey || !sessionLoaded || checkedLogin.current) return;

    checkedLogin.current = true;
    if (!store.getState().auth.token && !AUTH_PATHS.has(pathname)) {
      router.replace('/login');
    }
  }, [navigationKey, pathname, router, sessionLoaded]);

  useEffect(() => {
    let cancelled = false;
    let stopShopping: (() => void) | undefined;
    // Kick off live network fetches immediately at app launch in parallel with cache hydration
    dispatch(fetchBanners());
    dispatch(fetchCategories());
    dispatch(fetchProducts());

    const sessionPromise = loadSession().then((session) => {
      if (cancelled) return null;
      if (session?.token && session?.user && !store.getState().auth.token) {
        dispatch(setAuth({ user: session.user, token: session.token }));
      }
      setSessionLoaded(true);
      return session;
    });

    Promise.all([
      sessionPromise,
      getCachedBanners(),
      getCachedCategories(),
      getCachedProducts(),
    ]).then(async ([session, cachedBanners, cachedCategories, cachedProducts]) => {
      if (cancelled) return;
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
      stopShopping = await startShoppingPersistence(session?.user?._id, () => cancelled);
      if (cancelled) stopShopping?.();
    });
    return () => {
      cancelled = true;
      stopShopping?.();
    };
  }, [dispatch]);

  return null;
}

function MainAppContent() {
  const theme = useThemeColors();
  const pathname = usePathname();

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.title = 'FOODHUB';
      try {
        const asset: any = require('../../assets/images/foodicon.png');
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
      <MaintenanceScreen />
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
