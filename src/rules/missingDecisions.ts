/**
 * Important client decisions that, if not mentioned in the request,
 * are flagged as "Missing". Each entry has keywords to search for
 * (case-insensitive, whole-word) in the original text, and a question to ask the client.
 */
export interface MissingDecision {
  id: string;
  label: string;
  keywords: string[];
  question: string;
  checklistItem: string;
}

export const MISSING_DECISIONS: MissingDecision[] = [
  {
    id: 'pages',
    label: 'Number of pages or sections',
    keywords: ['page', 'section', 'pages', 'sections'],
    question: 'How many pages or sections do you need?',
    checklistItem: 'Number of pages or sections defined',
  },
  {
    id: 'features',
    label: 'Features or functionality',
    keywords: ['feature', 'functionality', 'include'],
    question: 'What should the project do? Please list the key features or functionality needed.',
    checklistItem: 'Core features and functionality listed',
  },
  {
    id: 'content',
    label: 'Content provider (text and images)',
    keywords: ['text', 'image', 'photo', 'picture', 'content', 'copy', 'provide', 'supply'],
    question: 'Who will provide the text and images — you or us?',
    checklistItem: 'Content responsibility (text and images) confirmed',
  },
  {
    id: 'deadline',
    label: 'Deadline or completion date',
    keywords: ['deadline', 'date', 'schedule', 'timeline', 'due'],
    question: 'What is your target completion date or deadline?',
    checklistItem: 'Deadline or completion date agreed',
  },
  {
    id: 'budget',
    label: 'Budget or price range',
    keywords: ['budget', 'cost', 'price'],
    question: 'What is your budget for this project?',
    checklistItem: 'Budget or price range discussed',
  },
  {
    id: 'platform',
    label: 'Platform or technology',
    keywords: ['wordpress', 'shopify', 'react', 'html', 'website', 'web', 'app', 'mobile', 'ios', 'android'],
    question: 'Do you have a preferred platform or technology (e.g., WordPress, Shopify, custom code)?',
    checklistItem: 'Preferred platform or technology identified',
  },
  {
    id: 'contact-form',
    label: 'Contact form',
    keywords: ['contact', 'form', 'enquiry', 'inquiry', 'message'],
    question: 'Do you need a contact form on the website?',
    checklistItem: 'Contact form requirement confirmed',
  },
  {
    id: 'login',
    label: 'Login / user authentication',
    keywords: ['login', 'sign in', 'signin', 'authenticate', 'auth', 'signup', 'sign up', 'register', 'account'],
    question: 'Do users need to log in or create accounts?',
    checklistItem: 'Login / authentication requirement confirmed',
  },
  {
    id: 'max-pages',
    label: 'Maximum number of pages',
    keywords: ['page', 'pages', 'max', 'limit', 'maximum', 'up to'],
    question: 'What is the maximum number of pages needed?',
    checklistItem: 'Maximum page limit confirmed',
  },
];

/**
 * Negation words that, when near a keyword, mean the topic is NOT decided.
 */
const NEGATION_WORDS = [
  'not', 'no', 'never', 'dont', 'don\'t', 'doesnt', 'doesn\'t',
  'didnt', 'didn\'t', 'wont', 'won\'t', 'cant', 'can\'t', 'cannot',
  'undecided', 'unsure', 'unclear',
];

/**
 * Escape special regex characters in a string.
 */
export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Build a whole-word, case-insensitive regex for a keyword.
 */
export function buildKeywordRegex(keyword: string): RegExp {
  const escaped = escapeRegExp(keyword.trim());
  return new RegExp(`\\b${escaped}\\b`, 'gi');
}

/**
 * Check if a keyword appears in the text without being negated.
 * Returns true if the keyword is present and not negated.
 * Checks both before and after the keyword for negation words.
 */
function isKeywordAddressed(text: string, keyword: string): boolean {
  const regex = buildKeywordRegex(keyword);
  const matches = [...text.matchAll(regex)];

  if (matches.length === 0) {
    return false;
  }

  // For each match, check if a negation word appears nearby (within 5 words before or after)
  for (const match of matches) {
    const start = Math.max(0, match.index - 100);
    const end = Math.min(text.length, match.index + match[0].length + 100);
    const context = text.slice(start, end);
    const wordsAround = context.split(/\s+/);

    const keywordPos = wordsAround.findIndex((w) => {
      const clean = w.toLowerCase().replace(/[.,;:!?]/g, '');
      return clean === keyword.toLowerCase();
    });

    if (keywordPos === -1) continue;

    const surrounding = [
      ...wordsAround.slice(Math.max(0, keywordPos - 5), keywordPos),
      ...wordsAround.slice(keywordPos + 1, keywordPos + 6),
    ];

    const isNegated = surrounding.some((w) => {
      const clean = w.toLowerCase().replace(/[.,;:!?]/g, '');
      return NEGATION_WORDS.includes(clean);
    });

    if (!isNegated) {
      return true;
    }
  }

  return false;
}

/**
 * Check which missing decisions are NOT addressed in the text.
 * Uses whole-word matching and respects negation.
 */
export function findMissingDecisions(text: string): MissingDecision[] {
  return MISSING_DECISIONS.filter((d) => {
    return !d.keywords.some((kw) => isKeywordAddressed(text, kw));
  });
}
