/**
 * flood_sar — Sentinel-1 flood mapping and exposure for any study area.
 * Part of the Then vs Now series · github.com/mrsatatima/then-vs-now · MIT License
 *
 * Method: same-track before/after Sentinel-1 VV change detection
 *   flood = (after − before < minBackscatterDrop_dB) AND (after < maxOpenWater_dB)
 *   minus specks (minimum mapping unit), high ground (HAND) and permanent water (JRC).
 * Maps OPEN water only: flooded crops/trees and streets can get brighter (double bounce)
 * and are missed, so the result is a lower bound for the day of the satellite pass.
 *
 * Usage (Earth Engine Code Editor):
 *   var flood_sar = require('users/mrsatatima/then-vs-now:lib/flood_sar');
 *   var proj   = flood_sar.utmProjection(settings.studyArea.geometry(), settings.scale_m);
 *   var images = flood_sar.beforeAfter(settings);
 *   flood_sar.checkScenes(images);
 *   var flood  = flood_sar.floodMap(images, settings);
 *   print(flood_sar.exposure(flood, settings, proj));
 * See projects/01-wudil-flood/wudil_2018.js for a full settings example.
 */

// ---------- Grid ----------

/** WGS 84 / UTM projection for the centre of a study area, at scale_m metres. */
function utmProjection(geometry, scale_m) {
  var centre = geometry.centroid(1).coordinates();
  var lon = ee.Number(centre.get(0));
  var lat = ee.Number(centre.get(1));
  var zone = lon.add(180).divide(6).floor().add(1);                 // 1 … 60
  var base = ee.Number(ee.Algorithms.If(lat.gte(0), 32600, 32700)); // north / south
  var epsg = ee.String('EPSG:').cat(base.add(zone).format('%d'));
  return ee.Projection(epsg).atScale(scale_m);
}

// ---------- Radar ----------

function toLinear(db) { return ee.Image.constant(10).pow(db.divide(10)).rename(db.bandNames()); }
function toDb(linear) { return linear.log10().multiply(10).rename(linear.bandNames()); }

/** Smooth speckle in linear power (averaging dB would bias pixels dark), return dB. */
function despeckle(db, radius_m) {
  return toDb(toLinear(db).focalMean(radius_m, 'circle', 'meters'));
}

/** Sentinel-1 IW VV scenes on one track (same viewing angle before and after). */
function sentinel1(settings, geometry) {
  return ee.ImageCollection('COPERNICUS/S1_GRD')
    .filterBounds(geometry)
    .filter(ee.Filter.eq('instrumentMode', 'IW'))
    .filter(ee.Filter.listContains('transmitterReceiverPolarisation', 'VV'))
    .filter(ee.Filter.eq('relativeOrbitNumber_start', settings.relativeOrbit))
    .filter(ee.Filter.eq('orbitProperties_pass', settings.orbitPass))
    .select('VV');
}

/** Despeckled baseline (median) and flood (mosaic) images, plus the scene dates used. */
function beforeAfter(settings) {
  var geometry = settings.studyArea.geometry();
  var scenes   = sentinel1(settings, geometry);
  var baseline = scenes.filterDate(settings.baselineStart, settings.baselineEnd);
  var flood    = scenes.filterDate(settings.floodStart, settings.floodEnd);
  var dates = function (col) {
    return col.aggregate_array('system:time_start')
              .map(function (t) { return ee.Date(t).format('YYYY-MM-dd'); });
  };
  return {
    before: despeckle(baseline.median(), settings.speckleRadius_m),
    after:  despeckle(flood.mosaic(),    settings.speckleRadius_m),
    baselineDates: dates(baseline),
    floodDates:    dates(flood)
  };
}

/** Print the scene dates and warn if the flood window caught no satellite pass. */
function checkScenes(images) {
  print('Baseline scenes:', images.baselineDates, 'Flood scenes:', images.floodDates);
  print(ee.Algorithms.If(images.floodDates.size().eq(0),
    '⚠️ No Sentinel-1 pass between floodStart and floodEnd. Widen the dates. Results are NOT valid.',
    '✓ Flood scenes found'));
}

// ---------- Flood ----------

