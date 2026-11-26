import React from "react";
import { AdvertisementRail } from "@/domains/advertisements";

/**
 * SideAdColumn — Facade wrapper delegating to modern AdvertisementRail.
 * Preserves backwards compatibility while providing the rich 3-slot + available slot experience.
 */
export default function SideAdColumn(props) {
  return <AdvertisementRail {...props} />;
}

export const AdRail = SideAdColumn;
