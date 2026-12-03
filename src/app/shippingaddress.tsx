import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Location from "expo-location";
import BackBar from "@/components/backbar";
import { useAppSelector } from "@/store/hooks";
import { showAlert, showConfirm } from "@/config/dialog";
import { showToast } from "@/config/toast";
import { getSavedAddress, setSavedAddress } from "@/config/prefs";
import { useThemeColors } from "@/config/theme";

export default function ShippingAddress() {
  const user = useAppSelector((state) => state.auth.user);
  const theme = useThemeColors();
  const [name, setName] = useState(user?.name ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [street, setStreet] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [zipCode, setZipCode] = useState("");
  const [country, setCountry] = useState("");
  const [loadingLocation, setLoadingLocation] = useState(false);

  useEffect(() => {
    getSavedAddress().then((saved) => {
      if (saved) {
        setName(saved.name || user?.name || "");
        setPhone(saved.phone || user?.phone || "");
        setStreet(saved.street || "");
        setCity(saved.city || "");
        setState(saved.state || "");
        setZipCode(saved.zipCode || "");
        setCountry(saved.country || "");
      } else if (user) {
        setName((prev) => prev || user.name || "");
        setPhone((prev) => prev || user.phone || "");
      }
    });
  }, [user]);

  const getCurrentLocation = async () => {
    try {
      setLoadingLocation(true);
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== "granted") {
        showAlert(
          "Location Permission",
          "Location access was denied. Please enter your address manually."
        );
        return;
      }

      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const results = await Location.reverseGeocodeAsync({
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      });

      const place = results?.[0];
      if (place) {
        const streetParts = [place.streetNumber, place.street, place.district]
          .filter(Boolean)
          .join(" ");
        if (streetParts) setStreet(streetParts);
        if (place.city || place.subregion)
          setCity(place.city || place.subregion || "");
        if (place.region) setState(place.region);
        if (place.postalCode) setZipCode(place.postalCode);
        if (place.country) setCountry(place.country);
        showToast("Location detected!");
      } else {
        showAlert(
          "Location Unavailable",
          "Could not resolve street address. Please fill it in manually."
        );
      }
    } catch {
      showAlert(
        "Location Unavailable",
        "Unable to fetch current GPS location on this device. Please enter your address manually."
      );
    } finally {
      setLoadingLocation(false);
    }
  };

  const handleSave = async () => {
    if (!user) {
      showConfirm(
        "Login Required",
        "Please login to your account before placing an order.",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Login",
            onPress: () =>
              router.push({
                pathname: "/login",
                params: { redirect: "/shippingaddress" },
              }),
          },
        ]
      );
      return;
    }

    if (!name.trim()) {
      showAlert("Missing Name", "Please enter recipient full name.");
      return;
    }
    if (!phone.trim() || phone.trim().length < 7) {
      showAlert("Missing Phone", "Please enter a valid phone number.");
      return;
    }
    if (!street.trim()) {
      showAlert("Missing Street Address", "Please enter your street address.");
      return;
    }
    if (!city.trim()) {
      showAlert("Missing City", "Please enter your city.");
      return;
    }

    const payload = {
      name: name.trim(),
      phone: phone.trim(),
      street: street.trim(),
      city: city.trim(),
      state: state.trim(),
      zipCode: zipCode.trim(),
      country: country.trim(),
    };
    await setSavedAddress(payload);

    router.push({
      pathname: "/checkout",
      params: payload,
    });
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: theme.bg }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <BackBar title="Shipping Address" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <TouchableOpacity
          style={styles.locationButton}
          onPress={getCurrentLocation}
          disabled={loadingLocation}
        >
          {loadingLocation ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Ionicons name="location" size={20} color="#fff" />
          )}
          <Text style={styles.locationText}>
            {loadingLocation ? "Fetching Location..." : "Use Current Location"}
          </Text>
        </TouchableOpacity>

        <Text style={[styles.label, { color: theme.text }]}>Full Name *</Text>
        <TextInput
          placeholder="Enter Full Name"
          placeholderTextColor={theme.subText}
          style={[
            styles.input,
            {
              backgroundColor: theme.inputBg,
              color: theme.inputText,
              borderColor: theme.inputBorder,
            },
          ]}
          value={name}
          onChangeText={setName}
        />

        <Text style={[styles.label, { color: theme.text }]}>Phone Number *</Text>
        <TextInput
          placeholder="03XXXXXXXXX"
          placeholderTextColor={theme.subText}
          keyboardType="phone-pad"
          style={[
            styles.input,
            {
              backgroundColor: theme.inputBg,
              color: theme.inputText,
              borderColor: theme.inputBorder,
            },
          ]}
          value={phone}
          onChangeText={setPhone}
        />

        <Text style={[styles.label, { color: theme.text }]}>Street Address *</Text>
        <TextInput
          placeholder="Street Address"
          placeholderTextColor={theme.subText}
          style={[
            styles.input,
            {
              backgroundColor: theme.inputBg,
              color: theme.inputText,
              borderColor: theme.inputBorder,
            },
          ]}
          value={street}
          onChangeText={setStreet}
        />

        <Text style={[styles.label, { color: theme.text }]}>City *</Text>
        <TextInput
          placeholder="City"
          placeholderTextColor={theme.subText}
          style={[
            styles.input,
            {
              backgroundColor: theme.inputBg,
              color: theme.inputText,
              borderColor: theme.inputBorder,
            },
          ]}
          value={city}
          onChangeText={setCity}
        />

        <Text style={[styles.label, { color: theme.text }]}>State</Text>
        <TextInput
          placeholder="State"
          placeholderTextColor={theme.subText}
          style={[
            styles.input,
            {
              backgroundColor: theme.inputBg,
              color: theme.inputText,
              borderColor: theme.inputBorder,
            },
          ]}
          value={state}
          onChangeText={setState}
        />

        <Text style={[styles.label, { color: theme.text }]}>Zip Code</Text>
        <TextInput
          placeholder="Zip Code"
          placeholderTextColor={theme.subText}
          keyboardType="numeric"
          style={[
            styles.input,
            {
              backgroundColor: theme.inputBg,
              color: theme.inputText,
              borderColor: theme.inputBorder,
            },
          ]}
          value={zipCode}
          onChangeText={setZipCode}
        />

        <Text style={[styles.label, { color: theme.text }]}>Country</Text>
        <TextInput
          placeholder="Country"
          placeholderTextColor={theme.subText}
          style={[
            styles.input,
            {
              backgroundColor: theme.inputBg,
              color: theme.inputText,
              borderColor: theme.inputBorder,
            },
          ]}
          value={country}
          onChangeText={setCountry}
        />

        <View style={styles.buttonContainer}>
          <TouchableOpacity style={styles.saveButton} onPress={handleSave}>
            <Text style={styles.saveText}>Save & Continue</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace("/cart")
            }
          >
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: 40 }} />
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
    paddingTop: 55,
    paddingBottom: 20,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomLeftRadius: 25,
    borderBottomRightRadius: 25,
  },

  headerTitle: {
    color: "#fff",
    fontSize: 22,
    fontWeight: "bold",
  },

  locationButton: {
    backgroundColor: "#FF6600",
    marginHorizontal: 20,
    marginTop: 25,
    marginBottom: 20,
    paddingVertical: 15,
    borderRadius: 12,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    elevation: 4,
  },

  locationText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
    marginLeft: 8,
  },

  label: {
    marginHorizontal: 20,
    marginBottom: 8,
    marginTop: 10,
    fontSize: 15,
    fontWeight: "600",
    color: "#333",
  },

  input: {
    backgroundColor: "#fff",
    marginHorizontal: 20,
    marginBottom: 15,
    borderRadius: 12,
    paddingHorizontal: 15,
    paddingVertical: 15,
    fontSize: 16,
    borderWidth: 1,
    borderColor: "#E5E5E5",
    elevation: 2,
  },

  buttonContainer: {
    flexDirection: "row",
    marginHorizontal: 20,
    marginTop: 25,
    justifyContent: "space-between",
  },

  saveButton: {
    flex: 1,
    backgroundColor: "#FF6600",
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: "center",
    marginRight: 8,
    elevation: 4,
  },

  cancelButton: {
    flex: 1,
    backgroundColor: "#fff",
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: "center",
    marginLeft: 8,
    borderWidth: 1,
    borderColor: "#FF6600",
  },

  saveText: {
    color: "#fff",
    fontSize: 17,
    fontWeight: "bold",
  },

  cancelText: {
    color: "#FF6600",
    fontSize: 17,
    fontWeight: "bold",
  },
});