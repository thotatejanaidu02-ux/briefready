import { describe, it, expect } from 'vitest';
import { detectScopeRisks, getScopeRiskLevel } from './scopeRisk';

describe('detectScopeRisks', () => {
  // --- Contradictions: Budgets (High) ---

  it('test 1: detects contradictory budgets', () => {
    const result = detectScopeRisks('Budget is Rs 10,000 and also $500');
    const risks = result.filter((r) => r.label === 'Contradictory budgets');
    expect(risks.length).toBeGreaterThan(0);
    risks.forEach((r) => expect(r.rating).toBe('High'));
  });

  it('test 2: does not flag same budget amount', () => {
    const result = detectScopeRisks('Budget is Rs 10,000 and INR 10000');
    const risks = result.filter((r) => r.label === 'Contradictory budgets');
    expect(risks.length).toBe(0);
  });

  // --- Contradictions: Dates (High) ---

  it('test 3: detects contradictory dates', () => {
    const result = detectScopeRisks('Deadline is 25 December and Jan 20');
    const risks = result.filter((r) => r.label === 'Contradictory dates');
    expect(risks.length).toBeGreaterThan(0);
    risks.forEach((r) => expect(r.rating).toBe('High'));
  });

  it('test 4: does not flag single date', () => {
    const result = detectScopeRisks('Deadline is 25 December');
    const risks = result.filter((r) => r.label === 'Contradictory dates');
    expect(risks.length).toBe(0);
  });

  // --- Contradictions: Page counts (High) ---

  it('test 5: detects contradictory page counts', () => {
    const result = detectScopeRisks('Max 5 pages and up to 10 pages');
    const risks = result.filter((r) => r.label === 'Contradictory page counts');
    expect(risks.length).toBeGreaterThan(0);
    risks.forEach((r) => expect(r.rating).toBe('High'));
  });

  it('test 6: does not flag single page count', () => {
    const result = detectScopeRisks('5 pages needed');
    const risks = result.filter((r) => r.label === 'Contradictory page counts');
    expect(risks.length).toBe(0);
  });

  // --- Simple vs big (High) ---

  it('test 7: detects simple vs big scope', () => {
    const result = detectScopeRisks(
      'I need a simple website with login, search, payment, cart, checkout, and dashboard features'
    );
    const risks = result.filter((r) => r.label === 'Simple vs big scope');
    expect(risks.length).toBeGreaterThan(0);
    risks.forEach((r) => expect(r.rating).toBe('High'));
  });

  it('test 8: does not flag simple with few features', () => {
    const result = detectScopeRisks('I need a simple logo');
    const risks = result.filter((r) => r.label === 'Simple vs big scope');
    expect(risks.length).toBe(0);
  });

  it('test 9: detects simple with complete', () => {
    const result = detectScopeRisks('I need a simple but complete website');
    const risks = result.filter((r) => r.label === 'Simple vs big scope');
    expect(risks.length).toBeGreaterThan(0);
    risks.forEach((r) => expect(r.rating).toBe('High'));
  });

  it('test 10: does not flag simple without full/complete and few features', () => {
    const result = detectScopeRisks('I need a simple website');
    const risks = result.filter((r) => r.label === 'Simple vs big scope');
    expect(risks.length).toBe(0);
  });

  // --- Open-ended scope (Medium) ---

  it('test 11: detects open-ended scope', () => {
    const result = detectScopeRisks('Features include login, search, etc.');
    const risks = result.filter((r) => r.label === 'Open-ended scope');
    expect(risks.length).toBeGreaterThan(0);
    risks.forEach((r) => expect(r.rating).toBe('Medium'));
  });

  it('test 12: does not flag clear scope', () => {
    const result = detectScopeRisks('Clear requirements with defined scope');
    const risks = result.filter((r) => r.label === 'Open-ended scope');
    expect(risks.length).toBe(0);
  });

  // --- Unlimited revisions (High) ---

  it('test 13: detects unlimited revisions', () => {
    const result = detectScopeRisks('I need unlimited changes to the design');
    const risks = result.filter((r) => r.label === 'Unlimited revisions');
    expect(risks.length).toBeGreaterThan(0);
    risks.forEach((r) => expect(r.rating).toBe('High'));
  });

  it('test 14: does not flag negated unlimited revisions', () => {
    const result = detectScopeRisks('No unlimited revisions needed');
    const risks = result.filter((r) => r.label === 'Unlimited revisions');
    expect(risks.length).toBe(0);
  });

  // --- Big-product comparison (Medium) ---

  it('test 15: detects big-product comparison', () => {
    const result = detectScopeRisks('I want a website like Amazon');
    const risks = result.filter((r) => r.label === 'Big-product comparison');
    expect(risks.length).toBeGreaterThan(0);
    risks.forEach((r) => expect(r.rating).toBe('Medium'));
  });

  it('test 16: does not flag shopping on Amazon', () => {
    const result = detectScopeRisks('I shop on Amazon regularly');
    const risks = result.filter((r) => r.label === 'Big-product comparison');
    expect(risks.length).toBe(0);
  });

  // --- Minimising words (Low) ---

  it('test 17: detects minimising words', () => {
    const result = detectScopeRisks("It's just a small change to the layout");
    const risks = result.filter((r) => r.label === 'Minimising language');
    expect(risks.length).toBeGreaterThan(0);
    risks.forEach((r) => expect(r.rating).toBe('Low'));
  });

  it('test 18: does not flag major change', () => {
    const result = detectScopeRisks('This is a major feature addition');
    const risks = result.filter((r) => r.label === 'Minimising language');
    expect(risks.length).toBe(0);
  });

  // --- Currency amounts ---

  it('test 19: detects contradictory amounts across currencies', () => {
    const result = detectScopeRisks('Budget is \u20B910,000 and INR 20000');
    const risks = result.filter((r) => r.label === 'Contradictory budgets');
    expect(risks.length).toBeGreaterThan(0);
    risks.forEach((r) => expect(r.rating).toBe('High'));
  });

  // --- Empty input ---

  it('test 20: empty input returns no risks', () => {
    const result = detectScopeRisks('');
    expect(result).toEqual([]);
  });

  // --- 5 realistic long client messages ---

  it('test 21: e-commerce message with multiple risks', () => {
    const result = detectScopeRisks(
      'We need a website like Amazon for our e-commerce business. It should have product catalog, shopping cart, payment gateway, user login, order tracking, inventory management, and customer reviews. Budget is Rs 50,000 or $600. Deadline 15 March or April 20.'
    );
    const labels = result.map((r) => r.label);
    expect(labels).toContain('Big-product comparison');
    expect(labels).toContain('Contradictory budgets');
    expect(labels).toContain('Contradictory dates');
  });

  it('test 22: mobile app message with simple vs big and unlimited revisions', () => {
    const result = detectScopeRisks(
      'I want a simple mobile app with user profile, chat, notifications, payments, settings, search, and offline mode. Unlimited changes until I am happy.'
    );
    const labels = result.map((r) => r.label);
    expect(labels).toContain('Simple vs big scope');
    expect(labels).toContain('Unlimited revisions');
  });

  it('test 23: landing page with contradictory page counts', () => {
    const result = detectScopeRisks(
      'Build a landing page. Max 3 pages. Also need up to 5 pages for the blog section.'
    );
    const risks = result.filter((r) => r.label === 'Contradictory page counts');
    expect(risks.length).toBeGreaterThan(0);
  });

  it('test 24: dashboard with big-product comparison and open-ended scope', () => {
    const result = detectScopeRisks(
      'Create a dashboard like Uber with driver tracking, ride booking, payment, ratings, and analytics. Whatever you think is best for the UI.'
    );
    const labels = result.map((r) => r.label);
    expect(labels).toContain('Big-product comparison');
    expect(labels).toContain('Open-ended scope');
  });

  it('test 25: small change with simple vs big', () => {
    const result = detectScopeRisks(
      'Just a small change to the contact form. Also need login, signup, profile, settings, notifications, and billing.'
    );
    const labels = result.map((r) => r.label);
    expect(labels).toContain('Minimising language');
    expect(labels).toContain('Simple vs big scope');
  });

  // --- 10 more realistic client messages that should trigger signals ---

  it('test 26: contradictory budgets in rupees and dollars', () => {
    const result = detectScopeRisks(
      'My budget is ₹15,000 but I can also pay $200 if needed.'
    );
    const risks = result.filter((r) => r.label === 'Contradictory budgets');
    expect(risks.length).toBeGreaterThan(0);
    risks.forEach((r) => expect(r.rating).toBe('High'));
    risks.forEach((r) => expect(r.start).toBeGreaterThanOrEqual(0));
    risks.forEach((r) => expect(r.end).toBeGreaterThan(r.start));
    risks.forEach((r) => {
      const quoteInOriginal = 'My budget is ₹15,000 but I can also pay $200 if needed.'
        .toLowerCase()
        .includes(r.quote.toLowerCase());
      expect(quoteInOriginal).toBe(true);
    });
  });

  it('test 27: contradictory dates with different formats', () => {
    const result = detectScopeRisks(
      'I need it by 25 December 2026 or by 20 Jan at the latest.'
    );
    const risks = result.filter((r) => r.label === 'Contradictory dates');
    expect(risks.length).toBeGreaterThan(0);
    risks.forEach((r) => expect(r.rating).toBe('High'));
  });

  it('test 28: contradictory page counts max vs up to', () => {
    const result = detectScopeRisks(
      'Max 10 pages for the main site, up to 15 pages including blog.'
    );
    const risks = result.filter((r) => r.label === 'Contradictory page counts');
    expect(risks.length).toBeGreaterThan(0);
    risks.forEach((r) => expect(r.rating).toBe('High'));
  });

  it('test 29: simple vs big with full keyword', () => {
    const result = detectScopeRisks(
      'I want a simple but complete e-commerce site with catalog, cart, checkout, user accounts, order tracking, and admin panel.'
    );
    const risks = result.filter((r) => r.label === 'Simple vs big scope');
    expect(risks.length).toBeGreaterThan(0);
    risks.forEach((r) => expect(r.rating).toBe('High'));
  });

  it('test 30: unlimited revisions with satisfied phrasing', () => {
    const result = detectScopeRisks(
      'I need unlimited revisions until I am satisfied with the design.'
    );
    const risks = result.filter((r) => r.label === 'Unlimited revisions');
    expect(risks.length).toBeGreaterThan(0);
    risks.forEach((r) => expect(r.rating).toBe('High'));
  });

  it('test 31: open-ended scope with etc and anything else', () => {
    const result = detectScopeRisks(
      'Features include login, search, profile, settings, etc. and anything else you recommend.'
    );
    const risks = result.filter((r) => r.label === 'Open-ended scope');
    expect(risks.length).toBeGreaterThanOrEqual(2);
    risks.forEach((r) => expect(r.rating).toBe('Medium'));
  });

  it('test 32: big-product comparison with similar to Netflix', () => {
    const result = detectScopeRisks(
      'I want a video platform similar to Netflix with user profiles and streaming.'
    );
    const risks = result.filter((r) => r.label === 'Big-product comparison');
    expect(risks.length).toBeGreaterThan(0);
    risks.forEach((r) => expect(r.rating).toBe('Medium'));
  });

  it('test 33: minimising language with only a quick feature', () => {
    const result = detectScopeRisks(
      'It is only a quick feature to add a contact form to the existing site.'
    );
    const risks = result.filter((r) => r.label === 'Minimising language');
    expect(risks.length).toBeGreaterThan(0);
    risks.forEach((r) => expect(r.rating).toBe('Low'));
  });

  it('test 34: multiple risk types in one message', () => {
    const result = detectScopeRisks(
      'Build a simple website like Amazon with login, cart, payment, checkout, dashboard, and unlimited changes. Budget ₹10,000 or $500.'
    );
    const labels = result.map((r) => r.label);
    expect(labels).toContain('Simple vs big scope');
    expect(labels).toContain('Big-product comparison');
    expect(labels).toContain('Unlimited revisions');
    expect(labels).toContain('Contradictory budgets');
  });

  it('test 35: every risk shows its exact quoted words from original', () => {
    const result = detectScopeRisks(
      'I need unlimited changes to the design. Budget is Rs 10,000.'
    );
    result.forEach((r) => {
      expect(r.quote.length).toBeGreaterThan(0);
      const normalizedOriginal = 'I need unlimited changes to the design. Budget is Rs 10,000.'
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .trim();
      const normalizedQuote = r.quote.toLowerCase().replace(/\s+/g, ' ').trim();
      expect(normalizedOriginal.includes(normalizedQuote)).toBe(true);
    });
  });

  it('test 36: every risk has valid start and end positions', () => {
    const result = detectScopeRisks(
      'I need unlimited changes to the design.'
    );
    result.forEach((r) => {
      expect(r.start).toBeGreaterThanOrEqual(0);
      expect(r.end).toBeGreaterThan(r.start);
      expect(r.end).toBeLessThanOrEqual('I need unlimited changes to the design.'.length);
    });
  });

  // --- 5 messages that should NOT trigger signals ---

  it('test 37: "I shop on Amazon" does NOT trigger big-product comparison', () => {
    const result = detectScopeRisks('I shop on Amazon regularly for groceries.');
    const risks = result.filter((r) => r.label === 'Big-product comparison');
    expect(risks.length).toBe(0);
  });

  it('test 38: simple clear request triggers no risks', () => {
    const result = detectScopeRisks('I need a logo for my bakery.');
    expect(result.length).toBe(0);
  });

  it('test 39: negated unlimited revisions does NOT trigger', () => {
    const result = detectScopeRisks('No unlimited revisions needed, just 2 rounds.');
    const risks = result.filter((r) => r.label === 'Unlimited revisions');
    expect(risks.length).toBe(0);
  });

  it('test 40: single budget amount does NOT trigger contradiction', () => {
    const result = detectScopeRisks('My budget is exactly $500 for this project.');
    const risks = result.filter((r) => r.label === 'Contradictory budgets');
    expect(risks.length).toBe(0);
  });

  it('test 41: empty input triggers no risks', () => {
    const result = detectScopeRisks('');
    expect(result.length).toBe(0);
  });

  it('test 42: short non-client request triggers no scope risks', () => {
    const result = detectScopeRisks('give me tips to become a freelancer');
    const risks = result.filter((r) => r.label === 'Big-product comparison');
    expect(risks.length).toBe(0);
  });
});

