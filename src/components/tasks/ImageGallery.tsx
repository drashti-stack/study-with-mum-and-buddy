"use client";

import { useEffect, useEffectEvent, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import { ChevronLeft, ChevronRight, Download, FileText, X } from "lucide-react";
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

function clampZoom(value: number) {
  return Math.min(4, Math.max(1, value));
}

function useFingerZoom(active: boolean) {
  const scroller = useRef<HTMLDivElement>(null);
  const [zoom, setZoomState] = useState(1);
  const zoomRef = useRef(1);
  const touched = useRef(0);

  // Keep the ref (read by the touch handlers) in step with the state.
  function setZoom(next: number) {
    zoomRef.current = next;
    setZoomState(next);
  }

  function zoomAt(next: number, clientX: number, clientY: number) {
    const el = scroller.current;
    const current = zoomRef.current;
    const target = clampZoom(next);
    if (!el) {
      setZoom(target);
      return;
    }
    const rect = el.getBoundingClientRect();
    const offsetX = clientX - rect.left + el.scrollLeft;
    const offsetY = clientY - rect.top + el.scrollTop;
    const ratio = current === 0 ? 1 : target / current;
    setZoom(target);
    requestAnimationFrame(() => {
      if (target === 1) {
        el.scrollLeft = 0;
        el.scrollTop = 0;
        return;
      }
      el.scrollLeft = offsetX * ratio - (clientX - rect.left);
      el.scrollTop = offsetY * ratio - (clientY - rect.top);
    });
  }

  // Touch and wheel handlers always use the latest zoom helpers without re-subscribing.
  const zoomTo = useEffectEvent(zoomAt);
  const pinchTo = useEffectEvent(setZoom);

  useEffect(() => {
    const el = scroller.current;
    if (!el || !active) return;
    let lastTap = 0;
    let startDist = 0;
    let startZoom = 1;

    function distance(touches: TouchList) {
      return Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);
    }

    function onTouchStart(event: TouchEvent) {
      if (event.touches.length === 2) {
        startDist = distance(event.touches);
        startZoom = zoomRef.current;
      }
    }

    function onTouchMove(event: TouchEvent) {
      if (event.touches.length === 2 && startDist > 0) {
        event.preventDefault();
        pinchTo(clampZoom(startZoom * (distance(event.touches) / startDist)));
      }
    }

    function onTouchEnd(event: TouchEvent) {
      if (event.touches.length > 0) return;
      const now = Date.now();
      if (now - lastTap < 280 && event.changedTouches[0]) {
        lastTap = 0;
        touched.current = now;
        const touch = event.changedTouches[0];
        zoomTo(zoomRef.current > 1 ? 1 : 2.5, touch.clientX, touch.clientY);
        return;
      }
      lastTap = now;
    }

    function onWheel(event: WheelEvent) {
      if (!event.ctrlKey) return;
      event.preventDefault();
      const next = zoomRef.current * (event.deltaY < 0 ? 1.12 : 0.88);
      zoomTo(next, event.clientX, event.clientY);
    }

    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", onTouchEnd);
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("wheel", onWheel);
    };
  }, [active]);

  function onDoubleClick(event: ReactMouseEvent) {
    if (Date.now() - touched.current < 500) return;
    zoomAt(zoomRef.current > 1 ? 1 : 2.5, event.clientX, event.clientY);
  }

  return { scroller, zoom, setZoom, onDoubleClick };
}

