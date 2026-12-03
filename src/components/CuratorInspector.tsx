import React from 'react';
import { ArrowUpRight, MapPin, X } from 'lucide-react';
import { DISTRICTS, LANDMARKS, type District, type Landmark } from '../data/moenchengladbach';
import type { Lod2Cluster } from '../services/nrwGeodataService';
import { GeobasisPlate } from './GeobasisPlate';

interface CuratorInspectorProps {
  selectedLandmarkId: string;
  selectedDistrictId: string | null;
  lod2Cluster: Lod2Cluster | null;
  lod2Loading: boolean;
  onSelectLandmark: (id: string) => void;
  onSelectDistrict: (id: string | null) => void;
  onFlyToLandmark: (lm: Landmark) => void;
  onClose?: () => void;
}

export const CuratorInspector: React.FC<CuratorInspectorProps> = ({
  selectedLandmarkId,
  selectedDistrictId,
  lod2Cluster,
  lod2Loading,
  onSelectLandmark,
  onSelectDistrict,
  onFlyToLandmark,
  onClose,
}) => {
  const landmark = LANDMARKS.find((l) => l.id === selectedLandmarkId) ?? LANDMARKS[0];
  const district: District | undefined = selectedDistrictId
    ? DISTRICTS.find((d) => d.id === selectedDistrictId)
    : undefined;

  if (district) {
    const districtLandmarks = LANDMARKS.filter((l) => l.districtId === district.id);
    return (
      <aside className="flex flex-col justify-between bg-[#F7F4EE]/95 backdrop-blur-md border border-stone-300/90 rounded-lg p-5 h-full overflow-y-auto shadow-lg">
        <div>
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-stone-300/70">
            <span className="text-xs uppercase tracking-widest text-stone-500 font-medium">
              Stadtbezirk-Dossier
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onSelectDistrict(null)}
                className="text-xs font-medium text-[#9A3412] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Zur Bauwerksansicht
              </button>
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Dossier schließen"
                  className="p-1 text-stone-500 hover:text-stone-900 rounded hover:bg-stone-200/70 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <h2 className="mt-4 text-2xl sm:text-3xl font-serif font-medium text-stone-900 leading-tight">
            {district.name}
          </h2>
          <p className="mt-1.5 text-sm text-stone-600 font-medium">{district.character}</p>

          <p className="mt-3 text-sm leading-relaxed text-stone-700">{district.description}</p>

          <dl className="mt-6 border-t border-stone-300/70 divide-y divide-stone-200 text-sm">
            <div className="py-2.5 flex items-baseline justify-between gap-4">
              <dt className="text-stone-500">Fläche</dt>
              <dd className="font-mono tabular-nums text-stone-900">{district.areaKm2.toFixed(1)} km²</dd>
            </div>
            <div className="py-2.5 flex items-baseline justify-between gap-4">
              <dt className="text-stone-500">Einwohner (ca.)</dt>
              <dd className="font-mono tabular-nums text-stone-900">
                {district.population.toLocaleString('de-DE')}
              </dd>
            </div>
            <div className="py-2.5 flex items-baseline justify-between gap-4">
              <dt className="text-stone-500">Grün- & Freiflächen</dt>
              <dd className="font-mono tabular-nums text-stone-900">{district.greenSharePct} %</dd>
            </div>
            <div className="py-2.5 flex items-baseline justify-between gap-4">
              <dt className="text-stone-500">Höchste Erhebung</dt>
              <dd className="font-mono tabular-nums text-stone-900">{district.highestPointM} m ü. NHN</dd>
            </div>
          </dl>

          <div className="mt-5">
            <h3 className="text-xs uppercase tracking-widest text-stone-500 font-sans font-medium">
              Zugehörige Ortsteile
            </h3>
            <p className="mt-2 text-sm text-stone-700 leading-relaxed">
              {district.quarters.join(' · ')}
            </p>
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-stone-300/70">
          <span className="text-xs uppercase tracking-widest text-stone-500 font-medium block mb-2.5">
            Bauwerke & Orte im Bezirk
          </span>
          <div className="flex flex-col gap-1.5">
            {districtLandmarks.map((lm) => (
              <button
                key={lm.id}
                type="button"
                onClick={() => {
                  onSelectDistrict(null);
                  onSelectLandmark(lm.id);
                  onFlyToLandmark(lm);
                }}
                className="flex items-center justify-between gap-3 py-1.5 px-2.5 -mx-2.5 rounded hover:bg-stone-200/60 text-left transition-colors cursor-pointer"
              >
                <span className="text-sm font-medium text-stone-900">{lm.name}</span>
                <span className="text-xs font-mono tabular-nums text-stone-500 shrink-0">
                  {lm.elevationM} m · {lm.year}
                </span>
              </button>
            ))}
          </div>
        </div>
      </aside>
    );
  }

  const parentDistrict = DISTRICTS.find((d) => d.id === landmark.districtId);

  return (
    <aside className="flex flex-col justify-between bg-[#F7F4EE]/95 backdrop-blur-md border border-stone-300/90 rounded-lg p-5 h-full overflow-y-auto shadow-lg">
      <div>
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-stone-300/70 text-xs text-stone-500">
          <span className="truncate">
            {landmark.quarter} · {landmark.categoryLabel}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <span className="font-mono tabular-nums">{landmark.year}</span>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Dossier schließen"
                className="p-1 text-stone-500 hover:text-stone-900 rounded hover:bg-stone-200/70 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <h2 className="mt-3.5 text-2xl sm:text-3xl font-serif font-medium text-stone-900 leading-tight">
          {landmark.name}
        </h2>
        <p className="mt-1 text-sm text-stone-600 italic font-serif text-[15px]">
          {landmark.subtitle}
        </p>

        <figure className="mt-3.5">
          <GeobasisPlate
            easting={landmark.easting}
            northing={landmark.northing}
            halfWidthM={landmark.viewRadiusM}
            title={landmark.name}
            aspectClassName="aspect-[16/10]"
          />
          {landmark.imageCaption && (
            <figcaption className="mt-1.5 text-xs font-serif italic text-stone-500">
              {landmark.figureNumber} — {landmark.imageCaption}
            </figcaption>
          )}
        </figure>

        <p className="mt-3.5 text-sm leading-relaxed text-stone-700">{landmark.essay}</p>

        {/* Accession & Live Geobasis NRW LoD2 Metadata Grid */}
        <dl className="mt-5 border-t border-stone-300/70 divide-y divide-stone-200 text-xs">
          <div className="py-2 flex items-baseline justify-between gap-4">
            <dt className="text-stone-500">Entwurf / Bauherr</dt>
            <dd className="text-stone-900 font-medium text-right">{landmark.architect}</dd>
          </div>
          <div className="py-2 flex items-baseline justify-between gap-4">
            <dt className="text-stone-500">Höhenlage</dt>
            <dd className="font-mono tabular-nums text-stone-900">{landmark.elevationM} m ü. NHN</dd>
          </div>
          <div className="py-2 flex items-baseline justify-between gap-4">
            <dt className="text-stone-500">UTM 32N (EPSG:25832)</dt>
            <dd className="font-mono tabular-nums text-stone-900">
              {landmark.easting.toLocaleString('de-DE')} E · {landmark.northing.toLocaleString('de-DE')} N
            </dd>
          </div>
          <div className="py-2 flex items-baseline justify-between gap-4">
            <dt className="text-stone-500">DZ NRW 3D-Gebäude (LoD2)</dt>
            <dd className="font-mono tabular-nums text-stone-900 text-right">
              {lod2Loading
                ? 'Lade LoD2-Daten…'
                : lod2Cluster && lod2Cluster.count > 0
                  ? `${lod2Cluster.count} Objekte · max. ${lod2Cluster.maxHeightM.toFixed(1)} m · ${lod2Cluster.dominantRoofType}`
                  : 'Freifläche / Parkraum'}
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-5 pt-4 border-t border-stone-300/70 flex items-center justify-between gap-3">
        {parentDistrict && (
          <button
            type="button"
            onClick={() => onSelectDistrict(parentDistrict.id)}
            className="text-xs font-medium text-stone-600 hover:text-stone-950 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Bezirk {parentDistrict.shortLabel} ansehen
          </button>
        )}
        <button
          type="button"
          onClick={() => onFlyToLandmark(landmark)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-stone-900 text-[#FBF9F5] rounded hover:bg-stone-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <MapPin className="w-3.5 h-3.5" />
          Im 3D-Atlas zentrieren
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </aside>
  );
};
