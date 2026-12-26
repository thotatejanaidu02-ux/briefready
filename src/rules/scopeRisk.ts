/**
 * Scope-risk detection for BriefReady.
 * Rule-based, client-side only. No AI, no API, no server, no new libraries.
 */

export interface ScopeRisk {
  id: string;
  rating: 'High' | 'Medium' | 'Low';
  label: string;
  quote: string;
  start: number;
  end: number;
  reason: string;
  question: string;
}

/**
 * Find all regex matches in text, returning match objects with positions.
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
 * Clean a budget amount string to a number.
 * Handles: ₹10,000, Rs 10,000, Rs. 10000, INR 10000, $500, 15k
 */
function cleanAmount(amountStr: string): number | null {
  const cleaned = amountStr.replace(/[^0-9.,kK]/g, '');
  if (!cleaned) return null;

  if (/k/i.test(cleaned)) {
    const numPart = cleaned.replace(/[kK.,]/g, '');
    const num = parseInt(numPart, 10);
    return isNaN(num) ? null : num * 1000;
  }

  const numPart = cleaned.replace(/[,.]/g, '');
  const num = parseInt(numPart, 10);
  return isNaN(num) ? null : num;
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
 * Detect scope risks in a client request.
 * Returns a list of risks, each with rating, label, quote, positions, reason, and question.
 */
export function detectScopeRisks(text: string): ScopeRisk[] {
  const risks: ScopeRisk[] = [];
  const trimmed = text.trim();
  if (!trimmed) return risks;

  // ------------------------------------------------------------------
  // 1. Contradictions — Budgets (High)
  // ------------------------------------------------------------------
  const budgetPatterns = [
    /₹\s*\d[\d,]*(\.\d+)?/gi,
    /Rs\.?\s*\d[\d,]*(\.\d+)?/gi,
    /INR\s*\d[\d,]*(\.\d+)?/gi,
    /\$\s*\d[\d,]*(\.\d+)?/gi,
    /(budget|cost|price).{0,30}?\d+k/gi,
    /\d+k.{0,30}?(budget|cost|price)/gi,
  ];

  const budgetMatches: Array<{ match: string; index: number; amount: number }> = [];
  for (const pattern of budgetPatterns) {
    for (const m of findAllMatches(trimmed, pattern)) {
      const amount = cleanAmount(m.match);
      if (amount !== null) {
        budgetMatches.push({ match: m.match, index: m.index, amount });
      }
    }
  }

  const uniqueBudgetAmounts = [...new Set(budgetMatches.map((b) => b.amount))];
  if (uniqueBudgetAmounts.length >= 2) {
    for (const b of budgetMatches) {
      risks.push({
        id: `scope-contradiction-budget-${b.index}`,
        rating: 'High',
        label: 'Contradictory budgets',
        quote: b.match,
        start: b.index,
        end: b.index + b.match.length,
        reason: `Multiple budget amounts found: ${uniqueBudgetAmounts.join(', ')}`,
        question: 'What is your confirmed budget for this project?',
      });
    }
  }

  // ------------------------------------------------------------------
  // 2. Contradictions — Dates (High)
  // ------------------------------------------------------------------
  const datePatterns = [
    /\b\d{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/gi,
    /\b(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2}\b/gi,
    /\b\d{1,2}[-/]\d{1,2}[-/]\d{2,4}\b/g,
  ];

  const dateMatches: Array<{ match: string; index: number }> = [];
  for (const pattern of datePatterns) {
    for (const m of findAllMatches(trimmed, pattern)) {
      dateMatches.push({ match: m.match, index: m.index });
    }
  }

  const uniqueDates = [...new Set(dateMatches.map((d) => d.match.toLowerCase()))];
  if (uniqueDates.length >= 2) {
    for (const d of dateMatches) {
      risks.push({
        id: `scope-contradiction-date-${d.index}`,
        rating: 'High',
        label: 'Contradictory dates',
        quote: d.match,
        start: d.index,
        end: d.index + d.match.length,
        reason: `Multiple dates found: ${uniqueDates.join(', ')}`,
        question: 'What is your confirmed deadline or completion date?',
      });
    }
  }

  // ------------------------------------------------------------------
  // 3. Contradictions — Page counts (High)
  // ------------------------------------------------------------------
  const pageCountPattern = /\b(?:max|up to)?\s*\d+\s+pages?\b/gi;
  const pageMatches: Array<{ match: string; index: number; count: number }> = [];
  for (const m of findAllMatches(trimmed, pageCountPattern)) {
    const countMatch = m.match.match(/\d+/);
    if (countMatch) {
      pageMatches.push({
        match: m.match,
        index: m.index,
        count: parseInt(countMatch[0], 10),
      });
    }
  }

  const uniquePageCounts = [...new Set(pageMatches.map((p) => p.count))];
  if (uniquePageCounts.length >= 2) {
    for (const p of pageMatches) {
      risks.push({
        id: `scope-contradiction-pages-${p.index}`,
        rating: 'High',
        label: 'Contradictory page counts',
        quote: p.match,
        start: p.index,
        end: p.index + p.match.length,
        reason: `Multiple page counts found: ${uniquePageCounts.join(', ')}`,
        question: 'How many pages do you need in total?',
      });
    }
  }

  // ------------------------------------------------------------------
  // 4. Simple vs big (High)
  // ------------------------------------------------------------------
  const minimisingWords = ['simple', 'small', 'basic'];
  const minimisingRegex = new RegExp(`\\b(${minimisingWords.join('|')})\\b`, 'gi');
  const minimisingMatches = findAllMatches(trimmed, minimisingRegex);

  const featureWords = [
    'website', 'web page', 'webpage', 'app', 'mobile app', 'logo', 'dashboard',
    'login', 'signup', 'sign up', 'register', 'search', 'filter', 'sort',
    'payment', 'cart', 'checkout', 'profile', 'settings', 'notification',
    'email', 'sms', 'chat', 'comment', 'review', 'rating', 'share', 'follow',
    'message', 'post', 'upload', 'download', 'print', 'save', 'delete', 'edit',
    'create', 'update', 'view', 'list', 'booking', 'appointment', 'calendar',
    'gallery', 'portfolio', 'testimonial', 'blog', 'news', 'forum', 'ticket',
    'order', 'invoice', 'receipt', 'certificate', 'badge', 'reward', 'coupon',
    'discount', 'promo', 'affiliate', 'referral', 'language', 'currency',
    'tax', 'shipping', 'tracking', 'inventory', 'supplier', 'vendor',
    'customer', 'member', 'subscriber', 'newsletter', 'subscription', 'plan',
    'pricing', 'trial', 'demo', 'backup', 'restore', 'security', 'encryption',
    'authentication', 'permission', 'role', 'audit', 'history', 'version',
    'schedule', 'task', 'workflow', 'approval', 'signature', 'document',
    'file', 'image', 'video', 'audio', 'template', 'theme', 'layout', 'design',
    'analytics', 'metrics', 'report', 'export', 'import', 'migration',
    'hosting', 'domain', 'ssl', 'dns', 'contact form', 'online store',
    'e-commerce', 'customer portal',
  ];

  let featureCount = 0;
  for (const word of featureWords) {
    const regex = new RegExp(`\\b${word.replace(/ /g, '\\s+')}\\b`, 'gi');
    const matches = trimmed.match(regex);
    if (matches) {
      featureCount += matches.length;
    }
  }

  const hasFullOrComplete = /\b(full|complete)\b/gi.test(trimmed);

  if (minimisingMatches.length > 0) {
    for (const m of minimisingMatches) {
      if (featureCount >= 5 || hasFullOrComplete) {
        risks.push({
          id: `scope-simple-vs-big-${m.index}`,
          rating: 'High',
          label: 'Simple vs big scope',
          quote: m.match,
          start: m.index,
          end: m.index + m.match.length,
          reason: `Minimising word "${m.match}" used with ${featureCount} feature indicators or "full/complete"`,
          question: 'Is this a simple project or a comprehensive one with many features?',
        });
      }
    }
  }

  // ------------------------------------------------------------------
  // 5. Open-ended scope (Medium)
  // ------------------------------------------------------------------
  const openEndedPatterns = [
    /\betc\b/gi,
    /\band more\b/gi,
    /\band so on\b/gi,
    /\banything else\b/gi,
    /\bwhatever you think\b/gi,
  ];

  for (const pattern of openEndedPatterns) {
    for (const m of findAllMatches(trimmed, pattern)) {
      risks.push({
        id: `scope-open-ended-${m.index}`,
        rating: 'Medium',
        label: 'Open-ended scope',
        quote: m.match,
        start: m.index,
        end: m.index + m.match.length,
        reason: `Open-ended term "${m.match}" suggests undefined scope`,
        question: 'Can you provide a complete list of all requirements?',
      });
    }
  }

  // ------------------------------------------------------------------
  // 6. Unlimited revisions (High)
  // ------------------------------------------------------------------
  const unlimitedRevisionPatterns = [
    /\bunlimited changes\b/gi,
    /\bunlimited revisions\b/gi,
    /\buntil I am happy\b/gi,
    /\buntil I am satisfied\b/gi,
  ];

  for (const pattern of unlimitedRevisionPatterns) {
    for (const m of findAllMatches(trimmed, pattern)) {
      if (isNegatedInClause(trimmed, m.index)) continue;
      risks.push({
        id: `scope-unlimited-revisions-${m.index}`,
        rating: 'High',
        label: 'Unlimited revisions',
        quote: m.match,
        start: m.index,
        end: m.index + m.match.length,
        reason: `Unlimited revision term "${m.match}" creates open-ended commitment`,
        question: 'How many rounds of revisions are included?',
      });
    }
  }

  // ------------------------------------------------------------------
  // 7. Big-product comparison (Medium)
  // ------------------------------------------------------------------
  const productNames = [
    'Amazon', 'Uber', 'Airbnb', 'Netflix', 'Facebook', 'Instagram',
    'Flipkart', 'Zomato', 'Swiggy', 'YouTube', 'WhatsApp',
  ];
  const productPattern = new RegExp(
    `\\b(?:like|similar to)\\s+(${productNames.join('|')})\\b`,
    'gi'
  );

  for (const m of findAllMatches(trimmed, productPattern)) {
    const productName = m.match.split(' ').pop() || '';
    risks.push({
      id: `scope-big-product-${m.index}`,
      rating: 'Medium',
      label: 'Big-product comparison',
      quote: m.match,
      start: m.index,
      end: m.index + m.match.length,
      reason: `Comparison to "${productName}" sets unrealistic expectations`,
      question: 'Which specific features from that product do you need?',
    });
  }

  // ------------------------------------------------------------------
  // 8. Minimising words (Low)
  // ------------------------------------------------------------------
  const minimisingPhrasePatterns = [
    /\bjust a small change\b/gi,
    /\bonly a quick feature\b/gi,
    /\bjust a simple\b/gi,
  ];

  for (const pattern of minimisingPhrasePatterns) {
    for (const m of findAllMatches(trimmed, pattern)) {
      risks.push({
        id: `scope-minimising-${m.index}`,
        rating: 'Low',
        label: 'Minimising language',
        quote: m.match,
        start: m.index,
        end: m.index + m.match.length,
        reason: `Minimising phrase "${m.match}" may underestimate complexity`,
        question: 'Can you describe this change in more detail?',
      });
    }
  }

  return risks;
}

/**
 * Determine the overall scope risk level from a list of risks.
 * High if any High risk, Medium if Medium but no High, otherwise Low.
 */
export function getScopeRiskLevel(risks: ScopeRisk[]): 'High' | 'Medium' | 'Low' {
  if (risks.some((r) => r.rating === 'High')) return 'High';
  if (risks.some((r) => r.rating === 'Medium')) return 'Medium';
  return 'Low';
}
