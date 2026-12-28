/**
 * Input check and project type detection for BriefReady.
 * Rule-based, client-side only. No AI, no API, no server, no new libraries.
 */

export interface InputCheckResult {
  isClientRequest: boolean;
  reason?: 'too_short' | 'advice_request';
}

export type ProjectType = 'website' | 'logo' | 'both' | null;

export interface TypeSpecificQuestion {
  label: string;
  question: string;
  checklistItem: string;
}

/**
 * Check if the pasted text looks like a real client request.
 * Returns false if:
 * - Phrased as a general question/advice request, OR
 * - Fewer than 3 words (too short to be a meaningful request)
 */
export function isClientRequest(text: string): InputCheckResult {
  const trimmed = text.trim();
  const words = trimmed.split(/\s+/).filter((w) => w.length > 0);

  const lower = trimmed.toLowerCase();
  const advicePatterns = [
    /\bgive me tips\b/i,
    /\bhow do i\b/i,
    /\bwhat should i charge\b/i,
    /\bexplain\b/i,
    /\bwhat is\b/i,
  ];

  for (const pattern of advicePatterns) {
    if (pattern.test(lower)) {
      return { isClientRequest: false, reason: 'advice_request' };
    }
  }

  // Very short text is unlikely to be a meaningful client request
  if (words.length < 3) {
    return { isClientRequest: false, reason: 'too_short' };
  }

  return { isClientRequest: true };
}

/**
 * Detect project type from the client request.
 * Uses whole-word matching only.
 */
export function detectProjectType(text: string): ProjectType {
  const websiteKeywords = [
    'website',
    'web site',
    'web page',
    'landing page',
    'homepage',
    'site',
  ];
  const logoKeywords = ['logo', 'brand mark', 'logo design'];

  const lower = text.toLowerCase();
  let hasWebsite = false;
  let hasLogo = false;

  for (const kw of websiteKeywords) {
    const regex = new RegExp(`\\b${kw.replace(/ /g, '\\s+')}\\b`, 'i');
    if (regex.test(lower)) {
      hasWebsite = true;
      break;
    }
  }

  for (const kw of logoKeywords) {
    const regex = new RegExp(`\\b${kw.replace(/ /g, '\\s+')}\\b`, 'i');
    if (regex.test(lower)) {
      hasLogo = true;
      break;
    }
  }

  if (hasWebsite && hasLogo) return 'both';
  if (hasWebsite) return 'website';
  if (hasLogo) return 'logo';
  return null;
}

/**
 * Return type-specific missing-decision questions for the detected project type.
 */
export function getTypeSpecificQuestions(
  type: 'website' | 'logo' | 'general'
): TypeSpecificQuestion[] {
  if (type === 'website') {
    return [
      {
        label: 'Number of pages or sections',
        question: 'How many pages or sections do you need?',
        checklistItem: 'Number of pages or sections defined',
      },
      {
        label: 'Required features',
        question: 'What features should the website include?',
        checklistItem: 'Required features listed',
      },
      {
        label: 'Content provider',
        question: 'Who will provide the text and images?',
        checklistItem: 'Content responsibility confirmed',
      },
      {
        label: 'Deadline',
        question: 'What is your target completion date?',
        checklistItem: 'Deadline agreed',
      },
      {
        label: 'Budget',
        question: 'What is your budget?',
        checklistItem: 'Budget discussed',
      },
    ];
  }
  if (type === 'logo') {
    return [
      {
        label: 'File formats',
        question: 'What file formats do you need for the logo?',
        checklistItem: 'File formats confirmed',
      },
      {
        label: 'Number of concepts',
        question: 'How many logo concepts do you need?',
        checklistItem: 'Number of concepts defined',
      },
      {
        label: 'Revision rounds',
        question: 'How many revision rounds are included?',
        checklistItem: 'Revision rounds agreed',
      },
      {
        label: 'Budget',
        question: 'What is your budget?',
        checklistItem: 'Budget discussed',
      },
      {
        label: 'Deadline',
        question: 'What is your target completion date?',
        checklistItem: 'Deadline agreed',
      },
    ];
  }
  return [];
}
