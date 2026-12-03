import React, { useMemo, useState } from 'react';
import * as d3 from 'd3';
import { ArrowUpRight } from 'lucide-react';
import { LANDMARKS, TIMELINE_EPOCHS, type Landmark } from '../data/moenchengladbach';

interface ChronicleTimelineProps {
  onFocusLandmark: (lm: Landmark) => void;
}

const TIMELINE_W = 1040;
const TIMELINE_H = 140;
const PAD_X = 64;

export const ChronicleTimeline: React.FC<ChronicleTimelineProps> = ({ onFocusLandmark }) => {
  const [activeEpochId, setActiveEpochId] = useState<string>(TIMELINE_EPOCHS[3].id); // Default to Avantgarde / Hollein 1982

  const timelineLayout = useMemo(() => {
    const xScale = d3
      .scaleLinear()
      .domain([950, 2035])
      .range([PAD_X, TIMELINE_W - PAD_X]);

    const ticks = [1000, 1250, 1500, 1750, 1900, 2000];
    const items = TIMELINE_EPOCHS.map((epoch, index) => {
      const xStart = xScale(epoch.yearStart);
      const xEnd = xScale(epoch.yearEnd);
      const xMid = (xStart + xEnd) / 2;
      return {
        epoch,
        index,
        xStart,
        xEnd: Math.max(xEnd, xStart + 18),
        xMid,
      };
    });

    return { xScale, ticks, items };
  }, []);

  const activeEpoch =
    TIMELINE_EPOCHS.find((e) => e.id === activeEpochId) ?? TIMELINE_EPOCHS[0];
  const linkedLandmark = LANDMARKS.find((l) => l.id === activeEpoch.keyPlaceId);

  return (
    <section id="chronik" className="py-16 border-t border-stone-300/70">
      <div className="mb-8 max-w-2xl">
        <p className="text-xs uppercase tracking-widest text-stone-500 font-medium">
          04. Stadtbau-Chronik
        </p>
        <h2 className="mt-2 text-3xl lg:text-4xl font-serif font-medium text-stone-900">
          Vom Benediktinerkloster zur Kunst- und Gartenstadt
        </h2>
        <p className="mt-3 text-[15px] leading-relaxed text-stone-700">
          Über tausend Jahre Baugeschichte schichten sich entlang der Achse vom Vitusberg hinab in
          das Nierstal. Wählen Sie eine Epoche im Zeitstrahl, um ihre bauliche Spur zu betrachten.
        </p>
      </div>

      {/* D3 Linear Chronicle Axis */}
      <div className="bg-[#F7F4EE] border border-stone-300/80 rounded-lg p-6">
        <div className="overflow-x-auto">
          <svg
            viewBox={`0 0 ${TIMELINE_W} ${TIMELINE_H}`}
            className="w-full min-w-[680px] h-auto block"
            role="img"
            aria-label="D3.js Zeitstrahl der Stadtbaugeschichte von Mönchengladbach von 974 bis heute"
          >
            {/* Base Timeline Spine */}
            <line
              x1={PAD_X}
              x2={TIMELINE_W - PAD_X}
              y1={74}
              y2={74}
              stroke="rgba(28, 25, 23, 0.25)"
              strokeWidth={1.2}
            />

            {/* Century Reference Ticks */}
            {timelineLayout.ticks.map((year) => {
              const x = timelineLayout.xScale(year);
              return (
                <g key={year}>
                  <line x1={x} x2={x} y1={68} y2={80} stroke="rgba(28, 25, 23, 0.3)" strokeWidth={1} />
                  <text
                    x={x}
                    y={98}
                    textAnchor="middle"
                    className="font-mono text-[10px] fill-stone-500 tabular-nums"
                  >
                    {year}
                  </text>
                </g>
              );
            })}

            {/* Interactive Epoch Spans */}
            {timelineLayout.items.map(({ epoch, index, xStart, xEnd, xMid }) => {
              const isSelected = epoch.id === activeEpochId;
              const yLabel = index % 2 === 0 ? 34 : 52;
              return (
                <g
                  key={epoch.id}
                  onClick={() => setActiveEpochId(epoch.id)}
                  className="cursor-pointer group"
                >
                  <rect
                    x={xStart}
                    y={67}
                    width={xEnd - xStart}
                    height={14}
                    rx={3}
                    fill={epoch.color}
                    fillOpacity={isSelected ? 0.88 : 0.24}
                    stroke={epoch.color}
                    strokeWidth={isSelected ? 1.5 : 0.8}
                  />
                  <line
                    x1={xMid}
                    x2={xMid}
                    y1={67}
                    y2={yLabel + 6}
                    stroke={isSelected ? epoch.color : 'rgba(28, 25, 23, 0.22)'}
                    strokeWidth={isSelected ? 1.2 : 0.8}
                  />
                  <text
                    x={xMid}
                    y={yLabel}
                    textAnchor="middle"
                    className={`font-sans text-[11px] ${
                      isSelected
                        ? 'fill-stone-950 font-semibold'
                        : 'fill-stone-600 group-hover:fill-stone-900 font-medium'
                    }`}
                  >
                    {epoch.spanLabel}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Epoch Selector Tabs + Curatorial Essay */}
        <div className="mt-4 pt-6 border-t border-stone-200 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-4 flex flex-col divide-y divide-stone-200 border-t border-b border-stone-200">
            {TIMELINE_EPOCHS.map((epoch, idx) => {
              const active = epoch.id === activeEpochId;
              return (
                <button
                  key={epoch.id}
                  type="button"
                  onClick={() => setActiveEpochId(epoch.id)}
                  className={`py-3 px-3 text-left flex items-baseline justify-between gap-3 transition-colors cursor-pointer ${
                    active ? 'bg-[#FBF9F5] text-stone-950' : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <span className="text-sm font-medium">
                    0{idx + 1}. {epoch.title}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-stone-500 shrink-0">
                    {epoch.spanLabel}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-8 flex flex-col justify-between">
            <div>
              <div className="text-xs text-stone-500 flex flex-wrap items-center gap-2">
                <span className="font-mono tabular-nums">{activeEpoch.spanLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{activeEpoch.subtitle}</span>
              </div>

              <h3 className="mt-2 text-2xl lg:text-3xl font-serif font-medium text-stone-900">
                {activeEpoch.title}
              </h3>

              <p className="mt-4 text-[15px] leading-relaxed text-stone-700 max-w-2xl">
                {activeEpoch.narrative}
              </p>

              <p className="mt-4 text-xs text-stone-600">
                <span className="font-medium text-stone-800">Leitmotiv der Baukunst:</span>{' '}
                {activeEpoch.architecturalNote}
              </p>
            </div>

            {linkedLandmark && (
              <div className="mt-6 pt-4 border-t border-stone-200 flex items-center justify-between gap-4">
                <span className="text-xs text-stone-500">
                  Schlüsselort dieser Epoche: <strong className="text-stone-800 font-medium">{linkedLandmark.name}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => onFocusLandmark(linkedLandmark)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-stone-900 text-[#FBF9F5] rounded hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Ort im 3D-Atlas zeigen
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
