import { describe, it, expect } from 'vitest';
import { buildReview, verifyQuotes, getQuestionStatus, ScopeRiskQuestion, ReviewPoint } from './tagEngine';

describe('buildReview', () => {
  it('test 1: "I need a website for my bakery" -> website Confirmed', () => {
    const result = buildReview('I need a website for my bakery');
    const website = result.confirmed.find((p) => p.quote === 'website');
    expect(website).toBeDefined();
    expect(website?.tag).toBe('confirmed');
  });

  it('test 2: "Don\'t build an app, just design a logo" -> only logo Confirmed', () => {
    const result = buildReview("Don't build an app, just design a logo");
    const app = result.confirmed.find((p) => p.quote === 'app');
    const logo = result.confirmed.find((p) => p.quote === 'logo');
    expect(app).toBeUndefined();
    expect(logo).toBeDefined();
    expect(logo?.tag).toBe('confirmed');
    expect(result.confirmed.length).toBe(1);
  });

  it('test 3: "Make a website by 25 December, budget Rs 10,000" -> website, date, budget Confirmed', () => {
    const result = buildReview('Make a website by 25 December, budget Rs 10,000');
    const website = result.confirmed.find((p) => p.quote === 'website');
    const date = result.confirmed.find((p) => p.id === 'confirmed-date');
    const budget = result.confirmed.find((p) => p.id === 'confirmed-budget');
    expect(website).toBeDefined();
    expect(date).toBeDefined();
    expect(budget).toBeDefined();
    expect(result.missing.find((p) => p.id === 'missing-deadline')).toBeUndefined();
    expect(result.missing.find((p) => p.id === 'missing-budget')).toBeUndefined();
  });

  it('test 4: "I want to download my worksheet" -> features stays Missing', () => {
    const result = buildReview('I want to download my worksheet');
    const featuresMissing = result.missing.find((p) => p.id === 'missing-features');
    expect(featuresMissing).toBeDefined();
  });

  it('test 5: "Build a modern website quickly" -> modern, quickly Unclear; deadline Missing', () => {
    const result = buildReview('Build a modern website quickly');
    const modern = result.unclear.find((p) => p.quote === 'modern');
    const quickly = result.unclear.find((p) => p.quote === 'quickly');
    const deadlineMissing = result.missing.find((p) => p.id === 'missing-deadline');
    expect(modern).toBeDefined();
    expect(quickly).toBeDefined();
    expect(deadlineMissing).toBeDefined();
  });

  it('test 6: "Budget not decided" -> budget Missing', () => {
    const result = buildReview('Budget not decided');
    const budgetMissing = result.missing.find((p) => p.id === 'missing-budget');
    expect(budgetMissing).toBeDefined();
    const budgetConfirmed = result.confirmed.find((p) => p.id === 'confirmed-budget');
    expect(budgetConfirmed).toBeUndefined();
  });

  it('test 7: Empty input -> no points', () => {
    const result = buildReview('');
    expect(result.confirmed).toEqual([]);
    expect(result.unclear).toEqual([]);
    expect(result.missing).toEqual([]);
  });

  it('test 8: "We need a landing page" -> landing page Confirmed', () => {
    const result = buildReview('We need a landing page');
    const landingPage = result.confirmed.find((p) => p.quote === 'landing page');
    expect(landingPage).toBeDefined();
    expect(landingPage?.tag).toBe('confirmed');
  });

  it('test 9: Partner example -> both Unclear, one question, none Confirmed', () => {
    const result = buildReview(
      'My partner thinks we need a simple landing page, whereas I think we need a full customer portal.'
    );
    const landingPageConfirmed = result.confirmed.find((p) => p.quote === 'landing page');
    const customerPortalConfirmed = result.confirmed.find((p) => p.quote === 'customer portal');
    expect(landingPageConfirmed).toBeUndefined();
    expect(customerPortalConfirmed).toBeUndefined();

    const landingPageUnclear = result.unclear.find((p) => p.quote === 'landing page');
    const customerPortalUnclear = result.unclear.find((p) => p.quote === 'customer portal');
    expect(landingPageUnclear).toBeDefined();
    expect(customerPortalUnclear).toBeDefined();
    expect(landingPageUnclear?.tag).toBe('unclear');
    expect(customerPortalUnclear?.tag).toBe('unclear');

    const conflictQuestions = result.unclear.filter((p) =>
      p.question?.includes('Which one do you want')
    );
    expect(conflictQuestions.length).toBeGreaterThan(0);

    expect(result.confirmed.length).toBe(0);
  });

  it('test 10: "I need a website and a logo" -> both Confirmed', () => {
    const result = buildReview('I need a website and a logo');
    const website = result.confirmed.find((p) => p.quote === 'website');
    const logo = result.confirmed.find((p) => p.quote === 'logo');
    expect(website).toBeDefined();
    expect(logo).toBeDefined();
    expect(result.confirmed.length).toBe(2);
  });

  it('test 11: "I need a mobile app" -> one deliverable only (app not double-counted)', () => {
    const result = buildReview('I need a mobile app');
    const mobileApp = result.confirmed.find((p) => p.quote === 'mobile app');
    const app = result.confirmed.find((p) => p.quote === 'app');
    expect(mobileApp).toBeDefined();
    expect(app).toBeUndefined();
    expect(result.confirmed.length).toBe(1);
  });

  it('test 12: "I need a website with a contact form and login. Max 5 pages." -> website, contact form, login, Max 5 pages all Confirmed', () => {
    const result = buildReview(
      'I need a website with a contact form and login. Max 5 pages.'
    );
    const website = result.confirmed.find((p) => p.quote === 'website');
    const contactForm = result.confirmed.find(
      (p) => p.id === 'confirmed-contact-form'
    );
    const login = result.confirmed.find((p) => p.id === 'confirmed-login');
    const pageLimit = result.confirmed.find(
      (p) => p.id === 'confirmed-page-limit'
    );
    expect(website).toBeDefined();
    expect(contactForm).toBeDefined();
    expect(contactForm?.quote).toBe('contact form');
    expect(login).toBeDefined();
    expect(login?.quote).toBe('login');
    expect(pageLimit).toBeDefined();
    expect(pageLimit?.quote).toBe('Max 5 pages');
    expect(result.missing.find((p) => p.id === 'missing-features')).toBeUndefined();
    expect(result.missing.find((p) => p.id === 'missing-pages')).toBeUndefined();
  });

  it('test 13: "I need a logo for my shop" -> no contact form, login or page limit anywhere', () => {
    const result = buildReview('I need a logo for my shop');
    const contactForm = result.confirmed.find(
      (p) => p.id === 'confirmed-contact-form'
    );
    const login = result.confirmed.find((p) => p.id === 'confirmed-login');
    const pageLimit = result.confirmed.find(
      (p) => p.id === 'confirmed-page-limit'
    );
    expect(contactForm).toBeUndefined();
    expect(login).toBeUndefined();
    expect(pageLimit).toBeUndefined();
    expect(result.missing.find((p) => p.id === 'missing-features')).toBeUndefined();
    expect(result.missing.find((p) => p.id === 'missing-pages')).toBeUndefined();
  });

  it('test 14: "Build a website. No login needed." -> login not Confirmed', () => {
    const result = buildReview('Build a website. No login needed.');
    const login = result.confirmed.find((p) => p.id === 'confirmed-login');
    expect(login).toBeUndefined();
    const website = result.confirmed.find((p) => p.quote === 'website');
    expect(website).toBeDefined();
    expect(result.missing.find((p) => p.id === 'missing-features')).toBeDefined();
  });

  it('test 15: Mixed website+logo request produces both checklists', () => {
    const result = buildReview('I need a website and a logo. Budget 20k.');
    expect(result.projectType).toBe('both');
    const missingLabels = result.missing.map((m) => m.label);
    // Website checklist items present
    expect(missingLabels).toContain('Number of pages or sections');
    expect(missingLabels).toContain('Features or functionality');
    expect(missingLabels).toContain('Content provider (text and images)');
    expect(missingLabels).toContain('Deadline or completion date');
    // Logo checklist items present
    expect(missingLabels).toContain('File formats');
    expect(missingLabels).toContain('Number of concepts');
    expect(missingLabels).toContain('Revision rounds');
    // Budget appears at most once (0 if confirmed, 1 if not)
    const budgetCount = missingLabels.filter((l) => l === 'Budget').length;
    expect(budgetCount).toBeLessThanOrEqual(1);
    // Confirmed items
    expect(result.confirmed.find((p) => p.quote === 'website')).toBeDefined();
    expect(result.confirmed.find((p) => p.quote === 'logo')).toBeDefined();
    expect(result.confirmed.find((p) => p.id === 'confirmed-budget')).toBeDefined();
  });

  it('test 16: Logo request does NOT produce a pages question', () => {
    const result = buildReview('I need a logo for my bakery');
    const pagesMissing = result.missing.find((p) => p.id === 'missing-pages');
    expect(pagesMissing).toBeUndefined();
    const featuresMissing = result.missing.find((p) => p.id === 'missing-features');
    expect(featuresMissing).toBeUndefined();
  });

  it('test 17: Website request produces pages question', () => {
    const result = buildReview('I need a website for my business');
    const pagesMissing = result.missing.find((p) => p.id === 'missing-pages');
    expect(pagesMissing).toBeDefined();
  });

  it('test 18: Website request does NOT produce file formats question', () => {
    const result = buildReview('I need a website for my business');
    const fileFormatsMissing = result.missing.find((p) => p.label === 'File formats');
    expect(fileFormatsMissing).toBeUndefined();
  });

  it('test 19: Logo request produces file formats question', () => {
    const result = buildReview('I need a logo for my shop');
    const fileFormatsMissing = result.missing.find((p) => p.label === 'File formats');
    expect(fileFormatsMissing).toBeDefined();
  });

  it('test 20: Logo request produces number of concepts question', () => {
    const result = buildReview('I need a logo for my shop');
    const conceptsMissing = result.missing.find((p) => p.label === 'Number of concepts');
    expect(conceptsMissing).toBeDefined();
  });

  it('test 21: Logo request produces revision rounds question', () => {
    const result = buildReview('I need a logo for my shop');
    const revisionMissing = result.missing.find((p) => p.label === 'Revision rounds');
    expect(revisionMissing).toBeDefined();
  });

  it('test 22: Logo request does NOT produce Platform question', () => {
    const result = buildReview('Need a logo asap');
    const platformMissing = result.missing.find((p) => p.label === 'Platform or technology');
    expect(platformMissing).toBeUndefined();
  });

  it('test 23: Website request does NOT produce Platform question', () => {
    const result = buildReview('I need a website for my shop');
    const platformMissing = result.missing.find((p) => p.label === 'Platform or technology');
    expect(platformMissing).toBeUndefined();
  });

  it('test 24: "by Friday" marks deadline as Confirmed', () => {
    const result = buildReview('Build a website by Friday');
    const deadlineMissing = result.missing.find((p) => p.id === 'missing-deadline');
    expect(deadlineMissing).toBeUndefined();
  });

  it('test 25: "by Monday" marks deadline as Confirmed', () => {
    const result = buildReview('I need a logo by Monday');
    const deadlineMissing = result.missing.find((p) => p.id === 'missing-deadline');
    expect(deadlineMissing).toBeUndefined();
  });

  it('test 26: "by 25 December" marks deadline as Confirmed', () => {
    const result = buildReview('Build a website by 25 December');
    const deadlineMissing = result.missing.find((p) => p.id === 'missing-deadline');
    expect(deadlineMissing).toBeUndefined();
  });

  it('test 27: "before 5 Jan" marks deadline as Confirmed', () => {
    const result = buildReview('I need a logo before 5 Jan');
    const deadlineMissing = result.missing.find((p) => p.id === 'missing-deadline');
    expect(deadlineMissing).toBeUndefined();
  });

  it('test 28: "within 2 weeks" marks deadline as Confirmed', () => {
    const result = buildReview('Build a website within 2 weeks');
    const deadlineMissing = result.missing.find((p) => p.id === 'missing-deadline');
    expect(deadlineMissing).toBeUndefined();
  });

  it('test 29: "in 10 days" marks deadline as Confirmed', () => {
    const result = buildReview('I need a logo in 10 days');
    const deadlineMissing = result.missing.find((p) => p.id === 'missing-deadline');
    expect(deadlineMissing).toBeUndefined();
  });

  it('test 30: Question with deadline by Friday does NOT have deadline in Missing', () => {
    const result = buildReview('How much would a website cost? I need one by Friday.');
    const deadlineMissing = result.missing.find((p) => p.id === 'missing-deadline');
    expect(deadlineMissing).toBeUndefined();
  });

  it('test 31: "visit the site on Monday" does NOT mark deadline as Confirmed', () => {
    const result = buildReview('I need a logo for my shop. We will visit the site on Monday.');
    const deadlineMissing = result.missing.find((p) => p.id === 'missing-deadline');
    expect(deadlineMissing).toBeDefined();
  });

  it('test 32: Price question without amount -> Budget IS in Missing', () => {
    const result = buildReview('How much would a website cost? I need one by Friday.');
    const budgetMissing = result.missing.find((p) => p.id === 'missing-budget');
    expect(budgetMissing).toBeDefined();
  });

  it('test 33: "What would a logo cost?" -> Budget IS in Missing', () => {
    const result = buildReview('What would a logo cost?');
    const budgetMissing = result.missing.find((p) => p.id === 'missing-budget');
    expect(budgetMissing).toBeDefined();
  });

  it('test 34: "I need a website. Budget 20k." -> Budget is NOT in Missing', () => {
    const result = buildReview('I need a website. Budget 20k.');
    const budgetMissing = result.missing.find((p) => p.id === 'missing-budget');
    expect(budgetMissing).toBeUndefined();
    const budgetConfirmed = result.confirmed.find((p) => p.id === 'confirmed-budget');
    expect(budgetConfirmed).toBeDefined();
  });

  it('test 35: "My budget is around 15000 rupees." -> Budget is NOT in Missing', () => {
    const result = buildReview('My budget is around 15000 rupees.');
    const budgetMissing = result.missing.find((p) => p.id === 'missing-budget');
    expect(budgetMissing).toBeUndefined();
    const budgetConfirmed = result.confirmed.find((p) => p.id === 'confirmed-budget');
    expect(budgetConfirmed).toBeDefined();
  });

  it('test 36: Price question + amount stated -> Budget is NOT in Missing', () => {
    const result = buildReview('How much would a website cost? Budget 20k.');
    const budgetMissing = result.missing.find((p) => p.id === 'missing-budget');
    expect(budgetMissing).toBeUndefined();
    const budgetConfirmed = result.confirmed.find((p) => p.id === 'confirmed-budget');
    expect(budgetConfirmed).toBeDefined();
  });
});

