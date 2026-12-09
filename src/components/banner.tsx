import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  View,
  FlatList,
  StyleSheet,
  Text,
  useWindowDimensions,
} from "react-native";
import { Image } from "expo-image";
import { useFocusEffect } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { fetchBanners } from "@/store/slices/bannerSlice";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { Banner as BannerType } from "@/store/types";
import { API_BASE_URL } from "@/config/api";
import { getDirectImageUrl, getImageUrl } from "@/config/image";

const BANNER_HEIGHT = 210;
const STALE_MS = 30_000;

function BannerSlideImage({
  rawUri,
  width,
}: {
  rawUri: string;
  width: number;
}) {
  const [useDirect, setUseDirect] = useState(false);
  const uri = useDirect
    ? getDirectImageUrl(rawUri, 720)
    : getImageUrl(rawUri, 720);

  return (
    <Image
      source={{ uri }}
      style={[styles.banner, { width }]}
      contentFit="cover"
      contentPosition="center"
      cachePolicy="memory-disk"
      recyclingKey={uri}
      transition={0}
      priority="high"
      onError={() => {
        if (!useDirect) setUseDirect(true);
      }}
    />
  );
}

export default function Banner({ onShopNow: _onShopNow }: { onShopNow?: () => void }) {
  const { width } = useWindowDimensions();
  const dispatch = useAppDispatch();
  const { items, loading, lastFetched } = useAppSelector(
    (state) => state.banner
  );
  const flatListRef = useRef<FlatList<any> | null>(null);
  const currentIndex = useRef(0);
  const [activeIndex, setActiveIndex] = useState(0);

  useFocusEffect(
    useCallback(() => {
      if (items.length === 0 || Date.now() - lastFetched > STALE_MS) {
        dispatch(fetchBanners());
      }
    }, [dispatch, items.length, lastFetched])
  );

  const bannerData = (items ?? []).map((item: BannerType) => ({
    _id: item._id,
    title: item.title ?? "",
    subtitle: item.subtitle ?? "",
    rawImage: item.image
      ? item.image.startsWith("http")
        ? item.image
        : `${API_BASE_URL}${item.image.startsWith("/") ? "" : "/"}${item.image}`
      : "",
    tag: "FEATURED",
    tagColor: "#059669",
  }));

  useEffect(() => {
    if (currentIndex.current >= bannerData.length) {
      currentIndex.current = 0;
      setActiveIndex(0);
    }
    if (bannerData.length <= 1) return;
    const interval = setInterval(() => {
      const nextIndex =
        currentIndex.current >= bannerData.length - 1
          ? 0
          : currentIndex.current + 1;
      currentIndex.current = nextIndex;
      setActiveIndex(nextIndex);
      try {
        flatListRef.current?.scrollToIndex({ index: nextIndex, animated: true });
      } catch {
        // ignore if list is not yet measured
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [bannerData.length]);

  if (bannerData.length === 0) {
    return loading ? <View style={[styles.wrapper, { height: BANNER_HEIGHT }]} /> : null;
  }

  return (
    <View style={styles.wrapper}>
      <FlatList
        ref={flatListRef}
        data={bannerData}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        initialNumToRender={3}
        maxToRenderPerBatch={3}
        windowSize={3}
        keyExtractor={(item) => item._id}
        getItemLayout={(_, index) => ({
          length: width,
          offset: width * index,
          index,
        })}
        onScrollToIndexFailed={() => {
          currentIndex.current = 0;
          setActiveIndex(0);
        }}
        onMomentumScrollEnd={(e) => {
          const idx = Math.round(
            e.nativeEvent.contentOffset.x / Math.max(width, 1)
          );
          currentIndex.current = idx;
          setActiveIndex(idx);
        }}
        renderItem={({ item }) => (
          <View style={[styles.slide, { width }]}>
            <BannerSlideImage rawUri={item.rawImage} width={width} />
            <LinearGradient
              colors={["rgba(0,0,0,0.1)", "rgba(0,0,0,0.75)"]}
              style={styles.gradient}
            />

            <View style={styles.textContainer}>
              <Text style={styles.bannerTitle}>{item.title}</Text>
              <Text style={styles.bannerSubtitle}>{item.subtitle}</Text>
            </View>
          </View>
        )}
      />

      <View style={styles.dotsContainer}>
        {bannerData.map((_, idx) => (
          <View
            key={idx}
            style={[styles.dot, activeIndex === idx && styles.dotActive]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { position: "relative", overflow: "hidden", backgroundColor: "#1f2937" },
  slide: { height: BANNER_HEIGHT, position: "relative" },
  banner: { height: BANNER_HEIGHT },
  gradient: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  textContainer: { position: "absolute", bottom: 28, left: 18, right: 18 },
  bannerTitle: { color: "#ffffff", fontSize: 22, fontWeight: "800" },
  bannerSubtitle: { color: "#f3f4f6", fontSize: 13, marginTop: 4, fontWeight: "600" },
  dotsContainer: { position: "absolute", right: 12, bottom: 8, flexDirection: "row", alignItems: "center" },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.55)", marginHorizontal: 3 },
  dotActive: { width: 18, backgroundColor: "#ffffff" },
});
