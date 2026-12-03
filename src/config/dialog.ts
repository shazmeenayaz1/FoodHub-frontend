export interface DialogButton {
  text: string;
  style?: "default" | "cancel" | "destructive";
  onPress?: () => void;
}

export interface DialogOptions {
  title: string;
  message?: string;
  buttons: DialogButton[];
  /** Allow tapping the backdrop to dismiss (triggers the cancel button). */
  cancelable?: boolean;
}

type DialogListener = (options: DialogOptions) => void;

let listener: DialogListener | null = null;

/**
 * Show an informational alert on both native AND web.
 * A single <ConfirmDialogHost /> mounted in _layout.tsx renders it,
 * so the SAME styled dialog appears on web and in the mobile app.
 */
export const showAlert = (title: string, message?: string): void => {
  listener?.({
    title,
    message,
    buttons: [{ text: "OK", style: "default" }],
    cancelable: true,
  });
};

/**
 * Show a confirmation dialog on both native AND web.
 * A single <ConfirmDialogHost /> mounted in _layout.tsx renders it,
 * so the SAME styled dialog appears on web and in the mobile app.
 */
export const showConfirm = (
  title: string,
  message: string,
  buttons: DialogButton[]
): void => {
  listener?.({
    title,
    message,
    buttons,
    cancelable: true,
  });
};

export const setDialogListener = (fn: DialogListener): void => {
  listener = fn;
};
