export type Theme = "paddy" | "highway" | "city" | "bridge" | "tea" | "monsoon";

export interface Level {
  name: string;
  place: string;
  route: string;
  tip: string;
  theme: Theme;
  /** cruising speed in km/h */
  speed: number;
  /** length in road segments */
  length: number;
  curve: number;
  hill: number;
  /** distance between traffic rows in world units */
  gap: number;
  /** chance that a row blocks two lanes instead of one */
  dense: number;
  twoWay: boolean;
  cameras: number;
  tint: string | null;
  sky: [string, string];
  grass: [string, string];
  road: [string, string];
  kerb: [string, string];
  fog: string;
}

export const LEVELS: Level[] = [
  {
    name: "Kampung Road", place: "Kedah", route: "K1", theme: "paddy",
    tip: "Keep left, slip past slow cars and watch for cows.",
    speed: 80, length: 1150, curve: 1.6, hill: 0.03, gap: 7600, dense: 0.1, twoWay: false, cameras: 0, tint: null,
    sky: ["#4fb4e6", "#d8f1e4"], grass: ["#86c94b", "#79bd43"], road: ["#6b6f73", "#676b6f"],
    kerb: ["#c9a56a", "#bd985d"], fog: "#cbe7d2",
  },
  {
    name: "North-South Expressway", place: "Perak", route: "E1", theme: "highway",
    tip: "Speed cameras ahead. Let go of turbo before you pass one.",
    speed: 95, length: 1450, curve: 2.4, hill: 0.12, gap: 6600, dense: 0.35, twoWay: false, cameras: 2, tint: null,
    sky: ["#2a8fdc", "#c4e8f4"], grass: ["#46a04b", "#3e9443"], road: ["#5c6167", "#585d63"],
    kerb: ["#f2f2ea", "#d9d9d0"], fog: "#b9dfe4",
  },
  {
    name: "City Rush Hour", place: "Kuala Lumpur", route: "E23", theme: "city",
    tip: "Heavy traffic, and motorbikes ride between the lanes.",
    speed: 102, length: 1650, curve: 2.8, hill: 0.08, gap: 5500, dense: 0.55, twoWay: false, cameras: 3, tint: "rgba(70,30,80,.2)",
    sky: ["#3a2c68", "#f79a62"], grass: ["#80737d", "#786b76"], road: ["#514c5a", "#4d4856"],
    kerb: ["#f4efe6", "#2b2730"], fog: "#e39a74",
  },
  {
    name: "Penang Bridge", place: "Penang", route: "E36", theme: "bridge",
    tip: "Rails on both sides and fast traffic. No shoulder to hide on.",
    speed: 112, length: 1850, curve: 2.6, hill: 0.13, gap: 5500, dense: 0.58, twoWay: false, cameras: 3, tint: null,
    sky: ["#5cc3e4", "#fdf0cc"], grass: ["#26a5b8", "#2199ad"], road: ["#7b7f82", "#767a7d"],
    kerb: ["#f6f3ea", "#dcd8cc"], fog: "#d3ecdf",
  },
  {
    name: "Tea Hills", place: "Cameron Highlands", route: "59", theme: "tea",
    tip: "Two-way road. The right lane belongs to oncoming traffic.",
    speed: 108, length: 1950, curve: 5, hill: 0.24, gap: 5400, dense: 0.4, twoWay: true, cameras: 1, tint: null,
    sky: ["#8fc4c0", "#eef5e4"], grass: ["#62ad3d", "#529c35"], road: ["#5f6664", "#5b6260"],
    kerb: ["#efece0", "#33383a"], fog: "#dcecdd",
  },
  {
    name: "Monsoon Night", place: "Terengganu", route: "3", theme: "monsoon",
    tip: "Rain, dark and oncoming headlights. Home is just past the toll.",
    speed: 122, length: 2200, curve: 4, hill: 0.15, gap: 5500, dense: 0.45, twoWay: true, cameras: 2, tint: "rgba(10,16,52,.5)",
    sky: ["#0a0f2e", "#2b3a68"], grass: ["#1f443a", "#1b3d35"], road: ["#363b52", "#32374d"],
    kerb: ["#b9bccb", "#8d91a6"], fog: "#1c264c",
  },
];
