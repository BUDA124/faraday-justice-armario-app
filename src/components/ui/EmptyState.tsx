"use client";

import React from "react";
import type { LucideIcon } from "lucide-react";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[12px] border border-[#EAEAEA] bg-[#F5F5F5]/60 px-6 py-14 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-[10px] border border-[#EAEAEA] bg-white text-[#111111]">
        <Icon className="h-5 w-5" strokeWidth={1.6} />
      </div>
      <h2 className="text-[15px] font-semibold text-[#111111]">{title}</h2>
      <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-[#767676]">
        {description}
      </p>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 inline-flex items-center justify-center rounded-full bg-[#111111] px-5 py-2.5 text-[13px] font-medium text-white transition-opacity hover:opacity-90"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}
