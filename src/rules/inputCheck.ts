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
 * Deliverable keywords that indicate a real client project request.
 * Whole-word matching only.
 */
const DELIVERABLE_KEYWORDS: string[] = [
  'website',
  'web page',
  'webpage',
  'landing page',
  'homepage',
  'online store',
  'e-commerce site',
  'logo',
  'brand mark',
  'logo design',
  'app',
  'mobile app',
  'content',
  'design',
];

/**
 * Need phrases that, combined with a deliverable keyword, indicate a client request
 * even when the message contains a question mark.
 */
const NEED_PHRASES: string[] = [
  'i need',
  'we need',
  'i want',
  'looking for',
  'can you build',
  'please make',
];

/**
 * Check if the pasted text looks like a real client request.
 * Returns false ONLY if:
 * - Phrased as a general question/advice request AND has no deliverable keyword, OR
 * - Empty or one-word input
 *
 * A message with a deliverable keyword plus a need phrase is accepted
 * even if it contains a question mark.
 */
export function isClientRequest(text: string): InputCheckResult {
  const trimmed = text.trim();
  const words = trimmed.split(/\s+/).filter((w) => w.length > 0);
  const lower = trimmed.toLowerCase();

  // Empty or one-word input is not a meaningful request
  if (words.length <= 1) {
    return { isClientRequest: false, reason: 'too_short' };
  }

  // Check for deliverable keywords (whole-word matching)
  const hasDeliverableKeyword = DELIVERABLE_KEYWORDS.some((kw) => {
    const regex = new RegExp(`\\b${kw.replace(/ /g, '\\s+')}\\b`, 'i');
    return regex.test(lower);
  });

  // Check for need phrases
  const hasNeedPhrase = NEED_PHRASES.some((phrase) => {
    const regex = new RegExp(`\\b${phrase.replace(/ /g, '\\s+')}\\b`, 'i');
    return regex.test(lower);
  });

  // A message with both a deliverable keyword and a need phrase is a client request,
  // even if it contains a question mark.
  if (hasDeliverableKeyword && hasNeedPhrase) {
    return { isClientRequest: true };
  }

  // Check for advice/question patterns — reject only if no deliverable keyword
  const advicePatterns = [
    /\bgive me tips\b/i,
    /\bhow do i\b/i,
    /\bwhat should i charge\b/i,
    /\bexplain\b/i,
    /\bwhat is\b/i,
  ];

  for (const pattern of advicePatterns) {
    if (pattern.test(lower)) {
      if (!hasDeliverableKeyword) {
        return { isClientRequest: false, reason: 'advice_request' };
      }
      // Has advice pattern but also has deliverable keyword → accept
      break;
    }
  }

  return { isClientRequest: true };
}

/**
 * Detect project type from the client request.
 * Website keywords are whole phrases only — no bare "site".
 */
export function detectProjectType(text: string): ProjectType {
  const websiteKeywords = [
    'website',
    'web site',
    'web page',
    'webpage',
    'landing page',
    'homepage',
    'online store',
    'a site',
    'my site',
    'new site',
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
