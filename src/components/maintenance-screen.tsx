import { useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { router, usePathname } from "expo-router";
import { apiGet } from "@/config/api";
import { useThemeColors } from "@/config/theme";
import { useAppSelector } from "@/store/hooks";

export default function MaintenanceScreen() {
  const pathname = usePathname();
  const theme = useThemeColors();
  const { user, token } = useAppSelector((state) => state.auth);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    let controller: AbortController;

    async function refresh() {
      controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      try {
        const response = await apiGet<{ enabled: boolean }>("/maintenance", undefined, controller.signal);
        if (active && typeof response.data?.enabled === "boolean") setEnabled(response.data.enabled);
      } catch {
        // Retain the last confirmed setting during connectivity failures.
      } finally {
        clearTimeout(timeout);
        if (active) timer = setTimeout(refresh, 10000);
      }
    }

    void refresh();
    return () => {
      active = false;
      clearTimeout(timer);
      controller?.abort();
    };
  }, []);

  const authScreen = pathname === "/login" || pathname === "/verify";
  if (!enabled || (token && user?.role === "admin") || authScreen) return null;

  return (
    <Modal visible animationType="fade" onRequestClose={() => {}}>
      <View style={[styles.container, { backgroundColor: theme.bg }]}>
        <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>
          FOODHUB is under maintenance
        </Text>
        <Text style={[styles.message, { color: theme.subText }]}>Please check back shortly.</Text>
        <Pressable accessibilityRole="button" onPress={() => router.push("/login")} style={styles.button}>
          <Text style={[styles.buttonText, { color: theme.text }]}>Admin sign in</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24, gap: 12 },
  title: { fontSize: 24, fontWeight: "700", textAlign: "center" },
  message: { fontSize: 16, textAlign: "center" },
  button: { padding: 12 },
  buttonText: { fontSize: 15, textDecorationLine: "underline" },
});
