"use client";

import { useRef, useState } from "react";
import {
  removeEmployeeAvatarAction,
  uploadEmployeeAvatarAction,
} from "@/app/(dashboard)/staff/actions";
import { EmployeeAvatar } from "./EmployeeAvatar";

const TARGET_SIZE = 200;

async function resizeTo200WebP(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = TARGET_SIZE;
  canvas.height = TARGET_SIZE;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    throw new Error("Canvas context unavailable.");
  }

  // Center-crop square from source image
  const minSide = Math.min(bitmap.width, bitmap.height);
  const sx = (bitmap.width - minSide) / 2;
  const sy = (bitmap.height - minSide) / 2;

  ctx.drawImage(
    bitmap,
    sx,
    sy,
    minSide,
    minSide,
    0,
    0,
    TARGET_SIZE,
    TARGET_SIZE
  );
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/webp", 0.85)
  );

  if (!blob) {
    throw new Error("Failed to encode WebP image.");
  }

  return new File([blob], "avatar.webp", { type: "image/webp" });
}

export function AvatarUploader({
  employeeId,
  employeeName,
  currentAvatarUrl,
  onSuccess,
}: {
  employeeId: string;
  employeeName: string;
  currentAvatarUrl: string | null;
  onSuccess: (newUrl: string | null, message: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setBusy(true);

    try {
      const optimized = await resizeTo200WebP(file);
      const fd = new FormData();
      fd.set("avatar", optimized);
      const res = await uploadEmployeeAvatarAction(employeeId, fd);

      if (!res.ok) {
        setError(res.error ?? "Upload failed.");
      } else {
        onSuccess(
          res.data?.avatarUrl ?? null,
          "Profile picture updated (200x200 WebP)."
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not process image."
      );
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function handleRemove() {
    setError(null);
    setBusy(true);
    try {
      const res = await removeEmployeeAvatarAction(employeeId);
      if (!res.ok) {
        setError(res.error ?? "Failed to remove picture.");
      } else {
        onSuccess(null, "Profile picture removed.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-4 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
      <EmployeeAvatar
        name={employeeName}
        avatarUrl={currentAvatarUrl}
        size="lg"
      />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-slate-700">
          Profile Picture (200×200 WebP)
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/webp,image/jpeg,image/png"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            className="rounded-lg bg-[#0f2942] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1a3b5c] disabled:opacity-60"
          >
            {busy
              ? "Uploading..."
              : currentAvatarUrl
                ? "Replace Photo"
                : "Upload Photo"}
          </button>
          {currentAvatarUrl && (
            <button
              type="button"
              disabled={busy}
              onClick={handleRemove}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60"
            >
              Remove
            </button>
          )}
        </div>
        {error && <p className="mt-1.5 text-xs text-red-600">{error}</p>}
      </div>
    </div>
  );
}
