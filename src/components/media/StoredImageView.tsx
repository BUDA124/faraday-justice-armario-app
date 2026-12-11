"use client";

import React, { useEffect, useState } from "react";
import { ImageOff } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import {
  getCachedStoredImage,
  getStoredImage,
} from "@/lib/firebase/images";

interface StoredImageViewProps {
  imageId: string;
  alt: string;
  className?: string;
  priority?: boolean;
}

export function StoredImageView({
  imageId,
  alt,
  className = "",
  priority = false,
}: StoredImageViewProps) {
  const { user, isDemoMode } = useAuth();
  const [src, setSrc] = useState<string | null>(
    () => getCachedStoredImage(imageId)?.dataUrl ?? null
  );
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    const cached = getCachedStoredImage(imageId);
    if (cached) {
      setSrc(cached.dataUrl);
      setMissing(false);
      return;
    }

    let cancelled = false;
    setMissing(false);
    getStoredImage({
      uid: user?.uid ?? null,
      isDemoMode,
      imageId,
    })
      .then((img) => {
        if (cancelled) return;
        if (img) {
          setSrc(img.dataUrl);
        } else {
          setMissing(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setMissing(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [imageId, user?.uid, isDemoMode]);

  if (missing) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#F5F5F5] text-[#767676]/60">
        <ImageOff className="h-5 w-5" strokeWidth={1.5} />
      </div>
    );
  }

  if (!src) {
    return (
      <div
        aria-hidden="true"
        className="h-full w-full animate-pulse bg-[#F5F5F5]"
      />
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
      className={`h-full w-full object-contain p-3 ${className}`}
    />
  );
}
