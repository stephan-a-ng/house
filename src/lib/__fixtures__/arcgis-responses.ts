export function makeFeature(
  properties: Record<string, unknown>
): GeoJSON.Feature {
  return {
    type: "Feature",
    properties,
    geometry: {
      type: "Point",
      coordinates: [-118.25, 34.05],
    },
  };
}

export const faultFeatures: GeoJSON.Feature[] = [
  makeFeature({ fault_name: "San Andreas", FaultName: "San Andreas" }),
  makeFeature({ fault_name: "San Andreas", FaultName: "San Andreas" }),
];

export const cgsFaultFeatures: GeoJSON.Feature[] = [
  makeFeature({
    Name: "Hayward Fault",
    AGE_GROUP: "Historic",
  }),
  makeFeature({
    Name: "Calaveras Fault",
    AGE_GROUP: "Quaternary",
  }),
];

export const cgsFaultFeaturesNoHistoric: GeoJSON.Feature[] = [
  makeFeature({
    Name: "Some Fault",
    AGE_GROUP: "Quaternary",
  }),
];

export const landslideFeatures: GeoJSON.Feature[] = [
  makeFeature({ pixelValue: "7" }),
];

export const landslideVeryHighFeatures: GeoJSON.Feature[] = [
  makeFeature({ pixelValue: "9" }),
];

export const landslideLowFeatures: GeoJSON.Feature[] = [
  makeFeature({ pixelValue: "3" }),
];

export const landslideZeroFeatures: GeoJSON.Feature[] = [
  makeFeature({ pixelValue: "0" }),
];

export const fireFeatures: GeoJSON.Feature[] = [
  makeFeature({ HAZ_CLASS: "Very High" }),
];

export const fireModerateFeatures: GeoJSON.Feature[] = [
  makeFeature({ FHSZ: "Moderate" }),
];

export const fireCodeFeatures: GeoJSON.Feature[] = [
  makeFeature({ HAZ_CODE: "3" }),
];

export const fireThreatFeatures: GeoJSON.Feature[] = [
  makeFeature({ pixelValue: "4" }),
];

export const fireThreatLowFeatures: GeoJSON.Feature[] = [
  makeFeature({ pixelValue: "1" }),
];

export const floodHighFeatures: GeoJSON.Feature[] = [
  makeFeature({ FLD_ZONE: "AE" }),
];

export const floodModerateFeatures: GeoJSON.Feature[] = [
  makeFeature({ FLD_ZONE: "X500" }),
];

export const emptyFeatures: GeoJSON.Feature[] = [];
