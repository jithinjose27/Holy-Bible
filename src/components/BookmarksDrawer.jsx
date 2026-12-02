import React, { useState, useEffect, useMemo } from 'react';
import { X, Bookmark, Trash2, ArrowRight, BookOpen, CheckCircle2, Highlighter } from 'lucide-react';
import { getBookMeta } from '../services/bibleService';

const COLOR_STYLES = {
  yellow: {
    dot: 'bg-amber-400',
    tint: 'bg-amber-100/80 dark:bg-amber-950/50 border-amber-300/70 dark:border-amber-800/60'
  },
  green: {
    dot: 'bg-emerald-400',
    tint: 'bg-emerald-100/80 dark:bg-emerald-950/50 border-emerald-300/70 dark:border-emerald-800/60'
  },
  blue: {
    dot: 'bg-sky-400',
    tint: 'bg-sky-100/80 dark:bg-sky-950/50 border-sky-300/70 dark:border-sky-800/60'
  },
  rose: {
    dot: 'bg-rose-400',
    tint: 'bg-rose-100/80 dark:bg-rose-950/50 border-rose-300/70 dark:border-rose-800/60'
  },
  purple: {
    dot: 'bg-purple-400',
    tint: 'bg-purple-100/80 dark:bg-purple-950/50 border-purple-300/70 dark:border-purple-800/60'
  }
};

