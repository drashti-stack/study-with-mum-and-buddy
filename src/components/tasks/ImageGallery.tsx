"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Download, MoveLeft, MoveRight, X, ZoomIn, ZoomOut } from "lucide-react";
import type { Attachment } from "@/lib/types";

async function downloadAttachment(file: Attachment) {
  const response = await fetch(`${file.url}?download=1`);
  if (!response.ok) return;
  const blob = await response.blob();
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = file.fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(link.href);
}

export async function downloadAttachments(files: Attachment[]) {
  for (const file of files) {
    await downloadAttachment(file);
    if (files.length > 1) await new Promise((resolve) => setTimeout(resolve, 300));
  }
}

function nudge(scroller: HTMLDivElement | null, direction: -1 | 1) {
  if (!scroller) return;
  scroller.scrollTo({ left: scroller.scrollLeft + direction * 180, behavior: "auto" });
}

function ZoomBar({
  tone,
  onZoomIn,
  onZoomOut,
  onLeft,
  onRight,
  onDownload,
}: {
  tone: "light" | "dark";
  onZoomIn: () => void;
  onZoomOut: () => void;
  onLeft: () => void;
  onRight: () => void;
  onDownload: () => void;
}) {
  const button =
    tone === "dark"
      ? "inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-2 text-sm font-extrabold text-white"
      : "inline-flex items-center gap-1 rounded-full bg-[#243044] px-3 py-2 text-sm font-extrabold text-white";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className={button} onClick={onZoomIn} aria-label="Zoom in">
        <ZoomIn className="h-5 w-5" />
        In
      </button>
      <button type="button" className={button} onClick={onLeft} aria-label="Zoom left">
        <MoveLeft className="h-5 w-5" />
        Left
      </button>
      <button type="button" className={button} onClick={onRight} aria-label="Zoom right">
        <MoveRight className="h-5 w-5" />
        Right
      </button>
      <button type="button" className={button} onClick={onZoomOut} aria-label="Zoom out">
        <ZoomOut className="h-5 w-5" />
        Out
      </button>
      <button type="button" className={button} onClick={onDownload} aria-label="Download">
        <Download className="h-5 w-5" />
        Save
      </button>
    </div>
  );
}

export function ImageGallery({ images }: { images: Attachment[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const [zoom, setZoom] = useState(1);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(null);
      if (event.key === "ArrowRight" && event.shiftKey) nudge(scroller.current, 1);
      else if (event.key === "ArrowLeft" && event.shiftKey) nudge(scroller.current, -1);
      else if (event.key === "ArrowRight") setOpen((index) => (index === null ? index : (index + 1) % images.length));
      else if (event.key === "ArrowLeft") setOpen((index) => (index === null ? index : (index - 1 + images.length) % images.length));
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

  function changeZoom(next: number) {
    setZoom(Math.min(4, Math.max(1, next)));
  }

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
            <ZoomBar
              tone="dark"
              onZoomIn={() => changeZoom(zoom + 0.5)}
              onZoomOut={() => changeZoom(zoom - 0.5)}
              onLeft={() => nudge(scroller.current, -1)}
              onRight={() => nudge(scroller.current, 1)}
              onDownload={() => void downloadAttachment(current)}
            />
            <button type="button" className="rounded-full bg-white/15 p-2" onClick={() => setOpen(null)} aria-label="Close">
              <X className="h-5 w-5" />
            </button>
          </div>
          <div ref={scroller} className="min-h-0 flex-1 overflow-auto py-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={current.url}
              alt={current.fileName}
              style={{ width: `${zoom * 100}%`, maxWidth: zoom === 1 ? "100%" : "none" }}
              className="mx-auto h-auto object-contain"
            />
          </div>
          {images.length > 1 ? (
            <div className="flex justify-center gap-3">
              <button
                type="button"
                className="rounded-full bg-white/15 p-3"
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
                className="rounded-full bg-white/15 p-3"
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

function PdfCard({ file }: { file: Attachment }) {
  const [zoom, setZoom] = useState(1);
  const scroller = useRef<HTMLDivElement>(null);

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-[#3a465c] dark:bg-[#243044]">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <p className="min-w-0 flex-1 truncate font-bold text-slate-800 dark:text-[#f4efe6]">{file.fileName}</p>
        <ZoomBar
          tone="light"
          onZoomIn={() => setZoom((value) => Math.min(4, value + 0.5))}
          onZoomOut={() => setZoom((value) => Math.max(1, value - 0.5))}
          onLeft={() => nudge(scroller.current, -1)}
          onRight={() => nudge(scroller.current, 1)}
          onDownload={() => void downloadAttachment(file)}
        />
      </div>
      <div ref={scroller} className="h-80 overflow-auto border-t border-slate-200 bg-slate-50 sm:h-96 dark:border-[#3a465c] dark:bg-[#1e2940]">
        <iframe title={file.fileName} src={file.url} style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%` }} className="min-h-80 border-0 sm:min-h-96" />
      </div>
    </div>
  );
}

export function PdfList({ files }: { files: Attachment[] }) {
  if (files.length === 0) return null;
  return (
    <div className="space-y-3">
      {files.map((file) => (
        <PdfCard key={file.id} file={file} />
      ))}
    </div>
  );
}
