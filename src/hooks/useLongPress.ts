"use client";

import { useCallback, useEffect, useRef } from "react";
import type React from "react";

interface UseLongPressOptions {
  onLongPress: () => void;
  onClick?: () => void;
  delayMs?: number;
  moveThresholdPx?: number;
  disabled?: boolean;
}

export function useLongPress({
  onLongPress,
  onClick,
  delayMs = 420,
  moveThresholdPx = 10,
  disabled = false,
}: UseLongPressOptions) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startPointRef = useRef<{ x: number; y: number } | null>(null);
  const longPressTriggeredRef = useRef(false);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    startPointRef.current = null;
  }, []);

  useEffect(() => clearTimer, [clearTimer]);

  const onPointerDown = useCallback(
    (event: React.PointerEvent) => {
      if (disabled) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;

      longPressTriggeredRef.current = false;
      startPointRef.current = { x: event.clientX, y: event.clientY };

      clearTimer();
      startPointRef.current = { x: event.clientX, y: event.clientY };
      timerRef.current = setTimeout(() => {
        longPressTriggeredRef.current = true;
        timerRef.current = null;
        startPointRef.current = null;
        onLongPress();
      }, delayMs);
    },
    [disabled, delayMs, onLongPress, clearTimer]
  );

  const onPointerMove = useCallback(
    (event: React.PointerEvent) => {
      if (!startPointRef.current || timerRef.current === null) return;
      const dx = event.clientX - startPointRef.current.x;
      const dy = event.clientY - startPointRef.current.y;
      if (Math.hypot(dx, dy) > moveThresholdPx) {
        clearTimer();
      }
    },
    [moveThresholdPx, clearTimer]
  );

  const onPointerUp = useCallback(() => {
    clearTimer();
  }, [clearTimer]);

  const onPointerCancel = useCallback(() => {
    clearTimer();
  }, [clearTimer]);

  const handleClick = useCallback(
    (event: React.MouseEvent) => {
      if (longPressTriggeredRef.current) {
        event.preventDefault();
        event.stopPropagation();
        longPressTriggeredRef.current = false;
        return;
      }
      onClick?.();
    },
    [onClick]
  );

  const onContextMenu = useCallback(
    (event: React.MouseEvent) => {
      if (!disabled) {
        event.preventDefault();
      }
    },
    [disabled]
  );

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel,
    onClick: handleClick,
    onContextMenu,
  };
}