export default function BookmarksDrawer({ 
  isOpen, 
  onClose, 
  initialTab = 'bookmarks',
  bookmarks = [], 
  onRemoveBookmark, 
  verseHighlights = {},
  textHighlights = [],
  onRemoveVerseHighlight,
  onRemoveTextHighlight,
  onSelectVerse, 
  currentChapter = 1, 
  totalChapters = 50,
  bookName = "Genesis",
  bookId = "GEN"
}) {
  const [activeTab, setActiveTab] = useState(initialTab);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab || 'bookmarks');
    }
  }, [isOpen, initialTab]);

  const combinedHighlights = useMemo(() => {
    const list = [];

    for (const h of textHighlights || []) {
      list.push({
        kind: 'text',
        key: h.id,
        id: h.id,
        bookId: h.bookId || 'GEN',
        bookName: h.bookName || getBookMeta(h.bookId)?.name || 'Genesis',
        chapter: Number(h.chapter) || 1,
        verse: Number(h.verse) || 1,
        text: h.text || '',
        color: h.color || 'yellow',
        createdAt: h.createdAt || ''
      });
    }

    for (const [scopedKey, val] of Object.entries(verseHighlights || {})) {
      const parts = scopedKey.split('-');
      let vBookId = 'GEN';
      let vChapter = 1;
      let vVerse = 1;
      if (parts.length >= 3) {
        vBookId = parts[0];
        vChapter = Number(parts[1]) || 1;
        vVerse = Number(parts[2]) || 1;
      } else if (parts.length === 2) {
        vChapter = Number(parts[0]) || 1;
        vVerse = Number(parts[1]) || 1;
      }
      const isObj = val && typeof val === 'object';
      const resolvedBookId = (isObj && val.bookId) || vBookId;
      const resolvedBookName = (isObj && val.bookName) || getBookMeta(resolvedBookId)?.name || resolvedBookId;
      list.push({
        kind: 'verse',
        key: `verse-${scopedKey}`,
        scopedKey,
        bookId: resolvedBookId,
        bookName: resolvedBookName,
        chapter: (isObj && Number(val.chapter)) || vChapter,
        verse: (isObj && Number(val.verse)) || vVerse,
        text: (isObj && val.text) || 'Full verse highlighted',
        color: (isObj ? val.color : val) || 'yellow',
        createdAt: (isObj && val.updatedAt) || ''
      });
    }

    return list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  }, [textHighlights, verseHighlights]);

  if (!isOpen) return null;

  const progressPercent = Math.round((currentChapter / totalChapters) * 100);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs animate-fade-in">
      <div 
        className="w-full max-w-md h-full bg-stone-50 dark:bg-stone-900 border-l border-stone-200 dark:border-stone-800 shadow-2xl flex flex-col"
        role="dialog"
      >
        {/* Header */}
        <div className="p-5 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between bg-stone-100/60 dark:bg-stone-950/40">
          <div className="flex items-center gap-2.5">
            {activeTab === 'highlights' ? (
              <Highlighter className="w-5 h-5 text-amber-700 dark:text-amber-400" />
            ) : (
              <Bookmark className="w-5 h-5 text-amber-700 dark:text-amber-400 fill-amber-700 dark:fill-amber-400" />
            )}
            <h2 className="font-cinzel font-bold text-lg text-stone-900 dark:text-stone-100">
              Bookmarks & Highlights
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Reading Progress Card */}
        <div className="p-4 sm:p-5 border-b border-stone-200 dark:border-stone-800 bg-amber-50/50 dark:bg-amber-950/20">
          <div className="flex items-center justify-between text-xs font-semibold text-stone-600 dark:text-stone-400 mb-2">
            <span>{bookName} Reading Progress</span>
            <span className="text-amber-800 dark:text-amber-300 font-bold">{progressPercent}%</span>
          </div>
          <div className="w-full h-2 bg-stone-200 dark:bg-stone-800 rounded-full overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-amber-600 to-amber-500 rounded-full transition-all duration-500" 
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-stone-500 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-amber-600" />
            Currently at Chapter {currentChapter} of {totalChapters}
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="px-5 pt-3 pb-2 border-b border-stone-200 dark:border-stone-800 flex items-center gap-2 bg-stone-50 dark:bg-stone-900">
          <button
            onClick={() => setActiveTab('bookmarks')}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
              activeTab === 'bookmarks'
                ? 'bg-amber-700 text-white shadow-xs'
                : 'bg-stone-200/70 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>Bookmarks ({bookmarks.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('highlights')}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
              activeTab === 'highlights'
                ? 'bg-amber-700 text-white shadow-xs'
                : 'bg-stone-200/70 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
            }`}
          >
            <Highlighter className="w-3.5 h-3.5" />
            <span>Highlights ({combinedHighlights.length})</span>
          </button>
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {activeTab === 'bookmarks' ? (
            <>
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-400 mb-2">
                Saved Verses ({bookmarks.length})
              </h3>

              {bookmarks.length === 0 ? (
                <div className="py-12 text-center text-stone-400">
                  <Bookmark className="w-10 h-10 mx-auto mb-2 opacity-25" />
                  <p className="text-sm font-medium">No saved verses yet.</p>
                  <p className="text-xs text-stone-500 mt-1">
                    Click on any verse number while reading to bookmark it.
                  </p>
                </div>
              ) : (
                bookmarks.map((bm, idx) => (
                  <div
                    key={bm.id || `${bm.bookId || bookId}-${bm.chapter}-${bm.verse}-${idx}`}
                    className="p-3 bg-white dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700/60 rounded-xl shadow-xs hover:border-amber-400 dark:hover:border-amber-600 transition group"
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-bold text-amber-800 dark:text-amber-400 flex items-center gap-1">
                        <BookOpen className="w-3.5 h-3.5" /> {bm.bookName || bookName} {bm.chapter}:{bm.verse}
                      </span>
                      <button
                        onClick={() => onRemoveBookmark(bm.chapter, bm.verse, bm.bookId || bookId)}
                        className="text-stone-300 hover:text-rose-500 p-1 transition cursor-pointer"
                        title="Remove bookmark"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-xs font-serif-bible text-stone-700 dark:text-stone-300 line-clamp-3 leading-relaxed">
                      "{bm.text}"
                    </p>
                    <div className="mt-2 pt-2 border-t border-stone-100 dark:border-stone-700/50 flex justify-end">
                      <button
                        onClick={() => {
                          onSelectVerse(bm.chapter, bm.verse, bm.bookId || bookId);
                          onClose();
                        }}
                        className="text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        Go to verse <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </>
          ) : (
            <>
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-400 mb-2">
                Permanent Highlights ({combinedHighlights.length})
              </h3>

              {combinedHighlights.length === 0 ? (
                <div className="py-12 text-center text-stone-400">
                  <Highlighter className="w-10 h-10 mx-auto mb-2 opacity-25" />
                  <p className="text-sm font-medium">No highlights saved yet.</p>
                  <p className="text-xs text-stone-500 mt-1 max-w-xs mx-auto">
                    Select any words or phrase while reading a chapter to highlight it permanently.
                  </p>
                </div>
              ) : (
                combinedHighlights.map((hl) => {
                  const style = COLOR_STYLES[hl.color] || COLOR_STYLES.yellow;
                  return (
                    <div
                      key={hl.key}
                      className="p-3 bg-white dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700/60 rounded-xl shadow-xs hover:border-amber-400 dark:hover:border-amber-600 transition"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${style.dot}`} />
                          <span className="text-xs font-bold text-amber-800 dark:text-amber-400 truncate">
                            {hl.bookName} — Ch. {hl.chapter}, Verse {hl.verse}
                          </span>
                          {hl.kind === 'verse' && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-stone-100 dark:bg-stone-700 text-stone-500 dark:text-stone-300 font-semibold shrink-0">
                              Verse
                            </span>
                          )}
                        </div>
                        <button
                          onClick={() => {
                            if (hl.kind === 'text' && onRemoveTextHighlight) {
                              onRemoveTextHighlight(hl.id);
                            } else if (hl.kind === 'verse' && onRemoveVerseHighlight) {
                              onRemoveVerseHighlight(hl.scopedKey);
                            }
                          }}
                          className="text-stone-400 hover:text-rose-500 p-1 transition cursor-pointer shrink-0"
                          title="Remove highlight"
                          aria-label="Remove highlight"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className={`px-2.5 py-2 rounded-lg border text-xs font-serif-bible text-stone-800 dark:text-stone-100 leading-relaxed ${style.tint}`}>
                        “{hl.text}”
                      </div>
                      <div className="mt-2 pt-2 border-t border-stone-100 dark:border-stone-700/50 flex justify-end">
                        <button
                          onClick={() => {
                            onSelectVerse(hl.chapter, hl.verse, hl.bookId);
                            onClose();
                          }}
                          className="text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          Go to {hl.bookName} {hl.chapter}:{hl.verse} <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
