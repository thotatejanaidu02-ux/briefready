import { describe, it, expect } from 'vitest';
import { isClientRequest, detectProjectType } from './inputCheck';

describe('isClientRequest', () => {
  // --- Non-requests (should return false) ---

  it('rejects advice request: give me tips', () => {
    const result = isClientRequest('give me tips to become a freelancer');
    expect(result.isClientRequest).toBe(false);
    expect(result.reason).toBe('advice_request');
  });

  it('rejects advice request: how do i', () => {
    const result = isClientRequest('how do i price my services');
    expect(result.isClientRequest).toBe(false);
    expect(result.reason).toBe('advice_request');
  });

  it('rejects advice request: what should i charge', () => {
    const result = isClientRequest('what should i charge');
    expect(result.isClientRequest).toBe(false);
    expect(result.reason).toBe('advice_request');
  });

  it('rejects advice request: explain', () => {
    const result = isClientRequest('explain how web hosting works');
    expect(result.isClientRequest).toBe(false);
    expect(result.reason).toBe('advice_request');
  });

  it('rejects advice request: what is', () => {
    const result = isClientRequest('what is');
    expect(result.isClientRequest).toBe(false);
    expect(result.reason).toBe('advice_request');
  });

  it('accepts short text with 2 words', () => {
    const result = isClientRequest('hi there');
    expect(result.isClientRequest).toBe(true);
  });

  it('rejects single word', () => {
    const result = isClientRequest('hello');
    expect(result.isClientRequest).toBe(false);
    expect(result.reason).toBe('too_short');
  });

  // --- Real requests (should return true) ---

  it('accepts short client request: need a logo asap', () => {
    const result = isClientRequest('Need a logo asap');
    expect(result.isClientRequest).toBe(true);
  });

  it('accepts short client request: build a logo', () => {
    const result = isClientRequest('Build a logo');
    expect(result.isClientRequest).toBe(true);
  });

  it('accepts short client request: i need a website', () => {
    const result = isClientRequest('I need a website');
    expect(result.isClientRequest).toBe(true);
  });

  it('accepts client request with 5 words', () => {
    const result = isClientRequest('We need a landing page');
    expect(result.isClientRequest).toBe(true);
  });

  it('accepts client request with 7 words', () => {
    const result = isClientRequest('I need a website for my bakery');
    expect(result.isClientRequest).toBe(true);
  });

  it('accepts longer client request', () => {
    const result = isClientRequest('Build a modern e-commerce website with payment gateway');
    expect(result.isClientRequest).toBe(true);
  });

  // --- Questions with deliverable keyword + need phrase must be accepted ---

  it('accepts question with deliverable keyword and need phrase', () => {
    const result = isClientRequest('How much would a website cost? I need one by Friday.');
    expect(result.isClientRequest).toBe(true);
  });
});

describe('detectProjectType', () => {
  it('detects website only', () => {
    const result = detectProjectType('I need a website for my business');
    expect(result).toBe('website');
  });

  it('detects website only (web page)', () => {
    const result = detectProjectType('Create a web page for our restaurant');
    expect(result).toBe('website');
  });

  it('detects website only (landing page)', () => {
    const result = detectProjectType('Design a landing page for the product');
    expect(result).toBe('website');
  });

  it('detects website only (homepage)', () => {
    const result = detectProjectType('Redesign our homepage');
    expect(result).toBe('website');
  });

  it('detects website only (site with word boundary)', () => {
    const result = detectProjectType('Build a site for the client');
    expect(result).toBe('website');
  });

  it('detects logo only', () => {
    const result = detectProjectType('I need a logo for my bakery');
    expect(result).toBe('logo');
  });

  it('detects logo only (brand mark)', () => {
    const result = detectProjectType('Create a brand mark for our company');
    expect(result).toBe('logo');
  });

  it('detects logo only (logo design)', () => {
    const result = detectProjectType('I need a logo design for my shop');
    expect(result).toBe('logo');
  });

  it('detects both website and logo', () => {
    const result = detectProjectType('Build a website and a logo for my startup');
    expect(result).toBe('both');
  });

  it('detects neither (general request)', () => {
    const result = detectProjectType('I want a mobile app with chat features');
    expect(result).toBe(null);
  });

  it('does not match site inside another word', () => {
    const result = detectProjectType('I need a website-free solution');
    expect(result).toBe('website'); // matches "website", not "site" inside "website-free"
  });

  it('does not match site inside website', () => {
    const result = detectProjectType('My website needs updating');
    expect(result).toBe('website'); // "website" matched, not "site" as substring
  });

  it('does NOT flag "site visit" as website type', () => {
    const result = detectProjectType('We will visit the site on Monday');
    expect(result).not.toBe('website');
  });

  it('DOES flag "a site for my shop" as website type', () => {
    const result = detectProjectType('I need a site for my shop');
    expect(result).toBe('website');
  });

  it('DOES flag "new site" as website type', () => {
    const result = detectProjectType('I need a new site for my business');
    expect(result).toBe('website');
  });

  it('DOES flag "my site" as website type', () => {
    const result = detectProjectType('Can you update my site?');
    expect(result).toBe('website');
  });
});
