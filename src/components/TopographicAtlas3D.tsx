import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { tile as d3Tile } from 'd3-tile';
import type { Feature } from 'geojson';
import {
  Compass,
  ExternalLink,
  Layers,
  MapPin,
  Maximize2,
  Minimize2,
  Minus,
  Move,
  Orbit,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  RotateCcw,
} from 'lucide-react';
import {
  buildElevationGrid,
  CAMERA_PRESETS,
  DISTRICTS,
  DZ_NRW_SOURCE_URL,
  GLADBACH_AXIS_PATH,
  LANDMARKS,
  lngLatToUtm32,
  MAP_BOUNDS,
  NIERS_RIVER_PATH,
  utm32ToLngLat,
  type CameraPreset,
  type District,
  type Landmark,
} from '../data/moenchengladbach';
import {
  fetchLikaVectorTile,
  fetchMunicipalBoundary,
  fetchOsmVectorTile,
  type LikaDecodedTile,
  type Lod2Cluster,
  type OsmDecodedTile,
} from '../services/nrwGeodataService';

type LayerMode = 'all' | 'topography' | 'architecture' | 'nature';
type MapBaseStyle = 'geoportal' | 'schwarzplan' | 'vektor';
type DragMode = 'pan' | 'orbit';

interface CameraState {
  easting: number;
  northing: number;
  headingDeg: number;
  pitchDeg: number;
  zoom: number;
}

interface TopographicAtlas3DProps {
  selectedLandmarkId: string;
  selectedDistrictId: string | null;
  lod2Cluster: Lod2Cluster | null;
  onSelectLandmark: (id: string) => void;
  onSelectDistrict: (id: string | null) => void;
  flyToRequest: { preset?: CameraPreset; landmark?: Landmark; district?: District; nonce: number } | null;
  dossierOpen: boolean;
  onToggleDossier: () => void;
  dossierContent?: React.ReactNode;
}

const BASE_SCALE = 0.068;
const CONTOUR_THRESHOLDS = [40, 44, 48, 52, 56, 60, 64, 68, 71];

// Precompute fast local tangent-plane Jacobian for WGS84 -> ETRS89/UTM 32N
const REF_LON = 6.442055;
const REF_LAT = 51.199479;
const [REF_E, REF_N] = lngLatToUtm32(REF_LON, REF_LAT);
const [STEP_LON_E, STEP_LON_N] = lngLatToUtm32(REF_LON + 0.01, REF_LAT);
const [STEP_LAT_E, STEP_LAT_N] = lngLatToUtm32(REF_LON, REF_LAT + 0.01);
const JE_DLON = (STEP_LON_E - REF_E) / 0.01;
const JN_DLON = (STEP_LON_N - REF_N) / 0.01;
const JE_DLAT = (STEP_LAT_E - REF_E) / 0.01;
const JN_DLAT = (STEP_LAT_N - REF_N) / 0.01;

function fastLngLatToUtm32(lon: number, lat: number): [number, number] {
  const dLon = lon - REF_LON;
  const dLat = lat - REF_LAT;
  return [REF_E + dLon * JE_DLON + dLat * JE_DLAT, REF_N + dLon * JN_DLON + dLat * JN_DLAT];
}

