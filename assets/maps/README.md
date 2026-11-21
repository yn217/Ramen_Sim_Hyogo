# Map asset sources

## `map001.svg`

Based on [Map of Hyogo Prefecture Ja.svg](https://commons.wikimedia.org/wiki/File:Map_of_Hyogo_Prefecture_Ja.svg) by Lincun, retrieved from Wikimedia Commons.

The source map states that its geometry is based on Japan's Ministry of Land, Infrastructure, Transport and Tourism National Land Numerical Information (administrative areas and lakes). The source is licensed under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) and GFDL. This project must preserve attribution and the applicable share-alike terms when distributing the derived map.

The downloaded source copy is retained at `assets/maps/reference/hyogo-prefecture-ja.svg` for traceability.

`map002.svg` is derived from the municipality GeoJSON in [kyodo-official/japan-choropleth](https://github.com/kyodo-official/japan-choropleth), which attributes its boundary data to public Japanese geographic sources. The generated groups are `tajima`, `tamba`, `harima`, `settsu`, and `awaji`; the source file is retained as `.tmp-hyogo-municipalities.geojson` during local generation.

## Adopted illustrated route-map reference

`reference/hyogo-routes-illustrated-target-v1.png` is the user-selected visual reference for the five-region story map (1672×941 PNG). It is stored as a design reference only; it is not connected to the runtime map. Distribution rights and provenance are not established, so do not ship it as game content or treat it as a runtime-approved asset.
