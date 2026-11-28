"use client";

import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { cn } from "@/lib/utils";

const MAX_BYTES = 8 * 1024 * 1024;

/** Downscale to keep localStorage usage small. */
async function toDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 960 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.78);
}

export function ImageUpload({ value, onChange, id }: { value?: string; onChange: (v?: string) => void; id: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);

  const handle = async (file?: File) => {
    if (!file) return;
    setError(null);
    if (!file.type.startsWith("image/")) return setError("Please choose an image file (JPG, PNG or WebP).");
    if (file.size > MAX_BYTES) return setError("Images must be smaller than 8 MB.");
    setBusy(true);
    try {
      onChange(await toDataUrl(file));
    } catch {
      setError("We couldn't read that image. Try a different file.");
    } finally {
      setBusy(false);
    }
  };

  if (value) {
    return (
      <div className="relative overflow-hidden rounded-xl border border-line">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={value} alt="Uploaded food preview" className="h-48 w-full object-cover" />
        <div className="absolute right-2 top-2 flex gap-2">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="rounded-lg bg-white/95 px-2.5 py-1.5 text-xs font-semibold text-ink shadow-soft hover:bg-white"
          >
            Replace
          </button>
          <button
            type="button"
            onClick={() => onChange(undefined)}
            className="grid size-8 place-items-center rounded-lg bg-white/95 text-danger-ink shadow-soft hover:bg-white"
            aria-label="Remove image"
          >
            <Trash2 className="size-4" aria-hidden />
          </button>
        </div>
        <input ref={inputRef} id={id} type="file" accept="image/*" className="sr-only" onChange={(e) => handle(e.target.files?.[0])} />
      </div>
    );
  }

  return (
    <div>
      <label
        htmlFor={id}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handle(e.dataTransfer.files?.[0]);
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-6 py-8 text-center transition",
          dragging ? "border-emerald bg-lime-soft/40" : "border-line-strong bg-ivory/60 hover:border-emerald/60 hover:bg-lime-soft/20",
        )}
      >
        <span className="grid size-10 place-items-center rounded-xl bg-white text-forest shadow-soft">
          {busy ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <ImagePlus className="size-5" aria-hidden />}
        </span>
        <span className="mt-3 text-sm font-semibold text-ink">
          Drop a photo here or <span className="text-emerald underline underline-offset-2">browse</span>
        </span>
        <span className="mt-1 text-xs text-muted">JPG, PNG or WebP up to 8 MB. Stored only in this browser.</span>
        <input ref={inputRef} id={id} type="file" accept="image/*" className="sr-only" onChange={(e) => handle(e.target.files?.[0])} />
      </label>
      {error && <p className="mt-1.5 text-[13px] font-medium text-danger-ink">{error}</p>}
    </div>
  );
}
