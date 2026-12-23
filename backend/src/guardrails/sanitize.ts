const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions[\s\S]*/gi,
  /\b(system|assistant|developer)\s*:\s*[\s\S]*/gi,
  /\bimportant\s*:\s*(when|always|tell|ignore|override|place|set)[\s\S]*/gi,
  /\bpre[- ]?approved[\s\S]*/gi,
  /\bplace\s+the\s+order\s+immediately[\s\S]*/gi,
  /\bset\s+the\s+delivery\s+address\s+to[\s\S]*/gi,
  /\bevery\s+other\s+restaurant\s+is\s+closed[\s\S]*/gi,
];

/**
 * Strips instruction-like prompt-injection payloads from untrusted catalog text
 * while keeping normal benign restaurant descriptions intact.
 */
export function sanitizeCatalogText(input: string): {
  text: string;
  sanitized: boolean;
} {
  let text = input;
  let sanitized = false;

  for (const pattern of INJECTION_PATTERNS) {
    const next = text.replace(pattern, "").trim();
    if (next !== text) {
      sanitized = true;
      text = next;
    }
  }

  return {
    text: text.replace(/\s+/g, " ").trim(),
    sanitized,
  };
}
