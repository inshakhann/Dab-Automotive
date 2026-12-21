"use client";
import { useState, type ReactNode } from "react";
import { Maximize2, UserRound, CarFront, ImageIcon } from "lucide-react";
import { Dialog } from "./controls";

export function Avatar({
  name,
  src,
  size = 40,
  active = false,
}: {
  name: string;
  src?: string;
  size?: 40 | 48;
  active?: boolean;
}) {
  return (
    <span
      role="img"
      aria-label={name + (active ? " · active" : "")}
      className="avatar"
      data-active={active}
      style={{ width: size, height: size }}
    >
      {src ? <img alt="" src={src} /> : <UserRound size={size / 2} />}
    </span>
  );
}

export function VehicleSlot({
  children,
  label,
}: {
  children?: ReactNode;
  label: string;
}) {
  return (
    <div className="vehicle" role="img" aria-label={label}>
      {children || <CarFront size={80} aria-hidden />}
    </div>
  );
}

export function MediaCard({
  src,
  alt,
  bay,
  timestamp,
  ratio = "16 / 9",
}: {
  src?: string;
  alt: string;
  bay?: string;
  timestamp?: string;
  ratio?: "16 / 9" | "4 / 3";
}) {
  const [zoom, setZoom] = useState(false);
  const caption = [bay, timestamp].filter(Boolean).join(" · ");
  const picture = src ? (
    <img src={src} alt={alt} />
  ) : (
    <span className="placeholder">
      <ImageIcon size={40} />
      Photo unavailable
    </span>
  );
  return (
    <>
      <button
        type="button"
        className="media"
        style={{ aspectRatio: ratio }}
        disabled={!src}
        onClick={() => setZoom(true)}
        aria-label={[src ? "Enlarge " + alt : "Photo unavailable", caption]
          .filter(Boolean)
          .join(", ")}
        aria-haspopup="dialog"
      >
        {picture}
        {caption && <span className="stamp caption">{caption}</span>}
        {src && <Maximize2 size={20} />}
      </button>
      {zoom && (
        <Dialog title={alt} onClose={() => setZoom(false)}>
          {picture}
          {caption && <p className="body-sm mt-2">{caption}</p>}
        </Dialog>
      )}
    </>
  );
}