export function ImageGallery({ images }: { images: Attachment[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const { scroller, zoom, setZoom, onDoubleClick } = useFingerZoom(open !== null);

  useEffect(() => {
    if (open === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(null);
      if (event.key === "ArrowRight") setOpen((index) => (index === null ? index : (index + 1) % images.length));
      if (event.key === "ArrowLeft") setOpen((index) => (index === null ? index : (index - 1 + images.length) % images.length));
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
            className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 dark:bg-[#1e2940] dark:border-[#3a465c]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image.url} alt={image.fileName} className="aspect-[4/3] w-full object-cover" />
          </button>
        ))}
      </div>
      {current ? (
        <div className="fixed inset-0 z-50 flex flex-col bg-slate-950/95 p-4 text-white">
          <div className="flex items-center justify-between gap-3">
            <p className="min-w-0 flex-1 truncate font-bold">{current.fileName}</p>
            <button type="button" className="rounded-full bg-white/15 p-2" onClick={() => void downloadAttachment(current)} aria-label="Download">
              <Download className="h-5 w-5" />
            </button>
            <button type="button" className="rounded-full bg-white/15 p-2" onClick={() => setOpen(null)} aria-label="Close">
              <X className="h-5 w-5" />
            </button>
          </div>
          <div
            ref={scroller}
            onDoubleClick={onDoubleClick}
            style={{ touchAction: "pan-x pan-y" }}
            className={`min-h-0 flex-1 overflow-auto py-4 ${zoom > 1 ? "cursor-grab" : "cursor-zoom-in"}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={current.url}
              alt={current.fileName}
              draggable={false}
              style={{ width: `${zoom * 100}%`, maxWidth: zoom === 1 ? "100%" : "none" }}
              className="mx-auto h-auto select-none object-contain"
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
  const { scroller, zoom, onDoubleClick } = useFingerZoom(true);

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-[#3a465c] dark:bg-[#243044]">
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <p className="min-w-0 flex-1 truncate font-bold text-slate-800 dark:text-[#f4efe6]">{file.fileName}</p>
        <button type="button" className="rounded-full bg-[#243044] p-2 text-white dark:bg-[#2f6fa8]" onClick={() => void downloadAttachment(file)} aria-label={`Download ${file.fileName}`}>
          <Download className="h-5 w-5" />
        </button>
      </div>
      <div
        ref={scroller}
        onDoubleClick={onDoubleClick}
        style={{ touchAction: "pan-x pan-y" }}
        className={`h-80 overflow-auto border-t border-slate-200 bg-slate-50 sm:h-96 dark:border-[#3a465c] dark:bg-[#1e2940] ${zoom > 1 ? "cursor-grab" : "cursor-zoom-in"}`}
      >
        <iframe
          title={file.fileName}
          src={file.url}
          style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%` }}
          className="pointer-events-none min-h-80 border-0 sm:min-h-96"
        />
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

/**
 * Small previews of a task's pictures and PDFs, for lists. Tapping one opens it
 * full screen, with arrows to step through every file of the task.
 */
export function AttachmentStrip({ files, size = "md" }: { files: Attachment[]; size?: "sm" | "md" }) {
  const [open, setOpen] = useState<number | null>(null);
  const { scroller, zoom, setZoom, onDoubleClick } = useFingerZoom(open !== null);
  const count = files.length;

  useEffect(() => {
    if (open === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(null);
      if (event.key === "ArrowRight") step(1);
      if (event.key === "ArrowLeft") step(-1);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, count]);

  function step(by: number) {
    setZoom(1);
    setOpen((index) => (index === null ? index : (index + by + count) % count));
  }

  if (count === 0) return null;
  const current = open === null ? null : files[open];
  const box = size === "sm" ? "h-12 w-12" : "h-16 w-16";

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {files.map((file, index) => (
          <button
            key={file.id}
            type="button"
            onClick={() => {
              setZoom(1);
              setOpen(index);
            }}
            aria-label={`View ${file.fileName}`}
            title={file.fileName}
            className={`${box} shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 hover:ring-2 hover:ring-[#2f6fa8] dark:border-[#3a465c] dark:bg-[#1e2940]`}
          >
            {file.kind === "IMAGE" ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={file.url} alt={file.fileName} loading="lazy" className="h-full w-full object-cover" />
            ) : (
              <span className="flex h-full w-full flex-col items-center justify-center gap-0.5 px-1 text-[#9a3458] dark:text-[#ffb3c6]">
                <FileText className={size === "sm" ? "h-5 w-5" : "h-6 w-6"} />
                <span className="w-full truncate text-[10px] font-extrabold leading-tight">{size === "sm" ? "PDF" : file.fileName}</span>
              </span>
            )}
          </button>
        ))}
      </div>
      {current ? (
        <div className="fixed inset-0 z-50 flex flex-col bg-slate-950/95 p-4 text-white" role="dialog" aria-modal="true" aria-label={current.fileName}>
          <div className="flex items-center justify-between gap-3">
            <p className="min-w-0 flex-1 truncate font-bold">
              {current.fileName}
              {count > 1 ? <span className="ml-2 font-normal text-white/70">{`${(open ?? 0) + 1} of ${count}`}</span> : null}
            </p>
            <button type="button" className="rounded-full bg-white/15 p-2" onClick={() => void downloadAttachment(current)} aria-label="Download">
              <Download className="h-5 w-5" />
            </button>
            <button type="button" className="rounded-full bg-white/15 p-2" onClick={() => setOpen(null)} aria-label="Close">
              <X className="h-5 w-5" />
            </button>
          </div>
          {current.kind === "IMAGE" ? (
            <div
              ref={scroller}
              onDoubleClick={onDoubleClick}
              style={{ touchAction: "pan-x pan-y" }}
              className={`min-h-0 flex-1 overflow-auto py-4 ${zoom > 1 ? "cursor-grab" : "cursor-zoom-in"}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={current.url}
                alt={current.fileName}
                draggable={false}
                style={{ width: `${zoom * 100}%`, maxWidth: zoom === 1 ? "100%" : "none" }}
                className="mx-auto h-auto select-none object-contain"
              />
            </div>
          ) : (
            <div className="min-h-0 flex-1 py-4">
              <iframe key={current.id} title={current.fileName} src={current.url} className="h-full w-full rounded-xl border-0 bg-white dark:bg-[#243044]" />
            </div>
          )}
          {count > 1 ? (
            <div className="flex justify-center gap-3">
              <button type="button" className="rounded-full bg-white/15 p-3" aria-label="Previous file" onClick={() => step(-1)}>
                <ChevronLeft />
              </button>
              <button type="button" className="rounded-full bg-white/15 p-3" aria-label="Next file" onClick={() => step(1)}>
                <ChevronRight />
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
