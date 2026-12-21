import { describe, it, expect } from 'vitest';
import { buildReview } from './tagEngine';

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
    expect(result.missing.find((p) => p.id === 'missing-features')).toBeDefined();
    expect(result.missing.find((p) => p.id === 'missing-pages')).toBeDefined();
  });

  it('test 14: "Build a website. No login needed." -> login not Confirmed', () => {
    const result = buildReview('Build a website. No login needed.');
    const login = result.confirmed.find((p) => p.id === 'confirmed-login');
    expect(login).toBeUndefined();
    const website = result.confirmed.find((p) => p.quote === 'website');
    expect(website).toBeDefined();
    expect(result.missing.find((p) => p.id === 'missing-features')).toBeDefined();
  });
});