export const TopographicAtlas3D: React.FC<TopographicAtlas3DProps> = ({
  selectedLandmarkId,
  selectedDistrictId,
  lod2Cluster,
  onSelectLandmark,
  onSelectDistrict,
  flyToRequest,
  dossierOpen,
  onToggleDossier,
  dossierContent,
}) => {
  const initialPreset = CAMERA_PRESETS[0];
  const [camera, setCamera] = useState<CameraState>({
    easting: initialPreset.easting,
    northing: initialPreset.northing,
    headingDeg: initialPreset.headingDeg,
    pitchDeg: initialPreset.pitchDeg,
    zoom: initialPreset.zoom,
  });
  const [activePresetId, setActivePresetId] = useState<string>(initialPreset.id);
  const [layerMode, setLayerMode] = useState<LayerMode>('all');
  const [baseStyle, setBaseStyle] = useState<MapBaseStyle>('geoportal');
  const [dragMode, setDragMode] = useState<DragMode>('pan');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>({ w: 1280, h: 680 });
  const [hoveredLandmarkId, setHoveredLandmarkId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [boundaryFeature, setBoundaryFeature] = useState<Feature | null>(null);
  const [tileRevision, setTileRevision] = useState(0);
  const [tileStats, setTileStats] = useState<{ z: number; count: number; loading: number }>({
    z: 13,
    count: 0,
    loading: 0,
  });

  const atlasRootRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedLikaRef = useRef<Map<string, LikaDecodedTile>>(new Map());
  const loadedOsmRef = useRef<Map<string, OsmDecodedTile>>(new Map());
  const pendingKeysRef = useRef<Set<string>>(new Set());

  const dragRef = useRef<{
    active: boolean;
    mode: DragMode;
    startX: number;
    startY: number;
    startEasting: number;
    startNorthing: number;
    startHeading: number;
    startPitch: number;
    moved: boolean;
  }>({
    active: false,
    mode: 'pan',
    startX: 0,
    startY: 0,
    startEasting: initialPreset.easting,
    startNorthing: initialPreset.northing,
    startHeading: initialPreset.headingDeg,
    startPitch: initialPreset.pitchDeg,
    moved: false,
  });

  const animFrameRef = useRef<number | null>(null);
  const cameraRef = useRef<CameraState>(camera);
  cameraRef.current = camera;

  // Measure actual viewport container so canvas & SVG stay sharp in normal & fullscreen modes
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.max(320, Math.round(rect.width));
      const h = Math.max(300, Math.round(rect.height));
      setViewportSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isFullscreen]);

  // Native Fullscreen API sync + Escape key support for fallback fullscreen
  useEffect(() => {
    const onFsChange = () => {
      const fsEl = document.fullscreenElement;
      if (!fsEl && atlasRootRef.current) {
        // Only clear if we were in native fullscreen; handled cleanly on exit button / Escape
        setIsFullscreen((prev) => (prev ? false : prev));
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullscreen(false);
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        }
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  // Lock body scroll in pseudo-fullscreen overlay
  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isFullscreen]);

  // Direct wheel zoom when operating inside Fullscreen (or Ctrl+Wheel in normal view)
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!isFullscreen && !e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.1 : 0.9;
      setActivePresetId('custom');
      setCamera((prev) => ({
        ...prev,
        zoom: Math.max(0.65, Math.min(2.8, prev.zoom * factor)),
      }));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [isFullscreen]);

  const toggleFullscreen = async () => {
    if (isFullscreen) {
      setIsFullscreen(false);
      if (document.fullscreenElement) {
        try {
          await document.exitFullscreen();
        } catch {
          // ignore
        }
      }
      return;
    }

    setIsFullscreen(true);
    const root = atlasRootRef.current;
    if (root && root.requestFullscreen) {
      try {
        await root.requestFullscreen();
      } catch {
        // Iframe sandbox fallback uses fixed inset-0 z-50 cleanly
      }
    }
  };

  // Fetch official Mönchengladbach municipal boundary (AGS 05116000) once
  useEffect(() => {
    let active = true;
    fetchMunicipalBoundary().then((feat) => {
      if (active && feat) setBoundaryFeature(feat);
    });
    return () => {
      active = false;
    };
  }, []);

  const animateCameraTo = (target: Partial<CameraState>, presetId?: string) => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
    }
    if (presetId !== undefined) {
      setActivePresetId(presetId);
    } else {
      setActivePresetId('custom');
    }

    const start = { ...cameraRef.current };
    const end: CameraState = {
      easting: target.easting ?? start.easting,
      northing: target.northing ?? start.northing,
      headingDeg: target.headingDeg ?? start.headingDeg,
      pitchDeg: target.pitchDeg ?? start.pitchDeg,
      zoom: target.zoom ?? start.zoom,
    };

    const startTime = performance.now();
    const duration = 680;

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const ease = 1 - Math.pow(1 - t, 3);
      setCamera({
        easting: start.easting + (end.easting - start.easting) * ease,
        northing: start.northing + (end.northing - start.northing) * ease,
        headingDeg: start.headingDeg + (end.headingDeg - start.headingDeg) * ease,
        pitchDeg: start.pitchDeg + (end.pitchDeg - start.pitchDeg) * ease,
        zoom: start.zoom + (end.zoom - start.zoom) * ease,
      });
      if (t < 1) {
        animFrameRef.current = requestAnimationFrame(tick);
      } else {
        animFrameRef.current = null;
      }
    };
    animFrameRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => {
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, []);

  useEffect(() => {
    if (!flyToRequest) return;
    if (flyToRequest.preset) {
      const p = flyToRequest.preset;
      animateCameraTo(
        {
          easting: p.easting,
          northing: p.northing,
          headingDeg: p.headingDeg,
          pitchDeg: p.pitchDeg,
          zoom: p.zoom,
        },
        p.id
      );
    } else if (flyToRequest.landmark) {
      const lm = flyToRequest.landmark;
      animateCameraTo({
        easting: lm.easting,
        northing: lm.northing,
        pitchDeg: Math.max(cameraRef.current.pitchDeg, 56),
        zoom: 1.55,
      });
    } else if (flyToRequest.district) {
      const dist = flyToRequest.district;
      animateCameraTo({
        easting: dist.centroid.easting,
        northing: dist.centroid.northing,
        pitchDeg: 54,
        zoom: 1.15,
      });
    }
  }, [flyToRequest]);

  const viewW = viewportSize.w;
  const viewH = viewportSize.h;
  const effectiveScale = useMemo(
    () => BASE_SCALE * (Math.min(viewW, viewH * 1.5) / 960),
    [viewW, viewH]
  );

  // 3D Oblique Perspective Projection Function (ETRS89 UTM 32N -> SVG/Canvas Viewport)
  const project = useMemo(() => {
    const headingRad = (camera.headingDeg * Math.PI) / 180;
    const pitchRad = (camera.pitchDeg * Math.PI) / 180;
    const cosH = Math.cos(headingRad);
    const sinH = Math.sin(headingRad);
    const cosP = Math.cos(pitchRad);
    const sinP = Math.sin(pitchRad);

    const reliefScale = 22;
    const cameraDist = 11500 / Math.max(0.5, camera.zoom);

    return (easting: number, northing: number, elevationM = 48) => {
      const dx = easting - camera.easting;
      const dy = northing - camera.northing;

      const rx = dx * cosH - dy * sinH;
      const ry = dx * sinH + dy * cosH;

      const zOffset = (elevationM - 45) * reliefScale;
      const sx = rx;
      const sy = -ry * cosP - zOffset * sinP;

      const depth = cameraDist + ry * sinP;
      const persp = cameraDist / Math.max(2400, depth);

      return {
        x: viewW / 2 + sx * effectiveScale * camera.zoom * persp,
        y: viewH * 0.52 + sy * effectiveScale * camera.zoom * persp,
        persp,
        depth: ry * sinP - zOffset * cosP,
      };
    };
  }, [camera, viewW, viewH, effectiveScale]);

  // Compute visible D3 Vector Tiles via d3-tile matching current center & zoom
  const visibleTileSpecs = useMemo(() => {
    const [centerLon, centerLat] = utm32ToLngLat(camera.easting, camera.northing);
    const mercRadius =
      6378137 * Math.cos((centerLat * Math.PI) / 180) * effectiveScale * camera.zoom;

    const merc = d3
      .geoMercator()
      .center([centerLon, centerLat])
      .scale(mercRadius)
      .translate([viewW / 2, viewH / 2]);

    const worldScale = merc.scale() * 2 * Math.PI;
    const mercOrigin = merc([0, 0]) || [0, 0];

    // Expand extent slightly when pitched in 3D so peripheral ground tiles remain populated
    const padX = camera.pitchDeg > 20 ? 220 : 80;
    const padTop = camera.pitchDeg > 20 ? 260 : 80;

    const tiler = d3Tile()
      .extent([
        [-padX, -padTop],
        [viewW + padX, viewH + 140],
      ])
      .scale(worldScale)
      .translate(mercOrigin);

    const rawTiles = tiler();
    const specs: Array<{ x: number; y: number; z: number; key: string }> = [];
    const seen = new Set<string>();

    for (const [tx, ty, tz] of rawTiles) {
      const z = Math.max(12, Math.min(14, tz));
      const factor = Math.pow(2, tz - z);
      const x = Math.floor(tx / factor);
      const y = Math.floor(ty / factor);
      const key = `${z}/${x}/${y}`;
      if (!seen.has(key)) {
        seen.add(key);
        specs.push({ x, y, z, key });
      }
    }
    return specs;
  }, [camera.easting, camera.northing, camera.zoom, camera.pitchDeg, viewW, viewH, effectiveScale]);

  // Fetch Geobasis NRW LIKA + VersaTiles OSM Vector Tiles asynchronously
  useEffect(() => {
    let cancelled = false;
    let loadingCount = 0;

    for (const spec of visibleTileSpecs) {
      const likaKey = `lika:${spec.key}`;
      const osmKey = `osm:${spec.key}`;

      if (!loadedLikaRef.current.has(spec.key) && !pendingKeysRef.current.has(likaKey)) {
        pendingKeysRef.current.add(likaKey);
        loadingCount++;
        fetchLikaVectorTile(spec.x, spec.y, spec.z).then((decoded) => {
          pendingKeysRef.current.delete(likaKey);
          if (decoded) loadedLikaRef.current.set(spec.key, decoded);
          if (!cancelled) setTileRevision((r) => r + 1);
        });
      }

      if (!loadedOsmRef.current.has(spec.key) && !pendingKeysRef.current.has(osmKey)) {
        pendingKeysRef.current.add(osmKey);
        loadingCount++;
        fetchOsmVectorTile(spec.x, spec.y, spec.z).then((decoded) => {
          pendingKeysRef.current.delete(osmKey);
          if (decoded) loadedOsmRef.current.set(spec.key, decoded);
          if (!cancelled) setTileRevision((r) => r + 1);
        });
      }
    }

    const zVal = visibleTileSpecs[0]?.z ?? 13;
    setTileStats({
      z: zVal,
      count: visibleTileSpecs.length,
      loading: loadingCount,
    });

    return () => {
      cancelled = true;
    };
  }, [visibleTileSpecs, tileRevision]);

  const showContours = layerMode === 'all' || layerMode === 'topography';
  const showDistricts = layerMode === 'all' || layerMode === 'topography';
  const showNature = layerMode === 'all' || layerMode === 'nature';
  const showArchitecture = layerMode === 'all' || layerMode === 'architecture';

  // Render D3 Vector Tiles + 3D DZ NRW LoD2 Building Meshes onto 2x Retina Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const targetW = viewW * dpr;
    const targetH = viewH * dpr;
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    // Archival warm paper backdrop
    const bgGrad = ctx.createRadialGradient(
      viewW * 0.5,
      viewH * 0.48,
      40,
      viewW * 0.5,
      viewH * 0.48,
      Math.max(viewW, viewH) * 0.65
    );
    bgGrad.addColorStop(0, '#FBF9F5');
    bgGrad.addColorStop(0.75, '#F5F0E6');
    bgGrad.addColorStop(1, '#ECE4D5');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, viewW, viewH);

    // Custom D3 GeoTransform projecting WGS84 GeoJSON into 3D Oblique Perspective
    const geoTransform = d3.geoTransform({
      point(lon, lat) {
        const [e, n] = fastLngLatToUtm32(lon, lat);
        const p = project(e, n, 46);
        this.stream.point(p.x, p.y);
      },
    });
    const pathGen = d3.geoPath(geoTransform, ctx);

    const drawFeatures = (
      features: Feature[],
      fillStyle?: string | null,
      strokeStyle?: string | null,
      lineWidth = 0.8
    ) => {
      if (features.length === 0) return;
      ctx.beginPath();
      for (let i = 0; i < features.length; i++) {
        pathGen(features[i]);
      }
      if (fillStyle) {
        ctx.fillStyle = fillStyle;
        ctx.fill();
      }
      if (strokeStyle) {
        ctx.strokeStyle = strokeStyle;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
      }
    };

    const likaTiles: LikaDecodedTile[] = [];
    const osmTiles: OsmDecodedTile[] = [];
    for (const spec of visibleTileSpecs) {
      const lt = loadedLikaRef.current.get(spec.key);
      if (lt) likaTiles.push(lt);
      const ot = loadedOsmRef.current.get(spec.key);
      if (ot) osmTiles.push(ot);
    }

    // 1. Official Geoportal.NRW LIKA Layering
    if (baseStyle === 'geoportal') {
      if (layerMode !== 'architecture') {
        for (const t of likaTiles) {
          drawFeatures(t.urban, 'rgba(232, 224, 210, 0.52)', null);
        }
      }
      if (showNature) {
        for (const t of likaTiles) {
          drawFeatures(t.park, 'rgba(205, 221, 195, 0.58)', 'rgba(20, 83, 45, 0.16)', 0.5);
          drawFeatures(t.forest, 'rgba(181, 204, 169, 0.65)', 'rgba(20, 83, 45, 0.24)', 0.6);
          drawFeatures(t.water, 'rgba(30, 58, 138, 0.26)', 'rgba(30, 58, 138, 0.65)', 0.9);
        }
        for (const t of osmTiles) {
          drawFeatures(t.waterLines, null, '#1E3A8A', 1.7);
        }
      }
      if (layerMode === 'all' || layerMode === 'topography') {
        for (const t of likaTiles) {
          drawFeatures(t.roads, 'rgba(251, 249, 245, 0.72)', 'rgba(186, 177, 162, 0.45)', 0.5);
          drawFeatures(t.rails, 'rgba(140, 131, 118, 0.45)', 'rgba(87, 83, 78, 0.6)', 0.8);
        }
        for (const t of osmTiles) {
          drawFeatures(t.minorRoads, null, 'rgba(120, 113, 108, 0.28)', 0.75);
          drawFeatures(t.majorRoads, null, 'rgba(120, 82, 58, 0.48)', 1.35);
          drawFeatures(t.rails, null, 'rgba(68, 64, 60, 0.45)', 1.1);
        }
      }
      if (showArchitecture) {
        for (const t of likaTiles) {
          drawFeatures(
            t.buildings,
            'rgba(168, 132, 108, 0.36)',
            'rgba(110, 82, 65, 0.42)',
            0.45
          );
        }
      }
    }

    // 2. Classic Nolli Schwarzplan (Geobasis NRW ALKIS Buildings in Deep Charcoal Ink)
    if (baseStyle === 'schwarzplan') {
      if (showNature) {
        for (const t of likaTiles) {
          drawFeatures(t.water, 'rgba(30, 58, 138, 0.18)', 'rgba(30, 58, 138, 0.45)', 0.8);
        }
        for (const t of osmTiles) {
          drawFeatures(t.waterLines, null, 'rgba(30, 58, 138, 0.5)', 1.3);
        }
      }
      for (const t of osmTiles) {
        drawFeatures(t.majorRoads, null, 'rgba(120, 113, 108, 0.2)', 0.9);
      }
      for (const t of likaTiles) {
        drawFeatures(t.buildings, '#292524', '#1C1917', 0.3);
      }
    }

    // 3. D3 Vector-Atlas (VersaTiles OpenStreetMap Style)
    if (baseStyle === 'vektor') {
      if (showNature) {
        for (const t of osmTiles) {
          drawFeatures(t.landPark, 'rgba(205, 221, 195, 0.6)', null);
          drawFeatures(t.landForest, 'rgba(176, 201, 165, 0.68)', 'rgba(20, 83, 45, 0.22)', 0.6);
          drawFeatures(t.waterPolygons, 'rgba(30, 58, 138, 0.28)', '#1E3A8A', 0.8);
          drawFeatures(t.waterLines, null, '#1E3A8A', 1.8);
        }
      }
      if (layerMode === 'all' || layerMode === 'topography') {
        for (const t of osmTiles) {
          drawFeatures(t.minorRoads, null, 'rgba(120, 113, 108, 0.34)', 0.85);
          drawFeatures(t.majorRoads, null, 'rgba(154, 52, 18, 0.55)', 1.5);
          ctx.setLineDash([4, 3]);
          drawFeatures(t.rails, null, 'rgba(68, 64, 60, 0.6)', 1.1);
          ctx.setLineDash([]);
        }
      }
      if (showArchitecture) {
        for (const t of osmTiles) {
          drawFeatures(
            t.buildings,
            'rgba(150, 128, 110, 0.38)',
            'rgba(87, 83, 78, 0.42)',
            0.45
          );
        }
      }
    }

    // Official Municipal Boundary of Mönchengladbach (DE05116000)
    if (boundaryFeature) {
      ctx.save();
      ctx.setLineDash([6, 4, 1.5, 4]);
      ctx.beginPath();
      pathGen(boundaryFeature);
      ctx.strokeStyle = 'rgba(28, 25, 23, 0.5)';
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.restore();
    }

    // Live DZ NRW 3D LoD2 Building Meshes (CityJSON from ogc-api.nrw.de/3dg/v1)
    if (showArchitecture && lod2Cluster && lod2Cluster.buildings.length > 0) {
      const projectedFaces: Array<{
        pts: Array<{ x: number; y: number }>;
        surfaceType: string;
        depth: number;
      }> = [];

      for (const bldg of lod2Cluster.buildings) {
        for (const face of bldg.faces) {
          let depthSum = 0;
          const pts = face.ring.map(([lon, lat, zM]) => {
            const [e, n] = fastLngLatToUtm32(lon, lat);
            // Map real building height above ground into our visual 3D scale
            const relHeight = Math.max(0, zM - bldg.groundZ);
            const p = project(e, n, 48 + relHeight * 0.85);
            depthSum += p.depth;
            return { x: p.x, y: p.y };
          });
          projectedFaces.push({
            pts,
            surfaceType: face.surfaceType,
            depth: depthSum / face.ring.length,
          });
        }
      }

      projectedFaces.sort((a, b) => b.depth - a.depth);

      for (const face of projectedFaces) {
        if (face.pts.length < 3) continue;
        ctx.beginPath();
        ctx.moveTo(face.pts[0].x, face.pts[0].y);
        for (let i = 1; i < face.pts.length; i++) {
          ctx.lineTo(face.pts[i].x, face.pts[i].y);
        }
        ctx.closePath();
        if (face.surfaceType === 'RoofSurface') {
          ctx.fillStyle =
            baseStyle === 'schwarzplan'
              ? 'rgba(154, 52, 18, 0.85)'
              : 'rgba(176, 74, 42, 0.82)';
          ctx.strokeStyle = 'rgba(28, 25, 23, 0.55)';
        } else {
          ctx.fillStyle =
            baseStyle === 'schwarzplan'
              ? 'rgba(68, 64, 60, 0.78)'
              : 'rgba(232, 222, 206, 0.88)';
          ctx.strokeStyle = 'rgba(28, 25, 23, 0.32)';
        }
        ctx.lineWidth = 0.6;
        ctx.fill();
        ctx.stroke();
      }
    }

    // Crisp German Place Labels from Vector Tiles (deduplicated)
    if (baseStyle !== 'schwarzplan') {
      const drawnLabels = new Set<string>();
      ctx.font = 'italic 11px "Cormorant Garamond", Georgia, serif';
      ctx.textAlign = 'center';
      for (const t of osmTiles) {
        for (const lbl of t.placeLabels) {
          if (drawnLabels.has(lbl.name)) continue;
          if (lbl.kind !== 'suburb' && lbl.kind !== 'quarter' && lbl.kind !== 'town') continue;
          drawnLabels.add(lbl.name);
          const [e, n] = fastLngLatToUtm32(lbl.coordinates[0], lbl.coordinates[1]);
          const p = project(e, n, 49);
          if (p.x < 40 || p.x > viewW - 40 || p.y < 30 || p.y > viewH - 30) continue;
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = 'rgba(251, 249, 245, 0.9)';
          ctx.strokeText(lbl.name, p.x, p.y);
          ctx.fillStyle = 'rgba(68, 64, 60, 0.72)';
          ctx.fillText(lbl.name, p.x, p.y);
        }
      }
    }

    ctx.restore();
  }, [
    project,
    viewW,
    viewH,
    visibleTileSpecs,
    tileRevision,
    baseStyle,
    layerMode,
    showNature,
    showArchitecture,
    boundaryFeature,
    lod2Cluster,
  ]);

  // Compute D3 elevation contours once
  const contoursData = useMemo(() => {
    const cols = 58;
    const rows = 48;
    const { values } = buildElevationGrid(cols, rows);
    const contourGen = d3.contours().size([cols, rows]).thresholds(CONTOUR_THRESHOLDS);
    const rawContours = contourGen(values);

    const gridToUtm = (gx: number, gy: number): [number, number] => {
      const easting = MAP_BOUNDS.minE + (gx / cols) * (MAP_BOUNDS.maxE - MAP_BOUNDS.minE);
      const northing = MAP_BOUNDS.maxN - (gy / rows) * (MAP_BOUNDS.maxN - MAP_BOUNDS.minN);
      return [easting, northing];
    };

    return rawContours.map((c) => {
      const rings: Array<Array<[number, number]>> = [];
      c.coordinates.forEach((poly) => {
        poly.forEach((ring) => {
          rings.push(ring.map(([gx, gy]) => gridToUtm(gx, gy)));
        });
      });
      return {
        value: c.value,
        rings,
      };
    });
  }, []);

  // Graticule lines (2 km UTM grid)
  const graticuleLines = useMemo(() => {
    const lines: Array<{ d: string; label?: string; lx?: number; ly?: number }> = [];
    const lineGen = d3.line<[number, number]>().x((d) => d[0]).y((d) => d[1]);

    for (let e = 314000; e <= 326000; e += 2000) {
      const pts: Array<[number, number]> = [];
      for (let n = MAP_BOUNDS.minN; n <= MAP_BOUNDS.maxN; n += 1000) {
        const p = project(e, n, 46);
        pts.push([p.x, p.y]);
      }
      const pEnd = project(e, MAP_BOUNDS.minN + 400, 46);
      lines.push({
        d: lineGen(pts) || '',
        label: `${(e / 1000).toFixed(0)}E`,
        lx: pEnd.x,
        ly: pEnd.y,
      });
    }

    for (let n = 5668000; n <= 5678000; n += 2000) {
      const pts: Array<[number, number]> = [];
      for (let e = MAP_BOUNDS.minE; e <= MAP_BOUNDS.maxE; e += 1000) {
        const p = project(e, n, 46);
        pts.push([p.x, p.y]);
      }
      lines.push({ d: lineGen(pts) || '' });
    }
    return lines;
  }, [project]);

  // Projected contour paths (pure hairline relief lines so real Vector Tiles shine underneath)
  const projectedContours = useMemo(() => {
    const closedLine = d3.line<[number, number]>().x((d) => d[0]).y((d) => d[1]);
    return contoursData.map((layer) => {
      const paths = layer.rings.map((ring) => {
        const pts = ring.map(([e, n]): [number, number] => {
          const p = project(e, n, layer.value);
          return [p.x, p.y];
        });
        return closedLine(pts) || '';
      });
      return {
        value: layer.value,
        paths,
      };
    });
  }, [contoursData, project]);

  // Projected District Polygons
  const projectedDistricts = useMemo(() => {
    const polyGen = d3
      .line<[number, number]>()
      .x((d) => d[0])
      .y((d) => d[1])
      .curve(d3.curveLinearClosed);

    return DISTRICTS.map((dist) => {
      const pts = dist.polygon.map(([e, n]): [number, number] => {
        const p = project(e, n, 46);
        return [p.x, p.y];
      });
      const center = project(dist.centroid.easting, dist.centroid.northing, 49);
      return {
        dist,
        path: polyGen(pts) || '',
        center,
      };
    });
  }, [project]);

  // Projected Gladbach historic spring axis
  const projectedGladbachAxis = useMemo(() => {
    const riverCurve = d3
      .line<[number, number]>()
      .x((d) => d[0])
      .y((d) => d[1])
      .curve(d3.curveCatmullRom.alpha(0.5));
    const gladbachPts = GLADBACH_AXIS_PATH.map(([e, n]): [number, number] => {
      const p = project(e, n, 47);
      return [p.x, p.y];
    });
    const niersFallbackPts = NIERS_RIVER_PATH.map(([e, n]): [number, number] => {
      const p = project(e, n, 42);
      return [p.x, p.y];
    });
    return {
      gladbach: riverCurve(gladbachPts) || '',
      niersFallback: riverCurve(niersFallbackPts) || '',
    };
  }, [project]);

  // Depth-sorted Landmarks
  const sortedLandmarks = useMemo(() => {
    return LANDMARKS.map((lm) => {
      const base = project(lm.easting, lm.northing, lm.elevationM);
      return { lm, base };
    }).sort((a, b) => b.base.depth - a.base.depth);
  }, [project]);

  const buildPrism = (
    cxE: number,
    cyN: number,
    baseElev: number,
    wMeters: number,
    dMeters: number,
    heightMeters: number,
    fillRoof: string,
    fillFront: string,
    fillSide: string
  ) => {
    const hw = wMeters / 2;
    const hd = dMeters / 2;
    const corners: Array<[number, number]> = [
      [cxE - hw, cyN - hd],
      [cxE + hw, cyN - hd],
      [cxE + hw, cyN + hd],
      [cxE - hw, cyN + hd],
    ];
    const bPts = corners.map(([e, n]) => project(e, n, baseElev));
    const tPts = corners.map(([e, n]) => project(e, n, baseElev + heightMeters));

    const faces: Array<{ d: string; fill: string; depth: number }> = [];
    for (let i = 0; i < 4; i++) {
      const next = (i + 1) % 4;
      const avgDepth = (bPts[i].depth + bPts[next].depth) / 2;
      const dStr = `M${bPts[i].x.toFixed(1)},${bPts[i].y.toFixed(1)} L${bPts[next].x.toFixed(1)},${bPts[next].y.toFixed(1)} L${tPts[next].x.toFixed(1)},${tPts[next].y.toFixed(1)} L${tPts[i].x.toFixed(1)},${tPts[i].y.toFixed(1)} Z`;
      faces.push({
        d: dStr,
        fill: i === 0 || i === 3 ? fillFront : fillSide,
        depth: avgDepth,
      });
    }
    faces.sort((a, b) => b.depth - a.depth);
    const roofD = `M${tPts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' L')} Z`;
    return { walls: faces.slice(2), roof: roofD, fillRoof };
  };

  const renderArchitecturalMassing = (
    lm: Landmark,
    base: ReturnType<typeof project>,
    isSelected: boolean
  ) => {
    const e = lm.easting;
    const n = lm.northing;
    const z = lm.elevationM;
    const scaleBoost = isSelected ? 1.12 : 1.0;
    const h = 15 * lm.heightScale * scaleBoost;
    const r = lm.footprintRadiusM * scaleBoost;
    const strokeActive = isSelected ? '#9A3412' : 'rgba(28, 25, 23, 0.42)';

    if (lm.shape === 'basilica-spire') {
      const nave = buildPrism(e, n, z, r * 1.4, r * 0.75, h * 0.55, '#E7DFD1', '#D6C8B4', '#B9A890');
      const tower = buildPrism(e - r * 0.5, n, z, r * 0.52, r * 0.52, h * 1.05, '#D6C8B4', '#C4B39A', '#A89478');
      const spireBase = project(e - r * 0.5, n, z + h * 1.05);
      const spirePeak = project(e - r * 0.5, n, z + h * 1.75);
      const halfW = 7 * base.persp * camera.zoom;
      return (
        <g>
          {nave.walls.map((w, idx) => (
            <path key={`nw-${idx}`} d={w.d} fill={w.fill} stroke={strokeActive} strokeWidth={0.75} />
          ))}
          <path d={nave.roof} fill={nave.fillRoof} stroke={strokeActive} strokeWidth={0.75} />
          {tower.walls.map((w, idx) => (
            <path key={`tw-${idx}`} d={w.d} fill={w.fill} stroke={strokeActive} strokeWidth={0.8} />
          ))}
          <path d={tower.roof} fill={tower.fillRoof} stroke={strokeActive} strokeWidth={0.8} />
          <polygon
            points={`${spireBase.x - halfW},${spireBase.y} ${spireBase.x + halfW},${spireBase.y} ${spirePeak.x},${spirePeak.y}`}
            fill="#4A5D52"
            stroke="#1C1917"
            strokeWidth={0.6}
          />
        </g>
      );
    }

    if (lm.shape === 'museum-terrace') {
      const t1 = buildPrism(e - r * 0.35, n + r * 0.2, z, r * 0.85, r * 0.65, h * 0.85, '#EAE2D6', '#D4C5B2', '#B7A58F');
      const t2 = buildPrism(e + r * 0.2, n - r * 0.05, z - 2, r * 0.75, r * 0.6, h * 0.55, '#B4532A', '#9A3412', '#7C2D12');
      const t3 = buildPrism(e + r * 0.55, n - r * 0.35, z - 4, r * 0.65, r * 0.5, h * 0.35, '#CBD5E1', '#94A3B8', '#64748B');
      return (
        <g>
          {[t1, t2, t3].map((block, bi) => (
            <g key={bi}>
              {block.walls.map((w, idx) => (
                <path key={idx} d={w.d} fill={w.fill} stroke={strokeActive} strokeWidth={0.7} />
              ))}
              <path d={block.roof} fill={block.fillRoof} stroke={strokeActive} strokeWidth={0.7} />
            </g>
          ))}
        </g>
      );
    }

    if (lm.shape === 'water-tower') {
      const topPt = project(e, n, z + h * 1.45);
      const capPt = project(e, n, z + h * 1.85);
      const rad = Math.max(5, 8.5 * base.persp * camera.zoom * scaleBoost);
      return (
        <g>
          <path
            d={`M${base.x - rad * 0.75},${base.y} L${base.x + rad * 0.75},${base.y} L${topPt.x + rad * 0.9},${topPt.y} L${topPt.x - rad * 0.9},${topPt.y} Z`}
            fill="#B4532A"
            stroke={strokeActive}
            strokeWidth={0.8}
          />
          <ellipse cx={topPt.x} cy={topPt.y} rx={rad * 1.05} ry={rad * 0.45} fill="#8C3B19" stroke="#1C1917" strokeWidth={0.6} />
          <path
            d={`M${topPt.x - rad * 0.9},${topPt.y} Q${capPt.x},${capPt.y - 3} ${topPt.x + rad * 0.9},${topPt.y} Z`}
            fill="#4A6B5D"
            stroke="#1C1917"
            strokeWidth={0.6}
          />
        </g>
      );
    }

    if (lm.shape === 'moated-castle' || lm.shape === 'baroque-palace') {
      const moat = project(e, n, z - 1);
      const moatRx = Math.max(11, 20 * moat.persp * camera.zoom * scaleBoost);
      const moatRy = Math.max(6, moatRx * Math.max(0.42, Math.cos((camera.pitchDeg * Math.PI) / 180)));
      const wing = buildPrism(
        e,
        n,
        z,
        r * 1.05,
        r * 0.9,
        h * 0.72,
        lm.shape === 'baroque-palace' ? '#E7DEC8' : '#C25934',
        lm.shape === 'baroque-palace' ? '#CFC3A6' : '#9A3412',
        lm.shape === 'baroque-palace' ? '#B3A483' : '#7C2D12'
      );
      return (
        <g>
          <ellipse
            cx={moat.x}
            cy={moat.y}
            rx={moatRx}
            ry={moatRy}
            fill="rgba(30, 58, 138, 0.22)"
            stroke="#1E3A8A"
            strokeWidth={1}
          />
          {wing.walls.map((w, idx) => (
            <path key={idx} d={w.d} fill={w.fill} stroke={strokeActive} strokeWidth={0.75} />
          ))}
          <path d={wing.roof} fill={wing.fillRoof} stroke={strokeActive} strokeWidth={0.75} />
        </g>
      );
    }

    if (lm.shape === 'stadium-ring') {
      const topPt = project(e, n, z + h * 0.55);
      const rx = Math.max(14, 24 * base.persp * camera.zoom * scaleBoost);
      const ry = Math.max(8, rx * Math.max(0.45, Math.cos((camera.pitchDeg * Math.PI) / 180)));
      return (
        <g>
          <ellipse cx={base.x} cy={base.y} rx={rx} ry={ry} fill="#D6D3CD" stroke={strokeActive} strokeWidth={0.8} />
          <ellipse cx={topPt.x} cy={topPt.y} rx={rx * 0.95} ry={ry * 0.92} fill="#F5F3EE" stroke="#1C1917" strokeWidth={0.8} />
          <ellipse cx={topPt.x} cy={topPt.y} rx={rx * 0.52} ry={ry * 0.48} fill="#14532D" opacity={0.85} />
        </g>
      );
    }

    if (lm.shape === 'sawtooth-mill') {
      const b1 = buildPrism(e - r * 0.3, n, z, r * 0.55, r * 1.05, h * 0.55, '#A34222', '#8B3216', '#6F260F');
      const b2 = buildPrism(e + r * 0.3, n, z, r * 0.55, r * 1.05, h * 0.55, '#A34222', '#8B3216', '#6F260F');
      const stackBase = project(e + r * 0.65, n + r * 0.4, z);
      const stackTop = project(e + r * 0.65, n + r * 0.4, z + h * 1.35);
      return (
        <g>
          {[b1, b2].map((b, bi) => (
            <g key={bi}>
              {b.walls.map((w, idx) => (
                <path key={idx} d={w.d} fill={w.fill} stroke={strokeActive} strokeWidth={0.7} />
              ))}
              <path d={b.roof} fill={b.fillRoof} stroke={strokeActive} strokeWidth={0.7} />
            </g>
          ))}
          <line x1={stackBase.x} y1={stackBase.y} x2={stackTop.x} y2={stackTop.y} stroke="#44403C" strokeWidth={2.8} strokeLinecap="round" />
        </g>
      );
    }

    if (lm.shape === 'park-lake') {
      const rx = Math.max(12, 20 * base.persp * camera.zoom * scaleBoost);
      const ry = Math.max(6, rx * Math.max(0.45, Math.cos((camera.pitchDeg * Math.PI) / 180)));
      return (
        <g>
          <ellipse cx={base.x} cy={base.y} rx={rx} ry={ry} fill="rgba(20, 83, 45, 0.25)" stroke="#14532D" strokeWidth={0.9} />
          <ellipse cx={base.x + 2} cy={base.y} rx={rx * 0.48} ry={ry * 0.45} fill="rgba(30, 58, 138, 0.35)" />
        </g>
      );
    }

    const hall = buildPrism(e, n, z, r * 1.1, r * 0.8, h * 0.72, '#EAE2D6', '#CFC3B0', '#B3A48F');
    return (
      <g>
        {hall.walls.map((w, idx) => (
          <path key={idx} d={w.d} fill={w.fill} stroke={strokeActive} strokeWidth={0.75} />
        ))}
        <path d={hall.roof} fill={hall.fillRoof} stroke={strokeActive} strokeWidth={0.75} />
      </g>
    );
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if ((e.target as HTMLElement).closest('[data-landmark-hit="true"]')) return;
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    const mode: DragMode =
      e.button === 2 || e.shiftKey ? 'orbit' : dragMode;
    dragRef.current = {
      active: true,
      mode,
      startX: e.clientX,
      startY: e.clientY,
      startEasting: camera.easting,
      startNorthing: camera.northing,
      startHeading: camera.headingDeg,
      startPitch: camera.pitchDeg,
      moved: false,
    };
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
      dragRef.current.moved = true;
      setActivePresetId('custom');
    }

    if (dragRef.current.mode === 'orbit') {
      setCamera((prev) => ({
        ...prev,
        headingDeg: dragRef.current.startHeading + dx * 0.28,
        pitchDeg: Math.max(0, Math.min(72, dragRef.current.startPitch + dy * 0.25)),
      }));
    } else {
      const headingRad = (dragRef.current.startHeading * Math.PI) / 180;
      const cosH = Math.cos(headingRad);
      const sinH = Math.sin(headingRad);
      const cosP = Math.max(0.32, Math.cos((dragRef.current.startPitch * Math.PI) / 180));
      const dRx = -dx / (effectiveScale * cameraRef.current.zoom);
      const dRy = dy / (cosP * effectiveScale * cameraRef.current.zoom);
      const dE = dRx * cosH + dRy * sinH;
      const dN = -dRx * sinH + dRy * cosH;

      setCamera((prev) => ({
        ...prev,
        easting: Math.max(311000, Math.min(329000, dragRef.current.startEasting + dE)),
        northing: Math.max(5665000, Math.min(5680000, dragRef.current.startNorthing + dN)),
      }));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleZoom = (factor: number) => {
    animateCameraTo({
      zoom: Math.max(0.65, Math.min(2.8, camera.zoom * factor)),
    });
  };

  const activeLandmark = LANDMARKS.find((l) => l.id === selectedLandmarkId) ?? LANDMARKS[0];
  const activeDistrict = selectedDistrictId
    ? DISTRICTS.find((d) => d.id === selectedDistrictId)
    : undefined;

  return (
    <div
      ref={atlasRootRef}
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 flex flex-col bg-[#F5F1E8] w-screen h-screen overflow-hidden'
          : 'flex flex-col bg-[#F5F1E8] border border-stone-300/80 rounded-lg overflow-hidden shadow-xs'
      }
    >
      {/* Workspace Control Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-stone-300/80 bg-[#FBF9F5] shrink-0">
        {/* Map Base Style Selector */}
        <div className="flex items-center gap-1 p-1 bg-stone-200/60 rounded-md overflow-x-auto">
          {(
            [
              { id: 'geoportal', label: 'Geoportal NRW' },
              { id: 'schwarzplan', label: 'Schwarzplan' },
              { id: 'vektor', label: 'Vektor-Atlas' },
            ] as const
          ).map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setBaseStyle(st.id)}
              className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                baseStyle === st.id
                  ? 'bg-[#9A3412] text-[#FBF9F5]'
                  : 'text-stone-700 hover:text-stone-950'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>

        {/* Layer Filter Segmented Control */}
        <div className="flex items-center gap-1 p-1 bg-stone-200/60 rounded-md overflow-x-auto">
          {(
            [
              { id: 'all', label: 'Alle Schichten' },
              { id: 'topography', label: 'Relief' },
              { id: 'architecture', label: '3D LoD2' },
              { id: 'nature', label: 'Grün & Niers' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setLayerMode(tab.id)}
              className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                layerMode === tab.id
                  ? 'bg-[#FBF9F5] text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Camera Presets */}
        <div className="flex items-center gap-1 p-1 bg-stone-200/60 rounded-md overflow-x-auto">
          {CAMERA_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() =>
                animateCameraTo(
                  {
                    easting: preset.easting,
                    northing: preset.northing,
                    headingDeg: preset.headingDeg,
                    pitchDeg: preset.pitchDeg,
                    zoom: preset.zoom,
                  },
                  preset.id
                )
              }
              className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activePresetId === preset.id
                  ? 'bg-stone-900 text-[#FBF9F5]'
                  : 'text-stone-700 hover:text-stone-950'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* Navigation Mode, Zoom, Dossier & Fullscreen Controls */}
        <div className="flex items-center gap-2 ml-auto overflow-x-auto">
          <div className="flex items-center gap-1 p-1 bg-stone-200/60 rounded-md">
            <button
              type="button"
              onClick={() => setDragMode('pan')}
              title="Karte mit der Maus verschieben (Umschalt+Ziehen dreht 3D)"
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                dragMode === 'pan'
                  ? 'bg-[#FBF9F5] text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-950'
              }`}
            >
              <Move className="w-3.5 h-3.5" />
              Schieben
            </button>
            <button
              type="button"
              onClick={() => setDragMode('orbit')}
              title="3D-Ansicht neigen und drehen"
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                dragMode === 'orbit'
                  ? 'bg-[#FBF9F5] text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-950'
              }`}
            >
              <Orbit className="w-3.5 h-3.5" />
              3D-Kamera
            </button>
          </div>

          <div className="flex items-center border border-stone-300 rounded-md bg-[#FBF9F5] shrink-0">
            <button
              type="button"
              onClick={() => handleZoom(0.82)}
              aria-label="Herauszoomen"
              className="p-2 text-stone-700 hover:text-stone-950 hover:bg-stone-100 transition-colors cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleZoom(1.22)}
              aria-label="Hineinzoomen"
              className="p-2 text-stone-700 hover:text-stone-950 hover:bg-stone-100 border-l border-stone-200 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                animateCameraTo(
                  {
                    easting: initialPreset.easting,
                    northing: initialPreset.northing,
                    headingDeg: initialPreset.headingDeg,
                    pitchDeg: initialPreset.pitchDeg,
                    zoom: initialPreset.zoom,
                  },
                  initialPreset.id
                )
              }
              aria-label="DZ NRW Ansicht zurücksetzen"
              title="Auf DZ NRW 3D-Ansicht zurücksetzen"
              className="p-2 text-stone-700 hover:text-stone-950 hover:bg-stone-100 border-l border-stone-200 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleDossier}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              dossierOpen
                ? 'bg-stone-900 text-[#FBF9F5] border-stone-900'
                : 'bg-[#FBF9F5] text-stone-800 border-stone-300 hover:bg-stone-100'
            }`}
          >
            {dossierOpen ? (
              <PanelRightClose className="w-3.5 h-3.5" />
            ) : (
              <PanelRightOpen className="w-3.5 h-3.5" />
            )}
            Dossier
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? 'Vollbild beenden' : 'Karte im Vollbild öffnen'}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isFullscreen
                ? 'bg-[#9A3412] text-[#FBF9F5] hover:bg-[#7C2D12]'
                : 'bg-stone-900 text-[#FBF9F5] hover:bg-stone-800'
            }`}
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                Vollbild beenden
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5" />
                Vollbild
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Hybrid D3 Vector-Tile Canvas + Interactive 3D SVG Viewport */}
      <div
        ref={viewportRef}
        className={`relative select-none w-full overflow-hidden ${
          isFullscreen
            ? 'flex-1 min-h-0'
            : 'h-[68vh] min-h-[520px] max-h-[820px]'
        }`}
      >
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full block pointer-events-none"
        />

        <svg
          viewBox={`0 0 ${viewW} ${viewH}`}
          onContextMenu={(e) => e.preventDefault()}
          className={`relative z-10 w-full h-full block touch-none ${
            isDragging ? 'cursor-grabbing' : dragMode === 'pan' ? 'cursor-grab' : 'cursor-move'
          }`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          role="img"
          aria-label="Interaktive D3 Vector Tiles und 3D-Topographie von Mönchengladbach aus Geoportal NRW und DZ NRW"
        >
          <defs>
            <filter id="mg-label-halo" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="1" stdDeviation="1.4" floodColor="#FBF9F5" floodOpacity="0.96" />
            </filter>
          </defs>

          {/* Subtle UTM 32N Graticule */}
          <g className="pointer-events-none">
            {graticuleLines.map((line, i) => (
              <g key={i}>
                <path
                  d={line.d}
                  fill="none"
                  stroke="rgba(28, 25, 23, 0.06)"
                  strokeWidth={0.75}
                  strokeDasharray="3 4"
                />
                {line.label &&
                  line.lx &&
                  line.ly &&
                  line.lx > 40 &&
                  line.lx < viewW - 40 &&
                  line.ly > 20 &&
                  line.ly < viewH - 16 && (
                    <text
                      x={line.lx}
                      y={line.ly + 12}
                      textAnchor="middle"
                      className="fill-stone-500 font-mono text-[9px] tabular-nums"
                    >
                      {line.label}
                    </text>
                  )}
              </g>
            ))}
          </g>

          {/* Topographic Elevation Contours via D3.contours (Hairlines over Vector Tiles) */}
          {showContours && (
            <g className="pointer-events-none">
              {projectedContours.map((layer) => (
                <g key={layer.value}>
                  {layer.paths.map((d, pi) => (
                    <path
                      key={pi}
                      d={d}
                      fill="none"
                      stroke={
                        layer.value >= 64
                          ? 'rgba(154, 52, 18, 0.42)'
                          : 'rgba(120, 113, 108, 0.28)'
                      }
                      strokeWidth={layer.value % 8 === 0 ? 1.05 : 0.6}
                    />
                  ))}
                </g>
              ))}
            </g>
          )}

          {/* Stadtbezirke Polygons */}
          {showDistricts && (
            <g>
              {projectedDistricts.map(({ dist, path, center }) => {
                const isDistSelected = selectedDistrictId === dist.id;
                return (
                  <g
                    key={dist.id}
                    data-landmark-hit="true"
                    onClick={() => onSelectDistrict(isDistSelected ? null : dist.id)}
                    className="cursor-pointer"
                  >
                    <path
                      d={path}
                      fill={isDistSelected ? dist.fillTint : 'transparent'}
                      stroke={dist.strokeColor}
                      strokeOpacity={isDistSelected ? 0.85 : 0.35}
                      strokeWidth={isDistSelected ? 1.8 : 0.9}
                      strokeDasharray={isDistSelected ? undefined : '5 4'}
                    />
                    <text
                      x={center.x}
                      y={center.y}
                      textAnchor="middle"
                      filter="url(#mg-label-halo)"
                      className="font-serif italic text-[13px] fill-stone-800 pointer-events-none"
                      style={{ opacity: isDistSelected ? 1 : 0.65 }}
                    >
                      {dist.name}
                    </text>
                  </g>
                );
              })}
            </g>
          )}

          {/* Historic Gladbach Stream Axis */}
          {showNature && (
            <g className="pointer-events-none">
              <path
                d={projectedGladbachAxis.gladbach}
                fill="none"
                stroke="#1E3A8A"
                strokeOpacity={0.45}
                strokeWidth={1.2}
                strokeDasharray="4 3"
              />
            </g>
          )}

          {/* 3D Architectural Landmarks (Painter-sorted back-to-front) */}
          {showArchitecture && (
            <g>
              {sortedLandmarks.map(({ lm, base }) => {
                const isSelected = selectedLandmarkId === lm.id;
                const isHovered = hoveredLandmarkId === lm.id;
                const labelYOffset = -28 * lm.heightScale * Math.min(1.25, camera.zoom);

                return (
                  <g
                    key={lm.id}
                    data-landmark-hit="true"
                    onClick={() => {
                      onSelectLandmark(lm.id);
                      animateCameraTo({
                        easting: lm.easting,
                        northing: lm.northing,
                      });
                    }}
                    onMouseEnter={() => setHoveredLandmarkId(lm.id)}
                    onMouseLeave={() => setHoveredLandmarkId(null)}
                    className="cursor-pointer"
                  >
                    {isSelected && (
                      <ellipse
                        cx={base.x}
                        cy={base.y}
                        rx={28}
                        ry={14}
                        fill="none"
                        stroke="#9A3412"
                        strokeWidth={1.5}
                        strokeDasharray="3 2"
                      />
                    )}

                    {renderArchitecturalMassing(lm, base, isSelected || isHovered)}

                    <circle cx={base.x} cy={base.y - 8} r={22} fill="transparent" />

                    <g filter="url(#mg-label-halo)" className="pointer-events-none">
                      <line
                        x1={base.x}
                        y1={base.y - 10}
                        x2={base.x}
                        y2={base.y + labelYOffset + 4}
                        stroke={isSelected ? '#9A3412' : 'rgba(28, 25, 23, 0.35)'}
                        strokeWidth={0.8}
                      />
                      <text
                        x={base.x}
                        y={base.y + labelYOffset}
                        textAnchor="middle"
                        className={`font-sans text-[11px] ${
                          isSelected || isHovered
                            ? 'fill-[#9A3412] font-semibold'
                            : 'fill-stone-900 font-medium'
                        }`}
                      >
                        {lm.shortName}
                      </text>
                      {(isSelected || isHovered) && (
                        <text
                          x={base.x}
                          y={base.y + labelYOffset + 12}
                          textAnchor="middle"
                          className="font-mono text-[9.5px] fill-stone-700 tabular-nums"
                        >
                          {lm.elevationM} m ü. NHN · {lm.year}
                        </text>
                      )}
                    </g>
                  </g>
                );
              })}
            </g>
          )}

          {/* Minimalist Cartographic Compass Rose */}
          <g transform={`translate(${viewW - 48}, 48)`} className="pointer-events-none">
            <circle
              cx={0}
              cy={0}
              r={22}
              fill="#FBF9F5"
              fillOpacity={0.88}
              stroke="rgba(28,25,23,0.18)"
              strokeWidth={0.8}
            />
            <g transform={`rotate(${camera.headingDeg})`}>
              <polygon points="0,-16 4,0 0,-3 -4,0" fill="#9A3412" />
              <polygon points="0,16 4,0 0,3 -4,0" fill="#78716C" />
              <text
                x={0}
                y={-19}
                textAnchor="middle"
                className="font-mono text-[8px] fill-stone-800 font-medium"
              >
                N
              </text>
            </g>
          </g>
        </svg>

        {/* Discreet Floating Selected Object Card (bottom-left over map) */}
        <div className="absolute bottom-3 left-3 z-20 max-w-sm bg-[#FBF9F5]/92 backdrop-blur-md border border-stone-300/90 rounded-md px-3.5 py-2.5 shadow-sm flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] text-stone-500 truncate">
              {activeDistrict
                ? `Stadtbezirk · ${activeDistrict.areaKm2.toFixed(1)} km²`
                : `${activeLandmark.quarter} · ${activeLandmark.elevationM} m ü. NHN`}
            </p>
            <p className="text-sm font-serif font-semibold text-stone-900 truncate">
              {activeDistrict ? activeDistrict.name : activeLandmark.name}
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleDossier}
            className="px-3 py-1.5 text-xs font-medium bg-stone-900 text-[#FBF9F5] rounded hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {dossierOpen ? 'Dossier schließen' : 'Dossier öffnen'}
          </button>
        </div>

        {/* Slide-Over Curatorial Dossier Drawer inside Map & Fullscreen */}
        {dossierOpen && dossierContent && (
          <div className="absolute top-3 right-3 bottom-3 w-[385px] max-w-[calc(100%-1.5rem)] z-30">
            {dossierContent}
          </div>
        )}
      </div>

      {/* Bottom Cartographic Readout & Live Geodata Attribution */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-2 border-t border-stone-300/80 bg-[#FBF9F5] text-xs text-stone-600 shrink-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono tabular-nums text-[11px]">
          <span className="inline-flex items-center gap-1.5 text-stone-800 font-medium">
            <Compass className="w-3.5 h-3.5 text-[#9A3412]" />
            ETRS89 / UTM 32N
          </span>
          <span aria-hidden="true">·</span>
          <span>{Math.round(camera.easting).toLocaleString('de-DE')} E</span>
          <span aria-hidden="true">·</span>
          <span>{Math.round(camera.northing).toLocaleString('de-DE')} N</span>
          <span aria-hidden="true">·</span>
          <span>Neigung {Math.round(camera.pitchDeg)}°</span>
          <span aria-hidden="true">·</span>
          <span>
            MVT z{tileStats.z} ({tileStats.count} Kacheln)
          </span>
          <span aria-hidden="true" className="hidden md:inline">·</span>
          <span className="hidden md:inline font-sans text-stone-500">
            {isFullscreen
              ? 'Mausrad: Zoom · Umschalt + Ziehen / Rechtsklick: 3D-Kamera · Esc: Beenden'
              : 'Ziehen: Verschieben · Umschalt + Ziehen / Rechtsklick: 3D-Kamera'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-[11px]">
          <span className="text-stone-500">
            Geobasis NRW (LIKA · 3D LoD2) · OpenStreetMap
          </span>
          <a
            href={DZ_NRW_SOURCE_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-medium text-[#1E3A8A] hover:underline whitespace-nowrap shrink-0"
          >
            DZ NRW öffnen
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      {/* Quick Landmark Jump Bar */}
      <div className="flex items-center gap-2 px-4 py-2 border-t border-stone-200 bg-[#F7F4EE] overflow-x-auto shrink-0">
        <span className="inline-flex items-center gap-1.5 text-xs text-stone-500 whitespace-nowrap shrink-0 mr-1">
          <Layers className="w-3.5 h-3.5" />
          Orientierungspunkte:
        </span>
        {LANDMARKS.map((lm) => {
          const active = selectedLandmarkId === lm.id;
          return (
            <button
              key={lm.id}
              type="button"
              onClick={() => {
                onSelectLandmark(lm.id);
                animateCameraTo({
                  easting: lm.easting,
                  northing: lm.northing,
                  pitchDeg: Math.max(cameraRef.current.pitchDeg, 54),
                  zoom: 1.5,
                });
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#9A3412] text-[#FBF9F5] font-medium'
                  : 'text-stone-700 hover:bg-stone-200/70 hover:text-stone-950'
              }`}
            >
              <MapPin className="w-3 h-3" />
              {lm.shortName}
            </button>
          );
        })}
      </div>
    </div>
  );
};
