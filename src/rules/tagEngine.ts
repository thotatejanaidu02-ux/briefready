import { VAGUE_WORDS, buildVagueWordRegex } from './vagueWords';
import { findMissingDecisions } from './missingDecisions';
import { ScopeRisk } from './scopeRisk';
import {
  isClientRequest,
  detectProjectType,
  getTypeSpecificQuestions,
  ProjectType,
} from './inputCheck';

export type ReviewTag = 'confirmed' | 'unclear' | 'missing';

export interface ReviewPoint {
  id: string;
  tag: ReviewTag;
  label: string;
  quote: string;            // exact words quoted from the original text
  question?: string;        // for missing/unclear: question to ask client
  highlightStart: number;   // character start position in original text
  highlightEnd: number;     // character end position (exclusive)
  checklistItem?: string;   // for confirmed: checklist item
}

export interface ScopeRiskQuestion {
  id: string;
  text: string;
  importance: 'High' | 'Medium' | 'Low';
  source: 'missing' | 'unclear' | 'scope';
  label?: string;
}

export interface BuildReviewResult {
  confirmed: ReviewPoint[];
  unclear: ReviewPoint[];
  missing: ReviewPoint[];
  projectType: ProjectType;
  isClientRequest: boolean;
  inputCheckReason?: string;
}

/**
 * Check if a word/phrase at a given position is negated within its clause.
 * Looks for negation words before the match in the same clause.
 */
function isNegatedInClause(text: string, matchIndex: number): boolean {
  const clauseStart = text.lastIndexOf('.', matchIndex);
  const clauseStart2 = text.lastIndexOf('!', matchIndex);
  const clauseStart3 = text.lastIndexOf('?', matchIndex);
  const start = Math.max(clauseStart, clauseStart2, clauseStart3, 0);

  const clause = text.slice(start, matchIndex);
  const words = clause.split(/\s+/).slice(-6);

  const negationWords = [
    'not', 'no', 'never', 'dont', 'don\'t', 'doesnt', 'doesn\'t',
    'didnt', 'didn\'t', 'wont', 'won\'t', 'cant', 'can\'t', 'cannot',
  ];

  return words.some((w) => {
    const clean = w.toLowerCase().replace(/[.,;:!?]/g, '');
    return negationWords.includes(clean);
  });
}

/**
 * Find all matches of a regex in text, returning match objects with positions.
 */
function findAllMatches(text: string, regex: RegExp): Array<{ match: string; index: number }> {
  const results: Array<{ match: string; index: number }> = [];
  let m: RegExpExecArray | null;
  const localRegex = new RegExp(regex.source, regex.flags);
  while ((m = localRegex.exec(text)) !== null) {
    results.push({ match: m[0], index: m.index });
    if (localRegex.lastIndex === m.index) {
      localRegex.lastIndex++;
    }
  }
  return results;
}

/**
 * Deliverable nouns and their labels.
 * Longer phrases listed first so they match before shorter contained phrases
 * (e.g. "mobile app" matches before "app").
 */
const DELIVERABLE_NOUNS: Array<{ noun: string; label: string; quote: string }> = [
  { noun: 'customer portal', label: 'Customer portal', quote: 'customer portal' },
  { noun: 'e-commerce site', label: 'E-commerce site', quote: 'e-commerce site' },
  { noun: 'online store', label: 'Online store', quote: 'online store' },
  { noun: 'landing page', label: 'Landing page', quote: 'landing page' },
  { noun: 'mobile app', label: 'Mobile app', quote: 'mobile app' },
  { noun: 'online shop', label: 'Online shop', quote: 'online shop' },
  { noun: 'dashboard', label: 'Dashboard', quote: 'dashboard' },
  { noun: 'web page', label: 'Web page', quote: 'web page' },
  { noun: 'website', label: 'Website', quote: 'website' },
  { noun: 'content', label: 'Content', quote: 'content' },
  { noun: 'portal', label: 'Portal', quote: 'portal' },
  { noun: 'logo', label: 'Logo', quote: 'logo' },
  { noun: 'app', label: 'App', quote: 'app' },
];

