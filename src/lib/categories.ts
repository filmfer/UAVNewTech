export type CategoryId =
  | "lidar-photogrammetry"
  | "precision-agriculture"
  | "forestry-wildfire"
  | "autonomous-uav-ai"
  | "satellite-sar"
  | "sensors-payloads";

export interface CategoryMeta {
  id: CategoryId;
  name: string;
  shortName: string;
  description: string;
  accent: string;
  tintBg: string;
  tintBorder: string;
}

export const CATEGORIES: Record<CategoryId, CategoryMeta> = {
  "lidar-photogrammetry": {
    id: "lidar-photogrammetry",
    name: "LiDAR & 3D Photogrammetry",
    shortName: "LiDAR & 3D",
    description:
      "Point-cloud reconstruction, airborne laser scanning, bathymetric and canopy-penetrating LiDAR, and 3D mapping.",
    accent: "#0F766E",
    tintBg: "#F0FDFA",
    tintBorder: "#CCFBF1",
  },
  "precision-agriculture": {
    id: "precision-agriculture",
    name: "Precision Agriculture",
    shortName: "Precision Ag",
    description:
      "Crop stress phenotyping, hyperspectral yield modeling, orchard canopies, and agronomic UAV analytics.",
    accent: "#3F6212",
    tintBg: "#F7FEE7",
    tintBorder: "#DCFCE7",
  },
  "forestry-wildfire": {
    id: "forestry-wildfire",
    name: "Forestry & Wildfire",
    shortName: "Forestry & Fire",
    description:
      "Forest biomass & carbon inventories, canopy health, early wildfire detection, and thermal fire-line telemetry.",
    accent: "#9A3412",
    tintBg: "#FFF7ED",
    tintBorder: "#FFEDD5",
  },
  "autonomous-uav-ai": {
    id: "autonomous-uav-ai",
    name: "Autonomous UAVs & Edge AI",
    shortName: "Autonomy & AI",
    description:
      "Onboard neural inference, BVLOS routing, swarm coordination, GNSS-denied navigation, and mission autonomy.",
    accent: "#1E3A8A",
    tintBg: "#EFF6FF",
    tintBorder: "#DBEAFE",
  },
  "satellite-sar": {
    id: "satellite-sar",
    name: "Satellite, SAR & Earth Observation",
    shortName: "Satellite & SAR",
    description:
      "Synthetic aperture radar, cross-view UAV-to-satellite fusion, interferometry, and orbital Earth observation.",
    accent: "#334155",
    tintBg: "#F8FAFC",
    tintBorder: "#E2E8F0",
  },
  "sensors-payloads": {
    id: "sensors-payloads",
    name: "Hyperspectral & Novel Sensors",
    shortName: "Sensors & Optics",
    description:
      "Hyperspectral and polarimetric imaging, LWIR calibration, gas spectroscopy, and miniaturized UAV payloads.",
    accent: "#6B21A8",
    tintBg: "#FAF5FF",
    tintBorder: "#F3E8FF",
  },
};

export const CATEGORY_LIST: CategoryMeta[] = [
  CATEGORIES["lidar-photogrammetry"],
  CATEGORIES["precision-agriculture"],
  CATEGORIES["forestry-wildfire"],
  CATEGORIES["autonomous-uav-ai"],
  CATEGORIES["satellite-sar"],
  CATEGORIES["sensors-payloads"],
];
