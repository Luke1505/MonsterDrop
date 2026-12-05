"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export interface PopoverOption {
  value: string;
  label: string;
  dotColor?: string;
  sublabel?: string;
}

interface FilterPopoverProps {
  label: string;
  value: string;
  options: PopoverOption[];
  onChange: (value: string) => void;
  align?: "left" | "right";
}

export function FilterPopover({
  label,
  value,
  options,
  onChange,
  align = "left",
}: FilterPopoverProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const activeOpt = options.find((o) => o.value === value);
  const isFiltered = value !== "all" && value !== "price";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors ${
          isFiltered
            ? "bg-white text-black"
            : "bg-[#121214] text-zinc-300 hover:bg-[#1a1a1e] hover:text-white"
        }`}
      >
        {activeOpt?.dotColor && isFiltered && (
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: activeOpt.dotColor }}
          />
        )}
        <span className="max-w-[120px] truncate">
          {isFiltered && activeOpt ? activeOpt.label : label}
        </span>
        <ChevronDown
          className={`h-3 w-3 transition-transform ${open ? "rotate-180" : ""} opacity-70`}
        />
      </button>

      {open && (
        <div
          className={`absolute top-full z-40 mt-2 max-h-72 w-56 overflow-y-auto rounded-2xl bg-[#161619] p-1.5 shadow-2xl ring-1 ring-white/10 ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          {options.map((opt) => {
            const selected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-colors ${
                  selected
                    ? "bg-white/10 font-bold text-white"
                    : "text-zinc-300 hover:bg-white/[0.06] hover:text-white"
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  {opt.dotColor && (
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: opt.dotColor }}
                    />
                  )}
                  <span className="truncate">{opt.label}</span>
                  {opt.sublabel && (
                    <span className="text-[10px] text-zinc-500">{opt.sublabel}</span>
                  )}
                </span>
                {selected && <Check className="h-3.5 w-3.5 shrink-0 text-[#a3e635]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