/**
 * Action verbs that indicate a deliverable request.
 */
const DELIVERABLE_VERBS = ['need', 'want', 'looking for', 'build', 'create', 'make', 'design', 'develop'];

/**
 * Conflict indicators: words/phrases that signal deliverables are offered
 * as alternatives or disagreements rather than joint requirements.
 */
const CONFLICT_INDICATORS = [
  /\bwhereas\b/i,
  /\bbut I think\b/i,
  /\bnot sure if\b/i,
  /\bor\b/i,
];

function hasConflictIndicators(text: string): boolean {
  return CONFLICT_INDICATORS.some((regex) => regex.test(text));
}

function isDeliverablePoint(p: { label: string }): boolean {
  return [
    'Website', 'App', 'Logo', 'Content', 'Online store',
    'Landing page', 'Web page', 'Portal', 'Dashboard',
    'Mobile app', 'Online shop', 'E-commerce site',
    'Customer portal',
  ].includes(p.label);
}

const NEGATION_WORDS = [
  'not', 'no', 'never', 'dont', 'don\'t', 'doesnt', 'doesn\'t',
  'didnt', 'didn\'t', 'wont', 'won\'t', 'cant', 'can\'t', 'cannot',
];

/**
 * Detect confirmed deliverables, budgets, and dates from the text.
 * Respects negation per clause. Longer phrases match first.
 */
