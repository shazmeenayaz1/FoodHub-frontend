import React, { useState } from "react";
import {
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
import { router, useLocalSearchParams, type Href } from "expo-router";
import { apiPost } from "@/config/api";
import BackBar from "@/components/backbar";
import { useAppDispatch } from "@/store/hooks";
import { setAuth, AuthUser } from "@/store/slices/authSlice";
import { saveSession } from "@/config/session";
import { showAlert } from "@/config/dialog";

export default function Login() {
  const dispatch = useAppDispatch();
  const { redirect } = useLocalSearchParams<{ redirect?: string }>();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [useEmailCode, setUseEmailCode] = useState(false);

  const handleLogin = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || (!useEmailCode && !password)) {
      showAlert("Missing Fields", useEmailCode ? "Please enter your email." : "Please enter your email and password.");
      return;
    }
    setLoading(true);
    try {
      if (useEmailCode) {
        await apiPost("/auth/login-code", { email: normalizedEmail });
        router.push({ pathname: "/verify", params: { email: normalizedEmail, mode: "login", redirect } });
        return;
      }
      const res = await apiPost<AuthUser>("/auth/login", {
        email: normalizedEmail,
        password,
      });

      if (res.token && res.data) {
        const user: AuthUser = res.data;
        await saveSession({ token: res.token, user });
        dispatch(setAuth({ user, token: res.token }));

        if (user.role === "admin") {
          router.replace("/admin");
        } else {
          router.replace((redirect as Href) || "/");
        }
      } else {
        showAlert("Login Failed", "Invalid response from server.");
      }
    } catch (error: any) {
      if (!useEmailCode && error.message === "Please verify your email first") {
        router.push({ pathname: "/verify", params: { email: normalizedEmail, autoResend: "1", redirect } });
        return;
      }
      showAlert("Login Failed", error.message || "Login failed");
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
          source={require("../../assets/images/foodicon.png")}
          style={styles.logo}
        />

        <Text style={styles.heading}>Welcome Back</Text>
        <Text style={styles.subHeading}>
          {useEmailCode ? "Enter your email to receive a login code" : "Log in with your email and password"}
        </Text>

        <TextInput
          placeholder="Email"
          style={styles.input}
          keyboardType="email-address"
          autoCapitalize="none"
          value={email}
          onChangeText={setEmail}
        />

        {!useEmailCode && <TextInput
          placeholder="Password"
          style={styles.input}
          secureTextEntry
          autoComplete="current-password"
          value={password}
          onChangeText={setPassword}
        />}

        {!useEmailCode && <TouchableOpacity onPress={() => router.push("/forgot")}>
          <Text style={styles.forgot}>Set or Reset Password</Text>
        </TouchableOpacity>}

        {/* Login Button */}
        <TouchableOpacity
          style={styles.button}
          onPress={handleLogin}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>{useEmailCode ? "Send Code" : "Login"}</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          disabled={loading}
          onPress={() => {
            setUseEmailCode(!useEmailCode);
            setPassword("");
          }}
        >
          <Text style={styles.register}>
            <Text style={styles.registerLink}>{useEmailCode ? "Use Password" : "Use Email Code"}</Text>
          </Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => router.push("/register")}>
          <Text style={styles.register}>Create an account</Text>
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
