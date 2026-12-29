import { useState, useCallback, useRef, useEffect } from 'react';
import {
  buildReview,
  ReviewPoint,
  generateBrief,
  generateQuestions,
  generateCopyMessage,
  getQuestionStatus,
} from './rules/tagEngine';
import { detectScopeRisks, ScopeRisk, getScopeRiskLevel } from './rules/scopeRisk';


const COLOR_TEXT_MUTED = '#475569';

function App(): JSX.Element {
  const [inputText, setInputText] = useState('');
  const [editedBrief, setEditedBrief] = useState('');
  const [activeHighlight, setActiveHighlight] = useState<string | null>(null);
  const [copyConfirmed, setCopyConfirmed] = useState<string | null>(null);
  const [copyMessageConfirmed, setCopyMessageConfirmed] = useState<string | null>(null);
  const [downloadConfirmed, setDownloadConfirmed] = useState(false);
  const [replies, setReplies] = useState<Record<string, string>>({});

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const originalTextRef = useRef<HTMLDivElement>(null);
  const prevHighlightRef = useRef<string | null>(null);

  // Derived review data
  const review = buildReview(inputText);
  const allPoints: ReviewPoint[] = [
    ...review.confirmed,
    ...review.unclear,
    ...review.missing,
  ];

  // Scope-risk detection
  const scopeRisks: ScopeRisk[] = detectScopeRisks(inputText);
  const scopeRiskLevel = getScopeRiskLevel(scopeRisks);

  // Combined highlightable items (review points + scope risks)
  const allHighlightables: Array<{ id: string; highlightStart: number; highlightEnd: number; tag: string }> = [
    ...allPoints.map((p) => ({ id: p.id, highlightStart: p.highlightStart, highlightEnd: p.highlightEnd, tag: p.tag })),
    ...scopeRisks.map((r) => ({ id: r.id, highlightStart: r.start, highlightEnd: r.end, tag: 'scope' as const })),
  ];

  const questions = generateQuestions(review.unclear, review.missing, scopeRisks);
  const briefDraft = generateBrief(
    review.confirmed,
    review.unclear,
    review.missing,
    inputText,
    scopeRisks,
    review.projectType
  );

  // Initialize editedBrief when the draft changes
  useEffect(() => {
    setEditedBrief(briefDraft);
  }, [briefDraft]);

  // Reset copy/download states when input changes
  useEffect(() => {
    setCopyConfirmed(null);
    setCopyMessageConfirmed(null);
    setDownloadConfirmed(false);
  }, [inputText]);

  // Auto-scroll original text content area when a point with words is selected.
  // Does not scroll on deselect, does not scroll for missing points,
  // does not move the page or the review panel scroll position.
  useEffect(() => {
    if (!activeHighlight) {
      prevHighlightRef.current = null;
      return;
    }

    const point = allPoints.find((p) => p.id === activeHighlight);
    if (!point) return;

    // Missing points have no words in the request: do not scroll.
    if (point.highlightStart === -1 || point.highlightEnd === -1) {
      prevHighlightRef.current = activeHighlight;
      return;
    }

    const container = originalTextRef.current;
    if (!container) return;

    const highlightElement = container.querySelector(
      `[data-highlight-id="${activeHighlight}"]`
    ) as HTMLElement | null;
    if (!highlightElement) return;

    const containerRect = container.getBoundingClientRect();
    const elementRect = highlightElement.getBoundingClientRect();

    const offset =
      elementRect.top -
      containerRect.top +
      container.scrollTop -
      container.clientHeight / 2 +
      elementRect.height / 2;

    const shouldSmooth = !window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    container.scrollTo({
      top: offset,
      behavior: shouldSmooth ? 'smooth' : 'auto',
    });

    prevHighlightRef.current = activeHighlight;
  }, [activeHighlight, allPoints]);

  // Handle textarea input
  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>): void => {
      setInputText(e.target.value);
    },
    []
  );

  // Clear everything
  const handleClear = useCallback((): void => {
    setInputText('');
    setActiveHighlight(null);
    setCopyConfirmed(null);
    setCopyMessageConfirmed(null);
    setDownloadConfirmed(false);
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  }, []);

  // Click a review point -> highlight its words in original text
  const handleSelectPoint = (point: ReviewPoint): void => {
    setActiveHighlight((prev) => (prev === point.id ? null : point.id));
  };

  // Click a scope risk -> highlight its words in original text
  const handleSelectScopeRisk = (risk: ScopeRisk): void => {
    setActiveHighlight((prev) => (prev === risk.id ? null : risk.id));
  };

  // Check if a character position falls within an active highlight range
  const getCharHighlight = (index: number): { tag: string; id: string } | null => {
    if (!activeHighlight) return null;
    const item = allHighlightables.find((p) => p.id === activeHighlight);
    if (!item) return null;
    if (index >= item.highlightStart && index < item.highlightEnd) {
      return { tag: item.tag, id: item.id };
    }
    return null;
  };

  // Copy text to clipboard
  const copyToClipboard = useCallback(
    async (text: string): Promise<boolean> => {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try {
          document.execCommand('copy');
          return true;
        } catch {
          return false;
        } finally {
          document.body.removeChild(ta);
        }
      }
    },
    []
  );

  // Copy brief
  const handleCopyBrief = useCallback(async (): Promise<void> => {
    const ok = await copyToClipboard(editedBrief);
    setCopyConfirmed(ok ? 'brief' : null);
    setTimeout(() => setCopyConfirmed(null), 2000);
  }, [editedBrief, copyToClipboard]);

  // Copy checklist
  const handleCopyChecklist = useCallback(async (): Promise<void> => {
    const items = review.confirmed
      .filter((p) => p.checklistItem)
      .map((p, i) => `${i + 1}. [ ] ${p.checklistItem}`);
    const text = items.length > 0
      ? `CHECKLIST\n\n${items.join('\n')}\n\nSource request: "${inputText}"`
      : `CHECKLIST\n\nNo checklist items generated yet.\nSource request: "${inputText}"`;
    const ok = await copyToClipboard(text);
    setCopyConfirmed(ok ? 'checklist' : null);
    setTimeout(() => setCopyConfirmed(null), 2000);
  }, [inputText, review.confirmed, copyToClipboard]);

  // Copy questions as message
  const handleCopyQuestions = useCallback(async (): Promise<void> => {
    const message = generateCopyMessage(questions);
    const ok = await copyToClipboard(message);
    setCopyMessageConfirmed(ok ? 'questions' : null);
    setTimeout(() => setCopyMessageConfirmed(null), 2000);
  }, [questions, copyToClipboard]);

  // Copy individual question
  const handleCopyQuestion = useCallback(
    async (text: string): Promise<void> => {
      const ok = await copyToClipboard(text);
      setCopyMessageConfirmed(ok ? `q-${text}` : null);
      setTimeout(() => setCopyMessageConfirmed(null), 2000);
    },
    [copyToClipboard]
  );

  // Download brief as text file
  const handleDownloadBrief = useCallback((): void => {
    const blob = new Blob([editedBrief], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'briefready-draft-brief.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setDownloadConfirmed(true);
    setTimeout(() => setDownloadConfirmed(false), 2000);
  }, [editedBrief]);

  // Handle client reply text input for a question
  const handleReplyChange = useCallback(
    (questionId: string, text: string): void => {
      setReplies((prev) => ({ ...prev, [questionId]: text }));
    },
    []
  );

  // Active point info for missing-notice
  const activePoint = activeHighlight
    ? allPoints.find((p) => p.id === activeHighlight)
    : null;
  const activeScopeRisk = activeHighlight
    ? scopeRisks.find((r) => r.id === activeHighlight)
    : null;
  const isActiveMissing = activePoint?.tag === 'missing';
  const activeHasWords =
    (activePoint && activePoint.highlightStart !== -1 && activePoint.highlightEnd !== -1) ||
    (activeScopeRisk && activeScopeRisk.start !== -1 && activeScopeRisk.end !== -1);

  // Render highlighted original text using character positions (no wrapper div)
  const renderHighlightedText = (): JSX.Element => {
    if (!inputText.trim()) {
      return (
        <div className="text-pane-empty" role="status" aria-live="polite">
          Paste a client request above to see it here. Click a tagged point on the right to highlight its exact words here.
        </div>
      );
    }

    const chars = inputText.split('');
    const elements: JSX.Element[] = [];

    for (let i = 0; i < chars.length; i++) {
      const char = chars[i];
      const highlight = getCharHighlight(i);

      if (highlight) {
        const isStart = i === 0 || !getCharHighlight(i - 1);
        if (isStart) {
          const wordEnd = chars.findIndex(
            (_, j) => j > i && !getCharHighlight(j)
          );
          const endIndex = wordEnd === -1 ? chars.length : wordEnd;
          const highlightedWord = inputText.slice(i, endIndex);

          elements.push(
            <span
              key={i}
              className={`highlight-word ${highlight.tag}`}
              role="button"
              tabIndex={0}
              aria-label={`Highlighted: ${highlightedWord} (${highlight.tag})`}
              data-highlight-id={highlight.id}
              onClick={(e) => {
                e.stopPropagation();
                const p = allPoints.find((pt) => pt.id === highlight.id);
                const r = scopeRisks.find((sr) => sr.id === highlight.id);
                if (p) handleSelectPoint(p);
                if (r) handleSelectScopeRisk(r);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  const p = allPoints.find((pt) => pt.id === highlight.id);
                  const r = scopeRisks.find((sr) => sr.id === highlight.id);
                  if (p) handleSelectPoint(p);
                  if (r) handleSelectScopeRisk(r);
                }
              }}
            >
              {highlightedWord}
            </span>
          );
          i = endIndex - 1;
        }
      } else {
        elements.push(<span key={i}>{char}</span>);
      }
    }

    return <>{elements}</>;
  };

  // Render a single review point as a button
  const renderReviewPoint = (p: ReviewPoint, tagClass: string, tagLabel: string): JSX.Element => {
    const isSelected = activeHighlight === p.id;
    return (
      <button
        key={p.id}
        className={`review-point ${tagClass} ${isSelected ? 'selected' : ''}`}
        onClick={(e) => {
          e.stopPropagation();
          handleSelectPoint(p);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleSelectPoint(p);
          }
        }}
        aria-pressed={isSelected}
        aria-label={`${tagLabel}: ${p.label}`}
        type="button"
      >
        <span className={`tag-badge ${tagClass === 'confirmed' ? 'tag-confirmed' : tagClass === 'unclear' ? 'tag-unclear' : 'tag-missing'}`}>
          {tagLabel}
        </span>
        <div className="review-content">
          <div className="review-label">{p.label}</div>
          <p className="review-quote">“{p.quote}”</p>
        </div>
      </button>
    );
  };

  return (
    <main className="container">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <header>
        <h1>BriefReady</h1>
        <p className="tagline">
          Turn vague client requests into clear, actionable briefs — no guesswork.
        </p>
        <p className="privacy-note">
          <strong>Privacy:</strong> Everything stays in your browser. Nothing is sent to a server, nothing is saved, and no login is required.
        </p>
      </header>

      <div role="main" id="main-content">
        {/* Input section */}
        <section className="card">
          <h2>Paste the client's request</h2>
          <p>
            Paste the exact message you received from the client. BriefReady will identify what was clearly stated, what is vague, and what decisions are still missing.
          </p>
          <textarea
            ref={textareaRef}
            placeholder="e.g. Build a modern website quickly"
            value={inputText}
            onChange={handleInputChange}
            aria-label="Client request"
            spellCheck={true}
          />
          <span className="char-count">{inputText.length} characters</span>
          {!review.isClientRequest && inputText.trim() && (
            <div className="alert alert-info">
              {review.inputCheckReason === 'too_short'
                ? 'Please paste a more detailed client request (at least 8 words).'
                : 'This looks like a general question, not a client project request. Please paste the actual client message.'}
            </div>
          )}
          <div className="btn-group">
            <button
              className="btn btn-outline"
              onClick={handleClear}
              disabled={!inputText.trim()}
              aria-label="Clear and start again"
              type="button"
            >
              Clear and start again
            </button>
          </div>
        </section>

        {/* Two-column review area with independent scrolling */}
        {review.isClientRequest && (
          <div className="review-grid">
            {/* Original text panel */}
            <section className="card original-text-panel">
              <h2>Original text</h2>
              <p>
                Your original request appears here. Click a tagged point on the right to highlight its exact words here.
              </p>
              {isActiveMissing && !activeHasWords && (
                <div className="missing-notice">
                  Not mentioned in the request
                </div>
              )}
              <div
                ref={originalTextRef}
                className="scroll-pane original-text-scroll"
                tabIndex={0}
                aria-label="Original text"
              >
                {renderHighlightedText()}
              </div>
            </section>

            {/* Review panel */}
            <section className="card review-panel">
              <h2>Review &amp; tags</h2>
              <p>
                Each point is tagged <strong>Confirmed</strong>, <strong>Unclear</strong>, or <strong>Missing</strong>. Click any point to highlight its words in the original text on the left.
              </p>
              {review.projectType && (
                <div className="project-type-info">
                  <strong>Project type:</strong> {review.projectType === 'both' ? 'Website and Logo' : review.projectType.charAt(0).toUpperCase() + review.projectType.slice(1)}
                </div>
              )}
              <div className="scroll-pane review-scroll" tabIndex={0} aria-label="Review points">
                <div className="review-list">
                  {review.confirmed.length > 0 ? (
                    <>
                      <h3>Confirmed ({review.confirmed.length})</h3>
                      {review.confirmed.map((p) => renderReviewPoint(p, 'confirmed', 'Confirmed'))}
                    </>
                  ) : (
                    <div className="empty-state">No confirmed requirements found yet.</div>
                  )}

                  {review.unclear.length > 0 ? (
                    <>
                      <h3>Unclear ({review.unclear.length})</h3>
                      {review.unclear.map((p) => renderReviewPoint(p, 'unclear', 'Unclear'))}
                    </>
                  ) : (
                    <div className="empty-state">No unclear wording found.</div>
                  )}

                  {review.missing.length > 0 ? (
                    <>
                      <h3>Missing ({review.missing.length})</h3>
                      {review.missing.map((p) => renderReviewPoint(p, 'missing', 'Missing'))}
                    </>
                  ) : (
                    <div className="empty-state">No missing decisions found.</div>
                  )}

                  {scopeRisks.length > 0 ? (
                    <>
                      <h3>
                        Scope risk ({scopeRiskLevel})
                      </h3>
                      {scopeRisks.map((r) => (
                        <button
                          key={r.id}
                          className={`review-point scope-risk scope-${r.rating.toLowerCase()} ${activeHighlight === r.id ? 'selected' : ''}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectScopeRisk(r);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handleSelectScopeRisk(r);
                            }
                          }}
                          aria-pressed={activeHighlight === r.id}
                          aria-label={`Scope risk ${r.rating}: ${r.label}`}
                          type="button"
                        >
                          <span
                            className={`tag-badge scope-${r.rating.toLowerCase()}`}
                          >
                            {r.rating}
                          </span>
                          <div className="review-content">
                            <div className="review-label">{r.label}</div>
                            <p className="review-quote">“{r.quote}”</p>
                          </div>
                        </button>
                      ))}
                    </>
                  ) : (
                    <div className="empty-state">No scope risks identified.</div>
                  )}

                  {allPoints.length === 0 && scopeRisks.length === 0 && (
                    <div className="empty-state">
                      Paste a client request to begin the review.
                    </div>
                  )}
                </div>
              </div>
            </section>
          </div>
        )}

        {/* Output panel: brief, checklist, questions */}
        {inputText.trim() && review.isClientRequest && (
          <section className="card output-panel">
            <h2>Draft output (editable)</h2>

            <div className="btn-group">
              <button
                className="btn btn-primary"
                onClick={(e) => {
                  e.preventDefault();
                  handleCopyBrief();
                }}
                disabled={!briefDraft.trim()}
                aria-label={
                  copyConfirmed === 'brief'
                    ? 'Brief copied to clipboard'
                    : 'Copy draft brief to clipboard'
                }
                type="button"
              >
                {copyConfirmed === 'brief' ? '✓ Copied!' : 'Copy brief'}
              </button>
              <button
                className="btn btn-secondary"
                onClick={(e) => {
                  e.preventDefault();
                  handleCopyChecklist();
                }}
                disabled={review.confirmed.length === 0}
                aria-label={
                  copyConfirmed === 'checklist'
                    ? 'Checklist copied to clipboard'
                    : 'Copy checklist to clipboard'
                }
                type="button"
              >
                {copyConfirmed === 'checklist' ? '✓ Copied!' : 'Copy checklist'}
              </button>
              <button
                className="btn btn-secondary download-btn"
                onClick={(e) => {
                  e.preventDefault();
                  handleDownloadBrief();
                }}
                disabled={!briefDraft.trim()}
                aria-label={
                  downloadConfirmed ? 'Brief downloaded' : 'Download brief as text file'
                }
                type="button"
              >
                {downloadConfirmed ? '✓ Downloaded!' : 'Download brief (.txt)'}
              </button>
            </div>

            <div className="output-columns">
              <div>
                <h3>Draft brief</h3>
                <p className="output-hint">
                  Edit the text below, then copy or download it.
                </p>
                <textarea
                  className="editable-brief"
                  value={editedBrief}
                  onChange={(e) => setEditedBrief(e.target.value)}
                  aria-label="Editable draft brief"
                />
              </div>

              <div>
                <h3>Deliverables checklist</h3>
                <p className="output-hint">
                  Items confirmed from the client request.
                </p>
                <ul className="checklist">
                  {review.confirmed
                    .filter((p) => p.checklistItem)
                    .map((p, i) => (
                      <li key={i}>
                        <input
                          type="checkbox"
                          id={`checklist-${i}`}
                          aria-label={p.checklistItem}
                        />
                        <label htmlFor={`checklist-${i}`}>{p.checklistItem}</label>
                      </li>
                    ))}
                  {review.confirmed.filter((p) => p.checklistItem).length === 0 && (
                    <li style={{ color: COLOR_TEXT_MUTED, fontStyle: 'italic' }}>
                      {inputText.trim()
                        ? 'No clearly stated deliverables found. Confirm with the client.'
                        : 'No checklist items yet. Paste a request to generate them.'}
                    </li>
                  )}
                </ul>
              </div>
            </div>

            <div>
              <h3>
                Questions for the client
                <span className="question-count">({questions.length})</span>
              </h3>
              <p className="output-hint">
                Sorted by importance. Missing decisions are High; unclear wording is Medium. Copy any question or all at once.
              </p>
              <div className="question-list">
                {questions.length > 0 ? (
                  questions.map((q) => {
                    const reply = replies[q.id] || '';
                    const status = getQuestionStatus(q, reply, review.confirmed);
                    return (
                      <div key={q.id} className="question-item">
                        <span className={`imp-badge imp-${q.importance.toLowerCase()}`}>
                          {q.importance}
                        </span>
                        <p className="question-text">{q.text}</p>
                        <div className="answer-box">
                          <input
                            type="text"
                            placeholder="Client's reply"
                            value={reply}
                            onChange={(e) =>
                              handleReplyChange(q.id, e.target.value)}
                            aria-label={`Reply to: ${q.text}`}
                          />
                          <span
                            className={`status-badge status-${status.status}`}
                            title={status.reason || ''}
                          >
                            {status.status === 'Conflicts'
                              ? `Conflicts: ${status.reason}`
                              : status.status.charAt(0).toUpperCase() +
                                status.status.slice(1)}
                          </span>
                        </div>
                        <button
                          className="btn btn-outline"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleCopyQuestion(q.text);
                          }}
                          aria-label={
                            copyMessageConfirmed === `q-${q.text}`
                              ? 'Question copied'
                              : `Copy question: ${q.text}`
                          }
                          type="button"
                        >
                          {copyMessageConfirmed === `q-${q.text}` ? '✓' : 'Copy'}
                        </button>
                      </div>
                    )
                  })
                ) : (
                  <div className="empty-state">No questions generated yet.</div>
                )}
              </div>
              <button
                className="btn btn-primary"
                onClick={(e) => {
                  e.preventDefault();
                  handleCopyQuestions();
                }}
                disabled={questions.length === 0}
                aria-label={
                  copyMessageConfirmed === 'questions'
                    ? 'All questions copied as message'
                    : 'Copy all questions as a client message'
                }
                type="button"
              >
                {copyMessageConfirmed === 'questions' ? '✓ Message copied!' : 'Copy as message'}
              </button>
            </div>
          </section>
        )}
      </div>

      <footer>
        <p>
          <strong>BriefReady</strong> &middot; Team Gurada &middot; CodeWarriors India 2026 &mdash; Round 3
        </p>
      </footer>
    </main>
  );
}

export default App;
