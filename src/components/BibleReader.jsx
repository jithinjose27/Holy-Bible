import React, { useState, useEffect, useRef } from 'react';
import { 
  ChevronLeft, 
  ChevronRight, 
  Bookmark, 
  Share2, 
  ExternalLink, 
  Info,
  Check,
  Plus,
  Minus,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Trophy,
  Award,
  Highlighter,
  Trash2,
  X
} from 'lucide-react';
import ChapterQASection from './ChapterQASection';

const HIGHLIGHT_SWATCHES = [
  { id: 'yellow', label: 'Yellow', dotClass: 'bg-amber-300', markClass: 'bg-amber-200/85 dark:bg-amber-500/35 text-stone-950 dark:text-amber-50' },
  { id: 'green', label: 'Green', dotClass: 'bg-emerald-400', markClass: 'bg-emerald-200/85 dark:bg-emerald-500/35 text-stone-950 dark:text-emerald-50' },
  { id: 'blue', label: 'Blue', dotClass: 'bg-sky-400', markClass: 'bg-sky-200/85 dark:bg-sky-500/35 text-stone-950 dark:text-sky-50' },
  { id: 'rose', label: 'Rose', dotClass: 'bg-rose-400', markClass: 'bg-rose-200/85 dark:bg-rose-500/35 text-stone-950 dark:text-rose-50' },
  { id: 'purple', label: 'Purple', dotClass: 'bg-purple-400', markClass: 'bg-purple-200/85 dark:bg-purple-500/35 text-stone-950 dark:text-purple-50' }
];

const MARK_CLASS_MAP = Object.fromEntries(HIGHLIGHT_SWATCHES.map((s) => [s.id, s.markClass]));

function renderHighlightedText(text, segHighlights, onTapHighlight) {
  if (!segHighlights || segHighlights.length === 0) {
    return text;
  }

  const len = text.length;
  const points = new Set([0, len]);
  for (const h of segHighlights) {
    const start = Math.max(0, Math.min(len, Number(h.startOffset) || 0));
    const end = Math.max(0, Math.min(len, Number(h.endOffset) || 0));
    if (end > start) {
      points.add(start);
      points.add(end);
    }
  }

  const sorted = Array.from(points).sort((a, b) => a - b);
  const nodes = [];
  for (let i = 0; i < sorted.length - 1; i++) {
    const start = sorted[i];
    const end = sorted[i + 1];
    if (end <= start) continue;

    // Pick the most recently created highlight covering this slice
    let activeHl = null;
    for (const h of segHighlights) {
      if (h.startOffset <= start && h.endOffset >= end) {
        activeHl = h;
      }
    }

    const slice = text.slice(start, end);
    if (activeHl) {
      const colorCls = MARK_CLASS_MAP[activeHl.color] || MARK_CLASS_MAP.yellow;
      nodes.push(
        <mark
          key={`${start}-${end}-${activeHl.id}`}
          onClick={(e) => {
            e.stopPropagation();
            if (onTapHighlight) onTapHighlight(activeHl);
          }}
          title="Click to edit or remove highlight"
          className={`${colorCls} rounded-xs px-0.5 cursor-pointer transition hover:brightness-95`}
        >
          {slice}
        </mark>
      );
    } else {
      nodes.push(<React.Fragment key={`${start}-${end}`}>{slice}</React.Fragment>);
    }
  }
  return nodes;
}

