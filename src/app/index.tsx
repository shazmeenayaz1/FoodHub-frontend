import Banner from "@/components/banner";
import Category from "@/components/category";
import Products from "@/components/products";
import { useThemeColors } from "@/config/theme";
import { Category as CategoryType, Product } from "@/store/types";
import React, { useRef, useState } from "react";
import {
  FlatList,
  StatusBar,
  Text,
  View,
  StyleSheet,
  TouchableOpacity,
} from "react-native";

export default function Index() {
  const theme = useThemeColors();
  const [selectedCategory, setSelectedCategory] = useState<CategoryType | null>(
    null
  );
  const productsListRef = useRef<FlatList<Product> | null>(null);

  const handleSelectCategory = (cat: CategoryType) => {
    setSelectedCategory((prev) => (prev?._id === cat._id ? null : cat));
  };

  const handleShopNow = () => {
    setSelectedCategory(null);
    productsListRef.current?.scrollToOffset({ offset: 220, animated: true });
  };

  const header = (
    <View>
      <Banner onShopNow={handleShopNow} />

      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          Shop by Category
        </Text>
        <Category
          selectedCategoryId={selectedCategory?._id ?? null}
          onSelectCategory={handleSelectCategory}
        />
      </View>

      <View style={[styles.section, styles.productsHeader]}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          {selectedCategory ? selectedCategory.name : "Featured Products"}
        </Text>
        {selectedCategory && (
          <TouchableOpacity
            style={styles.clearChip}
            onPress={() => setSelectedCategory(null)}
          >
            <Text style={styles.clearChipText}>Show All</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <StatusBar
        barStyle={theme.isDark ? "light-content" : "dark-content"}
        backgroundColor={theme.bg}
      />

      <Products
        listRef={productsListRef}
        selectedCategory={selectedCategory}
        ListHeaderComponent={header}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#eaeded",
  },
  section: {
    marginTop: 10,
    paddingHorizontal: 12,
  },
  productsHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1f2937",
    letterSpacing: 0.2,
    marginBottom: 6,
    marginTop: 10,
  },
  clearChip: {
    backgroundColor: "#ff6600",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
  },
  clearChipText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "700",
  },
});