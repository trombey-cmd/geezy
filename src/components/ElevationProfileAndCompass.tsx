import React, { useMemo, useState } from 'react';
import * as d3 from 'd3';
import {
  DISTRICTS,
  getElevationAt,
  LANDMARKS,
  type District,
  type Landmark,
} from '../data/moenchengladbach';

interface ElevationProfileAndCompassProps {
  selectedDistrictId: string | null;
  onSelectDistrict: (id: string | null) => void;
  onFocusLandmark: (lm: Landmark) => void;
  onFocusDistrict: (dist: District) => void;
}

const PROFILE_W = 680;
const PROFILE_H = 300;
const MARGIN = { top: 38, right: 24, bottom: 44, left: 46 };

const COMPASS_SIZE = 340;

const PROFILE_PINS = [
  { id: 'hardter-wald', easting: 313994, label: 'Hardter Wald', elev: 63 },
  { id: 'borussia-park', easting: 317238, label: 'Nordpark', elev: 56 },
  { id: 'muenster-st-vitus', easting: 320582, label: 'Abteiberg', elev: 72 },
  { id: 'bunter-garten', easting: 320864, label: 'Bunter Garten', elev: 54 },
  { id: 'volksgarten', easting: 322932, label: 'Volksgarten', elev: 44 },
  { id: 'schloss-rheydt', easting: 323949, label: 'Niersaue / Schloss', elev: 41 },
];

