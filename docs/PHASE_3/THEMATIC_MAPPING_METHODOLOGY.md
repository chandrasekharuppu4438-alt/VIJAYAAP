# Thematic Mapping Methodology

- **Color-Blind Safe Palettes ([`src/gis/thematicMapping.ts`](../../src/gis/thematicMapping.ts)):**
  - Sequential economic indicators use a Viridis/ColorBrewer-inspired 5-stop blue-teal-green ramp (`#edf8fb` → `#006d2c`).
  - Risk indicators use a light-amber-to-vermilion ramp (`#fef0d9` → `#b30000`).
  - LISA clusters and Getis-Ord Gi* hotspots use the Okabe-Ito color-blind safe categorical palette (`#d55e00` Vermilion, `#0072b2` Blue, `#e69f00` Orange, `#56b4e9` Sky Blue, `#cbd5e1` Not Significant).
- **Missing Data Policy:** Indicators unavailable at 26-district resolution (e.g., 2019 Livestock Census published for 13 predecessor districts only) return `null` rather than synthetic zeros and render `#cbd5e1` with an explicit unavailable banner.
