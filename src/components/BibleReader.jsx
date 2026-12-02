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
  Award
} from 'lucide-react';
import ChapterQASection from './ChapterQASection';

export default function BibleReader({
  chapterData,
  onPrevChapter,
  onNextChapter,
  fontSizeClass = "text-base",
  bookmarks = [],
  onToggleBookmark,
  targetVerse = null,
  clearTargetVerse,
  highlights = {}, // { "ch-v": "yellow" | "green" | "blue" | "rose" | "purple" }
  onSetHighlight,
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
  const [copiedVerse, setCopiedVerse] = useState(null);
  const [expandedVerses, setExpandedVerses] = useState({}); // { [verseNum]: boolean }
  const [showOverview, setShowOverview] = useState(false);

  const bookId = bookMeta?.id || 'GEN';
  const bookName = bookMeta?.name || 'Genesis';
  const totalChapters = bookMeta?.chapters || 50;

  // Reset expanded verses and stale verse refs when changing book or chapter
  useEffect(() => {
    setExpandedVerses({});
    verseRefs.current = {};
  }, [bookId, chapterData?.chapter]);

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
      (b) => b.chapter === chapterData.chapter && b.verse === verseNum
    );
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
                💡 <strong className="font-semibold text-stone-800 dark:text-stone-200">Feature: </strong> 
                Click the <Plus className="w-3 h-3 inline text-amber-700 dark:text-amber-400 font-bold" /> icon beside any verse number to reveal the corresponding <strong>King James Version (KJV)</strong> text.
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
      <div className={`space-y-6 font-serif-bible ${fontSizeClass} text-stone-900 dark:text-stone-100`}>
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
                      const hlColor = highlights?.[`${chapterData.chapter}-${vNum}`];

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
                          <span className="text-stone-900 dark:text-stone-100 leading-relaxed">{verseItem.text} </span>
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
                    const currentHl = highlights?.[hlKey];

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
                                onClick={() => onSetHighlight && onSetHighlight(hlKey, currentHl === color ? null : color)}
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
    </article>
  );
}
