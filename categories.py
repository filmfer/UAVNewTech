"""
Domain taxonomy and category metadata for UAVNewTech.
Shared across scraper.py, newsletter.py, and mirrored in the Next.js webapp.
"""

from typing import Dict, List

CATEGORIES: Dict[str, dict] = {
    "lidar-photogrammetry": {
        "id": "lidar-photogrammetry",
        "name": "LiDAR & 3D Photogrammetry",
        "short_name": "LiDAR & 3D",
        "description": "Point-cloud reconstruction, laser scanning, bathymetric and canopy-penetrating LiDAR, and photogrammetric mapping.",
        "accent": "#0F766E",
        "bg_tint": "#F0FDFA",
        "border_tint": "#99F6E4",
        "email_glyph": "◈",
        "keywords": [
            "lidar", "point cloud", "photogrammetry", "laser scanning", "als", "uls",
            "structure from motion", "sfm", "dem", "dsm", "dtm", "bathymetric",
            "3d reconstruction", "canopy height", "mesh", "gaussian splatting", "nerf",
            "topography", "elevation model", "slam", "geodetic",
        ],
    },
    "precision-agriculture": {
        "id": "precision-agriculture",
        "name": "Precision Agriculture",
        "short_name": "Precision Ag",
        "description": "Crop stress indices, yield modeling, variable-rate sensing, orchard canopies, and agronomic UAV analytics.",
        "accent": "#3F6212",
        "bg_tint": "#F7FEE7",
        "border_tint": "#D9F99D",
        "email_glyph": "❖",
        "keywords": [
            "agriculture", "agricultural", "crop", "orchard", "vineyard", "yield",
            "ndvi", "agronom", "irrigation", "soil moisture", "weed", "pest",
            "nitrogen", "chlorophyll", "biomass", "farm", "harvest", "phenotyping",
            "plant disease", "leaf area", "canopy reflectance", "sprayer",
        ],
    },
    "forestry-wildfire": {
        "id": "forestry-wildfire",
        "name": "Forestry & Wildfire",
        "short_name": "Forestry & Fire",
        "description": "Forest carbon inventory, canopy health, invasive species monitoring, early wildfire detection, and thermal fire-line telemetry.",
        "accent": "#9A3412",
        "bg_tint": "#FFF7ED",
        "border_tint": "#FED7AA",
        "email_glyph": "▲",
        "keywords": [
            "wildfire", "forest fire", "fire detection", "smoke detection", "forestry",
            "forest", "canopy", "tree species", "deforestation", "timber", "silviculture",
            "carbon storage", "above-ground biomass", "agb", "bark beetle", "outbreak",
            "invasive", "woodland", "burned area", "fuel load", "fireline",
        ],
    },
    "autonomous-uav-ai": {
        "id": "autonomous-uav-ai",
        "name": "Autonomous UAVs & Edge AI",
        "short_name": "Autonomy & AI",
        "description": "Onboard neural inference, BVLOS routing, swarm coordination, GPS-denied navigation, and autonomous mission planning.",
        "accent": "#1E3A8A",
        "bg_tint": "#EFF6FF",
        "border_tint": "#BFDBFE",
        "email_glyph": "◎",
        "keywords": [
            "autonomous", "bvlos", "swarm", "path planning", "trajectory", "routing",
            "edge ai", "onboard", "gps-denied", "visual odometry", "vtol", "flight control",
            "obstacle avoidance", "reinforcement learning", "foundation model",
            "deep learning", "neural", "yolo", "transformer", "segmentation", "detection",
        ],
    },
    "satellite-sar": {
        "id": "satellite-sar",
        "name": "Satellite, SAR & Earth Observation",
        "short_name": "Satellite & SAR",
        "description": "Synthetic aperture radar, multi-scale UAV-to-satellite fusion, interferometry, and orbital Earth observation missions.",
        "accent": "#334155",
        "bg_tint": "#F8FAFC",
        "border_tint": "#CBD5E1",
        "email_glyph": "◌",
        "keywords": [
            "satellite", "sar", "synthetic aperture radar", "insar", "sentinel",
            "landsat", "earth observation", "orbital", "eo", "copernicus", "nisar",
            "esa", "nasa", "multisource", "multi-source", "downscaling", "fusion",
            "radiative transfer", "atmospheric", "spaceborne",
        ],
    },
    "sensors-payloads": {
        "id": "sensors-payloads",
        "name": "Hyperspectral & Novel Sensors",
        "short_name": "Sensors & Optics",
        "description": "Hyperspectral imaging, LWIR/thermal calibration, methane/gas spectroscopy, magnetometers, and miniaturized UAV payloads.",
        "accent": "#6B21A8",
        "bg_tint": "#FAF5FF",
        "border_tint": "#E9D5FF",
        "email_glyph": "◇",
        "keywords": [
            "hyperspectral", "multispectral", "thermal", "infrared", "lwir", "swir",
            "spectrometer", "spectroscopy", "methane", "gas sensor", "magnetometer",
            "gpr", "ground penetrating radar", "payload", "radiometric", "calibration",
            "camera", "sensor", "fluorometer", "polarization", "polarimetric",
        ],
    },
}

CATEGORY_ORDER: List[str] = [
    "lidar-photogrammetry",
    "precision-agriculture",
    "forestry-wildfire",
    "autonomous-uav-ai",
    "satellite-sar",
    "sensors-payloads",
]

SOURCE_TIERS: Dict[str, dict] = {
    "scientific": {
        "id": "scientific",
        "label": "Scientific Publication",
        "short_label": "Scientific",
        "priority": 1,
    },
    "editorial": {
        "id": "editorial",
        "label": "Credible Editorial",
        "short_label": "Editorial",
        "priority": 2,
    },
}


def classify_category_fallback(title: str, text: str) -> str:
    """Deterministic keyword-based category classifier used as fallback."""
    blob = f"{title} {text}".lower()
    best_cat = "autonomous-uav-ai"
    best_score = 0

    for cat_id in CATEGORY_ORDER:
        meta = CATEGORIES[cat_id]
        score = 0
        for kw in meta["keywords"]:
            if kw in blob:
                # Longer / more specific phrases carry higher weight
                weight = 3 if " " in kw else 1
                # Title hits count double
                if kw in title.lower():
                    weight *= 2
                score += weight
        if score > best_score:
            best_score = score
            best_cat = cat_id

    return best_cat
