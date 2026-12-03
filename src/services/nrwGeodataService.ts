import { PbfReader } from 'pbf';
import { VectorTile } from '@mapbox/vector-tile';
import type { Feature, Geometry } from 'geojson';

export interface LikaDecodedTile {
  key: string;
  z: number;
  x: number;
  y: number;
  forest: Feature[];
  park: Feature[];
  water: Feature[];
  urban: Feature[];
  roads: Feature[];
  rails: Feature[];
  buildings: Feature[];
}

export interface OsmDecodedTile {
  key: string;
  z: number;
  x: number;
  y: number;
  landPark: Feature[];
  landForest: Feature[];
  waterPolygons: Feature[];
  waterLines: Feature[];
  majorRoads: Feature[];
  minorRoads: Feature[];
  rails: Feature[];
  buildings: Feature[];
  placeLabels: Array<{ name: string; kind: string; coordinates: [number, number] }>;
  streetLabels: Array<{ name: string; kind: string; coordinates: [number, number] }>;
}

export interface Lod2PolygonFace {
  surfaceType: 'RoofSurface' | 'WallSurface' | 'GroundSurface' | 'ClosureSurface';
  ring: Array<[number, number, number]>; // [lon, lat, z_m]
  avgZ: number;
}

export interface Lod2BuildingModel {
  id: string;
  measuredHeight: number;
  roofTypeCode: string;
  roofTypeLabel: string;
  groundZ: number;
  faces: Lod2PolygonFace[];
}

export interface Lod2Cluster {
  buildings: Lod2BuildingModel[];
  count: number;
  maxHeightM: number;
  avgGroundM: number;
  dominantRoofType: string;
}

const ROOF_TYPE_MAP: Record<string, string> = {
  '1000': 'Flachdach',
  '2100': 'Pultdach',
  '2200': 'Versetztes Pultdach',
  '3100': 'Satteldach',
  '3200': 'Walmdach',
  '3300': 'Krüppelwalmdach',
  '3400': 'Mansarddach',
  '3500': 'Zeltdach',
  '3600': 'Kegeldach / Turmhaube',
  '3700': 'Kuppeldach',
  '3800': 'Sheddach',
  '3900': 'Bogendach',
  '4000': 'Turmdach',
  '5000': 'Mischform / Sonderdach',
  '9999': 'Sonderbauform',
};

const likaTileCache = new Map<string, Promise<LikaDecodedTile | null>>();
const osmTileCache = new Map<string, Promise<OsmDecodedTile | null>>();
const lod2Cache = new Map<string, Promise<Lod2Cluster | null>>();
let municipalBoundaryPromise: Promise<Feature | null> | null = null;

/**
 * Fetches official Mönchengladbach municipal boundary (AGS 05116000)
 * from Geobasis NRW / Geoportal.NRW LIKA OGC API Features.
 */
export function fetchMunicipalBoundary(): Promise<Feature | null> {
  if (municipalBoundaryPromise) return municipalBoundaryPromise;
  municipalBoundaryPromise = (async () => {
    try {
      const res = await fetch(
        'https://ogc-api.nrw.de/lika/v1/collections/verwaltungseinheit/items?ags=05116000&f=json'
      );
      if (!res.ok) return null;
      const json = await res.json();
      return (json?.features?.[0] as Feature) ?? null;
    } catch {
      return null;
    }
  })();
  return municipalBoundaryPromise;
}

/**
 * Fetches and decodes an official Geobasis NRW LIKA Vector Tile (MVT)
 * via https://ogc-api.nrw.de/lika/v1/tiles/WebMercatorQuad/{z}/{y}/{x}?f=mvt
 */
