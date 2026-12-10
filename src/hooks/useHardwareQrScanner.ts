import { useEffect, useRef, useState } from 'react';
import {
  isLikelyHardwareScannerBurst,
  looksLikeFitnessDreamsQrPayload,
  normalizeHardwareQrScan,
} from '../utils/qrScannerHid';

export interface HardwareQrScanRecord {
  raw: string;
  normalized: string;
  atLabel: string;
  atMs: number;
}

interface UseHardwareQrScannerOptions {
  /** Whether background listening for USB / 2.4GHz / Bluetooth HID scanners is active. */
  enabled: boolean;
  /** Callback invoked with canonical normalized QR string and original raw scanner string. */
  onScan: (normalizedPayload: string, rawPayload: string) => void | Promise<void>;
  /** Deduplication cooldown in ms to avoid double-triggering the exact same QR scan. */
  dedupeMs?: number;
}

function isEditableElement(target: EventTarget | null): target is HTMLInputElement | HTMLTextAreaElement {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

/**
 * Listens globally for fast keyboard-wedge bursts emitted by physical 1D/2D QR
 * scanners (like the Tera HW0001 over USB cable, 2.4GHz dongle, or Bluetooth)
 * without requiring the receptionist to click into a specific input box first.
 */
export function useHardwareQrScanner({
  enabled,
  onScan,
  dedupeMs = 1800,
}: UseHardwareQrScannerOptions): {
  lastHardwareScan: HardwareQrScanRecord | null;
  hardwareScanCount: number;
} {
  const [lastHardwareScan, setLastHardwareScan] = useState<HardwareQrScanRecord | null>(null);
  const [hardwareScanCount, setHardwareScanCount] = useState(0);

  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  const bufferRef = useRef<string>('');
  const timestampsRef = useRef<number[]>([]);
  const lastFiredRef = useRef<{ normalized: string; at: number }>({ normalized: '', at: 0 });
  const idleTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled) {
      bufferRef.current = '';
      timestampsRef.current = [];
      return;
    }

    const resetBuffer = () => {
      bufferRef.current = '';
      timestampsRef.current = [];
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
    };

    const flushBuffer = (
      raw: string,
      times: number[],
      inEditable: boolean,
      target: EventTarget | null,
      eventToCancel?: KeyboardEvent
    ) => {
      if (raw.length < 4) return;

      const isBurst = isLikelyHardwareScannerBurst(times, {
        minChars: 4,
        maxAvgGapMs: inEditable ? 75 : 130,
        maxTotalDurationMs: 3200,
      });
      const isFdPayload = looksLikeFitnessDreamsQrPayload(raw);

      // Inside an input/textarea, only intercept when it is unmistakably a rapid scanner burst
      // carrying a FitnessDreams QR payload so normal manual typing is never disturbed.
      if (inEditable && !(isBurst && isFdPayload)) {
        return;
      }
      // Outside inputs, intercept any fast scanner burst or valid FD QR payload.
      if (!inEditable && !isBurst && !isFdPayload) {
        return;
      }

      const normalized = normalizeHardwareQrScan(raw);
      if (!normalized) return;

      eventToCancel?.preventDefault();
      eventToCancel?.stopPropagation();

      // If cursor happened to sit inside a search/text input during a scanner burst,
      // clear the raw mangled string out of that input cleanly.
      if (
        inEditable &&
        (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)
      ) {
        const nativeSetter = Object.getOwnPropertyDescriptor(
          target instanceof HTMLInputElement
            ? HTMLInputElement.prototype
            : HTMLTextAreaElement.prototype,
          'value'
        )?.set;
        const currentVal = target.value;
        if (currentVal.endsWith(raw)) {
          const stripped = currentVal.slice(0, currentVal.length - raw.length);
          nativeSetter?.call(target, stripped);
          target.dispatchEvent(new Event('input', { bubbles: true }));
        }
      }

      const wallNow = Date.now();
      if (
        lastFiredRef.current.normalized === normalized &&
        wallNow - lastFiredRef.current.at < dedupeMs
      ) {
        return;
      }
      lastFiredRef.current = { normalized, at: wallNow };

      const nowDate = new Date();
      const atLabel = `${String(nowDate.getHours()).padStart(2, '0')}:${String(
        nowDate.getMinutes()
      ).padStart(2, '0')}:${String(nowDate.getSeconds()).padStart(2, '0')}`;

      setLastHardwareScan({
        raw,
        normalized,
        atLabel,
        atMs: wallNow,
      });
      setHardwareScanCount((prev) => prev + 1);
      void onScanRef.current(normalized, raw);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const now = performance.now();
      const inEditable = isEditableElement(e.target);

      // Flush on Enter (standard scanner terminator) or Tab (if configured with Tab suffix)
      if (e.key === 'Enter' || e.key === 'Tab') {
        const raw = bufferRef.current;
        const times = [...timestampsRef.current];
        resetBuffer();
        flushBuffer(raw, times, inEditable, e.target, e);
        return;
      }

      // Accumulate single printable characters
      if (e.key.length === 1) {
        const lastTime = timestampsRef.current[timestampsRef.current.length - 1];
        // Allow up to 260ms between characters to handle Bluetooth/2.4GHz HID packet jitter
        if (typeof lastTime === 'number' && now - lastTime > 260) {
          bufferRef.current = '';
          timestampsRef.current = [];
        }
        bufferRef.current += e.key;
        timestampsRef.current.push(now);

        if (idleTimerRef.current !== null) {
          window.clearTimeout(idleTimerRef.current);
        }
        const capturedTarget = e.target;
        idleTimerRef.current = window.setTimeout(() => {
          const raw = bufferRef.current;
          const times = [...timestampsRef.current];
          resetBuffer();
          // Auto-flush complete FD:MEMBER / FD:STAFF / FD:GUEST payloads even if Tera has no Enter suffix
          if (!inEditable && raw.length >= 10 && looksLikeFitnessDreamsQrPayload(raw)) {
            flushBuffer(raw, times, false, capturedTarget);
          }
        }, 320);
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      resetBuffer();
    };
  }, [enabled, dedupeMs]);

  return { lastHardwareScan, hardwareScanCount };
}
