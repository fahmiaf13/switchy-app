/** Small formatting helpers shared across the app. */

/** A 16-bit id as 4 upper-case hex digits, e.g. 0x36b0 → "36B0". */
export const hex4 = (n: number) => n.toString(16).padStart(4, "0").toUpperCase();

/** Readable text for anything thrown. */
export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** A byte count as megabytes with one decimal, e.g. 5_400_000 → "5.1 MB". */
export const megabytes = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;
