import { useAppSelector } from "@/store/hooks";

export interface ThemeColors {
  isDark: boolean;
  bg: string;
  cardBg: string;
  headerBg: string;
  headerText: string;
  headerSubtext: string;
  headerIcon: string;
  bottomBg: string;
  bottomIcon: string;
  bottomText: string;
  text: string;
  subText: string;
  border: string;
  accent: string;
  inputBg: string;
  inputBorder: string;
  inputText: string;
  badgeBg: string;
  itemBoxBg: string;
  divider: string;
  adminCardBg: string;
  adminCardBorder: string;
}

export const useThemeColors = (): ThemeColors => {
  const isDark = useAppSelector((state) => state.theme.darkMode);

  if (isDark) {
    return {
      isDark: true,
      bg: "#121212",
      cardBg: "#1e1e1e",
      headerBg: "#ffffff",
      headerText: "#000000",
      headerSubtext: "#555555",
      headerIcon: "#000000",
      bottomBg: "#ffffff",
      bottomIcon: "#000000",
      bottomText: "#000000",
      text: "#ffffff",
      subText: "#aaaaaa",
      border: "#333333",
      accent: "#FF6600",
      inputBg: "#2a2a2a",
      inputBorder: "#444444",
      inputText: "#ffffff",
      badgeBg: "#FF6600",
      itemBoxBg: "#2a2a2a",
      divider: "#333333",
      adminCardBg: "#2d1b10",
      adminCardBorder: "#FF6600",
    };
  }

  return {
    isDark: false,
    bg: "#F5F5F5",
    cardBg: "#ffffff",
    headerBg: "#000000",
    headerText: "#ffffff",
    headerSubtext: "#ddd",
    headerIcon: "#ffffff",
    bottomBg: "#000000",
    bottomIcon: "#ffffff",
    bottomText: "#ffffff",
    text: "#111111",
    subText: "#666666",
    border: "#e5e5e5",
    accent: "#FF6600",
    inputBg: "#ffffff",
    inputBorder: "#ddd",
    inputText: "#111111",
    badgeBg: "#FF6600",
    itemBoxBg: "#F9F9F9",
    divider: "#eeeeee",
    adminCardBg: "#FFF6F0",
    adminCardBorder: "#FF6600",
  };
};