/** Flood = big drop AND very dark, minus specks, high ground and permanent water. 1 = flood. */
function floodMap(images, settings) {
  var geometry = settings.studyArea.geometry();

  var change    = images.after.subtract(images.before);
  var candidate = change.lt(settings.minBackscatterDrop_dB)
                   .and(images.after.lt(settings.maxOpenWater_dB))
                   .selfMask();

  var bigEnough = candidate.connectedPixelCount(100, true).gte(settings.minPatchPixels);
  var raw = candidate.updateMask(bigEnough);

  var hand = ee.Image('MERIT/Hydro/v1_0_1').select('hnd');
  var lowGround = hand.lte(settings.maxHeightAboveDrainage_m);

  // Never-water pixels are NoData in JRC, not 0: unmask(0) first or flooded land vanishes.
  var permanent = ee.Image('JRC/GSW1_4/GlobalSurfaceWater').select('seasonality')
                    .unmask(0).gte(settings.permanentWaterMonths);

  return raw.updateMask(lowGround).updateMask(permanent.not())
            .clip(geometry).rename('flood');
}

// ---------- Exposure ----------

/** Area of a 1/0 mask in km², on the study area's UTM grid. */
function areaKm2(mask, settings, proj) {
  return ee.Number(mask.multiply(ee.Image.pixelArea()).reduceRegion({
    reducer: ee.Reducer.sum(), geometry: settings.studyArea.geometry(),
    crs: proj, scale: settings.scale_m, maxPixels: 1e10, tileScale: 4
  }).values().get(0)).divide(1e6);
}

/** Buildings whose centre falls in the flood (or within buffer_m of it, if given). */
function buildingsInFlood(flood, settings, proj, buffer_m) {
  var geometry = settings.studyArea.geometry();
  var centres = ee.FeatureCollection('GOOGLE/Research/open-buildings/v3/polygons')
    .filterBounds(geometry)
    .filter(ee.Filter.gte('confidence', settings.minBuildingConfidence))
    .map(function (b) { return b.centroid(1); })
    .filterBounds(geometry);
  var zone = buffer_m ? flood.unmask(0).focalMax(buffer_m, 'circle', 'meters') : flood.unmask(0);
  return zone.reduceRegions({collection: centres, reducer: ee.Reducer.first(),
                             crs: proj, scale: settings.scale_m, tileScale: 4})
             .filter(ee.Filter.eq('first', 1)).size();
}

/** All headline numbers in one dictionary. */
function exposure(flood, settings, proj) {
  var geometry = settings.studyArea.geometry();
  var floodKm2 = areaKm2(flood, settings, proj);

  // WorldPop 100 m counts → density, then × flooded 10 m pixel area (areal weighting)
  var pop = ee.ImageCollection('WorldPop/GP/100m/pop')
    .filterBounds(geometry).filter(ee.Filter.eq('year', settings.populationYear)).first();
  var perM2 = pop.divide(ee.Image.pixelArea().reproject(pop.projection()));
  var people = ee.Number(flood.unmask(0).multiply(perM2).multiply(ee.Image.pixelArea())
    .reduceRegion({reducer: ee.Reducer.sum(), geometry: geometry, crs: proj,
                   scale: settings.scale_m, maxPixels: 1e10, tileScale: 4})
    .values().get(0)).round();

  var crop = ee.ImageCollection('ESA/WorldCover/v200').first().select('Map').eq(40);
  var cropKm2 = areaKm2(flood.updateMask(crop), settings, proj);

  return ee.Dictionary({
    flood_km2: floodKm2,
    buildings_in_flood: buildingsInFlood(flood, settings, proj),
    buildings_within_50m: buildingsInFlood(flood, settings, proj, 50),
    buildings_within_100m: buildingsInFlood(flood, settings, proj, 100),
    people_in_flood: people,
    cropland_ha: cropKm2.multiply(100),
    cropland_share_pct: cropKm2.divide(floodKm2).multiply(100)
  });
}

// ---------- Output ----------

/** Export the flood (1 = flood, 0 = dry) as a GeoTIFF to Google Drive, on the UTM grid. */
function exportFlood(flood, settings, proj, name) {
  Export.image.toDrive({
    image: flood.unmask(0).toByte(),
    description: name,
    folder: 'then-vs-now',
    region: settings.studyArea.geometry(),
    crs: proj.crs().getInfo(),   // Export needs a plain string, not a server object
    scale: settings.scale_m,
    maxPixels: 1e10
  });
}

// ---------- What other scripts can use ----------
exports.utmProjection = utmProjection;
exports.beforeAfter   = beforeAfter;
exports.checkScenes   = checkScenes;
exports.floodMap      = floodMap;
exports.areaKm2       = areaKm2;
exports.exposure      = exposure;
exports.exportFlood   = exportFlood;
