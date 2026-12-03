import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useThemeColors } from "@/config/theme";

interface BackBarProps {
  title?: string;
  right?: React.ReactNode;
  floating?: boolean;
}

export default function BackBar({ title, right, floating }: BackBarProps) {
  const theme = useThemeColors();
  const insets = useSafeAreaInsets();

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: theme.headerBg,
          paddingTop: Math.max(16, insets.top + 8),
        },
        floating && styles.barFloating,
      ]}
    >
      <TouchableOpacity style={styles.backBtn} onPress={handleBack} hitSlop={10}>
        <Ionicons name="arrow-back" size={25} color={theme.headerIcon} />
      </TouchableOpacity>

      <View style={styles.center}>
        {title ? (
          <Text style={[styles.title, { color: theme.headerText }]} numberOfLines={1}>
            {title}
          </Text>
        ) : null}
      </View>

      <View style={styles.right}>{right ?? <View style={styles.rightPlaceholder} />}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: "#000",
    paddingTop: 25,
    paddingBottom: 20,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomLeftRadius: 25,
    borderBottomRightRadius: 25,
  },
  barFloating: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  center: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: 8,
  },
  title: {
    color: "#fff",
    fontSize: 22,
    fontWeight: "bold",
  },
  right: {
    width: 40,
    alignItems: "flex-end",
    justifyContent: "center",
  },
  rightPlaceholder: {
    width: 40,
    height: 40,
  },
});
