import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Ionicons from "@react-native-vector-icons/ionicons";
import { useFocusEffect } from "expo-router";
import BackBar from "@/components/backbar";
import { API_PATHS, apiGet, apiPost } from "@/config/api";
import { showAlert } from "@/config/dialog";
import { useThemeColors } from "@/config/theme";
import { useAppSelector } from "@/store/hooks";

interface ChatMessageItem {
  _id: string;
  sender: "user" | "support";
  text: string;
  createdAt?: string;
}

const GUEST_SESSION_KEY = "foodhub_chat_session_id";

const getOrCreateGuestSessionId = async (): Promise<string> => {
  const existing = await AsyncStorage.getItem(GUEST_SESSION_KEY);
  if (existing) return existing;
  const created = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  await AsyncStorage.setItem(GUEST_SESSION_KEY, created);
  return created;
};

export default function Chat() {
  const theme = useThemeColors();
  const token = useAppSelector((state) => state.auth.token);
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [sessionId, setSessionId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    getOrCreateGuestSessionId().then(setSessionId).catch(() => {});
  }, []);

  const loadMessages = useCallback(async () => {
    if (!token && !sessionId) return;
    try {
      setLoading(true);
      const query = sessionId ? `?sessionId=${encodeURIComponent(sessionId)}` : "";
      const res = await apiGet<ChatMessageItem[]>(
        `${API_PATHS.chat.messages}${query}`,
        token ?? undefined
      );
      setMessages(res.data ?? []);
    } catch {
      // keep existing messages on transient error
    } finally {
      setLoading(false);
    }
  }, [token, sessionId]);

  useFocusEffect(
    useCallback(() => {
      loadMessages();
    }, [loadMessages])
  );

  const sendMessage = async () => {
    const trimmed = message.trim();
    if (!trimmed || sending) return;

    const activeSession = sessionId || (await getOrCreateGuestSessionId());
    if (!sessionId) setSessionId(activeSession);

    setSending(true);
    try {
      const res = await apiPost<ChatMessageItem>(
        API_PATHS.chat.messages,
        { text: trimmed, sessionId: activeSession },
        token ?? undefined
      );
      if (res.data) {
        setMessages((prev) => [...prev, res.data as ChatMessageItem]);
      }
      setMessage("");
    } catch (error: any) {
      showAlert("Message Failed", error?.message || "Could not send message.");
    } finally {
      setSending(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: theme.bg }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <BackBar title="Customer Support" />

      {loading && messages.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="small" color="#ff6600" />
        </View>
      ) : (
        <FlatList
          data={messages}
          keyExtractor={(item) => item._id}
          contentContainerStyle={[
            { padding: 12 },
            messages.length === 0 && styles.emptyList,
          ]}
          ListEmptyComponent={
            <Text style={[styles.emptyText, { color: theme.subText }]}>
              No messages yet. Send a message to FOODHUB Support.
            </Text>
          }
          renderItem={({ item }) => (
            <View
              style={[
                styles.message,
                item.sender === "user"
                  ? styles.userMessage
                  : [
                      styles.supportMessage,
                      { backgroundColor: theme.isDark ? "#2a2a2a" : "#e5e5e5" },
                    ],
              ]}
            >
              <Text
                style={
                  item.sender === "user"
                    ? styles.userText
                    : [styles.supportText, { color: theme.text }]
                }
              >
                {item.text}
              </Text>
            </View>
          )}
        />
      )}

      <View
        style={[
          styles.inputContainer,
          { backgroundColor: theme.cardBg, borderColor: theme.border },
        ]}
      >
        <TextInput
          placeholder="Type your message..."
          placeholderTextColor={theme.subText}
          value={message}
          onChangeText={setMessage}
          onSubmitEditing={sendMessage}
          editable={!sending}
          style={[
            styles.input,
            {
              color: theme.inputText,
              backgroundColor: theme.inputBg,
              borderColor: theme.inputBorder,
            },
          ]}
        />

        <TouchableOpacity
          style={[styles.sendButton, sending && { opacity: 0.6 }]}
          onPress={sendMessage}
          disabled={sending}
        >
          <Ionicons
            name="send"
            size={22}
            color="#fff"
          />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  emptyList: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  emptyText: {
    fontSize: 14,
    textAlign: "center",
    paddingHorizontal: 24,
  },
  message: {
    maxWidth: "75%",
    padding: 12,
    borderRadius: 10,
    marginVertical: 6,
  },
  userMessage: {
    alignSelf: "flex-end",
    backgroundColor: "#ff6600",
  },
  supportMessage: {
    alignSelf: "flex-start",
    backgroundColor: "#e5e5e5",
  },
  userText: {
    color: "#fff",
  },
  supportText: {
    color: "#000",
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderTopWidth: 1,
    borderColor: "#ddd",
    padding: 10,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 25,
    paddingHorizontal: 15,
    height: 45,
  },
  sendButton: {
    width: 45,
    height: 45,
    borderRadius: 25,
    backgroundColor: "#ff6600",
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 10,
  },
});