export function fetchLikaVectorTile(
  x: number,
  y: number,
  z: number
): Promise<LikaDecodedTile | null> {
  const clampedZ = Math.max(12, Math.min(15, z));
  const key = `${clampedZ}/${y}/${x}`;
  const existing = likaTileCache.get(key);
  if (existing) return existing;

  const promise = (async (): Promise<LikaDecodedTile | null> => {
    try {
      const url = `https://ogc-api.nrw.de/lika/v1/tiles/WebMercatorQuad/${clampedZ}/${y}/${x}?f=mvt`;
      const res = await fetch(url);
      if (!res.ok) return null;
      const buf = await res.arrayBuffer();
      const tile = new VectorTile(new PbfReader(buf));

      const forest: Feature[] = [];
      const park: Feature[] = [];
      const water: Feature[] = [];
      const urban: Feature[] = [];
      const roads: Feature[] = [];
      const rails: Feature[] = [];
      const buildings: Feature[] = [];

      const nutzung = tile.layers.nutzung;
      if (nutzung) {
        for (let i = 0; i < nutzung.length; i++) {
          const feat = nutzung.feature(i);
          const geo = feat.toGeoJSON(x, y, clampedZ) as Feature<Geometry, Record<string, unknown>>;
          const art = String(feat.properties?.nutzart || '');
          if (art === 'Wald' || art === 'Gehölz') {
            forest.push(geo);
          } else if (
            art === 'Sport-, Freizeit- und Erholungsfläche' ||
            art === 'Friedhof' ||
            art === 'Grünanlage'
          ) {
            park.push(geo);
          } else if (art === 'Fließgewässer' || art === 'Stehendes Gewässer') {
            water.push(geo);
          } else if (art === 'Straßenverkehr' || art === 'Platz' || art === 'Weg') {
            roads.push(geo);
          } else if (art === 'Bahnverkehr') {
            rails.push(geo);
          } else if (
            art === 'Wohnbaufläche' ||
            art === 'Fläche gemischter Nutzung' ||
            art === 'Industrie- und Gewerbefläche' ||
            art === 'Fläche besonderer funktionaler Prägung'
          ) {
            urban.push(geo);
          }
        }
      }

      const geb = tile.layers.gebaeude_bauwerk;
      if (geb) {
        for (let i = 0; i < geb.length; i++) {
          const feat = geb.feature(i);
          const geo = feat.toGeoJSON(x, y, clampedZ) as Feature;
          buildings.push(geo);
        }
      }

      return {
        key,
        z: clampedZ,
        x,
        y,
        forest,
        park,
        water,
        urban,
        roads,
        rails,
        buildings,
      };
    } catch {
      return null;
    }
  })();

  likaTileCache.set(key, promise);
  return promise;
}

/**
 * Fetches and decodes an OpenStreetMap Shortbread Vector Tile via VersaTiles
 * for road hierarchy, Niers river lines, and German street/suburb typography.
 */
