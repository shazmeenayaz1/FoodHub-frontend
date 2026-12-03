import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Image,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { apiPost } from "@/config/api";
import BackBar from "@/components/backbar";
import { useAppDispatch } from "@/store/hooks";
import { setAuth, AuthUser } from "@/store/slices/authSlice";
import { saveSession } from "@/config/session";
import { showAlert, showConfirm } from "@/config/dialog";

export default function Login() {
  const dispatch = useAppDispatch();
  const { redirect } = useLocalSearchParams<{ redirect?: string }>();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      showAlert("Missing Fields", "Please enter your email and password.");
      return;
    }
    setLoading(true);
    try {
      const res = await apiPost<AuthUser>("/auth/login", {
        email: email.trim().toLowerCase(),
        password,
      });

      if (res.token && res.data) {
        // Store the FULL user object returned by the server
        const user: AuthUser = res.data;
        dispatch(setAuth({ user, token: res.token }));
        await saveSession({ token: res.token, user });

        // Redirect based on user role
        if (user.role === "admin") {
          router.replace("/admin");
        } else {
          router.replace((redirect as any) || "/");
        }
      } else {
        showAlert("Login Failed", "Invalid response from server.");
      }
    } catch (error: any) {
      const msg = error.message || "Login failed";
      if (msg.toLowerCase().includes("verify your email")) {
        showConfirm(
          "Email Not Verified",
          "Please verify your email first.",
          [
            { text: "OK", style: "cancel" },
            {
              text: "Verify Now",
              onPress: () =>
                router.push({
                  pathname: "/verify",
                  params: {
                    email: email.trim().toLowerCase(),
                    autoResend: "1",
                  },
                }),
            },
          ]
        );
      } else {
        showAlert("Login Failed", msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <BackBar floating />
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Image
          source={require("../../assets/images/slogoo.png")}
          style={styles.logo}
        />

        <Text style={styles.heading}>Welcome Back</Text>
        <Text style={styles.subHeading}>Login to continue</Text>

        <TextInput
          placeholder="Email"
          style={styles.input}
          keyboardType="email-address"
          autoCapitalize="none"
          value={email}
          onChangeText={setEmail}
        />

        <TextInput
          placeholder="Password"
          style={styles.input}
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />

        {/* Forgot Password */}
        <TouchableOpacity onPress={() => router.push("/forgot")}>
          <Text style={styles.forgot}>Forgot Password?</Text>
        </TouchableOpacity>

        {/* Login Button */}
        <TouchableOpacity
          style={styles.button}
          onPress={handleLogin}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Login</Text>
          )}
        </TouchableOpacity>

        {/* Register */}
        <TouchableOpacity onPress={() => router.push("/register")}>
          <Text style={styles.register}>
            Don't have an account?{" "}
            <Text style={styles.registerLink}>Register</Text>
          </Text>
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

  logo: {
    width: 100,
    height: 100,
    alignSelf: "center",
    marginBottom: 20,
    resizeMode: "contain",
  },

  heading: {
    fontSize: 28,
    fontWeight: "bold",
    textAlign: "center",
  },

  subHeading: {
    textAlign: "center",
    color: "gray",
    marginBottom: 20,
  },

  adminQuickBtn: {
    backgroundColor: "#f0f2f5",
    paddingVertical: 10,
    paddingHorizontal: 15,
    borderRadius: 8,
    alignSelf: "center",
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },

  adminQuickBtnText: {
    color: "#111",
    fontSize: 13,
    fontWeight: "700",
  },

  input: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 10,
    padding: 15,
    marginBottom: 15,
  },

  forgot: {
    textAlign: "right",
    color: "#ff6600",
    fontWeight: "bold",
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

  register: {
    marginTop: 20,
    textAlign: "center",
    color: "gray",
  },

  registerLink: {
    color: "#ff6600",
    fontWeight: "bold",
  },
});