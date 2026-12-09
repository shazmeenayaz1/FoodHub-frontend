import React, { useEffect, useRef, useState } from "react";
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
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams, type Href } from "expo-router";
import { apiPost } from "@/config/api";
import BackBar from "@/components/backbar";
import { useAppDispatch } from "@/store/hooks";
import { setAuth, AuthUser } from "@/store/slices/authSlice";
import { saveSession } from "@/config/session";
import { showAlert } from "@/config/dialog";
import { showToast } from "@/config/toast";

export default function Verify() {
  const { email: paramEmail, autoResend, mode, redirect } = useLocalSearchParams<{
    email?: string | string[];
    autoResend?: string | string[];
    mode?: string;
    redirect?: string;
  }>();
  const isLogin = mode === "login";
  const initialEmail = Array.isArray(paramEmail)
    ? paramEmail[0] ?? ""
    : paramEmail ?? "";
  const shouldAutoResend =
    (Array.isArray(autoResend) ? autoResend[0] : autoResend) === "1";
  const dispatch = useAppDispatch();
  const [emailInput, setEmailInput] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const autoSentRef = useRef(false);

  const resolvedEmail = emailInput.trim().toLowerCase();

  useEffect(() => {
    if (shouldAutoResend && initialEmail && !autoSentRef.current) {
      autoSentRef.current = true;
      setResending(true);
      apiPost("/auth/resend-verify", {
        email: initialEmail.trim().toLowerCase(),
      })
        .then(() => showToast("A fresh verification code has been sent."))
        .catch((error) => showAlert("Could Not Send Code", error.message || "Please try Resend Code."))
        .finally(() => setResending(false));
    }
  }, [shouldAutoResend, initialEmail]);

  const handleVerify = async () => {
    if (!resolvedEmail) {
      showAlert("Missing Email", "Please enter your email address.");
      return;
    }
    if (!/^\d{6}$/.test(code.trim())) {
      showAlert("Invalid Code", "Please enter the 6-digit code.");
      return;
    }
    setLoading(true);
    try {
      const res = await apiPost<AuthUser>(isLogin ? "/auth/verify-login" : "/auth/verify", {
        email: resolvedEmail,
        code: code.trim(),
      });

      if (!res.token || !res.data) {
        throw new Error("The server did not return a login session.");
      }
      const user: AuthUser = res.data;
      await saveSession({ token: res.token, user });
      dispatch(setAuth({ user, token: res.token }));

      showToast("Email verified! You are now logged in.");
      router.replace(redirect ? redirect as Href : "/");
    } catch (error: any) {
      showAlert(
        "Verification Failed",
        error.message || "Something went wrong"
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!resolvedEmail) {
      showAlert("Missing Email", "Please enter your email address.");
      return;
    }
    setResending(true);
    try {
      await apiPost(isLogin ? "/auth/login-code" : "/auth/resend-verify", { email: resolvedEmail });
      showToast("A new verification code has been sent.");
    } catch (error: any) {
      showAlert("Error", error.message || "Could not resend code");
    } finally {
      setResending(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <BackBar title="Verify Email" floating />
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Ionicons name="mail-outline" size={70} color="#ff6600" />
        <Text style={styles.heading}>Verify Your Email</Text>
        <Text style={styles.subHeading}>
          We sent a 6-digit code to{`\n`}
          <Text style={styles.email}>{resolvedEmail || "your email"}</Text>
          {`\n`}
          <Text style={{ fontSize: 12, color: "#9ca3af" }}>
            (Check Spam / Promotions folder if not in Inbox)
          </Text>
        </Text>

        {!initialEmail && (
          <TextInput
            style={[styles.codeInput, { letterSpacing: 0, fontSize: 15 }]}
            placeholder="Enter your email"
            keyboardType="email-address"
            autoCapitalize="none"
            value={emailInput}
            onChangeText={setEmailInput}
          />
        )}

        <TextInput
          style={styles.codeInput}
          placeholder="Enter 6-digit code"
          keyboardType="number-pad"
          maxLength={6}
          value={code}
          onChangeText={setCode}
          textAlign="center"
        />

        <TouchableOpacity
          style={styles.button}
          onPress={handleVerify}
          disabled={loading || resending}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Verify & Continue</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          onPress={handleResend}
          disabled={resending || loading}
          style={styles.resendBtn}
        >
          {resending ? (
            <ActivityIndicator color="#ff6600" size="small" />
          ) : (
            <Text style={styles.resendText}>Resend Code</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity onPress={() => router.replace("/login")}>
          <Text style={styles.backText}>Back to Login</Text>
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
    alignItems: "center",
    paddingHorizontal: 24,
    paddingTop: 95,
    paddingBottom: 30,
  },
  heading: {
    fontSize: 26,
    fontWeight: "bold",
    marginTop: 15,
    textAlign: "center",
  },
  subHeading: {
    textAlign: "center",
    color: "gray",
    marginTop: 8,
    marginBottom: 25,
    fontSize: 15,
    lineHeight: 22,
  },
  email: {
    color: "#ff6600",
    fontWeight: "bold",
  },
  codeInput: {
    borderWidth: 1.5,
    borderColor: "#ddd",
    borderRadius: 12,
    padding: 16,
    fontSize: 18,
    letterSpacing: 8,
    fontWeight: "bold",
    width: "100%",
    marginBottom: 20,
  },
  button: {
    backgroundColor: "#ff6600",
    padding: 15,
    borderRadius: 12,
    alignItems: "center",
    width: "100%",
  },
  buttonText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 18,
  },
  resendBtn: {
    marginTop: 20,
    padding: 8,
    minHeight: 36,
    justifyContent: "center",
  },
  resendText: {
    color: "#ff6600",
    fontWeight: "bold",
    fontSize: 16,
  },
  backText: {
    marginTop: 25,
    color: "#999",
    fontWeight: "600",
  },
});
