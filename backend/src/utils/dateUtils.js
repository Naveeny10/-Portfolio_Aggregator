/**
 * Date Utility Functions
 * Normalizes dates from various formats across all 3 data sources
 * into consistent ISO 8601 strings.
 */

/**
 * Parse MF Central date format: "18-DEC-2025" → ISO string
 */
function parseMFCentralDate(dateStr) {
  if (!dateStr) return null;
  const months = {
    JAN: 0, FEB: 1, MAR: 2, APR: 3, MAY: 4, JUN: 5,
    JUL: 6, AUG: 7, SEP: 8, OCT: 9, NOV: 10, DEC: 11,
  };
  const parts = dateStr.trim().split('-');
  if (parts.length !== 3) return null;

  const day = parseInt(parts[0], 10);
  const month = months[parts[1].toUpperCase()];
  const year = parseInt(parts[2], 10);

  if (isNaN(day) || month === undefined || isNaN(year)) return null;
  return new Date(year, month, day).toISOString();
}

/**
 * Parse epoch milliseconds (used in AA data) → ISO string
 */
function parseEpochMs(epochMs) {
  if (!epochMs && epochMs !== 0) return null;
  const ts = typeof epochMs === 'string' ? parseInt(epochMs, 10) : epochMs;
  if (isNaN(ts)) return null;
  return new Date(ts).toISOString();
}

/**
 * Parse ISO/RFC timestamp (used in order.json) → ISO string
 * e.g. "2026-04-05T21:10:00Z" → already ISO, just validate
 */
function parseISODate(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null;
  return d.toISOString();
}

/**
 * Parse settlement date format from order.json:
 * "2026-04-06 02:40:00.165319 +0530 IST" → ISO string
 */
function parseSettlementDate(dateStr) {
  if (!dateStr) return null;
  // Take the first 19 chars and the timezone offset
  const cleaned = dateStr.replace(' IST', '').trim();
  // Try to parse "2026-04-06 02:40:00.165319 +0530"
  const parts = cleaned.match(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2}:\d{2})/);
  if (!parts) return null;
  const d = new Date(`${parts[1]}T${parts[2]}Z`);
  if (isNaN(d.getTime())) return null;
  return d.toISOString();
}

/**
 * Extract just the date portion (YYYY-MM-DD) from any ISO string
 */
function toDateOnly(isoString) {
  if (!isoString) return null;
  return isoString.split('T')[0];
}

module.exports = {
  parseMFCentralDate,
  parseEpochMs,
  parseISODate,
  parseSettlementDate,
  toDateOnly,
};
