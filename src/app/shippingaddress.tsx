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
import { isPreciseDeliveryLocation, isSocietyName, lookupDeliveryLocality, type DeliveryLocation } from "@/config/deliveryLocation";

function withTimeout<T>(request: Promise<T>, milliseconds: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Location request timed out")), milliseconds);
    void request.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

function getBrowserLocation(): Promise<GeolocationCoordinates> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve(coords),
      reject,
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 },
    );
  });
}

export default function ShippingAddress() {
  const user = useAppSelector((state) => state.auth.user);
  const theme = useThemeColors();
  const [name, setName] = useState(user?.name ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [street, setStreet] = useState("");
  const [area, setArea] = useState("");
  const [society, setSociety] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [location, setLocation] = useState<DeliveryLocation>();
  const [loadingLocation, setLoadingLocation] = useState(false);
  const [locationHint, setLocationHint] = useState("");

  useEffect(() => {
    getSavedAddress().then((saved) => {
      if (saved) {
        setName(saved.name || user?.name || "");
        setPhone(saved.phone || user?.phone || "");
        setArea(saved.area || "");
        setSociety(saved.society || "");
        setCity(saved.city || "");
        setState(saved.state || "");
        setLocation(saved.location);
      } else if (user) {
        setName((prev) => prev || user.name || "");
        setPhone((prev) => prev || user.phone || "");
      }
    });
  }, [user]);

  const getCurrentLocation = async () => {
    setLoadingLocation(true);
    setLocationHint("");
    try {
      if (Platform.OS === "web") {
        if (!window.isSecureContext || !navigator.geolocation) {
          showAlert("Location Unavailable", "Open this site over HTTPS or on localhost to use your location.");
          return;
        }
        const { latitude, longitude, accuracy } = await withTimeout(getBrowserLocation(), 20000);
        const pin = { latitude, longitude };
        setLocation(pin);
        const locality = await lookupDeliveryLocality(pin);
        setStreet("");
        setCity(locality?.city || "");
        setArea(locality?.area || "");
        setSociety(locality?.society || "");
        setState(locality?.state || "");
        if (!isPreciseDeliveryLocation(accuracy)) {
          setLocationHint("Approximate location detected — please verify your street, area, and society.");
        }
        showToast("Location updated");
        return;
      }

      if (!(await Location.hasServicesEnabledAsync())) {
        showAlert("Location Services Off", "Turn on Location in your phone settings and try again.");
        return;
      }

      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== "granted") {
        showAlert(
          "Location Permission",
          "Allow location access in your phone settings, or enter your address manually."
        );
        return;
      }

      const pos = await withTimeout(
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
        15000,
      );
      const pin = {
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      };
      setLocation(pin);
      const [places, locality] = await Promise.all([
        withTimeout(Location.reverseGeocodeAsync(pin), 3000).catch(() => []),
        lookupDeliveryLocality(pin),
      ]);
      const place = places[0];
      const detectedCity = place?.city || locality?.city || place?.subregion;
      const district = place?.district?.trim();
      const detectedArea = locality?.area || (
        district && district.toLowerCase() !== detectedCity?.toLowerCase() && !isSocietyName(district)
          ? district
          : ""
      );
      const detectedSociety = [district, place?.name].find((part) => part && isSocietyName(part))
        || locality?.society;
      const detectedState = place?.region || locality?.state;
      setStreet("");
      setCity(detectedCity || "");
      setArea(detectedArea);
      setSociety(detectedSociety || "");
      setState(detectedState || "");
      if (!isPreciseDeliveryLocation(pos.coords.accuracy)) {
        setLocationHint("Approximate location detected — please verify your street, area, and society.");
      }
      showToast("Location updated");
    } catch (error) {
      if (Platform.OS === "web" && (error as GeolocationPositionError | undefined)?.code === 1) {
        showAlert("Location Permission", "Allow location access in your browser settings and try again.");
        return;
      }
      showAlert(
        "Location Unavailable",
        "A location fix could not be obtained. Try again or enter your address manually."
      );
    } finally {
      setLoadingLocation(false);
    }
  };

  // Location hint is set inline when accuracy is approximate.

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
      showAlert("Missing Street Address", "Enter your house or flat number and street.");
      return;
    }
    if (!area.trim()) {
      showAlert("Missing Area", "Please enter your area.");
      return;
    }
    if (!society.trim()) {
      showAlert("Missing Society", "Please enter your society.");
      return;
    }
    if (!city.trim()) {
      showAlert("Missing City", "Please enter your city.");
      return;
    }
    if (!state.trim()) {
      showAlert("Missing State", "Please enter your state.");
      return;
    }

    const payload = {
      name: name.trim(),
      phone: phone.trim(),
      street: street.trim(),
      area: area.trim(),
      society: society.trim(),
      city: city.trim(),
      state: state.trim(),
    };
    await setSavedAddress({ ...payload, location });

    router.push({
      pathname: "/checkout",
      params: location
        ? { ...payload, latitude: String(location.latitude), longitude: String(location.longitude) }
        : payload,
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

        <Text style={[styles.locationNote, { color: theme.subText }]}>
          Using your location sends your coordinates to BigDataCloud to look up address details.
        </Text>
        {!!locationHint && (
          <Text accessibilityLiveRegion="polite" style={[styles.locationNote, { color: theme.text }]}>
            {locationHint}
          </Text>
        )}

        {location && (
          <View style={styles.pinRow}>
            <Text style={[styles.pinText, { color: theme.text }]}>
              Delivery pin attached. Add a house number or landmark if needed.
            </Text>
            <TouchableOpacity onPress={() => setLocation(undefined)} disabled={loadingLocation}>
              <Text style={{ color: theme.text }}>Remove pin</Text>
            </TouchableOpacity>
          </View>
        )}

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
          placeholder="Enter Phone Number"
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

        <Text style={[styles.label, { color: theme.text }]}>
          House or Flat, Street *
        </Text>
        <TextInput
          placeholder="Enter House or Flat Number and Street"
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

        {[
          { label: "Area *", accessibilityLabel: "Area", placeholder: "Enter Area", value: area, onChangeText: setArea },
          { label: "Society *", accessibilityLabel: "Society", placeholder: "Enter Society", value: society, onChangeText: setSociety },
        ].map(({ label, accessibilityLabel, placeholder, value, onChangeText }) => (
          <View key={label}>
            <Text style={[styles.label, { color: theme.text }]}>{label}</Text>
            <TextInput
              accessibilityLabel={accessibilityLabel}
              placeholder={placeholder}
              placeholderTextColor={theme.subText}
              style={[styles.input, {
                backgroundColor: theme.inputBg,
                color: theme.inputText,
                borderColor: theme.inputBorder,
              }]}
              value={value}
              onChangeText={onChangeText}
            />
          </View>
        ))}

        <Text style={[styles.label, { color: theme.text }]}>City *</Text>
        <TextInput
          placeholder="Enter City"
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

        <Text style={[styles.label, { color: theme.text }]}>State *</Text>
        <TextInput
          placeholder="Enter State"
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

        <View style={styles.buttonContainer}>
          <TouchableOpacity style={styles.saveButton} onPress={handleSave} disabled={loadingLocation}>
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
  pinRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginHorizontal: 20,
  },
  pinText: {
    flex: 1,
  },
  locationNote: {
    marginHorizontal: 20,
    marginBottom: 12,
    fontSize: 12,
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