export function fetchOsmVectorTile(
  x: number,
  y: number,
  z: number
): Promise<OsmDecodedTile | null> {
  const clampedZ = Math.max(12, Math.min(14, z));
  const key = `${clampedZ}/${x}/${y}`;
  const existing = osmTileCache.get(key);
  if (existing) return existing;

  const promise = (async (): Promise<OsmDecodedTile | null> => {
    try {
      const url = `https://tiles.versatiles.org/tiles/osm/${clampedZ}/${x}/${y}`;
      const res = await fetch(url);
      if (!res.ok) return null;
      const buf = await res.arrayBuffer();
      const tile = new VectorTile(new PbfReader(buf));

      const landPark: Feature[] = [];
      const landForest: Feature[] = [];
      const waterPolygons: Feature[] = [];
      const waterLines: Feature[] = [];
      const majorRoads: Feature[] = [];
      const minorRoads: Feature[] = [];
      const rails: Feature[] = [];
      const buildings: Feature[] = [];
      const placeLabels: Array<{ name: string; kind: string; coordinates: [number, number] }> = [];
      const streetLabels: Array<{ name: string; kind: string; coordinates: [number, number] }> = [];

      const land = tile.layers.land;
      if (land) {
        for (let i = 0; i < land.length; i++) {
          const feat = land.feature(i);
          const kind = String(feat.properties?.kind || '');
          if (kind === 'forest' || kind === 'wood') {
            landForest.push(feat.toGeoJSON(x, y, clampedZ));
          } else if (
            kind === 'park' ||
            kind === 'grass' ||
            kind === 'meadow' ||
            kind === 'cemetery' ||
            kind === 'allotments' ||
            kind === 'recreation_ground'
          ) {
            landPark.push(feat.toGeoJSON(x, y, clampedZ));
          }
        }
      }

      const wp = tile.layers.water_polygons;
      if (wp) {
        for (let i = 0; i < wp.length; i++) {
          waterPolygons.push(wp.feature(i).toGeoJSON(x, y, clampedZ));
        }
      }

      const wl = tile.layers.water_lines;
      if (wl) {
        for (let i = 0; i < wl.length; i++) {
          waterLines.push(wl.feature(i).toGeoJSON(x, y, clampedZ));
        }
      }

      for (const layerName of ['streets', 'bridges'] as const) {
        const sl = tile.layers[layerName];
        if (!sl) continue;
        for (let i = 0; i < sl.length; i++) {
          const feat = sl.feature(i);
          const kind = String(feat.properties?.kind || '');
          if (kind === 'rail' || kind === 'light_rail' || kind === 'subway') {
            rails.push(feat.toGeoJSON(x, y, clampedZ));
          } else if (
            kind === 'motorway' ||
            kind === 'trunk' ||
            kind === 'primary' ||
            kind === 'secondary' ||
            kind === 'tertiary'
          ) {
            majorRoads.push(feat.toGeoJSON(x, y, clampedZ));
          } else if (kind === 'residential' || kind === 'unclassified' || kind === 'living_street') {
            minorRoads.push(feat.toGeoJSON(x, y, clampedZ));
          }
        }
      }

      const bld = tile.layers.buildings;
      if (bld) {
        for (let i = 0; i < bld.length; i++) {
          buildings.push(bld.feature(i).toGeoJSON(x, y, clampedZ));
        }
      }

      const pl = tile.layers.place_labels;
      if (pl) {
        for (let i = 0; i < pl.length; i++) {
          const feat = pl.feature(i);
          const geo = feat.toGeoJSON(x, y, clampedZ);
          const name = String(feat.properties?.['name:de'] || feat.properties?.name || '');
          const kind = String(feat.properties?.kind || '');
          if (name && geo.geometry.type === 'Point') {
            placeLabels.push({
              name,
              kind,
              coordinates: geo.geometry.coordinates as [number, number],
            });
          }
        }
      }

      const stLbl = tile.layers.street_labels;
      if (stLbl) {
        for (let i = 0; i < stLbl.length; i++) {
          const feat = stLbl.feature(i);
          const name = String(feat.properties?.['name:de'] || feat.properties?.name || '');
          const kind = String(feat.properties?.kind || '');
          if (!name || (kind !== 'primary' && kind !== 'secondary' && kind !== 'tertiary')) {
            continue;
          }
          const geo = feat.toGeoJSON(x, y, clampedZ);
          if (geo.geometry.type === 'LineString' && geo.geometry.coordinates.length >= 2) {
            const mid = geo.geometry.coordinates[Math.floor(geo.geometry.coordinates.length / 2)];
            streetLabels.push({
              name,
              kind,
              coordinates: mid as [number, number],
            });
          }
        }
      }

      return {
        key,
        z: clampedZ,
        x,
        y,
        landPark,
        landForest,
        waterPolygons,
        waterLines,
        majorRoads,
        minorRoads,
        rails,
        buildings,
        placeLabels,
        streetLabels,
      };
    } catch {
      return null;
    }
  })();

  osmTileCache.set(key, promise);
  return promise;
}

/**
 * Fetches live 3D LoD2 Building Models (CityJSON 1.1) around a given WGS84 location
 * from official Geobasis NRW / DZ NRW 3D API (https://ogc-api.nrw.de/3dg/v1).
 */
