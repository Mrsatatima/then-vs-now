# Project 1: Wudil flood, September 2018

**Then (2019):** a flood vulnerability map built from a 500 m river buffer, elevation classes from SRTM and a fuzzy overlay, grounded in Cutter's Hazards-of-Place model.
**Now:** the flood that actually happened, mapped from Sentinel-1 radar on 11 Sep 2018, and what it touched.

![Then (2019 vulnerability map) vs Now (2018 radar flood extent)](images/before_after.png)

## The question

The old method assumed that the closer you are to the river, the more at risk you are. Radar shows where water actually stood, so the assumption can be tested.

**Answer: being low mattered more than being close.** The water followed low ground, mostly cropland, rather than distance from the river.

## Results

| Measure | Value |
|---|---|
| Open-water flood, 11 Sep 2018 | **6.41 km²** |
| Share of the flood on cropland | **71%** (456 ha) |
| Buildings whose centre is in the flood | 2 |
| Buildings within 50 m / 100 m of the flood | 23 / 263 |
| People in the flood (WorldPop 2018) | ≈ 0 |

Study area: Wudil's wards from GRID3 NGA Operational Wards v4.0, the same boundary the code loads, so rerunning [`wudil_2018.js`](wudil_2018.js) gives exactly these numbers.

The flood mostly hit **farmland**. People live next to the water, not in it, which is why the 50 m and 100 m counts matter more than the in-flood count.

**Refactor check:** before publishing, the library was run on the boundary used in the first version of the script (an earlier GRID3 ward release, no longer published) and reproduced the original script's results exactly: 6.25 km² of flood and 255 buildings within 100 m.

## Method

1. **Before/after radar:** Sentinel-1 VV on the same track (relative orbit 132, ascending). Dry baseline June–July 2018 (median of 3 passes); flood pass 11 Sep 2018. Speckle smoothed in linear power (50 m).
2. **Flood rule:** darkened by at least 3 dB **and** darker than −18 dB, in patches of at least 10 pixels (0.1 ha).
3. **Masks:** removed land more than 10 m above the nearest drainage (MERIT Hydro HAND) and water present 10 or more months a year (JRC Global Surface Water).
4. **Exposure:** Google Open Buildings v3 (confidence ≥ 0.70) counted by footprint centre; WorldPop 2018 people by areal weighting; ESA WorldCover cropland (class 40).
5. **Grid:** UTM zone 32N (EPSG:32632), picked automatically from the study area; 10 m pixels.

Code: [`wudil_2018.js`](wudil_2018.js) with settings, [`lib/flood_sar.js`](../../lib/flood_sar.js) with the method.

## Run it on your own area

1. Open the [Earth Engine Code Editor](https://code.earthengine.google.com/) and create a new script.
2. Paste in [`wudil_2018.js`](wudil_2018.js). It loads the method straight from the public library with `require('users/mrsatatima/then-vs-now:lib/flood_sar')`, so there is nothing else to copy.
3. Edit the settings only:
   - `studyArea`: your boundary as a FeatureCollection (an asset, or a catalogue layer such as `WM/geoLab/geoBoundaries/600/ADM2` filtered by name)
   - `baselineStart/End` (dry period) and `floodStart/End` (the flood)
   - `relativeOrbit` and `orbitPass`: find them by filtering `COPERNICUS/S1_GRD` to your area and dates and printing `relativeOrbitNumber_start` and `orbitProperties_pass`
4. Run. Check that the console says **✓ Flood scenes found** before trusting any number.
5. Optional: click **RUN** on the export task in the Tasks tab to get the flood as a GeoTIFF for QGIS.

To change the method itself, copy [`lib/flood_sar.js`](../../lib/flood_sar.js) into your own Earth Engine repo and point `require()` at your copy.

## Limitations

- **Open water only.** Water under crops, trees or between buildings can make radar brighter (double bounce), so it is missed. The extent is a lower bound.
- **One day.** It shows water on 11 Sep 2018 only. Water that rose and drained between passes (6–12 days apart) is not seen.
- **Fixed thresholds.** −3 dB and −18 dB suit this area and season; other areas should check them against the change histogram.
- **Coarse inputs.** HAND is 90 m and WorldPop is 100 m, finer than they look on a 10 m map.
- **Boundaries matter for exposure.** The flood area barely changes between boundary versions, but building counts can change a lot when the boundary runs along the river where people build.

## Data credits

Copernicus Sentinel-1 data 2018 (ESA) · MERIT Hydro (Yamazaki et al., 2019) · JRC Global Surface Water v1.4 (Pekel et al., 2016) · Google Open Buildings v3 · WorldPop 2018 (University of Southampton) · ESA WorldCover 2021 v200 · ward boundaries (filtered to Wudil LGA):

> Center for Integrated Earth System Information (CIESIN), Columbia University 2026. GRID3 NGA - Operational Wards v4.0. New York: Columbia University. https://doi.org/10.7916/3v3g-f998. Accessed 2 December 2026.
