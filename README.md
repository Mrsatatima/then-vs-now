# Then vs Now: GIS methods, old and new

I take GIS analyses done the standard way between 2017 and 2020 and rebuild them with today's open data and cloud tools, then put the two side by side: what the old method got right, what it missed, and what the new one still can't see.

This repo holds the code for the new methods. It is written to be **reused**: every method lives in `lib/` and runs on any study area by changing one settings block.

## Projects

| # | Project | Then | Now | Status |
|---|---|---|---|---|
| 1 | [Wudil flood vulnerability](projects/01-wudil-flood/) | 2019: 500 m river buffer + SRTM elevation classes + fuzzy overlay (Hazards-of-Place model) | Sentinel-1 radar flood extent + HAND and permanent-water masks + exposure of buildings, people and cropland | ✅ Code and results |
| 2 | Fagge land cover change | 2020: Landsat 1991 and 2019, maximum likelihood, 4 classes, no accuracy assessment | Dry-season composites, Random Forest, stratified accuracy assessment with error-adjusted areas | 🔜 |
| 3 | Kumbotso school access* | 2020: closest facility on hand-digitised roads | Walking travel time, population-weighted, location-allocation | 🔜 |
| 4 | Hadejia flood vulnerability* | 2017: 500 m buffer + elevation classes | The Wudil pipeline (`lib/flood_sar`) run across several years for flood frequency | 🔜 |
| 5 | Tiga catchment* | 2018: DEM delineation + 3-class land cover | RUSLE erosion and sediment hotspots | 🔜 |
| 6 | North-West malaria risk* | 2017: weighted overlay | DHS survey clusters + Malaria Atlas Project surfaces + regression | 🔜 |
| 7 | North-West childhood diarrhoea* | 2019: OLS/GWR on administrative units | Bayesian spatial model (R-INLA) | 🔜 |

\* The year is when I used the old method. To keep that earlier work confidential, I rebuilt each old method on a new study area, so the "Then" maps for projects 3–7 are rebuilds, not the originals.

## What the code shows

**In the repo now (project 1)**
- **Google Earth Engine** (JavaScript): Sentinel-1 SAR change detection, terrain (HAND) and global datasets at 10 m
- **Reusable design**: one settings object with units in the names, a UTM grid picked automatically from the study area, a library loaded with `require()`
- **Honest outputs**: scene dates printed and checked, a warning when a date window catches no satellite pass, and stated limitations for every result
- **Reproducible**: the refactored library reproduces the original analysis exactly (6.25 km² of flood, 255 buildings within 100 m) before any result is published

**Coming as the series continues**
- **Python** (geopandas, rasterio, osmnx, spopt): walking networks, cost-distance, location-allocation and accuracy assessment (projects 2–3)
- **PyQGIS**: the same analyses as QGIS processing scripts
- **ArcPy** (ArcGIS Pro): the same methods for ArcGIS users, e.g. friction surface and cost distance (project 3), side by side with the open versions
- **R (INLA)**: Bayesian spatial models with uncertainty maps (project 7)
- **QGIS**: the cartography for every before/after map

This list is updated as each project goes live, so every claim here has code behind it.

## Repository layout

```
lib/                     reusable methods, one file per method
  flood_sar.js           Sentinel-1 flood mapping + exposure
projects/                one folder per Then vs Now project
  01-wudil-flood/
    README.md            the story: old method, new method, results, limits
    wudil_2018.js        settings for Wudil, calls lib/flood_sar
    images/              before/after maps
```

## Run it on your own area

1. In the [Earth Engine Code Editor](https://code.earthengine.google.com/), open **Scripts → NEW → Repository** and create `then-vs-now`.
2. Copy `lib/flood_sar.js` into it as `lib/flood_sar`.
3. Copy `projects/01-wudil-flood/wudil_2018.js` into a new script, change the `require()` path to your username, and edit the settings: study area, dates, orbit.
4. Run. Check that the console says **✓ Flood scenes found** before trusting any number.

Find the right orbit for your area by filtering `COPERNICUS/S1_GRD` to your dates and printing `relativeOrbitNumber_start`.

## Data

Copernicus Sentinel-1 (ESA) · MERIT Hydro (Yamazaki et al., 2019) · JRC Global Surface Water v1.4 (Pekel et al., 2016) · Google Open Buildings v3 · WorldPop · ESA WorldCover 2021 · GRID3 NGA Operational Wards v4.0 (CIESIN, 2026). Each project README lists exactly what it uses.

## Author

**Al-Amin Ahmad Abbas**, GIS specialist, 11+ years in GIS, remote sensing and Python.
A personal research and learning portfolio. Follow the series on [LinkedIn](https://www.linkedin.com/in/al-amin-ahmad-abbas/).

MIT License: use it, adapt it, credit it.
