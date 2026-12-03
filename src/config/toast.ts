/**
 * Tiny global toast emitter.
 *
 * Works on BOTH native and web (react-native-web's Alert is a no-op, so
 * Alerts are invisible on web). Use `showToast(...)` anywhere; a single
 * <ToastHost /> mounted in _layout.tsx renders the message.
 */
type ToastType = "success" | "error";
type ToastListener = (message: string, type: ToastType) => void;

let listener: ToastListener | null = null;

export const showToast = (
  message: string,
  type: ToastType = "success"
): void => {
  listener?.(message, type);
};

export const setToastListener = (fn: ToastListener): void => {
  listener = fn;
};