export default function BibleReader({
  chapterData,
  onPrevChapter,
  onNextChapter,
  fontSizeClass = "text-base",
  bookmarks = [],
  onToggleBookmark,
  targetVerse = null,
  clearTargetVerse,
  highlights = {}, // { "BOOK-ch-v": color | { color, ... } }
  onSetHighlight,
  textHighlights = [],
  onAddTextHighlights = null,
  onUpdateTextHighlightColor = null,
  onRemoveTextHighlight = null,
  onOpenHighlights = null,
  bookMeta = { id: 'GEN', name: 'Genesis', chapters: 50 },
  kjvBookData = null,
  chapterQA = null,
  onOpenBookReview = null,
  onNextBook = null,
  nextBookMeta = null,
  onReadingPositionChange = null,
  continueReadingSpot = null,
  onContinueReading = null,
  showContinueBanner = false,
  onDismissContinueBanner = null,
  pendingRestoreSpot = null,
  onClearPendingRestore = null
}) {
  const verseRefs = useRef({});
  const readerBodyRef = useRef(null);
  const [copiedVerse, setCopiedVerse] = useState(null);
  const [expandedVerses, setExpandedVerses] = useState({}); // { [verseNum]: boolean }
  const [showOverview, setShowOverview] = useState(false);
  const [pendingSelection, setPendingSelection] = useState(null);
  const [activeHighlightPopover, setActiveHighlightPopover] = useState(null);

  const bookId = bookMeta?.id || 'GEN';
  const bookName = bookMeta?.name || 'Genesis';
  const totalChapters = bookMeta?.chapters || 50;

  // Reset expanded verses, selection state, and stale verse refs when changing book or chapter
  useEffect(() => {
    setExpandedVerses({});
    setPendingSelection(null);
    setActiveHighlightPopover(null);
    verseRefs.current = {};
  }, [bookId, chapterData?.chapter]);

  // Detect text selection inside scripture verses for permanent custom highlighting
  useEffect(() => {
    if (!chapterData?.chapter || !onAddTextHighlights) return;

    const inspectSelection = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
        setPendingSelection(null);
        return;
      }

      const range = sel.getRangeAt(0);
      const container = readerBodyRef.current;
      if (!container || !container.contains(range.commonAncestorContainer)) {
        // Check if selection overlaps container even if commonAncestor is parent
        if (!container || !range.intersectsNode(container)) {
          setPendingSelection(null);
          return;
        }
      }

      const segEls = container.querySelectorAll('[data-hl-seg]');
      const segments = [];

      segEls.forEach((el) => {
        if (!range.intersectsNode(el)) return;
        const fullText = el.textContent || '';
        if (!fullText) return;

        let startOffset = 0;
        let endOffset = fullText.length;

        try {
          const elRange = document.createRange();
          elRange.selectNodeContents(el);

          if (range.compareBoundaryPoints(Range.START_TO_START, elRange) > 0) {
            const preStart = document.createRange();
            preStart.selectNodeContents(el);
            preStart.setEnd(range.startContainer, range.startOffset);
            startOffset = preStart.toString().length;
          }

          if (range.compareBoundaryPoints(Range.END_TO_END, elRange) < 0) {
            const preEnd = document.createRange();
            preEnd.selectNodeContents(el);
            preEnd.setEnd(range.endContainer, range.endOffset);
            endOffset = preEnd.toString().length;
          }
        } catch {
          return;
        }

        startOffset = Math.max(0, Math.min(fullText.length, startOffset));
        endOffset = Math.max(0, Math.min(fullText.length, endOffset));

        if (endOffset > startOffset) {
          const slice = fullText.slice(startOffset, endOffset);
          if (slice.trim().length > 0) {
            segments.push({
              segmentKey: el.dataset.hlSeg,
              verse: Number(el.dataset.hlVerse) || 1,
              startOffset,
              endOffset,
              text: slice
            });
          }
        }
      });

      if (segments.length > 0) {
        const previewText = segments.map((s) => s.text.trim()).join(' ').trim();
        setPendingSelection({ segments, previewText });
        setActiveHighlightPopover(null);
      } else {
        setPendingSelection(null);
      }
    };

    let selTimer = null;
    const handleSelectionChange = () => {
      if (selTimer) clearTimeout(selTimer);
      selTimer = setTimeout(inspectSelection, 120);
    };

    document.addEventListener('selectionchange', handleSelectionChange);
    document.addEventListener('mouseup', handleSelectionChange);
    document.addEventListener('touchend', handleSelectionChange);

    return () => {
      document.removeEventListener('selectionchange', handleSelectionChange);
      document.removeEventListener('mouseup', handleSelectionChange);
      document.removeEventListener('touchend', handleSelectionChange);
      if (selTimer) clearTimeout(selTimer);
    };
  }, [chapterData?.chapter, onAddTextHighlights]);

  // Track the currently visible verse and scroll offset for "Continue Reading"
  useEffect(() => {
    if (!chapterData?.chapter || !onReadingPositionChange) return;

    let timeoutId = null;
    const detectVisibleVerse = () => {
      const scrollY = Math.round(window.scrollY || 0);
      const headerOffset = 120;
      let visibleVerse = 1;
      const entries = Object.entries(verseRefs.current)
        .map(([num, el]) => [Number(num), el])
        .filter(([, el]) => Boolean(el))
        .sort((a, b) => a[0] - b[0]);

      for (const [vNum, el] of entries) {
        const rect = el.getBoundingClientRect();
        if (rect.bottom >= headerOffset) {
          visibleVerse = vNum;
          break;
        }
      }

      onReadingPositionChange({
        bookId,
        bookName,
        chapter: chapterData.chapter,
        verse: visibleVerse,
        scrollY
      });
    };

    const handleScroll = () => {
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(detectVisibleVerse, 200);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [bookId, bookName, chapterData?.chapter, onReadingPositionChange]);

  // Restore exact reading spot when user clicks "Continue Reading"
  useEffect(() => {
    if (!pendingRestoreSpot || !chapterData?.chapter) return;
    if (pendingRestoreSpot.bookId !== bookId || pendingRestoreSpot.chapter !== chapterData.chapter) return;

    const timer = setTimeout(() => {
      const targetEl = pendingRestoreSpot.verse ? verseRefs.current[pendingRestoreSpot.verse] : null;
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else if (typeof pendingRestoreSpot.scrollY === 'number' && pendingRestoreSpot.scrollY > 0) {
        window.scrollTo({ top: pendingRestoreSpot.scrollY, behavior: 'smooth' });
      }
      if (onClearPendingRestore) onClearPendingRestore();
    }, 120);

    return () => clearTimeout(timer);
  }, [pendingRestoreSpot, bookId, chapterData?.chapter, onClearPendingRestore]);

  // Auto scroll to target verse when jumped from search or bookmarks
  useEffect(() => {
    if (targetVerse && verseRefs.current[targetVerse]) {
      setTimeout(() => {
        verseRefs.current[targetVerse]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 100);
      const timer = setTimeout(() => {
        if (clearTargetVerse) clearTargetVerse();
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [targetVerse, chapterData]);

  if (!chapterData) {
    return (
      <div className="py-24 text-center text-stone-500 font-sans">
        Loading chapter text...
      </div>
    );
  }

  const isVerseBookmarked = (verseNum) => {
    return bookmarks.some(
      (b) => (b.bookId || 'GEN') === bookId && b.chapter === chapterData.chapter && b.verse === verseNum
    );
  };

  const chapterTextHighlights = textHighlights.filter(
    (h) => h.bookId === bookId && Number(h.chapter) === Number(chapterData.chapter)
  );

  const handleApplySelectionHighlight = (color) => {
    if (!pendingSelection || !onAddTextHighlights) return;
    const now = new Date().toISOString();
    const baseId = Date.now();
    const entries = pendingSelection.segments.map((seg, idx) => ({
      id: `hl_${baseId}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      bookId,
      bookName,
      chapter: chapterData.chapter,
      verse: seg.verse,
      segmentKey: seg.segmentKey,
      text: seg.text,
      startOffset: seg.startOffset,
      endOffset: seg.endOffset,
      color,
      createdAt: now
    }));
    onAddTextHighlights(entries);
    try {
      window.getSelection()?.removeAllRanges();
    } catch {}
    setPendingSelection(null);
  };

  const toggleVerseExpand = (vNum) => {
    setExpandedVerses((prev) => ({
      ...prev,
      [vNum]: !prev[vNum]
    }));
  };

  // Retrieve exact KJV text for {bookName} {chapter}:{verse}
  const getKjvVerseText = (chapterNum, verseNum) => {
    const chKey = String(chapterNum);
    const vKey = String(verseNum);
    return kjvBookData?.chapters?.[chKey]?.[vKey] || null;
  };

  const handleCopyKjvVerse = (verseNum, text) => {
    const quote = `${bookName} ${chapterData.chapter}:${verseNum} – “${text}” (King James Version - KJV)`;
    navigator.clipboard?.writeText(quote);
    setCopiedVerse(`kjv-${verseNum}`);
    setTimeout(() => setCopiedVerse(null), 2500);
  };

  // Highlight color map
  const highlightClasses = {
    yellow: 'bg-amber-200/60 dark:bg-amber-900/40 rounded px-1',
    green: 'bg-emerald-200/60 dark:bg-emerald-900/40 rounded px-1',
    blue: 'bg-sky-200/60 dark:bg-sky-900/40 rounded px-1',
    rose: 'bg-rose-200/60 dark:bg-rose-900/40 rounded px-1',
    purple: 'bg-purple-200/60 dark:bg-purple-900/40 rounded px-1'
  };

  return (
    <article className="max-w-3xl mx-auto px-4 sm:px-6 py-5 sm:py-8 md:py-12 transition-colors">
      {/* Continue Reading Banner */}
      {showContinueBanner && continueReadingSpot && onContinueReading && (
        <div className="mb-6 p-3.5 sm:p-4 rounded-2xl bg-amber-100/80 dark:bg-amber-950/50 border border-amber-300/80 dark:border-amber-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs animate-fade-in">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-700 text-amber-50 flex items-center justify-center shrink-0 shadow-xs">
              <BookOpen className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-300">
                Pick up where you left off
              </div>
              <div className="text-xs sm:text-sm text-stone-700 dark:text-stone-300 truncate">
                Last read: <strong className="font-semibold text-stone-900 dark:text-stone-100">
                  {continueReadingSpot.bookName} {continueReadingSpot.chapter}{continueReadingSpot.verse ? `:${continueReadingSpot.verse}` : ''}
                </strong>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
            <button
              onClick={onContinueReading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-amber-700 hover:bg-amber-800 text-white shadow-xs transition cursor-pointer"
            >
              <span>Continue Reading</span>
              <ChevronRight className="w-4 h-4" />
            </button>
            {onDismissContinueBanner && (
              <button
                onClick={onDismissContinueBanner}
                className="px-2.5 py-2 rounded-xl text-xs font-medium text-stone-600 dark:text-stone-400 hover:bg-amber-200/60 dark:hover:bg-stone-800 transition cursor-pointer"
                aria-label="Dismiss continue reading banner"
              >
                Dismiss
              </button>
            )}
          </div>
        </div>
      )}

      {/* Chapter Header Banner */}
      <div className="pb-6 sm:pb-8 mb-6 sm:mb-8 border-b border-stone-200 dark:border-stone-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs uppercase font-bold tracking-widest text-amber-800 dark:text-amber-400 mb-1">
              The Book of {bookName}
            </div>
            <h1 className="text-2xl sm:text-4xl md:text-5xl font-cinzel font-bold text-stone-900 dark:text-stone-50 tracking-tight">
              {chapterData.title}
            </h1>
            {chapterData.subtitle && (
              <p className="mt-1.5 text-base sm:text-lg text-stone-700 dark:text-stone-200 font-serif italic">
                {chapterData.subtitle}
              </p>
            )}
          </div>
        </div>

        {/* Chapter Overview Card (Collapsible) */}
        <div className="mt-5 p-4 rounded-xl bg-amber-50/80 dark:bg-stone-900/90 border border-amber-200/70 dark:border-stone-800 transition">
          <div 
            onClick={() => setShowOverview(!showOverview)}
            className="flex items-center justify-between cursor-pointer select-none text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-400"
          >
            <span className="flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-amber-700 dark:text-amber-400" />
              {bookName} Chapter {chapterData.chapter} Overview & Historical Setting
            </span>
            <button className="text-stone-500 hover:text-stone-800 dark:hover:text-stone-200">
              {showOverview ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          </div>

          {showOverview && (
            <div className="mt-2.5 pt-2 border-t border-amber-200/60 dark:border-stone-800 text-xs sm:text-sm text-stone-800 dark:text-stone-200 font-serif leading-relaxed space-y-1.5">
              <p>
                <strong className="font-sans font-semibold text-stone-900 dark:text-stone-100">Summary: </strong>
                {chapterData.subtitle || `The narrative of ${bookName} Chapter ${chapterData.chapter}`}. Contains {chapterData.totalVerses} verses divided into {chapterData.sections?.length || 1} thematic sections.
              </p>
              <p className="text-xs text-stone-600 dark:text-stone-400 font-sans">
                💡 <strong className="font-semibold text-stone-800 dark:text-stone-200">Features: </strong> 
                Select any text to <strong>highlight permanently</strong>, or click the <Plus className="w-3 h-3 inline text-amber-700 dark:text-amber-400 font-bold" /> icon beside any verse number for <strong>King James Version (KJV)</strong>.
              </p>
            </div>
          )}
        </div>

        {/* Translation Attribution Bar */}
        <div className="mt-4 pt-3 border-t border-stone-200 dark:border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-stone-600 dark:text-stone-300">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="font-semibold text-stone-800 dark:text-stone-200">Main:</span>
            <span className="text-stone-700 dark:text-stone-300 font-medium">EasyEnglish Bible</span>
            <span className="text-stone-400">•</span>
            <span className="font-semibold text-stone-800 dark:text-stone-200">Compare:</span>
            <span className="text-stone-700 dark:text-stone-300 font-medium">King James Version (KJV)</span>
          </div>
          <a
            href={chapterData.sourceUrl || `https://www.easyenglish.bible/bible/easy/genesis/${chapterData.chapter}/`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-stone-600 hover:text-amber-800 dark:text-stone-300 dark:hover:text-amber-400 font-medium transition"
          >
            <span className="text-stone-700 dark:text-stone-300 font-medium">EasyEnglish.bible</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      {/* Main Scripture Text Body with Collapsible KJV Verse Controls */}
      <div ref={readerBodyRef} className={`space-y-6 font-serif-bible ${fontSizeClass} text-stone-900 dark:text-stone-100`}>
        {chapterData.sections.map((section, sIdx) => (
          <section key={sIdx} className="space-y-4">
            {section.heading && (
              <h2 className="text-xl sm:text-2xl font-cinzel font-semibold text-stone-900 dark:text-stone-100 pt-4 pb-1 border-b border-stone-200 dark:border-stone-800">
                {section.heading}
              </h2>
            )}

            <div className="space-y-3">
              {section.items.map((paragraph, pIdx) => (
                <div key={pIdx} className="space-y-2">
                  <p className="tracking-normal text-left">
                    {paragraph.map((verseItem, vIdx) => {
                      const vNum = verseItem.verse;
                      const isBookmarked = isVerseBookmarked(vNum);
                      const isTarget = targetVerse === vNum;
                      const isExpanded = !!expandedVerses[vNum];
                      const rawHl = highlights?.[`${bookId}-${chapterData.chapter}-${vNum}`] || highlights?.[`${chapterData.chapter}-${vNum}`];
                      const hlColor = typeof rawHl === 'string' ? rawHl : rawHl?.color;
                      const segKey = `${sIdx}-${pIdx}-${vIdx}`;
                      const segHighlights = chapterTextHighlights.filter(
                        (h) => h.segmentKey === segKey || (!h.segmentKey && Number(h.verse) === Number(vNum))
                      );

                      return (
                        <span
                          key={vIdx}
                          ref={(el) => {
                            if (el && vNum) verseRefs.current[vNum] = el;
                          }}
                          className={`inline transition-colors duration-300 ${
                            isTarget
                              ? 'bg-amber-200/90 dark:bg-amber-900/60 ring-2 ring-amber-400 font-medium'
                              : hlColor
                              ? highlightClasses[hlColor] || ''
                              : isBookmarked
                              ? 'bg-amber-50 dark:bg-amber-950/40 text-stone-900 dark:text-stone-100'
                              : ''
                          }`}
                        >
                          {/* Verse Number & Collapsible KJV Control */}
                          {!verseItem.isContinuation && (
                            <span className="inline-flex items-center gap-1 select-none align-baseline mr-1.5">
                              {/* Clickable Verse Number (Bookmark Toggle) */}
                              <button
                                onClick={() => onToggleBookmark(chapterData.chapter, vNum, verseItem.text)}
                                title={`${bookName} ${chapterData.chapter}:${vNum} – Click to bookmark`}
                                className={`text-[0.72em] font-sans font-bold px-1.5 py-0.5 rounded transition cursor-pointer ${
                                  isBookmarked
                                    ? 'bg-amber-700 text-white shadow-xs'
                                    : 'text-amber-800 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-950/60'
                                }`}
                              >
                                {vNum}
                              </button>

                              {/* Unobtrusive Collapsible KJV Control Icon */}
                              <button
                                onClick={() => toggleVerseExpand(vNum)}
                                aria-label={isExpanded ? `Hide KJV text for ${bookName} ${chapterData.chapter}:${vNum}` : `Show KJV text for ${bookName} ${chapterData.chapter}:${vNum}`}
                                title={isExpanded ? "Hide King James Version text" : "Click to view exact King James Version (KJV) verse text from WordProject"}
                                className={`p-1 rounded transition cursor-pointer text-stone-500 hover:text-amber-800 dark:hover:text-amber-300 ${
                                  isExpanded ? 'text-amber-800 dark:text-amber-300 bg-amber-200/70 dark:bg-amber-950 font-bold' : 'hover:bg-stone-200/60 dark:hover:bg-stone-800'
                                }`}
                              >
                                {isExpanded ? (
                                  <Minus className="w-3 h-3 stroke-[2.5]" />
                                ) : (
                                  <Plus className="w-3 h-3 stroke-[2.5]" />
                                )}
                              </button>
                            </span>
                          )}

                          {/* Verse Text in Main Translation (EasyEnglish) */}
                          <span
                            data-hl-seg={segKey}
                            data-hl-verse={vNum}
                            className="text-stone-900 dark:text-stone-100 leading-relaxed"
                          >
                            {renderHighlightedText(verseItem.text, segHighlights, (hl) => {
                              setPendingSelection(null);
                              setActiveHighlightPopover(hl);
                            })}
                          </span>{' '}
                        </span>
                      );
                    })}
                  </p>

                  {/* Inline Expandable King James Version (KJV) Sections */}
                  {paragraph.map((verseItem) => {
                    const vNum = verseItem.verse;
                    const isExpanded = expandedVerses[vNum];
                    if (!isExpanded) return null;

                    const kjvVerseText = getKjvVerseText(chapterData.chapter, vNum);
                    const hlKey = `${chapterData.chapter}-${vNum}`;
                    const rawCurrentHl = highlights?.[`${bookId}-${hlKey}`] || highlights?.[hlKey];
                    const currentHl = typeof rawCurrentHl === 'string' ? rawCurrentHl : rawCurrentHl?.color;

                    return (
                      <div 
                        key={`expand-${vNum}`}
                        className="my-3 p-4 bg-amber-50/95 dark:bg-stone-900 border-l-4 border-amber-600 rounded-r-xl shadow-md space-y-3 font-sans text-xs sm:text-sm animate-fade-in"
                      >
                        {/* Header clearly labeling translation as King James Version (KJV) */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-amber-200/60 dark:border-stone-800 pb-2">
                          <div className="flex items-center gap-2">
                            <BookOpen className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                            <span className="font-bold text-amber-950 dark:text-amber-300">
                              King James Version (KJV) • {bookName} {chapterData.chapter}:{vNum}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 self-end sm:self-auto">
                            <a
                              href={`https://www.wordproject.org/bibles/kj/01/${chapterData.chapter}.htm`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[11px] text-amber-800 dark:text-amber-400 hover:underline flex items-center gap-1 font-medium"
                            >
                              <span>WordProject source</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                            <button
                              onClick={() => toggleVerseExpand(vNum)}
                              className="text-xs text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 ml-2"
                              aria-label={`Collapse ${bookName} ${chapterData.chapter}:${vNum}`}
                            >
                              Collapse
                            </button>
                          </div>
                        </div>

                        {/* Exact KJV Scripture Text from WordProject */}
                        <div className="p-3.5 bg-white dark:bg-stone-950 rounded-lg border border-amber-200/50 dark:border-stone-800">
                          {kjvVerseText ? (
                            <p className="font-serif italic text-stone-900 dark:text-stone-100 leading-relaxed text-sm sm:text-base">
                              “{kjvVerseText}”
                            </p>
                          ) : (
                            <p className="text-xs text-rose-500 italic">
                              KJV verse text is currently unavailable for {bookName} {chapterData.chapter}:{vNum}.
                            </p>
                          )}
                        </div>

                        {/* Translation Contrast & Copy Citation */}
                        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
                          {/* Color Highlighter Palette */}
                          <div className="flex items-center gap-1.5">
                            <span className="text-stone-500 font-medium">Highlight:</span>
                            {['yellow', 'green', 'blue', 'rose', 'purple'].map((color) => (
                              <button
                                key={color}
                                onClick={() => onSetHighlight && onSetHighlight(hlKey, currentHl === color ? null : color, verseItem.text)}
                                className={`w-5 h-5 rounded-full border border-black/20 transition ${
                                  color === 'yellow' ? 'bg-amber-300' :
                                  color === 'green' ? 'bg-emerald-400' :
                                  color === 'blue' ? 'bg-sky-400' :
                                  color === 'rose' ? 'bg-rose-400' : 'bg-purple-400'
                                } ${currentHl === color ? 'ring-2 ring-stone-900 dark:ring-white scale-110' : 'hover:scale-105'}`}
                                title={`Highlight ${color}`}
                              />
                            ))}
                            {currentHl && (
                              <button
                                onClick={() => onSetHighlight && onSetHighlight(hlKey, null)}
                                className="text-[10px] text-stone-400 hover:text-stone-600 ml-1 underline"
                              >
                                Clear
                              </button>
                            )}
                          </div>

                          {/* Copy KJV Citation Action */}
                          {kjvVerseText && (
                            <button
                              onClick={() => handleCopyKjvVerse(vNum, kjvVerseText)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-stone-200/80 dark:bg-stone-800 hover:bg-stone-300 text-stone-700 dark:text-stone-300 transition font-medium"
                            >
                              {copiedVerse === `kjv-${vNum}` ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                  <span>Copied KJV!</span>
                                </>
                              ) : (
                                <>
                                  <Share2 className="w-3.5 h-3.5" />
                                  <span>Copy KJV</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>

      {/* Chapter Footnotes section at bottom */}
      {chapterData.footnotes && chapterData.footnotes.length > 0 && (
        <div className="mt-12 p-5 bg-stone-100/70 dark:bg-stone-900/60 border border-stone-200 dark:border-stone-800 rounded-xl space-y-2 text-xs text-stone-600 dark:text-stone-400 font-sans">
          <div className="font-bold text-stone-800 dark:text-stone-200 flex items-center gap-1.5 uppercase tracking-wider text-[11px]">
            <Info className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" /> Complete Chapter Study Notes
          </div>
          <div className="divide-y divide-stone-200/60 dark:divide-stone-800/60 pt-1">
            {chapterData.footnotes.map((fn, idx) => (
              <div key={idx} className="py-1.5 flex gap-2">
                <span className="font-semibold text-amber-800 dark:text-amber-400 shrink-0">
                  {fn.ref || `Note ${idx + 1}`}:
                </span>
                <span>{fn.text}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Chapter Review - Questions and Answers Section */}
      <ChapterQASection 
        chapter={chapterData.chapter}
        bookId={bookId}
        bookName={bookName}
        questions={chapterQA}
      />

      {/* End-of-Book Celebratory Banner with 50-Question Assessment */}
      {chapterData.chapter >= totalChapters && (
        <div className="mt-10 p-5 sm:p-6 rounded-2xl bg-gradient-to-br from-amber-500/10 via-amber-500/5 to-amber-600/15 border border-amber-500/30 dark:border-amber-500/20 text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-xl bg-amber-700 text-amber-100 flex items-center justify-center shadow-md">
            <Trophy className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-cinzel font-bold text-lg sm:text-xl text-stone-900 dark:text-stone-100">
              You've Completed the Book of {bookName}!
            </h3>
            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 max-w-md mx-auto mt-1">
              Congratulations on reading all {totalChapters} chapters. Deepen your understanding with the comprehensive 50-question review.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {onOpenBookReview && (
              <button
                onClick={onOpenBookReview}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-amber-700 hover:bg-amber-800 text-white shadow-sm transition cursor-pointer"
              >
                <Award className="w-4 h-4" />
                <span>Take 50-Question Book Review</span>
              </button>
            )}
            {nextBookMeta && onNextBook && (
              <button
                onClick={onNextBook}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-stone-200/80 dark:bg-stone-800 hover:bg-stone-300 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 transition cursor-pointer"
              >
                <span>Continue to {nextBookMeta.name}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Bottom Chapter Navigation Bar */}
      <div className="mt-12 pt-6 border-t border-stone-200 dark:border-stone-800 flex items-center justify-between">
        <button
          onClick={onPrevChapter}
          disabled={chapterData.chapter <= 1}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-stone-200/60 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>{bookName} {chapterData.chapter - 1}</span>
        </button>

        <span className="text-xs font-semibold text-stone-500 dark:text-stone-400">
          {bookName} {chapterData.chapter} of {totalChapters}
        </span>

        {chapterData.chapter < totalChapters ? (
          <button
            onClick={onNextChapter}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-stone-200/60 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 transition cursor-pointer"
          >
            <span>{bookName} {chapterData.chapter + 1}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        ) : nextBookMeta && onNextBook ? (
          <button
            onClick={onNextBook}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-amber-700 hover:bg-amber-800 text-white shadow-xs transition cursor-pointer"
          >
            <span>{nextBookMeta.name} 1</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            disabled
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-stone-200/60 dark:bg-stone-800 opacity-30 cursor-default"
          >
            <span>End of {bookName}</span>
          </button>
        )}
      </div>

      {/* Translation & Attribution Notice */}
      <footer className="mt-8 text-center text-xs text-stone-500 dark:text-stone-400 space-y-1">
        <p>Main Scripture quotations are from the EasyEnglish Bible Copyright © MissionAssist 2018, 2024. Used by permission.</p>
        <p className="text-[11px] text-stone-400">Expandable verses are from the King James Version (KJV) sourced from WordProject (wordproject.org).</p>
      </footer>

      {/* Floating Highlight Picker when user selects text */}
      {pendingSelection && (
        <div
          onMouseDown={(e) => e.preventDefault()}
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[min(92vw,420px)] p-3 rounded-2xl bg-stone-900/95 dark:bg-stone-800/95 text-white shadow-2xl border border-stone-700/80 backdrop-blur-md flex flex-col gap-2.5 animate-fade-in font-sans"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
              <Highlighter className="w-3.5 h-3.5" />
              <span>Highlight Selected Text</span>
            </div>
            <button
              onClick={() => {
                try { window.getSelection()?.removeAllRanges(); } catch {}
                setPendingSelection(null);
              }}
              className="p-1 rounded-lg text-stone-400 hover:text-white hover:bg-stone-700/70 transition cursor-pointer"
              aria-label="Cancel selection highlight"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-xs text-stone-300 italic line-clamp-2">
            “{pendingSelection.previewText}”
          </p>
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span className="text-[11px] text-stone-400">Tap a color to save permanently:</span>
            <div className="flex items-center gap-2">
              {HIGHLIGHT_SWATCHES.map((swatch) => (
                <button
                  key={swatch.id}
                  onClick={() => handleApplySelectionHighlight(swatch.id)}
                  className={`w-6 h-6 rounded-full ${swatch.dotClass} border-2 border-white/70 hover:scale-110 transition cursor-pointer shadow-sm`}
                  title={`Highlight ${swatch.label}`}
                  aria-label={`Highlight ${swatch.label}`}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Floating Edit/Remove Popover when tapping an existing highlight */}
      {!pendingSelection && activeHighlightPopover && (
        <div
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[min(92vw,420px)] p-3 rounded-2xl bg-stone-900/95 dark:bg-stone-800/95 text-white shadow-2xl border border-stone-700/80 backdrop-blur-md flex flex-col gap-2.5 animate-fade-in font-sans"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
              <Highlighter className="w-3.5 h-3.5" />
              <span>
                {activeHighlightPopover.bookName || bookName} {activeHighlightPopover.chapter}:{activeHighlightPopover.verse}
              </span>
            </div>
            <button
              onClick={() => setActiveHighlightPopover(null)}
              className="p-1 rounded-lg text-stone-400 hover:text-white hover:bg-stone-700/70 transition cursor-pointer"
              aria-label="Close highlight options"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-xs text-stone-200 italic line-clamp-2">
            “{activeHighlightPopover.text}”
          </p>
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-1.5">
              {HIGHLIGHT_SWATCHES.map((swatch) => (
                <button
                  key={swatch.id}
                  onClick={() => {
                    if (onUpdateTextHighlightColor) {
                      onUpdateTextHighlightColor(activeHighlightPopover.id, swatch.id);
                    }
                    setActiveHighlightPopover((prev) => (prev ? { ...prev, color: swatch.id } : null));
                  }}
                  className={`w-5 h-5 rounded-full ${swatch.dotClass} border border-white/60 transition cursor-pointer ${
                    activeHighlightPopover.color === swatch.id ? 'ring-2 ring-white scale-110' : 'opacity-80 hover:opacity-100'
                  }`}
                  title={`Switch to ${swatch.label}`}
                />
              ))}
            </div>
            <div className="flex items-center gap-2">
              {onOpenHighlights && (
                <button
                  onClick={() => {
                    setActiveHighlightPopover(null);
                    onOpenHighlights();
                  }}
                  className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-stone-700 hover:bg-stone-600 text-stone-100 transition cursor-pointer"
                >
                  View All
                </button>
              )}
              <button
                onClick={() => {
                  if (onRemoveTextHighlight) {
                    onRemoveTextHighlight(activeHighlightPopover.id);
                  }
                  setActiveHighlightPopover(null);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
