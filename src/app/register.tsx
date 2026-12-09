import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import BackBar from "@/components/backbar";
import { apiPost, apiUpload } from "@/config/api";
import { pickProfileImage, appendImageToFormData } from "@/config/upload";
import { showAlert } from "@/config/dialog";
import { showToast } from "@/config/toast";

export default function Register() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const clearError = (field: string) => {
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: "" }));
    }
  };

  const pickImage = async () => {
    const uri = await pickProfileImage();
    if (uri) {
      setImage(uri);
    }
  };

  const handleRegister = async () => {
    const nextErrors: Record<string, string> = {};

    if (!name.trim()) nextErrors.name = "Full name is required";
    if (!email.trim()) {
      nextErrors.email = "Email is required";
    } else if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      nextErrors.email = "Enter a valid email address";
    }
    if (!password) {
      nextErrors.password = "Password is required";
    } else if (password.length < 6) {
      nextErrors.password = "Password must be at least 6 characters";
    }
    if (!confirmPassword) {
      nextErrors.confirmPassword = "Please confirm your password";
    } else if (password !== confirmPassword) {
      nextErrors.confirmPassword = "Passwords do not match";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setLoading(true);
    const normalizedEmail = email.trim().toLowerCase();
    try {
      if (image) {
        const formData = new FormData();
        formData.append("name", name.trim());
        formData.append("email", normalizedEmail);
        formData.append("phone", phone.trim());
        formData.append("password", password);
        await appendImageToFormData(formData, image);
        await apiUpload("/auth/register", formData);
      } else {
        await apiPost("/auth/register", {
          name: name.trim(),
          email: normalizedEmail,
          phone: phone.trim(),
          password,
        });
      }

      showToast(`Verification code sent to ${normalizedEmail}`);
      router.replace({
        pathname: "/verify",
        params: { email: normalizedEmail },
      });
    } catch (error: any) {
      const message = error?.message || "Registration failed. Please try again.";
      if (/resend code/i.test(message)) {
        showAlert("Account Created", message);
        router.replace({
          pathname: "/verify",
          params: { email: normalizedEmail },
        });
      } else if (/already exists|account exists/i.test(message)) {
        setErrors({ email: "This email is already registered. Try login." });
      } else if (/email/i.test(message)) {
        setErrors({ email: message });
      } else {
        setErrors({ form: message });
        showAlert("Registration Failed", message);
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
      <BackBar title="Create Account" floating />
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Image
          source={require("../../assets/images/foodicon.png")}
          style={styles.logo}
          contentFit="contain"
        />

        <Text style={styles.heading}>Create Account</Text>
        <Text style={styles.subHeading}>Register to start shopping</Text>

        {/* Profile Picture */}
        <TouchableOpacity style={styles.avatarWrap} onPress={pickImage}>
          {image ? (
            <Image source={{ uri: image }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarPlaceholder]}>
              <Ionicons name="person-add-outline" size={40} color="#999" />
              <Text style={styles.avatarHint}>Add Photo</Text>
            </View>
          )}
          <View style={styles.cameraBadge}>
            <Ionicons name="camera" size={16} color="#fff" />
          </View>
        </TouchableOpacity>

        <TextInput
          placeholder="Full Name"
          style={styles.input}
          value={name}
          onChangeText={setName}
          onFocus={() => clearError("name")}
        />
        {Boolean(errors.name) && <Text style={styles.errorText}>{errors.name}</Text>}

        <TextInput
          placeholder="Email"
          keyboardType="email-address"
          autoCapitalize="none"
          style={styles.input}
          value={email}
          onChangeText={setEmail}
          onFocus={() => clearError("email")}
        />
        {Boolean(errors.email) && <Text style={styles.errorText}>{errors.email}</Text>}

        <TextInput
          placeholder="Phone Number"
          keyboardType="phone-pad"
          style={styles.input}
          value={phone}
          onChangeText={setPhone}
          onFocus={() => clearError("phone")}
        />
        {Boolean(errors.phone) && <Text style={styles.errorText}>{errors.phone}</Text>}

        <TextInput
          placeholder="Password"
          secureTextEntry
          style={styles.input}
          value={password}
          onChangeText={setPassword}
          onFocus={() => clearError("password")}
        />
        {Boolean(errors.password) && (
          <Text style={styles.errorText}>{errors.password}</Text>
        )}

        <TextInput
          placeholder="Confirm Password"
          secureTextEntry
          style={styles.input}
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          onFocus={() => clearError("confirmPassword")}
        />
        {Boolean(errors.confirmPassword) && (
          <Text style={styles.errorText}>{errors.confirmPassword}</Text>
        )}

        <TouchableOpacity
          style={styles.button}
          onPress={handleRegister}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Register</Text>
          )}
        </TouchableOpacity>

        {Boolean(errors.form) && (
          <Text style={styles.errorText}>{errors.form}</Text>
        )}

        <TouchableOpacity onPress={() => router.push("/login")}>
          <Text style={styles.loginText}>
            Already have an account?{" "}
            <Text style={styles.loginLink}>Login</Text>
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: "#fff" },
  container: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingTop: 95,
    paddingBottom: 30,
  },
  logo: {
    width: 90,
    height: 90,
    alignSelf: "center",
    marginBottom: 10,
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
  avatarWrap: {
    alignSelf: "center",
    marginBottom: 20,
  },
  avatar: {
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: "#f0f0f0",
  },
  avatarPlaceholder: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#ddd",
    borderStyle: "dashed",
  },
  avatarHint: {
    marginTop: 4,
    fontSize: 12,
    color: "#999",
    fontWeight: "600",
  },
  cameraBadge: {
    position: "absolute",
    right: 0,
    bottom: 0,
    backgroundColor: "#ff6600",
    padding: 8,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: "#fff",
  },
  input: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 10,
    padding: 15,
    marginBottom: 15,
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
    fontSize: 18,
    fontWeight: "bold",
  },
  loginText: {
    textAlign: "center",
    marginTop: 20,
    color: "gray",
  },
  loginLink: {
    color: "#ff6600",
    fontWeight: "bold",
  },
  errorText: {
    color: "red",
    fontSize: 12,
    marginBottom: 10,
    marginLeft: 15,
  },
});
