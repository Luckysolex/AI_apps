export enum RecreationCategory {
  OUTDOOR = "Outdoor Recreation",
  TOURISM = "Tourism & Sightseeing",
  ENTERTAINMENT = "Entertainment",
  SPORTS = "Sports & Fitness",
  FAMILY = "Family Activities",
  FOOD_SOCIAL = "Food & Social Experiences",
  NIGHTLIFE = "Nightlife",
  WATER_RESORT = "Water & Resort Activities"
}

export enum CostLevel {
  FREE = "Free",
  BUDGET = "Budget",
  MODERATE = "Moderate",
  PREMIUM = "Premium"
}

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface AbujaArea {
  name: string;
  coords: Coordinates;
}

export interface RecreationSpot {
  id: string;
  name: string;
  category: RecreationCategory;
  area: string;
  coords: Coordinates;
  description: string;
  costLevel: CostLevel;
  bestTime: string;
  suitableFor: string[];
  rating: number; // 0 to 5
  ratingCount: number;
  safetyStatus: string;
  operatingHours?: string;
  image?: string; // Optional URL or illustrative icon/gradient description
}

export interface ChatMessage {
  id: string;
  role: "user" | "model";
  text: string;
  timestamp: string;
  suggestedSpots?: RecreationSpot[];
}

export interface FilterOptions {
  category: string;
  area: string;
  costLevel: string;
  searchQuery: string;
}

export const ABUJA_NEIGHBORHOODS: AbujaArea[] = [
  { name: "Maitama", coords: { latitude: 9.0882, longitude: 7.4984 } },
  { name: "Wuse II", coords: { latitude: 9.0775, longitude: 7.4795 } },
  { name: "Garki", coords: { latitude: 9.0305, longitude: 7.4912 } },
  { name: "Jabi", coords: { latitude: 9.0722, longitude: 7.4261 } },
  { name: "Gwarinpa", coords: { latitude: 9.1124, longitude: 7.3942 } },
  { name: "Asokoro", coords: { latitude: 9.0435, longitude: 7.5188 } },
  { name: "Central Business District", coords: { latitude: 9.0556, longitude: 7.4891 } },
  { name: "Kuje", coords: { latitude: 8.8797, longitude: 7.2274 } },
  { name: "Guzape", coords: { latitude: 9.0205, longitude: 7.5190 } },
  { name: "Bwari / Usuma Dam", coords: { latitude: 9.1754, longitude: 7.4168 } }
];
