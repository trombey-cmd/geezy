import React, { useEffect, useState } from 'react';
import { getGeobasisWmsUrl, type GeobasisPlateKind } from '../data/moenchengladbach';

interface GeobasisPlateProps {
  easting: number;
  northing: number;
  halfWidthM: number;
  title: string;
  aspectClassName?: string;
  initialKind?: GeobasisPlateKind;
  showModeSwitch?: boolean;
}

export const GeobasisPlate: React.FC<GeobasisPlateProps> = ({
  easting,
  northing,
  halfWidthM,
  title,
  aspectClassName = 'aspect-[16/10]',
  initialKind = 'dop',
  showModeSwitch = true,
}) => {
  const [kind, setKind] = useState<GeobasisPlateKind>(initialKind);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  const src = getGeobasisWmsUrl(easting, northing, halfWidthM, kind, 880, 550);

  useEffect(() => {
    setLoaded(false);
    setFailed(false);
  }, [src]);

  return (
    <div>
      {showModeSwitch && (
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-0.5 p-0.5 bg-stone-200/70 rounded">
            {(
              [
                { id: 'dop', label: 'Luftbild (DOP)' },
                { id: 'dgm', label: 'DGM1-Relief' },
                { id: 'dtk', label: 'Topokarte' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setKind(opt.id)}
                className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  kind === opt.id
                    ? 'bg-[#FBF9F5] text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <span className="text-[11px] font-mono tabular-nums text-stone-500">
            Geobasis NRW
          </span>
        </div>
      )}

      <div
        className={`relative ${aspectClassName} w-full overflow-hidden rounded border border-stone-300/80 bg-[#EDE6D8]`}
      >
        {!loaded && !failed && (
          <div className="absolute inset-0 flex items-center justify-center text-xs text-stone-500 font-mono">
            Lade Geobasis NRW…
          </div>
        )}

        {failed ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center bg-gradient-to-br from-[#F3EFE6] to-[#E5DDD0]">
            <p className="text-sm font-serif text-stone-800">{title}</p>
            <p className="mt-1 text-xs font-mono tabular-nums text-stone-500">
              {easting.toLocaleString('de-DE')} E · {northing.toLocaleString('de-DE')} N
            </p>
          </div>
        ) : (
          <img
            src={src}
            alt={`${title} — ${kind === 'dop' ? 'Amtliches Luftbild DOP' : kind === 'dgm' ? 'DGM1 Reliefschummerung' : 'Topographische Karte'} (Geobasis NRW)`}
            referrerPolicy="no-referrer"
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
            className={`w-full h-full object-cover transition-opacity duration-300 ${
              loaded ? 'opacity-100' : 'opacity-0'
            }`}
          />
        )}
      </div>
    </div>
  );
};
