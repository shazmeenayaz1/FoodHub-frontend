import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { apiPost } from "@/config/api";
import BackBar from "@/components/backbar";
import { showAlert } from "@/config/dialog";
import { showToast } from "@/config/toast";

export default function ForgotPassword() {
  const { email: prefilledEmail } = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(
    typeof prefilledEmail === "string" ? prefilledEmail : ""
  );
  const [loading, setLoading] = useState(false);

  const handleSend = async () => {
    if (!email.trim()) {
      showAlert("Missing Email", "Please enter your email address.");
      return;
    }
    setLoading(true);
    try {
      await apiPost("/auth/forgot", { email: email.trim().toLowerCase() });
      showToast("A password reset code has been sent to your email.");
      router.push({
        pathname: "/reset",
        params: { email: email.trim().toLowerCase() },
      });
    } catch (error: any) {
      showAlert("Error", error.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <BackBar title="Forgot Password" floating />
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.subHeading}>
          Enter your email address and we'll send you a 6-digit code to reset
          your password.
        </Text>

        <TextInput
          placeholder="Enter Email"
          style={styles.input}
          keyboardType="email-address"
          autoCapitalize="none"
          value={email}
          onChangeText={setEmail}
        />

        <TouchableOpacity
          style={styles.button}
          onPress={handleSend}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Send Code</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity onPress={() => router.push("/login")}>
          <Text style={styles.back}>Back to Login</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: "#fff",
  },
  container: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingTop: 95,
    paddingBottom: 30,
  },

  heading: {
    fontSize: 30,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 10,
  },

  subHeading: {
    textAlign: "center",
    color: "gray",
    marginBottom: 25,
    lineHeight: 22,
  },

  input: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 10,
    padding: 15,
    marginBottom: 20,
  },

  button: {
    backgroundColor: "#ff6600",
    padding: 15,
    borderRadius: 10,
    alignItems: "center",
  },

  buttonText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 18,
  },

  back: {
    textAlign: "center",
    marginTop: 20,
    color: "#ff6600",
    fontWeight: "bold",
  },
});