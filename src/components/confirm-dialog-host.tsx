import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  DialogButton,
  DialogOptions,
  setDialogListener,
} from "@/config/dialog";

/**
 * Global confirmation / alert dialog that renders on top of every screen.
 *
 * Works on BOTH native and web. (react-native-web's Alert.alert is a no-op,
 * and the browser's native confirm()/alert() look different from the app, so
 * we render our own styled dialog everywhere instead.)
 *
 * Mount once in _layout.tsx, right next to <ToastHost />.
 */
export default function ConfirmDialogHost() {
  const [dialog, setDialog] = useState<DialogOptions | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.92)).current;
  const closingRef = useRef(false);

  useEffect(() => {
    setDialogListener((options) => {
      closingRef.current = false;
      setDialog(options);
      opacity.setValue(0);
      scale.setValue(0.92);
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.spring(scale, {
          toValue: 1,
          friction: 8,
          tension: 60,
          useNativeDriver: true,
        }),
      ]).start();
    });
  }, [opacity, scale]);

  const close = (button?: DialogButton) => {
    if (closingRef.current) return;
    closingRef.current = true;
    Animated.timing(opacity, {
      toValue: 0,
      duration: 140,
      useNativeDriver: true,
    }).start(() => {
      closingRef.current = false;
      setDialog(null);
      button?.onPress?.();
    });
  };

  const onBackdrop = () => {
    if (!dialog?.cancelable) return;
    const cancelBtn = dialog.buttons.find((b) => b.style === "cancel");
    close(cancelBtn);
  };

  const buttons = dialog?.buttons?.length
    ? dialog.buttons
    : [{ text: "OK", style: "default" as const }];

  return (
    <Modal
      visible={!!dialog}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onBackdrop}
    >
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onBackdrop} />
        <Animated.View
          style={[styles.card, { opacity, transform: [{ scale }] }]}
        >
          <Text style={styles.title}>{dialog?.title}</Text>
          {dialog?.message ? (
            <Text style={styles.message}>{dialog.message}</Text>
          ) : null}
          <View style={styles.buttonRow}>
            {buttons.map((btn, index) => {
              const isCancel = btn.style === "cancel";
              const isDestructive = btn.style === "destructive";
              return (
                <Pressable
                  key={index}
                  style={[
                    styles.button,
                    isCancel
                      ? styles.buttonCancel
                      : isDestructive
                      ? styles.buttonDestructive
                      : styles.buttonPrimary,
                  ]}
                  onPress={() => close(btn)}
                >
                  <Text
                    style={[
                      styles.buttonText,
                      isCancel
                        ? styles.buttonTextCancel
                        : styles.buttonTextPrimary,
                    ]}
                  >
                    {btn.text}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0, 0, 0, 0.55)",
  },
  card: {
    width: "86%",
    maxWidth: 340,
    backgroundColor: "#fff",
    borderRadius: 18,
    paddingVertical: 24,
    paddingHorizontal: 20,
    alignItems: "center",
    elevation: 12,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: "800",
    color: "#111",
    textAlign: "center",
  },
  message: {
    fontSize: 15,
    color: "#555",
    textAlign: "center",
    marginTop: 8,
    lineHeight: 21,
  },
  buttonRow: {
    flexDirection: "row",
    marginTop: 22,
    alignSelf: "stretch",
    gap: 10,
  },
  button: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonPrimary: { backgroundColor: "#ff6600" },
  buttonCancel: { backgroundColor: "#e5e7eb" },
  buttonDestructive: { backgroundColor: "#dc2626" },
  buttonText: { fontSize: 16, fontWeight: "700" },
  buttonTextPrimary: { color: "#fff" },
  buttonTextCancel: { color: "#374151" },
});