export function fetchDzNrwLod2Buildings(
  lon: number,
  lat: number,
  radiusDeg = 0.0018
): Promise<Lod2Cluster | null> {
  const bboxKey = `${lon.toFixed(4)}_${lat.toFixed(4)}_${radiusDeg.toFixed(4)}`;
  const existing = lod2Cache.get(bboxKey);
  if (existing) return existing;

  const promise = (async (): Promise<Lod2Cluster | null> => {
    try {
      const minLon = (lon - radiusDeg).toFixed(5);
      const minLat = (lat - radiusDeg * 0.72).toFixed(5);
      const maxLon = (lon + radiusDeg).toFixed(5);
      const maxLat = (lat + radiusDeg * 0.72).toFixed(5);
      const url = `https://ogc-api.nrw.de/3dg/v1/collections/building/items?bbox=${minLon},${minLat},${maxLon},${maxLat}&limit=85&f=cityjson`;
      const res = await fetch(url);
      if (!res.ok) return null;
      const data = await res.json();
      if (!data?.CityObjects || !Array.isArray(data?.vertices) || !data?.transform) {
        return null;
      }

      const [sx, sy, sz] = data.transform.scale as [number, number, number];
      const [tx, ty, tz] = data.transform.translate as [number, number, number];
      const vertices = data.vertices as Array<[number, number, number]>;

      const decodeVertex = (idx: number): [number, number, number] => {
        const v = vertices[idx];
        return [tx + v[0] * sx, ty + v[1] * sy, tz + v[2] * sz];
      };

      const buildings: Lod2BuildingModel[] = [];
      let maxHeightM = 0;
      let groundSum = 0;
      let groundCount = 0;
      const roofCounts = new Map<string, number>();

      for (const [id, rawObj] of Object.entries<any>(data.CityObjects)) {
        const geom = rawObj?.geometry?.[0];
        if (!geom || !Array.isArray(geom.boundaries)) continue;

        const measuredHeight = Number(rawObj?.attributes?.measuredHeight || 0);
        if (measuredHeight > maxHeightM) maxHeightM = measuredHeight;

        const roofTypeCode = String(rawObj?.attributes?.roofType || '1000');
        const roofTypeLabel = ROOF_TYPE_MAP[roofTypeCode] || `Dachform ${roofTypeCode}`;
        roofCounts.set(roofTypeLabel, (roofCounts.get(roofTypeLabel) || 0) + 1);

        const surfacesMeta: Array<{ type?: string }> = geom?.semantics?.surfaces || [];
        const surfaceValues = geom?.semantics?.values;

        // Normalize Solid (shells -> surfaces -> rings) vs MultiSurface (surfaces -> rings)
        let surfacesList: number[][][] = [];
        let semanticsIndices: number[] = [];

        if (geom.type === 'Solid' && Array.isArray(geom.boundaries[0])) {
          surfacesList = geom.boundaries[0];
          semanticsIndices = Array.isArray(surfaceValues?.[0]) ? surfaceValues[0] : [];
        } else if (geom.type === 'MultiSurface') {
          surfacesList = geom.boundaries;
          semanticsIndices = Array.isArray(surfaceValues) ? surfaceValues : [];
        } else {
          continue;
        }

        const faces: Lod2PolygonFace[] = [];
        let minBuildingZ = Infinity;

        surfacesList.forEach((surfaceRings, sIdx) => {
          const outerRingIdx = surfaceRings?.[0];
          if (!Array.isArray(outerRingIdx) || outerRingIdx.length < 3) return;

          const semIdx = semanticsIndices[sIdx];
          const semType =
            (typeof semIdx === 'number' && surfacesMeta[semIdx]?.type) || 'WallSurface';

          if (semType === 'GroundSurface' || semType === 'ClosureSurface') {
            for (const vi of outerRingIdx) {
              const [, , vz] = decodeVertex(vi);
              if (vz < minBuildingZ) minBuildingZ = vz;
            }
            return;
          }

          const ring = outerRingIdx.map((vi) => {
            const pt = decodeVertex(vi);
            if (pt[2] < minBuildingZ) minBuildingZ = pt[2];
            return pt;
          });

          const avgZ = ring.reduce((acc, p) => acc + p[2], 0) / ring.length;
          faces.push({
            surfaceType: semType === 'RoofSurface' ? 'RoofSurface' : 'WallSurface',
            ring,
            avgZ,
          });
        });

        const groundZ = Number.isFinite(minBuildingZ) ? minBuildingZ : 48;
        groundSum += groundZ;
        groundCount += 1;

        if (faces.length > 0) {
          buildings.push({
            id,
            measuredHeight,
            roofTypeCode,
            roofTypeLabel,
            groundZ,
            faces,
          });
        }
      }

      let dominantRoofType = 'Satteldach';
      let bestCount = -1;
      for (const [label, c] of roofCounts.entries()) {
        if (c > bestCount) {
          bestCount = c;
          dominantRoofType = label;
        }
      }

      return {
        buildings,
        count: buildings.length,
        maxHeightM,
        avgGroundM: groundCount > 0 ? groundSum / groundCount : 50,
        dominantRoofType,
      };
    } catch {
      return null;
    }
  })();

  lod2Cache.set(bboxKey, promise);
  return promise;
}
