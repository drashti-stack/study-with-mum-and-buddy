"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from "lucide-react";
import type { Attachment } from "@/lib/types";

export function ImageGallery({ images }: { images: Attachment[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    if (open === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(null);
      if (event.key === "ArrowRight") setOpen((index) => (index === null ? index : (index + 1) % images.length));
      if (event.key === "ArrowLeft") {
        setOpen((index) => (index === null ? index : (index - 1 + images.length) % images.length));
      }
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open, images.length]);

  if (images.length === 0) return null;
  const current = open === null ? null : images[open];

  return (
    <div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {images.map((image, index) => (
          <button
            key={image.id}
            type="button"
            onClick={() => {
              setZoom(1);
              setOpen(index);
            }}
            aria-label={`View ${image.fileName}`}
            className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image.url} alt={image.fileName} className="aspect-[4/3] w-full object-cover" />
          </button>
        ))}
      </div>
      {current ? (
        <div className="fixed inset-0 z-50 flex flex-col bg-slate-950/95 p-4 text-white">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="min-w-0 flex-1 truncate font-bold">{current.fileName}</p>
            <div className="flex items-center gap-2">
              <button type="button" className="rounded-full bg-white/10 p-2" onClick={() => setZoom((value) => Math.max(1, value - 0.5))} aria-label="Zoom out">
                <ZoomOut className="h-5 w-5" />
              </button>
              <button type="button" className="rounded-full bg-white/10 p-2" onClick={() => setZoom((value) => Math.min(4, value + 0.5))} aria-label="Zoom in">
                <ZoomIn className="h-5 w-5" />
              </button>
              <button type="button" className="rounded-full bg-white/10 p-2" onClick={() => setOpen(null)} aria-label="Close">
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-auto py-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={current.url}
              alt={current.fileName}
              style={{ transform: `scale(${zoom})` }}
              className="max-h-full max-w-full origin-center object-contain transition-transform"
            />
          </div>
          {images.length > 1 ? (
            <div className="flex justify-center gap-3">
              <button
                type="button"
                className="rounded-full bg-white/10 p-3"
                aria-label="Previous image"
                onClick={() => {
                  setZoom(1);
                  setOpen((index) => (index === null ? index : (index - 1 + images.length) % images.length));
                }}
              >
                <ChevronLeft />
              </button>
              <button
                type="button"
                className="rounded-full bg-white/10 p-3"
                aria-label="Next image"
                onClick={() => {
                  setZoom(1);
                  setOpen((index) => (index === null ? index : (index + 1) % images.length));
                }}
              >
                <ChevronRight />
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function PdfList({ files }: { files: Attachment[] }) {
  if (files.length === 0) return null;
  return (
    <div className="space-y-3">
      {files.map((file) => (
        <div key={file.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <p className="min-w-0 flex-1 truncate font-bold text-slate-800">{file.fileName}</p>
            <a href={file.url} target="_blank" rel="noreferrer" className="shrink-0 rounded-full bg-[#243044] px-4 py-2 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#1a2433]">
              Open PDF
            </a>
          </div>
          <iframe title={file.fileName} src={file.url} className="h-64 w-full border-t border-slate-200 bg-slate-50 sm:h-80" />
        </div>
      ))}
    </div>
  );
}
