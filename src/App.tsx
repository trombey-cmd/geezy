/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { ArchitecturalCatalogue } from './components/ArchitecturalCatalogue';
import { ChronicleTimeline } from './components/ChronicleTimeline';
import { CuratorInspector } from './components/CuratorInspector';
import { ElevationProfileAndCompass } from './components/ElevationProfileAndCompass';
import { TopographicAtlas3D } from './components/TopographicAtlas3D';
import {
  CAMERA_PRESETS,
  DZ_NRW_SOURCE_URL,
  LANDMARKS,
  utm32ToLngLat,
  type CameraPreset,
  type District,
  type Landmark,
} from './data/moenchengladbach';
import {
  fetchDzNrwLod2Buildings,
  type Lod2Cluster,
} from './services/nrwGeodataService';

export default function App() {
  const [selectedLandmarkId, setSelectedLandmarkId] = useState<string>(LANDMARKS[0].id);
  const [selectedDistrictId, setSelectedDistrictId] = useState<string | null>(null);
  const [lod2Cluster, setLod2Cluster] = useState<Lod2Cluster | null>(null);
  const [lod2Loading, setLod2Loading] = useState<boolean>(false);
  const [flyToRequest, setFlyToRequest] = useState<{
    preset?: CameraPreset;
    landmark?: Landmark;
    district?: District;
    nonce: number;
  } | null>(null);

  const atlasSectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const lm = LANDMARKS.find((l) => l.id === selectedLandmarkId) ?? LANDMARKS[0];
    const [lon, lat] = utm32ToLngLat(lm.easting, lm.northing);
    let cancelled = false;
    setLod2Loading(true);
    fetchDzNrwLod2Buildings(lon, lat, 0.0018).then((cluster) => {
      if (!cancelled) {
        setLod2Cluster(cluster);
        setLod2Loading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [selectedLandmarkId]);

  const scrollToAtlas = () => {
    atlasSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleFocusLandmark = (lm: Landmark) => {
    setSelectedDistrictId(null);
    setSelectedLandmarkId(lm.id);
    setFlyToRequest({ landmark: lm, nonce: Date.now() });
    scrollToAtlas();
  };

  const handleFocusDistrict = (dist: District) => {
    setSelectedDistrictId(dist.id);
    setFlyToRequest({ district: dist, nonce: Date.now() });
    scrollToAtlas();
  };

  const handleResetDzNrwView = () => {
    setSelectedDistrictId(null);
    setFlyToRequest({ preset: CAMERA_PRESETS[0], nonce: Date.now() });
    scrollToAtlas();
  };

  return (
    <div className="min-h-screen bg-[#FBF9F5] text-stone-900">
      {/* Top Navigation Bar (Strict 3-Zone Contract) */}
      <header className="sticky top-0 z-30 bg-[#FBF9F5]/95 backdrop-blur-xs border-b border-stone-300/70">
        <div className="max-w-[1320px] mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#panorama"
            className="text-2xl font-serif font-semibold tracking-tight text-stone-900 whitespace-nowrap shrink-0"
          >
            Mönchengladbach
          </a>

          <nav
            aria-label="Hauptnavigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-stone-600"
          >
            <a
              href="#panorama"
              className="hover:text-stone-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Panorama
            </a>
            <a
              href="#topographie"
              className="hover:text-stone-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Topographie
            </a>
            <a
              href="#wahrzeichen"
              className="hover:text-stone-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Wahrzeichen
            </a>
            <a
              href="#chronik"
              className="hover:text-stone-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Chronik
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={handleResetDzNrwView}
              className="px-4 py-2 text-xs font-medium text-[#FBF9F5] bg-stone-900 rounded hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              DZ NRW 3D-Blick
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1320px] mx-auto px-6">
        {/* Section 01: Editorial Lead & Interactive D3.js 3D Topographic Atlas */}
        <section id="panorama" ref={atlasSectionRef} className="pt-10 pb-14">
          <div className="max-w-3xl mb-8">
            <p className="text-xs uppercase tracking-widest text-stone-500 font-medium">
              Topographischer Kunst-Atlas · Geoportal NRW & DZ NRW · ETRS89 / UTM 32N
            </p>
            <h1 className="mt-2.5 text-4xl sm:text-5xl font-serif font-medium text-stone-950 leading-[1.08]">
              Eine künstlerisch-kartographische Übersicht von Mönchengladbach
            </h1>
            <p className="mt-3.5 text-base leading-relaxed text-stone-700 max-w-2xl">
              Zwischen dem eiszeitlichen Rücken des Abteibergs und den Auen der Niers vereint diese
              D3-Vector-Tile-Komposition amtliche Geobasis-NRW-Katasterdaten (LIKA), reale 3D-LoD2-Gebäudemodelle
              des Digitalen Zwillings NRW und kuratierte Stadtbaugeschichte.
            </p>
          </div>

          {/* 2-Column Asymmetric Split: 3D D3 Canvas (8 cols) + Curator Inspector (4 cols) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-8">
              <TopographicAtlas3D
                selectedLandmarkId={selectedLandmarkId}
                selectedDistrictId={selectedDistrictId}
                lod2Cluster={lod2Cluster}
                onSelectLandmark={(id) => {
                  setSelectedDistrictId(null);
                  setSelectedLandmarkId(id);
                }}
                onSelectDistrict={(id) => setSelectedDistrictId(id)}
                flyToRequest={flyToRequest}
              />
            </div>

            <div className="lg:col-span-4">
              <CuratorInspector
                selectedLandmarkId={selectedLandmarkId}
                selectedDistrictId={selectedDistrictId}
                lod2Cluster={lod2Cluster}
                lod2Loading={lod2Loading}
                onSelectLandmark={(id) => setSelectedLandmarkId(id)}
                onSelectDistrict={(id) => setSelectedDistrictId(id)}
                onFlyToLandmark={handleFocusLandmark}
              />
            </div>
          </div>

          {/* 4-Column Structural KPI Strip below Hero Split */}
          <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 border-t border-b border-stone-300/70 divide-y lg:divide-y-0 lg:divide-x divide-stone-300/70">
            <div className="py-4 lg:pr-6">
              <p className="text-xs text-stone-500">Stadtgebiet gesamt</p>
              <p className="mt-1 text-2xl font-serif font-medium tabular-nums text-stone-900">
                170,5 km²
              </p>
            </div>
            <div className="py-4 lg:px-6">
              <p className="text-xs text-stone-500">Reliefspanne (Niersaue bis Vitusberg)</p>
              <p className="mt-1 text-2xl font-serif font-medium tabular-nums text-stone-900">
                37 – 76 m ü. NHN
              </p>
            </div>
            <div className="py-4 lg:px-6">
              <p className="text-xs text-stone-500">Räumliche Gliederung</p>
              <p className="mt-1 text-2xl font-serif font-medium tabular-nums text-stone-900">
                4 Bezirke · 44 Stadtteile
              </p>
            </div>
            <div className="py-4 lg:pl-6">
              <p className="text-xs text-stone-500">Erste urkundliche Gründung</p>
              <p className="mt-1 text-2xl font-serif font-medium tabular-nums text-stone-900">
                974 n. Chr.
              </p>
            </div>
          </div>
        </section>

        {/* Section 02: D3 Geological Elevation Profile & Radial District Compass */}
        <ElevationProfileAndCompass
          selectedDistrictId={selectedDistrictId}
          onSelectDistrict={setSelectedDistrictId}
          onFocusLandmark={handleFocusLandmark}
          onFocusDistrict={handleFocusDistrict}
        />

        {/* Section 03: Curated Architectural & Landscape Catalogue */}
        <ArchitecturalCatalogue
          selectedLandmarkId={selectedLandmarkId}
          onFocusLandmark={handleFocusLandmark}
        />

        {/* Section 04: D3 Architectural History Timeline */}
        <ChronicleTimeline onFocusLandmark={handleFocusLandmark} />
      </main>

      {/* Quiet Editorial Monograph Footer */}
      <footer className="border-t border-stone-300/70 bg-[#F5F1E8] mt-8">
        <div className="max-w-[1320px] mx-auto px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-stone-600">
          <div>
            <span className="font-serif text-base font-medium text-stone-900">
              Mönchengladbach — Topographischer Kunst-Atlas
            </span>
            <p className="mt-1 text-stone-500">
              Kartographische Relief- und Architektursynthese mit D3.js · Kamerabezug ETRS89 / UTM 32N (321.293 E, 5.675.118 N)
            </p>
          </div>

          <div className="flex items-center gap-6 shrink-0">
            <a
              href={DZ_NRW_SOURCE_URL}
              target="_blank"
              rel="noreferrer"
              className="hover:text-stone-950 hover:underline underline-offset-4 whitespace-nowrap"
            >
              Digitaler Zwilling NRW
            </a>
            <a
              href="#panorama"
              className="hover:text-stone-950 hover:underline underline-offset-4 whitespace-nowrap"
            >
              Nach oben
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
