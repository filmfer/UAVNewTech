import React from "react";
import type { CategoryId } from "@/lib/categories";

interface IconProps {
  category: CategoryId;
  className?: string;
}

/**
 * Bespoke minimalist technical line-art SVG icons (1.5px stroke) tailored to
 * each remote sensing & UAV scientific category.
 */
export function CategoryIcon({ category, className = "w-4 h-4" }: IconProps) {
  switch (category) {
    case "lidar-photogrammetry":
      // Airborne laser pulse cone scanning topographic contour lines
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <circle cx="12" cy="4.5" r="1.75" />
          <path d="M12 6.5L5.5 16.5" />
          <path d="M12 6.5L18.5 16.5" />
          <path d="M12 6.5V16.5" strokeDasharray="1.5 2" />
          <path d="M3 18.5c2.5-1.4 5.5-1.4 9 0s6.5 1.4 9 0" />
          <path d="M4.5 21c2.2-1 4.8-1 7.5 0s5.3 1 7.5 0" />
        </svg>
      );

    case "precision-agriculture":
      // Agronomic leaf framed with spectral measurement reticle
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M18.5 5.5C12.5 5.5 7 9 6.5 17.5c8.5-.5 12-6 12-12Z" />
          <path d="M6.5 17.5L13 11" />
          <path d="M3.5 7V4.5A1 1 0 0 1 4.5 3.5H7" />
          <path d="M20.5 17v2.5a1 1 0 0 1-1 1H17" />
        </svg>
      );

    case "forestry-wildfire":
      // Conifer canopy silhouette with thermal telemetry pulse
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M10 3.5L5.5 10h2.8L4.5 16h11l-3.8-6h2.8L10 3.5Z" />
          <path d="M10 16v4.5" />
          <path d="M18.2 9.5c1.5 1.6 2.3 3.2 2.3 4.8a2.8 2.8 0 0 1-5.6 0c0-1.2.7-2.4 1.6-3.3.2 1 .8 1.5 1.3 1.7.4-.9.5-2 .4-3.2Z" />
        </svg>
      );

    case "autonomous-uav-ai":
      // Quadrotor airframe with central autonomous compute node
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <rect x="9.5" y="9.5" width="5" height="5" rx="1" />
          <circle cx="5.5" cy="5.5" r="2.25" />
          <circle cx="18.5" cy="5.5" r="2.25" />
          <circle cx="5.5" cy="18.5" r="2.25" />
          <circle cx="18.5" cy="18.5" r="2.25" />
          <path d="M7.3 7.3L9.5 9.5" />
          <path d="M16.7 7.3L14.5 9.5" />
          <path d="M7.3 16.7L9.5 14.5" />
          <path d="M16.7 16.7L14.5 14.5" />
        </svg>
      );

    case "satellite-sar":
      // Orbital Earth-observation satellite & synthetic aperture radar arcs
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M13.5 6.5L17.5 10.5L14 14L10 10L13.5 6.5Z" />
          <path d="M16 4l4 4" />
          <path d="M7.5 12.5l4 4" />
          <path d="M15.5 8.5l2.5-2.5" />
          <path d="M9.5 14.5L12 12" />
          <path d="M5 14.5a6.5 6.5 0 0 0 4.5 4.5" />
          <path d="M3 16.5a9 9 0 0 0 4.5 4.5" />
        </svg>
      );

    case "sensors-payloads":
      // Optical dispersion prism splitting incoming light into spectral bands
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M11 4.5L4.5 18.5h13L11 4.5Z" />
          <path d="M2 12h4.2" />
          <path d="M15.6 10.5L22 8.5" />
          <path d="M16.4 12.5L22 12.5" />
          <path d="M17.2 14.5L22 16.5" />
        </svg>
      );
  }
}

export function ScientificTierIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M9 3h6" />
      <path d="M10 3v5.5L5.2 17a2.5 2.5 0 0 0 2.2 3.7h9.2a2.5 2.5 0 0 0 2.2-3.7L14 8.5V3" />
      <path d="M8.5 14h7" />
    </svg>
  );
}

export function EditorialTierIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H17a1.5 1.5 0 0 1 1.5 1.5V19a1.5 1.5 0 0 1-1.5 1.5H5.5A1.5 1.5 0 0 1 4 19V5.5Z" />
      <path d="M18.5 8H20a1 1 0 0 1 1 1v9.5a2 2 0 0 1-2 2h-1.5" />
      <path d="M8 8.5h6.5" />
      <path d="M8 12h6.5" />
      <path d="M8 15.5h4" />
    </svg>
  );
}