function detectConfirmed(text: string): ReviewPoint[] {
  const points: ReviewPoint[] = [];
  const coveredRanges: { start: number; end: number }[] = [];

  // --- Deliverables (longest phrases first) ---
  for (const noun of DELIVERABLE_NOUNS) {
    const nounRegex = new RegExp(`\\b${noun.noun.replace(/ /g, '\\s+')}\\b`, 'gi');
    const matches = findAllMatches(text, nounRegex);

    for (const m of matches) {
      // Skip if this match overlaps with an already-covered longer phrase
      if (coveredRanges.some((r) => m.index < r.end && m.index + m.match.length > r.start)) {
        continue;
      }

      // Check if a deliverable verb appears nearby before the match
      const contextStart = Math.max(0, m.index - 200);
      const context = text.slice(contextStart, m.index);
      const verbFound = DELIVERABLE_VERBS.some((v) => {
        const vRegex = new RegExp(`\\b${v.replace(/ /g, '\\s+')}\\b`, 'gi');
        return vRegex.test(context);
      });

      if (!verbFound) continue;

      // Check negation
      if (isNegatedInClause(text, m.index)) continue;

      coveredRanges.push({ start: m.index, end: m.index + m.match.length });

      points.push({
        id: `confirmed-${noun.noun.replace(/\s+/g, '-')}`,
        tag: 'confirmed',
        label: noun.label,
        quote: noun.quote,
        highlightStart: m.index,
        highlightEnd: m.index + m.match.length,
        checklistItem: `${noun.label} deliverable confirmed`,
      });
    }
  }

  // --- Budget ---
  const budgetPatterns = [
    // ₹10,000
    /₹\s*\d[\d,]*(\.\d+)?/gi,
    // Rs 10,000 / Rs. 10000
    /Rs\.?\s*\d[\d,]*(\.\d+)?/gi,
    // INR 10000
    /INR\s*\d[\d,]*(\.\d+)?/gi,
    // $500
    /\$\s*\d[\d,]*(\.\d+)?/gi,
    // 15000 rupees
    /\d[\d,]*\s*rupees\b/gi,
    // "15k" near budget/cost/price
    /(budget|cost|price).{0,30}?\d+k/gi,
    /\d+k.{0,30}?(budget|cost|price)/gi,
  ];

  for (const pattern of budgetPatterns) {
    const matches = findAllMatches(text, pattern);
    for (const m of matches) {
      // Only treat as budget if it's near a budget/cost/price word, or is a currency symbol amount
      const isCurrency = /^[₹$]/.test(m.match) || /^Rs\.?\s/.test(m.match) || /^INR\s/.test(m.match) || /rupees\b/i.test(m.match);
      const hasBudgetWord = /budget|cost|price/i.test(m.match);

      if (!isCurrency && !hasBudgetWord) continue;

      // Check negation in the surrounding context
      const contextStart = Math.max(0, m.index - 50);
      const context = text.slice(contextStart, m.index);
      const negated = NEGATION_WORDS.some((w) => {
        const clean = w.toLowerCase().replace(/[.,;:!?]/g, '');
        return context.toLowerCase().includes(clean);
      });

      if (negated) continue;

      const already = points.some((p) => p.id === 'confirmed-budget');
      if (!already) {
        points.push({
          id: 'confirmed-budget',
          tag: 'confirmed',
          label: 'Budget or price',
          quote: m.match.trim(),
          highlightStart: m.index,
          highlightEnd: m.index + m.match.length,
          checklistItem: 'Budget or price stated',
        });
      }
    }
  }

  // --- Dates ---
  const datePatterns = [
    // 25 December, 20 Jan
    /\b\d{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/gi,
    // Jan 20
    /\b(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2}\b/gi,
    // 25/12/2026, 25-12-2026
    /\b\d{1,2}[-/]\d{1,2}[-/]\d{2,4}\b/g,
    // by Friday, by Monday, etc.
    /\bby\s+(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b/gi,
    // by 25 December, by Jan 20
    /\bby\s+\d{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/gi,
    /\bby\s+(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2}\b/gi,
    // before 5 Jan
    /\bbefore\s+\d{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/gi,
    // within 2 weeks, within 10 days
    /\bwithin\s+\d+\s+(?:day|days|week|weeks|month|months)\b/gi,
    // in 10 days, in 2 weeks
    /\bin\s+\d+\s+(?:day|days|week|weeks|month|months)\b/gi,
  ];

  for (const pattern of datePatterns) {
    const matches = findAllMatches(text, pattern);
    for (const m of matches) {
      if (isNegatedInClause(text, m.index)) continue;

      const already = points.some((p) => p.id === 'confirmed-date');
      if (!already) {
        points.push({
          id: 'confirmed-date',
          tag: 'confirmed',
          label: 'Date or deadline',
          quote: m.match.trim(),
          highlightStart: m.index,
          highlightEnd: m.index + m.match.length,
          checklistItem: 'Date or deadline stated in the request',
        });
      }
    }
  }

  // --- Feature / limit detection (Confirmed only when stated) ---
  // Contact form
  const contactFormRegex = /\bcontact\s+form\b/gi;
  const contactMatches = findAllMatches(text, contactFormRegex);
  for (const m of contactMatches) {
    if (isNegatedInClause(text, m.index)) continue;
    const already = points.some((p) => p.id === 'confirmed-contact-form');
    if (!already) {
      points.push({
        id: 'confirmed-contact-form',
        tag: 'confirmed',
        label: 'Contact form',
        quote: m.match.trim(),
        highlightStart: m.index,
        highlightEnd: m.index + m.match.length,
        checklistItem: 'Contact form requirement confirmed',
      });
    }
  }

  // Login / sign up
  const loginRegex = /\b(?:sign\s*up|signup|sign-up|login)\b/gi;
  const loginMatches = findAllMatches(text, loginRegex);
  for (const m of loginMatches) {
    if (isNegatedInClause(text, m.index)) continue;
    const already = points.some((p) => p.id === 'confirmed-login');
    if (!already) {
      points.push({
        id: 'confirmed-login',
        tag: 'confirmed',
        label: 'Login / sign up',
        quote: m.match.trim(),
        highlightStart: m.index,
        highlightEnd: m.index + m.match.length,
        checklistItem: 'Login / authentication requirement confirmed',
      });
    }
  }

  // Page limits: "max 5 pages", "up to 5 pages", "5 pages"
  const pageLimitRegex = /\b(?:max|up to)?\s*\d+\s+pages?\b/gi;
  const pageMatches = findAllMatches(text, pageLimitRegex);
  for (const m of pageMatches) {
    if (isNegatedInClause(text, m.index)) continue;
    const already = points.some((p) => p.id === 'confirmed-page-limit');
    if (!already) {
      points.push({
        id: 'confirmed-page-limit',
        tag: 'confirmed',
        label: 'Page limit',
        quote: m.match.trim(),
        highlightStart: m.index,
        highlightEnd: m.index + m.match.length,
        checklistItem: 'Maximum page limit confirmed',
      });
    }
  }

  return points;
}

/**
 * Detect vague words → Unclear points. Respects negation.
 */
function detectUnclear(text: string): ReviewPoint[] {
  const points: ReviewPoint[] = [];
  const seen = new Set<string>();

  for (const word of VAGUE_WORDS) {
    const regex = buildVagueWordRegex(word);
    const matches = findAllMatches(text, regex);

    for (const m of matches) {
      const key = m.match.toLowerCase();
      if (seen.has(key)) continue;

      // Negated vague word is not Unclear
      if (isNegatedInClause(text, m.index)) continue;

      seen.add(key);
      points.push({
        id: `unclear-${key.replace(/\s+/g, '-')}`,
        tag: 'unclear',
        label: `What does "${m.match}" mean?`,
        quote: m.match,
        question: `Can you clarify what you mean by "${m.match}"?`,
        highlightStart: m.index,
        highlightEnd: m.index + m.match.length,
      });
    }
  }

  return points;
}

/**
 * Normalize a string for quote comparison: lowercase and collapse whitespace.
 */
function normalizeForQuote(text: string): string {
  return text.toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * Verify that each point's quoted phrase appears exactly (case-insensitive,
 * whitespace-normalized) in the original text. Points whose quotes are not
 * found in the original are dropped. Missing points (quote === 'not stated')
 * are always kept since they represent decisions never made.
 */
export function verifyQuotes(
  original: string,
  points: ReviewPoint[]
): ReviewPoint[] {
  const normalizedOriginal = normalizeForQuote(original);

  return points.filter((p) => {
    // Missing points have no quote from the original — always keep.
    if (p.quote === 'not stated') {
      return true;
    }
    // Empty quotes are dropped.
    if (!p.quote.trim()) {
      return false;
    }
    const normalizedQuote = normalizeForQuote(p.quote);
    if (!normalizedQuote) {
      return false;
    }
    return normalizedOriginal.includes(normalizedQuote);
  });
}

/**
 * Build the full review from the input text, with input check and project type detection.
 */
export function buildReview(text: string): BuildReviewResult {
  const trimmed = text.trim();

  // Input check: if not a client request, return empty results
  const inputCheck = isClientRequest(trimmed);
  if (!inputCheck.isClientRequest) {
    return {
      confirmed: [],
      unclear: [],
      missing: [],
      projectType: null,
      isClientRequest: false,
      inputCheckReason: inputCheck.reason,
    };
  }

  if (!trimmed) {
    return { confirmed: [], unclear: [], missing: [], projectType: null, isClientRequest: true };
  }

  let confirmed = detectConfirmed(trimmed);
  let unclear = detectUnclear(trimmed);
  const missingDecisions = findMissingDecisions(trimmed);

  // Quote verification: drop any point whose quoted text is not in the original.
  confirmed = verifyQuotes(trimmed, confirmed);
  unclear = verifyQuotes(trimmed, unclear);

  // Conflict detection: if different deliverables are offered as alternatives
  // or disagreements, tag them Unclear instead of Confirmed.
  if (hasConflictIndicators(trimmed)) {
    const confirmedDeliverables = confirmed.filter(isDeliverablePoint);
    if (confirmedDeliverables.length >= 2) {
      const conflictOptions = confirmedDeliverables.map((p) => p.quote).join(' or ');
      const conflictQuestion = `Which one do you want: ${conflictOptions}?`;

      const conflictingUnclear: ReviewPoint[] = confirmedDeliverables.map((p) => ({
        ...p,
        tag: 'unclear' as ReviewTag,
        label: `Which deliverable — ${conflictOptions}?`,
        question: conflictQuestion,
      }));

      confirmed = confirmed.filter((p) => !isDeliverablePoint(p));
      unclear = [...unclear, ...conflictingUnclear];
    }
  }

  // Project type detection
  const projectType = detectProjectType(trimmed);

  // Confirmation flags for filtering missing decisions
  const hasConfirmedDate = confirmed.some((p) => p.id === 'confirmed-date');
  const hasConfirmedBudget = confirmed.some((p) => p.id === 'confirmed-budget');
  const hasConfirmedContactForm = confirmed.some(
    (p) => p.id === 'confirmed-contact-form'
  );
  const hasConfirmedLogin = confirmed.some((p) => p.id === 'confirmed-login');
  const hasConfirmedFeature =
    hasConfirmedContactForm || hasConfirmedLogin;
  const hasConfirmedPageLimit = confirmed.some(
    (p) => p.id === 'confirmed-page-limit'
  );

  const missing: ReviewPoint[] = [];
  for (const d of missingDecisions) {
    // Skip deadline if a date is confirmed
    if (d.id === 'deadline' && hasConfirmedDate) continue;
    // Skip budget if a budget is confirmed (amount stated, not just keyword)
    if (d.id === 'budget' && hasConfirmedBudget) continue;
    // Skip features if contact form or login is confirmed
    if (d.id === 'features' && hasConfirmedFeature) continue;
    // Skip pages if a page limit is confirmed
    if (d.id === 'pages' && hasConfirmedPageLimit) continue;
    // Logo and website requests do not produce pages, features, or platform questions
    if (projectType === 'logo' && (d.id === 'pages' || d.id === 'features')) continue;
    if ((projectType === 'website' || projectType === 'logo' || projectType === 'both') && d.id === 'platform') continue;

    missing.push({
      id: `missing-${d.id}`,
      tag: 'missing',
      label: d.label,
      quote: 'not stated',
      question: d.question,
      highlightStart: -1,
      highlightEnd: -1,
      checklistItem: d.checklistItem,
    });
  }

  // Budget is confirmed only when an amount is stated (e.g. "budget 20k", "$500").
  // A price question like "how much would it cost?" does NOT confirm budget.
  // findMissingDecisions may filter out budget just because the word "cost"/"budget" appears;
  // restore it to missing when no amount was confirmed.
  if (!hasConfirmedBudget && !missing.some((p) => p.id === 'missing-budget')) {
    missing.push({
      id: 'missing-budget',
      tag: 'missing',
      label: 'Budget or price range',
      quote: 'not stated',
      question: 'What is your budget?',
      highlightStart: -1,
      highlightEnd: -1,
      checklistItem: 'Budget discussed',
    });
  }

  // Add type-specific missing decisions
  if (projectType === 'logo' || projectType === 'both') {
    const logoQuestions = getTypeSpecificQuestions('logo');
    logoQuestions.forEach((q, i) => {
      // Skip Budget and Deadline - already covered by existing missingDecisions
      if (q.label === 'Budget' || q.label === 'Deadline') return;
      missing.push({
        id: `missing-logo-${i}`,
        tag: 'missing',
        label: q.label,
        quote: 'not stated',
        question: q.question,
        highlightStart: -1,
        highlightEnd: -1,
        checklistItem: q.checklistItem,
      });
    });
  }

  return { confirmed, unclear, missing, projectType, isClientRequest: true };
}

/**
 * Generate the draft brief with new sections.
 */
export function generateBrief(
  confirmed: ReviewPoint[],
  unclear: ReviewPoint[],
  missing: ReviewPoint[],
  originalText: string,
  scopeRisks?: ScopeRisk[],
  projectType?: ProjectType
): string {
  const lines: string[] = [];

  lines.push('=== PROJECT BRIEF (DRAFT) ===');
  lines.push('');

  // Original request
  lines.push('Original request:');
  lines.push(`"${originalText}"`);
  lines.push('');

  // Project type
  lines.push('Project type:');
  if (projectType === 'website') {
    lines.push('- Website');
  } else if (projectType === 'logo') {
    lines.push('- Logo');
  } else if (projectType === 'both') {
    lines.push('- Website and Logo');
  } else {
    lines.push('- Not yet specified');
  }
  lines.push('');

  // Confirmed
  lines.push('Confirmed requirements:');
  const confirmedDeliverables = confirmed.filter((p) =>
    p.label === 'Website' || p.label === 'App' || p.label === 'Logo' ||
    p.label === 'Content' || p.label === 'Online store' || p.label === 'Landing page' ||
    p.label === 'Web page' || p.label === 'Portal' || p.label === 'Dashboard' ||
    p.label === 'Mobile app' || p.label === 'Online shop' || p.label === 'E-commerce site' ||
    p.label === 'Customer portal'
  );
  const confirmedOther = confirmed.filter((p) =>
    p.label !== 'Website' && p.label !== 'App' && p.label !== 'Logo' &&
    p.label !== 'Content' && p.label !== 'Online store' && p.label !== 'Landing page' &&
    p.label !== 'Web page' && p.label !== 'Portal' && p.label !== 'Dashboard' &&
    p.label !== 'Mobile app' && p.label !== 'Online shop' && p.label !== 'E-commerce site' &&
    p.label !== 'Customer portal'
  );

  if (confirmedDeliverables.length > 0) {
    confirmedDeliverables.forEach((p) => {
      lines.push(`- ${p.label} — "${p.quote}"`);
    });
  } else {
    lines.push('- None identified yet');
  }
  if (confirmedOther.length > 0) {
    confirmedOther.forEach((p) => {
      lines.push(`- ${p.label} — "${p.quote}"`);
    });
  }
  lines.push('');

  // Unclear
  lines.push('Unclear wording:');
  if (unclear.length > 0) {
    unclear.forEach((p) => {
      lines.push(`- "${p.quote}" — ${p.label}`);
      if (p.question) {
        lines.push(`  Question: ${p.question}`);
      }
    });
  } else {
    lines.push('- None identified yet');
  }
  lines.push('');

  // Missing
  lines.push('Missing decisions:');
  if (missing.length > 0) {
    missing.forEach((p) => {
      lines.push(`- ${p.label}`);
      if (p.question) {
        lines.push(`  Question: ${p.question}`);
      }
    });
  } else {
    lines.push('- None identified yet');
  }
  lines.push('');

  // Scope risks
  lines.push('Scope risks:');
  if (scopeRisks && scopeRisks.length > 0) {
    scopeRisks.forEach((r) => {
      lines.push(`- [${r.rating}] ${r.label} — "${r.quote}"`);
      lines.push(`  Question: ${r.question}`);
    });
  } else {
    lines.push('- None identified');
  }
  lines.push('');

  // Deliverables (only real deliverables)
  lines.push('Deliverables:');
  if (confirmedDeliverables.length > 0) {
    lines.push(confirmedDeliverables.map((p) => p.label).join(', '));
  } else {
    lines.push('Not yet specified');
  }
  lines.push('');

  // Checklist
  lines.push('Checklist:');
  const checklistItems = confirmed.filter((p) => p.checklistItem);
  if (checklistItems.length > 0) {
    checklistItems.forEach((p) => {
      lines.push(`- [ ] ${p.checklistItem}`);
    });
  } else {
    // Use type-specific checklist items when no confirmed items exist
    if (projectType === 'website') {
      const websiteQuestions = getTypeSpecificQuestions('website');
      websiteQuestions.forEach((q) => {
        lines.push(`- [ ] ${q.checklistItem}`);
      });
    } else if (projectType === 'logo') {
      const logoQuestions = getTypeSpecificQuestions('logo');
      logoQuestions.forEach((q) => {
        lines.push(`- [ ] ${q.checklistItem}`);
      });
    } else {
      lines.push('- [ ] No clearly stated deliverables found. Confirm with the client.');
    }
  }
  lines.push('');

  // Draft note
  lines.push('Draft note:');
  lines.push('This is a draft. Please review the original request and confirm all details with the client.');

  return lines.join('\n');
}

/**
 * Generate the client questions from unclear, missing, and scope-risk points,
 * sorted by importance (High → Medium → Low).
 */
export function generateQuestions(
  unclear: ReviewPoint[],
  missing: ReviewPoint[],
  scopeRisks?: ScopeRisk[]
): ScopeRiskQuestion[] {
  const questions: ScopeRiskQuestion[] = [];

  missing.forEach((p) => {
    if (p.question) {
      questions.push({
        id: p.id,
        text: p.question,
        importance: 'High',
        source: 'missing',
        label: p.label,
      });
    }
  });

  unclear.forEach((p) => {
    if (p.question) {
      questions.push({
        id: p.id,
        text: p.question,
        importance: 'Medium',
        source: 'unclear',
        label: p.label,
      });
    }
  });

  if (scopeRisks) {
    scopeRisks.forEach((r) => {
      questions.push({
        id: r.id,
        text: r.question,
        importance: r.rating,
        source: 'scope',
        label: r.label,
      });
    });
  }

  const order: Record<string, number> = { High: 0, Medium: 1, Low: 2 };
  questions.sort((a, b) => order[a.importance] - order[b.importance]);

  return questions;
}

/**
 * Generate "Copy as message" text — a client-friendly message with all questions.
 */
export function generateCopyMessage(questions: { text: string; importance: string }[]): string {
  if (questions.length === 0) {
    return 'Hi! Thanks for your request. Could you please clarify a few details so I can give you an accurate quote and timeline?';
  }

  const lines: string[] = [];
  lines.push('Hi! Thanks for sending over your request. To make sure I understand everything correctly, could you please clarify the following?');
  lines.push('');
  questions.forEach((q, i) => {
    lines.push(`${i + 1}. ${q.text}`);
  });
  lines.push('');
  lines.push('Once you reply, I’ll prepare a detailed brief and quote for your approval.');
  lines.push('');
  lines.push('Thanks!');

  return lines.join('\n');
}

/**
 * Extract a budget amount from text. Handles currency symbols (₹, $, Rs, INR),
 * the word "rupees", and "Xk" notation.
 */
export function extractBudgetAmount(text: string): number | null {
  const patterns = [
    /₹\s*(\d[\d,]*)/gi,
    /Rs\.?\s*(\d[\d,]*)/gi,
    /INR\s*(\d[\d,]*)/gi,
    /\$\s*(\d[\d,]*)/gi,
    /(\d[\d,]*)\s*rupees\b/gi,
  ];
  for (const pattern of patterns) {
    const m = text.match(pattern);
    if (m) {
      const cleaned = m[0].replace(/[^0-9.,]/g, '');
      const numPart = cleaned.replace(/[,.]/g, '');
      const num = parseInt(numPart, 10);
      if (!isNaN(num)) return num;
    }
  }
  const kMatch = text.match(/(\d+)k\b/i);
  if (kMatch) {
    const n = parseInt(kMatch[1], 10);
    if (!isNaN(n)) return n * 1000;
  }
  // Plain number (e.g. "35000")
  const plainMatch = text.match(/^(\d[\d,]*)$/);
  if (plainMatch) {
    const cleaned = plainMatch[1].replace(/[,.]/g, '');
    const num = parseInt(cleaned, 10);
    if (!isNaN(num)) return num;
  }
  return null;
}

/**
 * Extract a page count from text (e.g. "5 pages", "max 10 pages").
 */
export function extractPageCount(text: string): number | null {
  const m = text.match(/(\d+)\s*pages?\b/i);
  if (m) {
    const n = parseInt(m[1], 10);
    if (!isNaN(n)) return n;
  }
  return null;
}

/**
 * Extract a deadline mention from text (e.g. "by Friday", "25 December").
 */
export function extractDeadline(text: string): string | null {
  const patterns = [
    /\bby\s+(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b/gi,
    /\bby\s+\d{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/gi,
    /\b\d{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/gi,
    /\b\d{1,2}[-/]\d{1,2}[-/]\d{2,4}\b/g,
  ];
  for (const pattern of patterns) {
    const m = text.match(pattern);
    if (m) return m[0];
  }
  return null;
}

export function getQuestionType(label: string): 'budget' | 'pages' | 'deadline' | 'other' {
  const l = label.toLowerCase();
  if (l.includes('budget') || l.includes('price')) return 'budget';
  if (l.includes('page')) return 'pages';
  if (l.includes('date') || l.includes('deadline')) return 'deadline';
  return 'other';
}

export function getOriginalValueForType(
  type: 'budget' | 'pages' | 'deadline',
  confirmedPoints: ReviewPoint[]
): string | number | null {
  if (type === 'budget') {
    const p = confirmedPoints.find((cp) => cp.id === 'confirmed-budget');
    if (p) {
      const amount = extractBudgetAmount(p.quote);
      if (amount !== null) return amount;
    }
    return null;
  }
  if (type === 'pages') {
    const p = confirmedPoints.find((cp) => cp.id === 'confirmed-page-limit');
    if (p) {
      const count = extractPageCount(p.quote);
      if (count !== null) return count;
    }
    return null;
  }
  if (type === 'deadline') {
    const p = confirmedPoints.find((cp) => cp.id === 'confirmed-date');
    if (p) {
      return p.quote;
    }
    return null;
  }
  return null;
}

export function getReplyValueForType(
  type: 'budget' | 'pages' | 'deadline',
  reply: string
): string | number | null {
  if (type === 'budget') {
    return extractBudgetAmount(reply);
  }
  if (type === 'pages') {
    return extractPageCount(reply);
  }
  if (type === 'deadline') {
    return extractDeadline(reply);
  }
  return null;
}

export function valuesDiffer(
  type: 'budget' | 'pages' | 'deadline',
  original: string | number,
  reply: string | number
): boolean {
  if (type === 'budget' || type === 'pages') {
    const o = typeof original === 'number' ? original : extractBudgetAmount(String(original));
    const r = typeof reply === 'number' ? reply : extractBudgetAmount(String(reply));
    if (o !== null && r !== null) return o !== r;
    return false;
  }
  if (type === 'deadline') {
    return String(original).toLowerCase().trim() !== String(reply).toLowerCase().trim();
  }
  return false;
}

export interface QuestionStatus {
  status: 'Empty' | 'Answered' | 'Conflicts';
  reason?: string;
}

export function getQuestionStatus(
  question: ScopeRiskQuestion,
  reply: string,
  confirmedPoints: ReviewPoint[]
): QuestionStatus {
  const trimmedReply = reply.trim();
  if (!trimmedReply) {
    return { status: 'Empty' };
  }

  const questionType = getQuestionType(question.label || '');
  if (questionType === 'other') {
    return { status: 'Answered' };
  }

  const originalValue = getOriginalValueForType(questionType, confirmedPoints);
  if (!originalValue) {
    return { status: 'Answered' };
  }

  const replyValue = getReplyValueForType(questionType, trimmedReply);
  if (!replyValue) {
    return { status: 'Answered' };
  }

  if (valuesDiffer(questionType, originalValue, replyValue)) {
    return {
      status: 'Conflicts',
      reason: `Original says "${originalValue}", reply says "${replyValue}"`,
    };
  }

  return { status: 'Answered' };
}
