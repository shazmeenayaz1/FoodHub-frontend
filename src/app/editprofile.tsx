import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import BackBar from "@/components/backbar";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { updateUser } from "@/store/slices/authSlice";
import { apiUpload } from "@/config/api";
import { saveSession } from "@/config/session";
import { getImageUrl } from "@/config/image";
import { pickProfileImage, appendImageToFormData } from "@/config/upload";
import { showToast } from "@/config/toast";
import { showAlert } from "@/config/dialog";
import { useThemeColors } from "@/config/theme";

export default function EditProfile() {
  const dispatch = useAppDispatch();
  const theme = useThemeColors();
  const user = useAppSelector((state) => state.auth.user);
  const token = useAppSelector((state) => state.auth.token);

  const [name, setName] = useState(user?.name ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [image, setImage] = useState<string | null>(null);
  const [imageFailed, setImageFailed] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      setName((prev) => prev || user.name || "");
      setPhone((prev) => prev || user.phone || "");
    }
  }, [user]);

  const pickImage = async () => {
    const uri = await pickProfileImage();
    if (uri) {
      setImage(uri);
      setImageFailed(false);
    }
  };

  const handleSave = async () => {
    if (!name.trim()) {
      showAlert("Missing Name", "Please enter your name.");
      return;
    }
    if (!token) {
      showAlert("Not Logged In", "Please login again.");
      router.replace("/login");
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append("name", name.trim());
      formData.append("phone", phone.trim());
      if (image) {
        await appendImageToFormData(formData, image);
      }

      const res = await apiUpload<{
        _id: string;
        name: string;
        email: string;
        phone?: string;
        image?: string;
      }>("/auth/update", formData, token);

      if (res.data) {
        dispatch(updateUser(res.data));
        await saveSession({ token, user: res.data });
      }

      showToast("Profile Updated Successfully!");
      setTimeout(() => {
        if (router.canGoBack()) router.back();
        else router.replace("/profile");
      }, 800);
    } catch (error: any) {
      showToast(error.message || "Something went wrong", "error");
    } finally {
      setLoading(false);
    }
  };

  const displayImage = imageFailed
    ? null
    : image ?? (user?.image ? getImageUrl(user.image) : null);

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: theme.bg }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <BackBar title="Edit Profile" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Profile Image */}
        <View style={styles.imageContainer}>
          <View style={styles.avatarBox}>
            {displayImage ? (
              <Image
                key={displayImage}
                source={{ uri: displayImage }}
                style={styles.image}
                contentFit="cover"
                contentPosition="center"
                cachePolicy="memory-disk"
                transition={0}
                priority="high"
                onError={() => setImageFailed(true)}
              />
            ) : (
              <View style={[styles.image, styles.imagePlaceholder]}>
                <Ionicons name="person" size={50} color="#bbb" />
              </View>
            )}

            <TouchableOpacity style={styles.cameraBtn} onPress={pickImage}>
              <Ionicons name="camera" size={18} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Name */}
        <Text style={[styles.label, { color: theme.text }]}>Full Name</Text>
        <TextInput
          style={[
            styles.input,
            { backgroundColor: theme.inputBg, color: theme.inputText },
          ]}
          value={name}
          onChangeText={setName}
          placeholder="Enter your name"
          placeholderTextColor={theme.subText}
        />

        {/* Email (read-only) */}
        <Text style={[styles.label, { color: theme.text }]}>Email</Text>
        <TextInput
          style={[styles.input, styles.disabledInput]}
          value={user?.email ?? ""}
          editable={false}
          placeholder="Enter your email"
          keyboardType="email-address"
        />

        {/* Phone */}
        <Text style={[styles.label, { color: theme.text }]}>Phone Number</Text>
        <TextInput
          style={[
            styles.input,
            { backgroundColor: theme.inputBg, color: theme.inputText },
          ]}
          value={phone}
          onChangeText={setPhone}
          placeholder="Enter phone number"
          placeholderTextColor={theme.subText}
          keyboardType="phone-pad"
        />

        {/* Save Button */}
        <TouchableOpacity
          style={styles.button}
          onPress={handleSave}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Save Changes</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F5F5",
  },

  header: {
    backgroundColor: "#000",
    paddingTop: 50,
    paddingBottom: 20,
    alignItems: "center",
    justifyContent: "center",
  },

  backBtn: {
    position: "absolute",
    left: 20,
    top: 50,
  },

  headerTitle: {
    color: "#fff",
    fontSize: 22,
    fontWeight: "bold",
  },

  imageContainer: {
    alignItems: "center",
    marginTop: 30,
    marginBottom: 30,
  },

  avatarBox: {
    width: 120,
    height: 120,
    position: "relative",
  },

  image: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 3,
    borderColor: "#000",
    backgroundColor: "#eee",
  },

  imagePlaceholder: {
    alignItems: "center",
    justifyContent: "center",
  },

  cameraBtn: {
    position: "absolute",
    bottom: 0,
    right: 0,
    backgroundColor: "#ff6600",
    padding: 10,
    borderRadius: 20,
  },

  label: {
    fontSize: 16,
    fontWeight: "600",
    marginHorizontal: 20,
    marginBottom: 8,
    color: "#333",
  },

  input: {
    backgroundColor: "#fff",
    marginHorizontal: 20,
    marginBottom: 20,
    borderRadius: 12,
    paddingHorizontal: 15,
    paddingVertical: 14,
    fontSize: 16,
    elevation: 3,
  },

  disabledInput: {
    color: "#9ca3af",
    backgroundColor: "#eee",
  },

  button: {
    backgroundColor: "#000",
    marginHorizontal: 20,
    marginTop: 10,
    marginBottom: 40,
    paddingVertical: 16,
    borderRadius: 12,
  },

  buttonText: {
    color: "#fff",
    textAlign: "center",
    fontSize: 18,
    fontWeight: "bold",
  },
});