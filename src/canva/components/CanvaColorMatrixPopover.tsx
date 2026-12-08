/**
 * CanvaColorMatrixPopover — Sooty-style interactive color matrix picker.
 *
 * Features a 12-stop grayscale top row, a 12x5 HSV color matrix, live pointer
 * scrubbing (drag across cells to filter the gallery in real time), custom Hex
 * input, recent color swatches, and one-click clear.
 */

import React, { useMemo, useRef, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { cn } from '@grove/ui';

interface CanvaColorMatrixPopoverProps {
  value: string | null;
  onChange: (hex: string | null) => void;
  onClose?: () => void;
}

function hslToHex(h: number, s: number, l: number): string {
  const sn = s / 100;
  const ln = l / 100;
  const a = sn * Math.min(ln, 1 - ln);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const color = ln - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`.toUpperCase();
}

const GRAYSCALE_ROW = [
  '#09090B',
  '#18181B',
  '#27272A',
  '#3F3F46',
  '#52525B',
  '#71717A',
  '#8E8E93',
  '#A1A1AA',
  '#C4C4CC',
  '#D4D4D8',
  '#E4E4E7',
  '#FAFAFA',
];

const HUE_COLUMNS = [0, 22, 42, 60, 100, 145, 178, 205, 228, 265, 298, 332];
const LIGHTNESS_ROWS = [
  { s: 92, l: 80 },
  { s: 90, l: 64 },
  { s: 86, l: 50 },
  { s: 82, l: 38 },
  { s: 76, l: 25 },
];

export function CanvaColorMatrixPopover({
  value,
  onChange,
  onClose,
}: CanvaColorMatrixPopoverProps) {
  const [hexDraft, setHexDraft] = useState(value ?? '');
  const [recent, setRecent] = useState<string[]>([
    '#DC2626',
    '#D97706',
    '#15803D',
    '#0891B2',
    '#2563EB',
    '#7C3AED',
  ]);
  const scrubbingRef = useRef(false);

  const matrix = useMemo(
    () =>
      LIGHTNESS_ROWS.map((row) =>
        HUE_COLUMNS.map((hue) => hslToHex(hue, row.s, row.l))
      ),
    []
  );

  const selectHex = (hex: string) => {
    const upper = hex.toUpperCase();
    onChange(upper);
    setHexDraft(upper);
    setRecent((prev) => [upper, ...prev.filter((c) => c !== upper)].slice(0, 7));
  };

  const commitHexInput = (raw: string) => {
    const clean = raw.trim().replace(/^#/, '');
    if (/^[0-9a-fA-F]{6}$/.test(clean)) {
      selectHex(`#${clean}`);
    }
  };

  return (
    <div
      onPointerUp={() => {
        scrubbingRef.current = false;
      }}
      onPointerLeave={() => {
        scrubbingRef.current = false;
      }}
      className="w-[268px] rounded-xl border border-border bg-card/95 p-3 shadow-2xl backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150 select-none"
    >
      {/* Grayscale top row */}
      <div className="mb-2 flex items-center justify-between gap-1">
        {GRAYSCALE_ROW.map((hex) => {
          const active = value?.toUpperCase() === hex;
          return (
            <button
              key={hex}
              type="button"
              title={hex}
              onPointerDown={() => {
                scrubbingRef.current = true;
                selectHex(hex);
              }}
              onPointerEnter={() => {
                if (scrubbingRef.current) selectHex(hex);
              }}
              className={cn(
                'h-4 w-4 rounded-full border border-foreground/20 transition-transform cursor-pointer hover:scale-125',
                active && 'ring-2 ring-foreground ring-offset-1 ring-offset-card scale-125 z-10'
              )}
              style={{ backgroundColor: hex }}
            />
          );
        })}
      </div>

      {/* 12x5 Chromatic Color Matrix */}
      <div className="overflow-hidden rounded-lg border border-foreground/10">
        {matrix.map((row, rIdx) => (
          <div key={rIdx} className="grid grid-cols-12">
            {row.map((hex) => {
              const active = value?.toUpperCase() === hex;
              return (
                <button
                  key={hex}
                  type="button"
                  title={hex}
                  onPointerDown={() => {
                    scrubbingRef.current = true;
                    selectHex(hex);
                  }}
                  onPointerEnter={() => {
                    if (scrubbingRef.current) selectHex(hex);
                  }}
                  className={cn(
                    'h-[20px] w-full transition-transform cursor-pointer hover:z-10 hover:scale-110',
                    active && 'relative z-20 ring-2 ring-white shadow-md scale-110'
                  )}
                  style={{ backgroundColor: hex }}
                />
              );
            })}
          </div>
        ))}
      </div>

      {/* Bottom controls: Reset + Recent swatches + Hex input */}
      <div className="mt-2.5 flex items-center gap-1.5">
        <button
          type="button"
          title="Clear color filter"
          onClick={() => {
            onChange(null);
            setHexDraft('');
          }}
          className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md bg-foreground/[0.06] text-muted-foreground hover:bg-foreground/12 hover:text-foreground cursor-pointer"
        >
          <RotateCcw className="h-3 w-3" />
        </button>

        <div className="flex items-center gap-1">
          {recent.slice(0, 5).map((hex) => (
            <button
              key={hex}
              type="button"
              title={hex}
              onClick={() => selectHex(hex)}
              className={cn(
                'h-4 w-4 rounded-full border border-foreground/15 transition-transform hover:scale-115 cursor-pointer',
                value?.toUpperCase() === hex && 'ring-1.5 ring-foreground'
              )}
              style={{ backgroundColor: hex }}
            />
          ))}
        </div>

        <div className="ml-auto flex items-center gap-1 rounded-md bg-foreground/[0.06] px-1.5 py-0.5">
          <span
            className="h-3 w-3 flex-shrink-0 rounded-full border border-foreground/20"
            style={{ backgroundColor: value ?? 'transparent' }}
          />
          <input
            type="text"
            value={hexDraft}
            onChange={(e) => {
              setHexDraft(e.target.value);
              commitHexInput(e.target.value);
            }}
            placeholder="#HEX"
            className="w-[58px] bg-transparent font-mono text-[10px] uppercase text-foreground placeholder:text-muted-foreground/50 focus:outline-none"
          />
          {value ? (
            <button
              type="button"
              onClick={() => {
                onChange(null);
                setHexDraft('');
              }}
              className="text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X className="h-2.5 w-2.5" />
            </button>
          ) : null}
        </div>
      </div>

      {onClose ? (
        <div className="mt-1.5 text-center text-[9px] text-muted-foreground/60">
          Click or drag across colors to filter live
        </div>
      ) : null}
    </div>
  );
}
