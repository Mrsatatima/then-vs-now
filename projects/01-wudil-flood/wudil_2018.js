/**
 * Then vs Now · Project 1 · Wudil flood, September 2018
 * Runs lib/flood_sar on Wudil LGA (Kano State, Nigeria) for the flood seen on 11 Sep 2018.
 * To run another area: change the settings below. Nothing else needs to change.
 */
var flood_sar = require('users/mrsatatima/then-vs-now:lib/flood_sar');

var settings = {
  // --- Where and when ---
  // Wudil's wards from GRID3 NGA Operational Wards v4.0 (CIESIN 2026, doi:10.7916/3v3g-f998), shared as a public asset
  studyArea: ee.FeatureCollection('projects/then-vs-now-gis/assets/wudil_grid3_v4'),
  baselineStart: '2018-06-01',  baselineEnd: '2018-07-05',  // dry "before" period
  floodStart:    '2018-09-10',  floodEnd:    '2018-09-13',  // flood "after" period

  // --- Sentinel-1 scenes (same track before and after) ---
  relativeOrbit: 132,
  orbitPass: 'ASCENDING',

  // --- Flood rules ---
  minBackscatterDrop_dB: -3,    // pixel must darken by at least 3 dB...
  maxOpenWater_dB: -18,         // ...AND end up darker than -18 dB
  minPatchPixels: 10,           // drop specks smaller than 10 pixels (0.1 ha)
  speckleRadius_m: 50,          // smoothing before comparing

  // --- Masks ---
  maxHeightAboveDrainage_m: 10, // HAND: higher ground can't flood
  permanentWaterMonths: 10,     // JRC: water >= 10 months/yr is a river, not flood

  // --- Exposure ---
  minBuildingConfidence: 0.70,
  populationYear: 2018,

  // --- Output grid (CRS is picked from the study area) ---
  scale_m: 10
};

var proj   = flood_sar.utmProjection(settings.studyArea.geometry(), settings.scale_m);
var images = flood_sar.beforeAfter(settings);
flood_sar.checkScenes(images);

var flood = flood_sar.floodMap(images, settings);
print('UTM grid', proj);
print('Results', flood_sar.exposure(flood, settings, proj));

Map.centerObject(settings.studyArea, 11);
Map.addLayer(images.after.subtract(images.before), {min: -6, max: 6,
  palette: ['0000ff', 'ffffff', 'ff0000']}, 'Change in VV, dB (blue = darker)', false);
Map.addLayer(flood, {palette: ['00ffff']}, 'Flood, 11 Sep 2018');
Map.addLayer(ee.Image().paint(settings.studyArea, 0, 2), {palette: ['ffff00']}, 'Study area');

// Creates an export task (click RUN in the Tasks tab) for the QGIS maps
flood_sar.exportFlood(flood, settings, proj, 'wudil_2018_flood');
