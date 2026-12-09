export interface DeliveryLocation {
  latitude: number;
  longitude: number;
}

const societyName = /\b(society|housing scheme|housing estate|housing colony|co-?operative housing|bahria town|askari|dha|defen[cs]e housing authority|phase\s*\d+|sector\s*[a-z0-9-]+|enclave|residency|goth)\b/i;

export function isPreciseDeliveryLocation(accuracy: number | null): boolean {
  return accuracy !== null && accuracy > 0 && accuracy <= 150;
}

export function isSocietyName(name: string): boolean {
  return societyName.test(name);
}

interface LocalityEntry {
  name: string;
  description?: string;
  order: number;
}

export interface LookedUpLocality {
  city: string;
  area?: string;
  society: string;
  state?: string;
  street?: string;
}

async function lookupNominatim(pin: DeliveryLocation, signal: AbortSignal): Promise<Partial<LookedUpLocality>> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${pin.latitude}&lon=${pin.longitude}&addressdetails=1&accept-language=en`,
      { signal, headers: { Accept: "application/json" } },
    );
    if (!res.ok) return {};
    const data: {
      address?: {
        road?: string;
        house_number?: string;
        commercial?: string;
        residential?: string;
        neighbourhood?: string;
        hamlet?: string;
        suburb?: string;
        quarter?: string;
        city_district?: string;
        city?: string;
        town?: string;
        village?: string;
        county?: string;
        state?: string;
      };
    } = await res.json();
    const addr = data.address ?? {};
    const city = (addr.city || addr.town || addr.village || addr.county || "").trim();
    const areaCandidate = [addr.suburb, addr.town, addr.city_district, addr.quarter, addr.county, addr.commercial]
      .map((v) => v?.trim() || "")
      .find((v) => v && v.toLowerCase() !== city.toLowerCase() && !isSocietyName(v)) || "";
    const roadLocality = addr.road && /\b(goth|society|housing|town|phase|sector|block|colony|villas|heights|enclave|residency|scheme|garden|bahria|askari|dha)\b/i.test(addr.road)
      ? addr.road.replace(/\s+(main\s+)?(road|rd|street|st|avenue|ave|lane|ln)\.?$/i, "").trim()
      : "";
    const societyCandidate = [roadLocality, addr.residential, addr.neighbourhood, addr.quarter, addr.hamlet, addr.suburb]
      .map((v) => v?.trim() || "")
      .find((v) => v && v.toLowerCase() !== city.toLowerCase() && v.toLowerCase() !== areaCandidate.toLowerCase()) || "";
    const street = [addr.house_number, addr.road].filter(Boolean).join(" ").trim();
    return {
      city,
      area: areaCandidate,
      society: societyCandidate,
      state: addr.state?.trim() || "",
      street,
    };
  } catch {
    return {};
  }
}

export async function lookupDeliveryLocality(pin: DeliveryLocation): Promise<LookedUpLocality | undefined> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const { latitude, longitude } = pin;
    let city = "";
    let area = "";
    let society = "";
    let state = "";

    try {
      const response = await fetch(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`,
        { signal: controller.signal },
      );
      if (response.ok) {
        const result: {
          city?: string;
          locality?: string;
          principalSubdivision?: string;
          localityInfo?: { administrative?: LocalityEntry[]; informative?: LocalityEntry[] };
        } = await response.json();
        city = result.city?.trim() || "";
        const locality = result.locality?.trim() || "";
        const entries = [
          ...(result.localityInfo?.administrative ?? []),
          ...(result.localityInfo?.informative ?? []),
        ].sort((a, b) => b.order - a.order);
        const localName = locality.toLowerCase() === city.toLowerCase() ? "" : locality;
        society = (isSocietyName(localName) ? localName : entries.find((entry) =>
          isSocietyName(entry.name) || /\b(housing society|housing estate|residential community)\b/i.test(entry.description || "")
        )?.name) || "";
        area = (localName && localName !== society && !isSocietyName(localName) ? localName : entries.find((entry) =>
          /\b(suburb|neighbou?rhood|quarter|town|district)\b/i.test(entry.description || "") &&
          entry.name.toLowerCase() !== city.toLowerCase() &&
          entry.name !== society && !isSocietyName(entry.name)
        )?.name) || "";
        state = result.principalSubdivision?.trim() || "";
        if (!area) {
          area = entries.find((entry) =>
            entry.order >= 7 &&
            entry.name.toLowerCase() !== city.toLowerCase() &&
            entry.name.toLowerCase() !== state.toLowerCase() &&
            entry.name !== society &&
            !isSocietyName(entry.name) &&
            !/\b(province|republic|continent|time zone)\b/i.test(entry.description || "")
          )?.name || "";
        }
      }
    } catch {
      // fall through to Nominatim fallback
    }

    // Prefer Nominatim's exact neighbourhood/residential/hamlet for society over BigDataCloud's broad polygons
    const fallback = await lookupNominatim(pin, controller.signal);
    city = city || fallback.city || "";
    area = area || fallback.area || "";
    society = fallback.society || society || "";
    state = state || fallback.state || "";
    const street = "";

    return { city, area, society, state, street };
  } catch {
    return;
  } finally {
    clearTimeout(timer);
  }
}

export function parseDeliveryLocation(latitude: string, longitude: string): DeliveryLocation | undefined {
  if (!latitude.trim() || !longitude.trim()) return;
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (!Number.isFinite(lat) || Math.abs(lat) > 90 ||
      !Number.isFinite(lng) || Math.abs(lng) > 180) return;
  return { latitude: lat, longitude: lng };
}