// --- Quote verification tests ---

describe('verifyQuotes', () => {
  it('keeps a valid quote that appears in the original text', () => {
    const points = [
      { id: '1', tag: 'confirmed' as const, label: 'Website', quote: 'website', highlightStart: 0, highlightEnd: 7, checklistItem: 'x' },
    ];
    const result = verifyQuotes('I need a website for my bakery', points);
    expect(result.length).toBe(1);
    expect(result[0].quote).toBe('website');
  });

  it('drops a made-up quote not found in the original text', () => {
    const points = [
      { id: '1', tag: 'confirmed' as const, label: 'Website', quote: 'mobile app', highlightStart: 0, highlightEnd: 8, checklistItem: 'x' },
    ];
    const result = verifyQuotes('I need a website for my bakery', points);
    expect(result.length).toBe(0);
  });

  it('keeps a quote with different capitalization', () => {
    const points = [
      { id: '1', tag: 'confirmed' as const, label: 'Website', quote: 'WEBSITE', highlightStart: 0, highlightEnd: 7, checklistItem: 'x' },
    ];
    const result = verifyQuotes('I need a website for my bakery', points);
    expect(result.length).toBe(1);
  });

  it('keeps a quote with different spacing', () => {
    const points = [
      { id: '1', tag: 'confirmed' as const, label: 'Website', quote: '  website  ', highlightStart: 0, highlightEnd: 7, checklistItem: 'x' },
    ];
    const result = verifyQuotes('I need a website for my bakery', points);
    expect(result.length).toBe(1);
  });

  it('drops an empty quote', () => {
    const points = [
      { id: '1', tag: 'confirmed' as const, label: 'Website', quote: '   ', highlightStart: 0, highlightEnd: 0, checklistItem: 'x' },
    ];
    const result = verifyQuotes('I need a website for my bakery', points);
    expect(result.length).toBe(0);
  });

  it('keeps missing points with quote "not stated"', () => {
    const points = [
      { id: '1', tag: 'missing' as const, label: 'Deadline', quote: 'not stated', highlightStart: -1, highlightEnd: -1, checklistItem: 'x' },
    ];
    const result = verifyQuotes('I need a website', points);
    expect(result.length).toBe(1);
  });

  it('drops multiple points with invalid quotes but keeps valid ones', () => {
    const points = [
      { id: '1', tag: 'confirmed' as const, label: 'Website', quote: 'website', highlightStart: 0, highlightEnd: 7, checklistItem: 'x' },
      { id: '2', tag: 'confirmed' as const, label: 'App', quote: 'mobile app', highlightStart: 0, highlightEnd: 8, checklistItem: 'y' },
      { id: '3', tag: 'unclear' as const, label: 'Modern', quote: 'modern', highlightStart: 0, highlightEnd: 6, question: 'What does modern mean?' },
    ];
    const result = verifyQuotes('I need a website with a modern design', points);
    expect(result.length).toBe(2);
    expect(result.some((p) => p.id === '1')).toBe(true);
    expect(result.some((p) => p.id === '2')).toBe(false);
    expect(result.some((p) => p.id === '3')).toBe(true);
  });
});

