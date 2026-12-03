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
import { showAlert, showConfirm } from "@/config/dialog";

export default function ResetPassword() {
  const { email: paramEmail } = useLocalSearchParams<{
    email?: string | string[];
  }>();
  const initialEmail = Array.isArray(paramEmail)
    ? paramEmail[0] ?? ""
    : paramEmail ?? "";
  const [emailInput, setEmailInput] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const resolvedEmail = emailInput.trim().toLowerCase();

  const handleReset = async () => {
    if (!resolvedEmail) {
      showAlert("Missing Email", "Please enter your email address.");
      return;
    }
    if (code.trim().length < 6) {
      showAlert("Invalid Code", "Please enter the 6-digit code.");
      return;
    }
    if (password !== confirmPassword) {
      showAlert("Password Mismatch", "Passwords do not match.");
      return;
    }
    if (password.length < 6) {
      showAlert("Weak Password", "Password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    try {
      await apiPost("/auth/reset", {
        email: resolvedEmail,
        code: code.trim(),
        newPassword: password,
      });
      showConfirm(
        "Success",
        "Password reset successfully. Please login with your new password.",
        [{ text: "Login", onPress: () => router.replace("/login") }]
      );
    } catch (error: any) {
      showAlert("Reset Failed", error.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <BackBar title="Reset Password" floating />
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.subHeading}>
          Enter the code sent to{" "}
          <Text style={styles.email}>{resolvedEmail || "your email"}</Text>
        </Text>

        {!initialEmail && (
          <TextInput
            placeholder="Enter Email"
            keyboardType="email-address"
            autoCapitalize="none"
            style={styles.input}
            value={emailInput}
            onChangeText={setEmailInput}
          />
        )}

        <TextInput
          placeholder="Enter 6-digit code"
          keyboardType="number-pad"
          maxLength={6}
          style={styles.input}
          value={code}
          onChangeText={setCode}
        />

        <TextInput
          placeholder="New Password"
          secureTextEntry
          style={styles.input}
          value={password}
          onChangeText={setPassword}
        />

        <TextInput
          placeholder="Confirm Password"
          secureTextEntry
          style={styles.input}
          value={confirmPassword}
          onChangeText={setConfirmPassword}
        />

        <TouchableOpacity
          style={styles.button}
          onPress={handleReset}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Reset Password</Text>
          )}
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
    marginBottom: 8,
  },

  subHeading: {
    textAlign: "center",
    color: "gray",
    marginBottom: 25,
    lineHeight: 22,
  },

  email: {
    color: "#ff6600",
    fontWeight: "bold",
  },

  input: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 10,
    padding: 15,
    marginBottom: 15,
    fontSize: 16,
  },

  button: {
    backgroundColor: "#ff6600",
    padding: 15,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 5,
  },

  buttonText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 18,
  },
});