/**
 * List of vague, subjective words that trigger an "Unclear" tag.
 * These are words a client might use that need clarification.
 * Every entry is matched case-insensitively against the original text.
 */
export const VAGUE_WORDS: string[] = [
  'modern',
  'simple',
  'quick',
  'quickly',
  'fast',
  'asap',
  'awesome',
  'great',
  'good',
  'nice',
  'professional',
  'clean',
  'minimal',
  'creative',
  'unique',
  'best',
  'top',
  'amazing',
  'stunning',
  'elegant',
  'sleek',
  'user-friendly',
  'user friendly',
  'responsive',
  'cool',
  'pretty',
  'beautiful',
  'sophisticated',
  'high-quality',
  'high quality',
  'premium',
];

/**
 * Escape special regex characters in a string.
 */
export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Build a regex that matches a vague word as a whole word (or phrase),
 * case-insensitive, with word boundaries.
 */
export function buildVagueWordRegex(word: string): RegExp {
  const escaped = escapeRegExp(word.trim());
  // Allow word boundaries; for multi-word phrases, match the phrase as-is
  return new RegExp(`\\b${escaped}\\b`, 'gi');
}
