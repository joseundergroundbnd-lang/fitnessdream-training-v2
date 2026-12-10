/**
 * Hardware USB / 2.4GHz / Bluetooth HID QR Scanner utilities (e.g. Tera HW0001).
 *
 * Physical barcode/QR scanners emulate a USB or Bluetooth keyboard (HID wedge).
 * Out of the box, most scanners ship with a US QWERTY keymap, which mangles
 * special punctuation when plugged into a Spanish (ES) Windows/Mac PC:
 *   - `:` (US Shift+;)   -> `Ñ` / `ñ`
 *   - `-` (US -)         -> `'` / `´`
 *   - `_` (US Shift+-)   -> `?`
 *   - `|` (US Shift+\)   -> `Ç` / `ç` / `}` / `>` / `ª` / `º`
 *
 * This module transparently auto-heals those Spanish-keyboard HID translations
 * and Caps Lock inversions so FitnessDreams works Plug & Play out of the box.
 */

const PIPE_CORRUPTION_CLASS = '[|Ççªº\\}\\]>~\\\\*+`´^¡¿<]';

function invertAsciiCase(value: string): string {
  let out = '';
  for (let i = 0; i < value.length; i += 1) {
    const ch = value[i];
    if (ch >= 'a' && ch <= 'z') {
      out += ch.toUpperCase();
    } else if (ch >= 'A' && ch <= 'Z') {
      out += ch.toLowerCase();
    } else {
      out += ch;
    }
  }
  return out;
}

/**
 * Normalizes a raw string typed by a USB/2.4GHz/Bluetooth HID QR scanner
 * (such as Tera HW0001) back into canonical FitnessDreams QR syntax:
 *   - "FD:MEMBER:<uid>|<FD-CODE>"
 *   - "FD:STAFF:<employeeId>|<Employee Name>"
 *   - "FD-0003"
 */