describe('getScopeRiskLevel', () => {
  it('returns High when any High risk exists', () => {
    const risks = [
      { id: '1', rating: 'High' as const, label: 'x', quote: 'x', start: 0, end: 1, reason: 'x', question: 'x' },
    ];
    expect(getScopeRiskLevel(risks)).toBe('High');
  });

  it('returns Medium when Medium but no High', () => {
    const risks = [
      { id: '1', rating: 'Medium' as const, label: 'x', quote: 'x', start: 0, end: 1, reason: 'x', question: 'x' },
    ];
    expect(getScopeRiskLevel(risks)).toBe('Medium');
  });

  it('returns Low when only Low risks', () => {
    const risks = [
      { id: '1', rating: 'Low' as const, label: 'x', quote: 'x', start: 0, end: 1, reason: 'x', question: 'x' },
    ];
    expect(getScopeRiskLevel(risks)).toBe('Low');
  });

  it('returns Low when no risks', () => {
    expect(getScopeRiskLevel([])).toBe('Low');
  });

  it('returns High when High and Medium both present', () => {
    const risks = [
      { id: '1', rating: 'Medium' as const, label: 'x', quote: 'x', start: 0, end: 1, reason: 'x', question: 'x' },
      { id: '2', rating: 'High' as const, label: 'x', quote: 'x', start: 0, end: 1, reason: 'x', question: 'x' },
    ];
    expect(getScopeRiskLevel(risks)).toBe('High');
  });
});