export const ElevationProfileAndCompass: React.FC<ElevationProfileAndCompassProps> = ({
  selectedDistrictId,
  onSelectDistrict,
  onFocusLandmark,
  onFocusDistrict,
}) => {
  const [hoverSample, setHoverSample] = useState<{
    easting: number;
    elev: number;
    x: number;
    y: number;
  } | null>(null);

  // Build D3 West-East Elevation Profile
  const profile = useMemo(() => {
    const startE = 313200;
    const endE = 325400;
    const steps = 96;
    const samples: Array<{ easting: number; elev: number }> = [];

    for (let i = 0; i <= steps; i++) {
      const e = startE + (i / steps) * (endE - startE);
      // Follow the characteristic transect from Hardt -> Abteiberg -> Niersaue
      const transectN = 5674450 - Math.max(0, (e - 321200) * 0.45);
      samples.push({
        easting: e,
        elev: getElevationAt(e, transectN),
      });
    }

    const xScale = d3
      .scaleLinear()
      .domain([startE, endE])
      .range([MARGIN.left, PROFILE_W - MARGIN.right]);

    const yScale = d3
      .scaleLinear()
      .domain([34, 78])
      .range([PROFILE_H - MARGIN.bottom, MARGIN.top]);

    const areaGen = d3
      .area<{ easting: number; elev: number }>()
      .x((d) => xScale(d.easting))
      .y0(yScale(34))
      .y1((d) => yScale(d.elev))
      .curve(d3.curveMonotoneX);

    const lineGen = d3
      .line<{ easting: number; elev: number }>()
      .x((d) => xScale(d.easting))
      .y((d) => yScale(d.elev))
      .curve(d3.curveMonotoneX);

    const strataGen = d3
      .area<{ easting: number; elev: number }>()
      .x((d) => xScale(d.easting))
      .y0(yScale(34))
      .y1((d) => yScale(34 + (d.elev - 34) * 0.48))
      .curve(d3.curveMonotoneX);

    return {
      samples,
      xScale,
      yScale,
      areaPath: areaGen(samples) || '',
      strataPath: strataGen(samples) || '',
      linePath: lineGen(samples) || '',
      startE,
      endE,
    };
  }, []);

  // Build D3 Radial Compass Rose for the 4 Stadtbezirke
  const compassSectors = useMemo(() => {
    const cx = COMPASS_SIZE / 2;
    const cy = COMPASS_SIZE / 2;
    const maxOuterR = 128;
    const innerHubR = 32;

    const areaScale = d3
      .scaleSqrt()
      .domain([0, 60])
      .range([innerHubR + 18, maxOuterR]);

    // Cardinal angles: Nord (top), Ost (right), Süd (bottom), West (left)
    const angleConfig: Record<District['id'], { start: number; end: number; labelAngle: number }> = {
      nord: { start: -Math.PI / 4 + 0.05, end: Math.PI / 4 - 0.05, labelAngle: 0 },
      ost: { start: Math.PI / 4 + 0.05, end: (3 * Math.PI) / 4 - 0.05, labelAngle: Math.PI / 2 },
      sued: { start: (3 * Math.PI) / 4 + 0.05, end: (5 * Math.PI) / 4 - 0.05, labelAngle: Math.PI },
      west: { start: (5 * Math.PI) / 4 + 0.05, end: (7 * Math.PI) / 4 - 0.05, labelAngle: (3 * Math.PI) / 2 },
    };

    const arcGen = d3.arc<{ innerRadius: number; outerRadius: number; startAngle: number; endAngle: number }>();

    return DISTRICTS.map((dist) => {
      const cfg = angleConfig[dist.id];
      const outerR = areaScale(dist.areaKm2);
      const greenR = innerHubR + ((outerR - innerHubR) * dist.greenSharePct) / 100;

      const fullPath =
        arcGen({
          innerRadius: innerHubR,
          outerRadius: outerR,
          startAngle: cfg.start,
          endAngle: cfg.end,
        }) || '';

      const greenPath =
        arcGen({
          innerRadius: innerHubR,
          outerRadius: greenR,
          startAngle: cfg.start,
          endAngle: cfg.end,
        }) || '';

      const labelR = outerR + 18;
      const lx = cx + Math.sin(cfg.labelAngle) * labelR;
      const ly = cy - Math.cos(cfg.labelAngle) * labelR;

      const metricR = (innerHubR + outerR) * 0.56;
      const mx = cx + Math.sin(cfg.labelAngle) * metricR;
      const my = cy - Math.cos(cfg.labelAngle) * metricR;

      return {
        dist,
        fullPath,
        greenPath,
        lx,
        ly,
        mx,
        my,
      };
    });
  }, []);

  const handleProfilePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const svgX = ((e.clientX - rect.left) / rect.width) * PROFILE_W;
    const clampedX = Math.max(MARGIN.left, Math.min(PROFILE_W - MARGIN.right, svgX));
    const easting = profile.xScale.invert(clampedX);
    const transectN = 5674450 - Math.max(0, (easting - 321200) * 0.45);
    const elev = getElevationAt(easting, transectN);
    setHoverSample({
      easting,
      elev,
      x: profile.xScale(easting),
      y: profile.yScale(elev),
    });
  };

  return (
    <section id="topographie" className="py-16 border-t border-stone-300/70">
      <div className="mb-8 max-w-2xl">
        <p className="text-xs uppercase tracking-widest text-stone-500 font-medium">
          02. Geologie & Raumstruktur
        </p>
        <h2 className="mt-2 text-3xl lg:text-4xl font-serif font-medium text-stone-900">
          Die Stadt auf dem eiszeitlichen Rücken
        </h2>
        <p className="mt-3 text-[15px] leading-relaxed text-stone-700">
          Mönchengladbach verdankt seine dramatische Silhouette der saalezeitlichen Stauchmoräne: Vom
          Hardter Wald steigt das Relief zum 72 Meter hohen Vitusberg an und fällt östlich steil in
          die Auenlandschaft der Niers ab.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left: D3 West-East Geological Profile (7 cols) */}
        <div className="lg:col-span-7 bg-[#F7F4EE] border border-stone-300/80 rounded-lg p-6 flex flex-col justify-between">
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-stone-200">
            <div>
              <h3 className="text-xl font-serif font-medium text-stone-900">
                West–Ost-Geländeschnitt (11,6 km)
              </h3>
              <p className="text-xs text-stone-500 mt-0.5">
                Schwalm-Nette-Terrasse · Vitusberg · Niersniederung
              </p>
            </div>
            <div className="font-mono text-xs tabular-nums text-stone-700">
              {hoverSample
                ? `${Math.round(hoverSample.easting).toLocaleString('de-DE')} E · ${hoverSample.elev.toFixed(1)} m ü. NHN`
                : 'Profil überfahren für Höhenwerte'}
            </div>
          </div>

          <div className="mt-4">
            <svg
              viewBox={`0 0 ${PROFILE_W} ${PROFILE_H}`}
              className="w-full h-auto block cursor-crosshair"
              onPointerMove={handleProfilePointerMove}
              onPointerLeave={() => setHoverSample(null)}
              role="img"
              aria-label="D3.js Höhenprofil von West nach Ost über den Abteiberg in die Niersaue"
            >
              <defs>
                <linearGradient id="mg-relief-grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#9A3412" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#D6C8B4" stopOpacity="0.12" />
                </linearGradient>
              </defs>

              {/* Horizontal elevation grid lines */}
              {[40, 50, 60, 70].map((m) => {
                const y = profile.yScale(m);
                return (
                  <g key={m}>
                    <line
                      x1={MARGIN.left}
                      x2={PROFILE_W - MARGIN.right}
                      y1={y}
                      y2={y}
                      stroke="rgba(28, 25, 23, 0.09)"
                      strokeDasharray="2 3"
                    />
                    <text
                      x={MARGIN.left - 8}
                      y={y + 3}
                      textAnchor="end"
                      className="font-mono text-[10px] fill-stone-500 tabular-nums"
                    >
                      {m} m
                    </text>
                  </g>
                );
              })}

              {/* Geological Lower Stratum + Main Elevation Area */}
              <path d={profile.areaPath} fill="url(#mg-relief-grad)" />
              <path d={profile.strataPath} fill="rgba(120, 113, 108, 0.12)" />
              <path d={profile.linePath} fill="none" stroke="#9A3412" strokeWidth={2} />

              {/* Landmark Vertical Pins */}
              {PROFILE_PINS.map((pin, idx) => {
                const px = profile.xScale(pin.easting);
                const py = profile.yScale(pin.elev);
                const lm = LANDMARKS.find((l) => l.id === pin.id);
                const labelTop = idx % 2 === 0 ? MARGIN.top - 16 : MARGIN.top - 4;
                return (
                  <g
                    key={pin.id}
                    onClick={() => lm && onFocusLandmark(lm)}
                    className="cursor-pointer group"
                  >
                    <line
                      x1={px}
                      y1={py}
                      x2={px}
                      y2={labelTop + 4}
                      stroke="rgba(28, 25, 23, 0.28)"
                      strokeWidth={0.9}
                    />
                    <circle
                      cx={px}
                      cy={py}
                      r={3.5}
                      fill="#FBF9F5"
                      stroke="#9A3412"
                      strokeWidth={1.6}
                    />
                    <text
                      x={px}
                      y={labelTop}
                      textAnchor="middle"
                      className="font-sans text-[10px] fill-stone-800 group-hover:fill-[#9A3412] font-medium"
                    >
                      {pin.label}
                    </text>
                  </g>
                );
              })}

              {/* Interactive Crosshair */}
              {hoverSample && (
                <g className="pointer-events-none">
                  <line
                    x1={hoverSample.x}
                    x2={hoverSample.x}
                    y1={MARGIN.top}
                    y2={PROFILE_H - MARGIN.bottom}
                    stroke="#1C1917"
                    strokeOpacity={0.35}
                    strokeDasharray="3 2"
                  />
                  <circle cx={hoverSample.x} cy={hoverSample.y} r={4.5} fill="#1C1917" />
                </g>
              )}

              {/* Axis Labels */}
              <text
                x={MARGIN.left}
                y={PROFILE_H - 12}
                textAnchor="start"
                className="font-sans text-[11px] fill-stone-500"
              >
                West (Hardt / Schwalm-Nette-Platte)
              </text>
              <text
                x={PROFILE_W - MARGIN.right}
                y={PROFILE_H - 12}
                textAnchor="end"
                className="font-sans text-[11px] fill-stone-500"
              >
                Ost (Niersniederung)
              </text>
            </svg>
          </div>
        </div>

        {/* Right: D3 Radial District Compass Rose (5 cols) */}
        <div className="lg:col-span-5 bg-[#F7F4EE] border border-stone-300/80 rounded-lg p-6 flex flex-col justify-between">
          <div className="pb-4 border-b border-stone-200">
            <h3 className="text-xl font-serif font-medium text-stone-900">
              Kompass der vier Stadtbezirke
            </h3>
            <p className="text-xs text-stone-500 mt-0.5">
              Äußerer Radius: Fläche (km²) · Grüner Bogen: Grünflächenanteil (%)
            </p>
          </div>

          <div className="my-2 flex justify-center">
            <svg
              viewBox={`0 0 ${COMPASS_SIZE} ${COMPASS_SIZE}`}
              className="w-full max-w-[310px] h-auto block"
              role="img"
              aria-label="Radialdiagramm der vier Stadtbezirke von Mönchengladbach"
            >
              <g transform={`translate(${COMPASS_SIZE / 2}, ${COMPASS_SIZE / 2})`}>
                {/* Concentric reference rings */}
                {[52, 88, 124].map((r) => (
                  <circle
                    key={r}
                    cx={0}
                    cy={0}
                    r={r}
                    fill="none"
                    stroke="rgba(28, 25, 23, 0.08)"
                    strokeDasharray="2 3"
                  />
                ))}

                {compassSectors.map(({ dist, fullPath, greenPath }) => {
                  const isActive = selectedDistrictId === dist.id;
                  return (
                    <g
                      key={dist.id}
                      onClick={() => {
                        onSelectDistrict(isActive ? null : dist.id);
                        if (!isActive) onFocusDistrict(dist);
                      }}
                      className="cursor-pointer"
                    >
                      <path
                        d={fullPath}
                        fill={isActive ? 'rgba(154, 52, 18, 0.16)' : 'rgba(214, 200, 180, 0.35)'}
                        stroke={isActive ? '#9A3412' : 'rgba(28, 25, 23, 0.28)'}
                        strokeWidth={isActive ? 1.5 : 0.9}
                      />
                      <path
                        d={greenPath}
                        fill="rgba(20, 83, 45, 0.24)"
                        stroke="rgba(20, 83, 45, 0.55)"
                        strokeWidth={0.8}
                      />
                    </g>
                  );
                })}

                {/* Center Abteiberg Hub */}
                <circle cx={0} cy={0} r={28} fill="#FBF9F5" stroke="rgba(28, 25, 23, 0.3)" strokeWidth={1} />
                <text x={0} y={-2} textAnchor="middle" className="font-serif text-[11px] font-semibold fill-stone-900">
                  MG
                </text>
                <text x={0} y={10} textAnchor="middle" className="font-mono text-[8px] fill-stone-500 tabular-nums">
                  170,5 km²
                </text>
              </g>

              {/* Labels outside sectors */}
              {compassSectors.map(({ dist, lx, ly, mx, my }) => {
                const isActive = selectedDistrictId === dist.id;
                return (
                  <g
                    key={`lbl-${dist.id}`}
                    onClick={() => {
                      onSelectDistrict(isActive ? null : dist.id);
                      if (!isActive) onFocusDistrict(dist);
                    }}
                    className="cursor-pointer"
                  >
                    <text
                      x={lx}
                      y={ly}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      className={`font-serif text-[15px] ${
                        isActive ? 'fill-[#9A3412] font-semibold' : 'fill-stone-900 font-medium'
                      }`}
                    >
                      {dist.shortLabel}
                    </text>
                    <text
                      x={mx}
                      y={my}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      className="font-mono text-[9.5px] fill-stone-700 tabular-nums pointer-events-none"
                    >
                      {dist.areaKm2} km²
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="pt-3 border-t border-stone-200 flex items-center justify-between text-xs text-stone-600">
            <span>Bezirk anklicken für Dossier & Kartenfokus</span>
            <span className="font-mono tabular-nums text-stone-800">4 Bezirke · 44 Stadtteile</span>
          </div>
        </div>
      </div>
    </section>
  );
};
