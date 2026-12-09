import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { API_PATHS, apiGet, apiPatch } from "@/config/api";

export default function MaintenanceSetting({ token }: { token: string }) {
  const [enabled, setEnabled] = useState<boolean>();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    let active = true;
    setLoading(true);
    setMessage("");
    apiGet<{ enabled: boolean }>("/maintenance", undefined, controller.signal)
      .then(({ data }) => {
        if (typeof data?.enabled !== "boolean") throw new Error("Maintenance status is unavailable.");
        if (active) setEnabled(data.enabled);
      })
      .catch(() => {
        if (active) setMessage("Could not load maintenance status. Try again.");
      })
      .finally(() => {
        clearTimeout(timeout);
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [attempt]);

  const toggle = async (value: boolean) => {
    setSaving(true);
    setMessage("");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const { data } = await apiPatch<{ enabled: boolean }>(
        API_PATHS.admin.maintenance, { enabled: value }, token, controller.signal,
      );
      if (data?.enabled !== value) throw new Error("The server did not confirm the change.");
      setEnabled(value);
      setMessage(value ? "Maintenance mode is on." : "The store is open.");
    } catch {
      setEnabled(undefined);
      setMessage("Could not confirm the change. Refresh status to try again.");
    } finally {
      clearTimeout(timeout);
      setSaving(false);
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Text style={styles.title}>Maintenance mode</Text>
        <Switch
          accessibilityLabel="Maintenance mode"
          value={enabled === true}
          disabled={loading || saving || enabled === undefined}
          onValueChange={toggle}
        />
      </View>
      <Text>Customers see the maintenance screen and new orders are paused. Admin access stays open.</Text>
      {!!message && <Text accessibilityLiveRegion="polite">{message}</Text>}
      {!loading && enabled === undefined && (
        <Pressable accessibilityRole="button" onPress={() => setAttempt((previous) => previous + 1)}>
          <Text style={styles.retry}>Refresh status</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: "#fff", padding: 16, borderRadius: 14, gap: 10 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  title: { fontSize: 17, fontWeight: "700", color: "#111" },
  retry: { fontWeight: "700", textDecorationLine: "underline" },
});
