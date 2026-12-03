import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import BackBar from "@/components/backbar";
import { useThemeColors } from "@/config/theme";

export default function Chat() {
  const theme = useThemeColors();
  const [message, setMessage] = useState("");

  const [messages, setMessages] = useState([
    {
      id: "1",
      text: "Hello! Welcome to FOODHUB Support.",
      sender: "support",
    },
    {
      id: "2",
      text: "How can we help you today?",
      sender: "support",
    },
  ]);

  const sendMessage = () => {
    const trimmed = message.trim();
    if (!trimmed) return;

    const userMsg = {
      id: Date.now().toString(),
      text: trimmed,
      sender: "user",
    };

    setMessages((prev) => [...prev, userMsg]);
    setMessage("");

    setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-reply`,
          text: "Thanks for reaching out! Our FOODHUB team has received your message and will respond shortly.",
          sender: "support",
        },
      ]);
    }, 600);
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: theme.bg }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <BackBar title="Customer Support" />

      <FlatList
        data={messages}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 12 }}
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
          style={styles.sendButton}
          onPress={sendMessage}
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

  heading: {
    fontSize: 24,
    fontWeight: "bold",
    textAlign: "center",
    padding: 15,
    backgroundColor: "#ff6600",
    color: "#fff",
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