// --- Question status tests ---

describe('getQuestionStatus', () => {
  const makeQuestion = (label: string, text: string): ScopeRiskQuestion => ({
    id: 'q-1',
    text,
    importance: 'High',
    source: 'missing',
    label,
  });

  const makeConfirmedPoint = (id: string, label: string, quote: string): ReviewPoint => ({
    id,
    tag: 'confirmed' as const,
    label,
    quote,
    highlightStart: 0,
    highlightEnd: quote.length,
    checklistItem: `${label} confirmed`,
  });

  it('Empty reply -> Empty', () => {
    const q = makeQuestion('Budget or price range', 'What is your budget?');
    const result = getQuestionStatus(q, '', []);
    expect(result.status).toBe('Empty');
  });

  it('Any reply on a logo file-format question -> Answered', () => {
    const q = makeQuestion('File formats', 'What file formats do you need?');
    const result = getQuestionStatus(q, 'PNG and SVG', []);
    expect(result.status).toBe('Answered');
  });

  it('Budget: original "Budget 20k", reply "35000" -> Conflicts', () => {
    const q = makeQuestion('Budget or price range', 'What is your budget?');
    const confirmed = [makeConfirmedPoint('confirmed-budget', 'Budget or price', '20k')];
    const result = getQuestionStatus(q, '35000', confirmed);
    expect(result.status).toBe('Conflicts');
    expect(result.reason).toContain('20000');
    expect(result.reason).toContain('35000');
  });

  it('Budget: original has no budget, reply "20k" -> Answered', () => {
    const q = makeQuestion('Budget or price range', 'What is your budget?');
    const result = getQuestionStatus(q, '20k', []);
    expect(result.status).toBe('Answered');
  });

  it('Pages: original "10 pages", reply "5 pages" -> Conflicts', () => {
    const q = makeQuestion('Number of pages or sections', 'How many pages?');
    const confirmed = [makeConfirmedPoint('confirmed-page-limit', 'Page limit', '10 pages')];
    const result = getQuestionStatus(q, '5 pages', confirmed);
    expect(result.status).toBe('Conflicts');
    expect(result.reason).toContain('10');
    expect(result.reason).toContain('5');
  });

  it('Deadline: original "by Friday", reply "by Monday" -> Conflicts', () => {
    const q = makeQuestion('Deadline or completion date', 'What is your deadline?');
    const confirmed = [makeConfirmedPoint('confirmed-date', 'Date or deadline', 'by Friday')];
    const result = getQuestionStatus(q, 'by Monday', confirmed);
    expect(result.status).toBe('Conflicts');
    expect(result.reason).toContain('by Friday');
    expect(result.reason).toContain('by Monday');
  });

  it('Deadline: original "by Friday", reply "Friday is fine" -> Answered', () => {
    const q = makeQuestion('Deadline or completion date', 'What is your deadline?');
    const confirmed = [makeConfirmedPoint('confirmed-date', 'Date or deadline', 'by Friday')];
    const result = getQuestionStatus(q, 'Friday is fine', confirmed);
    expect(result.status).toBe('Answered');
  });
});
