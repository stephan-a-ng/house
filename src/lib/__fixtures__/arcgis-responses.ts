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

export function makeLineFeature(
  properties: Record<string, unknown>,
  coordinates: [number, number][] = [
    [-118.26, 34.05],
    [-118.24, 34.05],
  ]
): GeoJSON.Feature<GeoJSON.LineString> {
  return {
    type: "Feature",
    properties,
    geometry: { type: "LineString", coordinates },
  };
}

export function makePolygonFeature(
  properties: Record<string, unknown>,
  bbox: [number, number, number, number] = [-118.26, 34.04, -118.24, 34.06]
): GeoJSON.Feature<GeoJSON.Polygon> {
  const [xmin, ymin, xmax, ymax] = bbox;
  return {
    type: "Feature",
    properties,
    geometry: {
      type: "Polygon",
      coordinates: [
        [
          [xmin, ymin],
          [xmax, ymin],
          [xmax, ymax],
          [xmin, ymax],
          [xmin, ymin],
        ],
      ],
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

export const fireMixedFeatures: GeoJSON.Feature[] = [
  makePolygonFeature({ HAZ_CLASS: "Very High" }, [-122.29, 37.90, -122.27, 37.92]),
  makePolygonFeature({ HAZ_CLASS: "Moderate" }, [-122.29, 37.90, -122.27, 37.92]),
];

export const cgsIdentifyResponse = {
  results: [{
    layerId: 0,
    layerName: "Landslide Susceptiblity Classes",
    attributes: { "Raster.Value": "7", "UniqueValue.Pixel Value": "7" },
  }],
};

export const emptyFeatures: GeoJSON.Feature[] = [];
