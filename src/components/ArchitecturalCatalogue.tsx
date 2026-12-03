import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { LANDMARKS, type Landmark } from '../data/moenchengladbach';
import { GeobasisPlate } from './GeobasisPlate';

interface ArchitecturalCatalogueProps {
  selectedLandmarkId: string;
  onFocusLandmark: (lm: Landmark) => void;
}

export const ArchitecturalCatalogue: React.FC<ArchitecturalCatalogueProps> = ({
  selectedLandmarkId,
  onFocusLandmark,
}) => {
  const featured = LANDMARKS.filter((l) => Boolean(l.featuredPlate));
  const leadWork = featured[0];
  const secondaryWorks = featured.slice(1);
  const archiveEntries = LANDMARKS.filter((l) => !l.featuredPlate);

  return (
    <section id="wahrzeichen" className="py-16 border-t border-stone-300/70">
      <div className="mb-10 max-w-2xl">
        <p className="text-xs uppercase tracking-widest text-stone-500 font-medium">
          03. Amtliche Bildtafeln · Geobasis NRW
        </p>
        <h2 className="mt-2 text-3xl lg:text-4xl font-serif font-medium text-stone-900">
          Vier Blicke auf eine unterschätzte Baukultur
        </h2>
        <p className="mt-3 text-[15px] leading-relaxed text-stone-700">
          Alle Bildtafeln speisen sich unmittelbar aus den offenen Diensten von Geobasis NRW –
          umschaltbar zwischen amtlichem Orthophoto (DOP), hochauflösender DGM1-Geländeschummerung
          und Topographischer Karte.
        </p>
      </div>

      {/* Tier 1: Lead Monograph Feature */}
      {leadWork && (
        <article className="grid grid-cols-1 lg:grid-cols-12 gap-8 pb-12 border-b border-stone-300/70 items-stretch">
          <figure className="lg:col-span-7 flex flex-col">
            <GeobasisPlate
              easting={leadWork.easting}
              northing={leadWork.northing}
              halfWidthM={leadWork.viewRadiusM}
              title={leadWork.name}
              aspectClassName="aspect-[16/9]"
              initialKind="dop"
            />
            <figcaption className="mt-2.5 text-xs font-serif italic text-stone-500">
              {leadWork.figureNumber} — {leadWork.imageCaption}
            </figcaption>
          </figure>

          <div className="lg:col-span-5 flex flex-col justify-between">
            <div>
              <div className="text-xs text-stone-500 flex flex-wrap items-center gap-2">
                <span>{leadWork.quarter}</span>
                <span aria-hidden="true">·</span>
                <span>{leadWork.categoryLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{leadWork.year}</span>
              </div>

              <h3 className="mt-3 text-3xl font-serif font-medium text-stone-900 leading-tight">
                {leadWork.name}
              </h3>
              <p className="mt-1.5 text-base font-serif italic text-stone-600">
                {leadWork.subtitle}
              </p>

              <p className="mt-5 text-[15px] leading-relaxed text-stone-700 first-letter:text-5xl first-letter:font-serif first-letter:font-medium first-letter:float-left first-letter:mr-3 first-letter:mt-0.5 first-letter:leading-none first-letter:text-stone-900">
                {leadWork.essay}
              </p>
            </div>

            <div className="mt-6 pt-4 border-t border-stone-200 flex items-center justify-between gap-4">
              <span className="text-xs font-mono tabular-nums text-stone-500">
                {leadWork.architect} · {leadWork.elevationM} m ü. NHN
              </span>
              <button
                type="button"
                onClick={() => onFocusLandmark(leadWork)}
                className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedLandmarkId === leadWork.id
                    ? 'bg-[#9A3412] text-[#FBF9F5]'
                    : 'bg-stone-900 text-[#FBF9F5] hover:bg-stone-800'
                }`}
              >
                Im 3D-Atlas anfliegen
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </article>
      )}

      {/* Tier 2: Secondary Curated Exhibition Plates */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 py-12 border-b border-stone-300/70">
        {secondaryWorks.map((work) => {
          const isActive = selectedLandmarkId === work.id;
          return (
            <article key={work.id} className="flex flex-col justify-between">
              <div>
                <figure>
                  <GeobasisPlate
                    easting={work.easting}
                    northing={work.northing}
                    halfWidthM={work.viewRadiusM}
                    title={work.name}
                    aspectClassName="aspect-[4/3]"
                    initialKind="dop"
                  />
                  <figcaption className="mt-2 text-xs font-serif italic text-stone-500">
                    {work.figureNumber} — {work.imageCaption}
                  </figcaption>
                </figure>

                <div className="mt-4 text-xs text-stone-500 flex items-center gap-2">
                  <span>{work.quarter}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{work.year}</span>
                </div>

                <h3 className="mt-1.5 text-2xl font-serif font-medium text-stone-900">
                  {work.name}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-stone-700">{work.summary}</p>
              </div>

              <div className="mt-5 pt-3 border-t border-stone-200 flex items-center justify-between gap-2">
                <span className="text-xs font-mono tabular-nums text-stone-500">
                  {work.elevationM} m ü. NHN
                </span>
                <button
                  type="button"
                  onClick={() => onFocusLandmark(work)}
                  className={`inline-flex items-center gap-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive ? 'text-[#9A3412]' : 'text-stone-900 hover:text-[#9A3412]'
                  }`}
                >
                  Auf Karte zeigen
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Tier 3: Archival Text-Led Register of Further Landmarks */}
      <div className="pt-10">
        <div className="flex items-baseline justify-between gap-4 mb-5">
          <h3 className="text-xs uppercase tracking-widest text-stone-500 font-sans font-medium">
            Weiteres Werkverzeichnis im Stadtgebiet
          </h3>
          <span className="text-xs font-mono tabular-nums text-stone-500">
            {archiveEntries.length} Einträge
          </span>
        </div>

        <div className="divide-y divide-stone-200 border-t border-b border-stone-300/70">
          {archiveEntries.map((entry) => {
            const isActive = selectedLandmarkId === entry.id;
            return (
              <div
                key={entry.id}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="max-w-2xl">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <h4 className="text-xl font-serif font-medium text-stone-900">
                      {entry.name}
                    </h4>
                    <span className="text-xs text-stone-500">
                      {entry.quarter} · {entry.categoryLabel}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-stone-600">{entry.summary}</p>
                </div>

                <div className="flex items-center gap-6 shrink-0">
                  <span className="text-xs font-mono tabular-nums text-stone-500">
                    {entry.year} · {entry.elevationM} m
                  </span>
                  <button
                    type="button"
                    onClick={() => onFocusLandmark(entry)}
                    className={`inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'text-[#9A3412] underline underline-offset-4'
                        : 'text-stone-800 hover:text-[#9A3412]'
                    }`}
                  >
                    Anfliegen
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