export function normalizeHardwareQrScan(rawInput: string): string {
  // Strip CR/LF/TAB and zero-width characters commonly appended as scanner suffixes
  let cleaned = rawInput
    .replace(/[\r\n\t\u200B-\u200D\uFEFF]/g, '')
    .trim();

  if (!cleaned) return '';

  // Detect Caps Lock inversion on the reception PC (scanner emits uppercase "FD", PC types "fd")
  const hasLowercaseFdPrefix =
    /^fd[:;Ññ>](?:member|staff|guest)[:;Ññ>]/i.test(cleaned) && cleaned.startsWith('fd');
  const hasLowercaseFdCode = /^fd[\-'\u2019´/][a-z0-9\-'\u2019´/]{2,24}$/.test(cleaned);
  if (hasLowercaseFdPrefix || hasLowercaseFdCode) {
    cleaned = invertAsciiCase(cleaned);
  }

  // 1) Member QR payload: FD:MEMBER:<id>|<memberCode>
  const memberMatch = cleaned.match(/^FD[:;Ññ>]MEMBER[:;Ññ>](.+)$/i);
  if (memberMatch) {
    const body = memberMatch[1].trim();
    // Split `<id>` and `<codePart>` across canonical `|` OR Spanish-keyboard mangled pipe chars
    const pipeSplitRe = new RegExp(
      `^(.+?)${PIPE_CORRUPTION_CLASS}(FD[\\-'\\u2019´/¡][A-Z0-9\\-'\\u2019´]+)$`,
      'i'
    );
    const splitMatch = body.match(pipeSplitRe);
    if (splitMatch) {
      const fixedId = splitMatch[1]
        .trim()
        .replace(/\?/g, '_')
        .replace(/['\u2019´]/g, '-');
      const fixedCode = splitMatch[2]
        .trim()
        .toUpperCase()
        .replace(/['\u2019´/¡]/g, '-');
      return `FD:MEMBER:${fixedId}|${fixedCode}`;
    }

    // Fallback when macOS Spanish keyboard swallowed `|` as a Dead key right before `FD-XXXX`
    const droppedPipeMatch = body.match(/^(.+?)(FD[\-'\u2019´/¡][A-Z0-9]{2,12})$/i);
    if (droppedPipeMatch && droppedPipeMatch[1].trim().length >= 3) {
      const fixedId = droppedPipeMatch[1]
        .trim()
        .replace(/\?/g, '_')
        .replace(/['\u2019´]/g, '-');
      const fixedCode = droppedPipeMatch[2]
        .trim()
        .toUpperCase()
        .replace(/['\u2019´/¡]/g, '-');
      return `FD:MEMBER:${fixedId}|${fixedCode}`;
    }

    // Fallback if only an ID is present or an arbitrary pipe corruption appears
    const genericPipeRe = new RegExp(`^([^\\s]+?)${PIPE_CORRUPTION_CLASS}(.+)$`);
    const genericMatch = body.match(genericPipeRe);
    if (genericMatch) {
      const fixedId = genericMatch[1]
        .trim()
        .replace(/\?/g, '_')
        .replace(/['\u2019´]/g, '-');
      const fixedCode = genericMatch[2]
        .trim()
        .toUpperCase()
        .replace(/['\u2019´/¡]/g, '-');
      return `FD:MEMBER:${fixedId}|${fixedCode}`;
    }

    const fixedOnlyId = body.replace(/\?/g, '_').replace(/['\u2019´]/g, '-');
    return `FD:MEMBER:${fixedOnlyId}`;
  }

  // 2) Staff QR payload: FD:STAFF:<employeeId>|<Employee Name>
  const staffMatch = cleaned.match(/^FD[:;Ññ>]STAFF[:;Ññ>](.+)$/i);
  if (staffMatch) {
    const body = staffMatch[1].trim();
    const staffSplitRe = new RegExp(`^([a-zA-Z0-9_\\-'\\u2019´\\?]+)${PIPE_CORRUPTION_CLASS}(.+)$`);
    const splitMatch = body.match(staffSplitRe);
    if (splitMatch) {
      const fixedEmpId = splitMatch[1]
        .trim()
        .replace(/\?/g, '_')
        .replace(/['\u2019´]/g, '-');
      const empName = splitMatch[2].trim();
      return `FD:STAFF:${fixedEmpId}|${empName}`;
    }
    const fixedEmpId = body.replace(/\?/g, '_').replace(/['\u2019´]/g, '-');
    return `FD:STAFF:${fixedEmpId}`;
  }

  // 2B) Courtesy Guest Pass QR payload: FD:GUEST:FD-COR-XXXXXX
  const guestMatch = cleaned.match(/^FD[:;Ññ>]GUEST[:;Ññ>](.+)$/i);
  if (guestMatch) {
    const fixedCode = guestMatch[1]
      .trim()
      .toUpperCase()
      .replace(/['\u2019´/]/g, '-')
      .replace(/\?/g, '_');
    return `FD:GUEST:${fixedCode}`;
  }

  // 3) Direct short member/guest code scanned or typed with Spanish-layout hyphen corruption
  const directCodeMatch = cleaned.match(/^FD[\-'\u2019´/]([A-Z0-9\-'\u2019´/]{1,28})$/i);
  if (directCodeMatch) {
    const fixedTail = directCodeMatch[1].toUpperCase().replace(/['\u2019´/]/g, '-');
    return `FD-${fixedTail}`;
  }

  return cleaned;
}

/**
 * Returns true if the scanned string normalizes to a FitnessDreams member QR,
 * staff clock-in QR, single-use courtesy guest QR, or official FD-XXXX code.
 */
export function looksLikeFitnessDreamsQrPayload(rawInput: string): boolean {
  const normalized = normalizeHardwareQrScan(rawInput);
  if (!normalized) return false;
  if (
    normalized.startsWith('FD:MEMBER:') ||
    normalized.startsWith('FD:STAFF:') ||
    normalized.startsWith('FD:GUEST:')
  ) {
    return true;
  }
  return /^FD-[A-Z0-9\-]{2,28}$/.test(normalized);
}

/**
 * Classifies whether a sequence of keystroke timestamps came from a rapid
 * hardware HID QR scanner burst (typically 2-35ms between chars) rather than
 * manual human keyboard typing.
 */
export function isLikelyHardwareScannerBurst(
  timestampsMs: number[],
  options?: { minChars?: number; maxAvgGapMs?: number; maxTotalDurationMs?: number }
): boolean {
  const minChars = options?.minChars ?? 4;
  const maxAvgGapMs = options?.maxAvgGapMs ?? 65;
  const maxTotalDurationMs = options?.maxTotalDurationMs ?? 1800;

  if (timestampsMs.length < minChars) return false;
  const totalDuration = timestampsMs[timestampsMs.length - 1] - timestampsMs[0];
  if (totalDuration < 0 || totalDuration > maxTotalDurationMs) return false;

  const gaps = timestampsMs.length - 1;
  if (gaps <= 0) return false;
  const avgGap = totalDuration / gaps;
  return avgGap <= maxAvgGapMs;
}
