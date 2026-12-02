import React, { useState, useEffect, useRef, useCallback } from 'react';
import Navbar from './components/Navbar';
import BibleReader from './components/BibleReader';
import SearchModal from './components/SearchModal';
import BookmarksDrawer from './components/BookmarksDrawer';
import AboutCopyrightModal from './components/AboutCopyrightModal';
import InstallAppModal from './components/InstallAppModal';
import BookReviewModal from './components/BookReviewModal';
import { CheckCircle2, WifiOff } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style as StatusBarStyle } from '@capacitor/status-bar';

import { 
  getBookMeta, 
  getAllBooks, 
  getAdjacentBooks, 
  loadBookText, 
  loadBookKjv, 
  loadBookChapterQA 
} from './services/bibleService';

const CONTINUE_READING_KEY = 'holy_bible_continue_reading';

function readSavedContinueSpot() {
  try {
    const raw = localStorage.getItem(CONTINUE_READING_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.bookId) {
        const meta = getBookMeta(parsed.bookId);
        if (meta) {
          return {
            bookId: meta.id,
            bookName: meta.name,
            chapter: Math.min(Math.max(1, Number(parsed.chapter) || 1), meta.chapters),
            verse: Math.max(1, Number(parsed.verse) || 1),
            scrollY: Math.max(0, Number(parsed.scrollY) || 0),
            updatedAt: parsed.updatedAt || null
          };
        }
      }
    }
    const savedBook = localStorage.getItem('holy_bible_current_book');
    const savedCh = parseInt(localStorage.getItem('holy_bible_last_chapter') || '0', 10);
    if (savedBook && savedCh > 0) {
      const meta = getBookMeta(savedBook);
      if (meta && (meta.id !== 'GEN' || savedCh > 1)) {
        return {
          bookId: meta.id,
          bookName: meta.name,
          chapter: Math.min(savedCh, meta.chapters),
          verse: 1,
          scrollY: 0,
          updatedAt: null
        };
      }
    }
  } catch {}
  return null;
}

export default function App() {
  const initialContinueSpotRef = useRef(readSavedContinueSpot());

  // Determine initial book from URL (?book=GEN) or saved continue-reading spot / localStorage
  const [currentBookId, setCurrentBookId] = useState(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const bookParam = urlParams.get('book');
      if (bookParam) {
        const meta = getBookMeta(bookParam);
        if (meta) return meta.id;
      }
      if (initialContinueSpotRef.current?.bookId) {
        return initialContinueSpotRef.current.bookId;
      }
      const savedBook = localStorage.getItem('holy_bible_current_book');
      if (savedBook) {
        const meta = getBookMeta(savedBook);
        if (meta) return meta.id;
      }
    } catch {}
    return 'GEN';
  });

  const currentBookMeta = getBookMeta(currentBookId) || {
    id: 'GEN',
    name: 'Genesis',
    slug: 'genesis',
    chapters: 50
  };

  // Determine initial chapter from URL (?ch=1) or saved continue-reading spot / localStorage
  const [currentChapter, setCurrentChapter] = useState(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const chParam = parseInt(urlParams.get('ch'), 10);
      const explicitBook = urlParams.get('book');
      const fallbackBookId = explicitBook || initialContinueSpotRef.current?.bookId || localStorage.getItem('holy_bible_current_book') || 'GEN';
      const meta = getBookMeta(fallbackBookId);
      const maxCh = meta ? meta.chapters : 50;
      if (chParam && chParam >= 1 && chParam <= maxCh) return chParam;
      if (!explicitBook && initialContinueSpotRef.current?.chapter) {
        return Math.min(initialContinueSpotRef.current.chapter, maxCh);
      }
      const saved = localStorage.getItem('holy_bible_last_chapter');
      const savedInt = saved ? parseInt(saved, 10) : 1;
      return savedInt <= maxCh ? savedInt : 1;
    } catch {
      return 1;
    }
  });

  const [targetVerse, setTargetVerse] = useState(null);
  const [continueReadingSpot, setContinueReadingSpot] = useState(() => initialContinueSpotRef.current);
  const [showContinueBanner, setShowContinueBanner] = useState(() => Boolean(initialContinueSpotRef.current));
  const [pendingRestoreSpot, setPendingRestoreSpot] = useState(null);
  const hasUserNavigatedOrScrolledRef = useRef(false);
  const livePositionRef = useRef(null);

  // Dynamic loaded book data state
  const [bookText, setBookText] = useState(null);
  const [kjvBookData, setKjvBookData] = useState(null);
  const [chapterQaData, setChapterQaData] = useState(null);
  const [isLoadingBook, setIsLoadingBook] = useState(true);

  // Persistent settings in localStorage (with query param override support)
  const [theme, setTheme] = useState(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const themeParam = urlParams.get('theme');
      if (themeParam && ['paper', 'sepia', 'dark', 'midnight'].includes(themeParam)) {
        return themeParam;
      }
    } catch {}
    return localStorage.getItem('holy_bible_theme') || 'paper';
  });

  const [fontSize, setFontSize] = useState(() => {
    return localStorage.getItem('holy_bible_font_size') || 'medium';
  });

  const [bookmarks, setBookmarks] = useState(() => {
    try {
      const saved = localStorage.getItem('holy_bible_bookmarks');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [highlights, setHighlights] = useState(() => {
    try {
      const saved = localStorage.getItem('holy_bible_highlights');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [textHighlights, setTextHighlights] = useState(() => {
    try {
      const saved = localStorage.getItem('holy_bible_text_highlights');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Modal states
  const [isSearchOpen, setIsSearchOpen] = useState(() => {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get('action') === 'search';
  });
  const [drawerTab, setDrawerTab] = useState(() => {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get('action') === 'highlights' ? 'highlights' : 'bookmarks';
  });
  const [isBookmarksOpen, setIsBookmarksOpen] = useState(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const action = urlParams.get('action');
    return action === 'bookmarks' || action === 'highlights';
  });
  const [isBookReviewOpen, setIsBookReviewOpen] = useState(() => {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get('action') === 'review';
  });
  const [isCopyrightOpen, setIsCopyrightOpen] = useState(false);
  const [isInstallModalOpen, setIsInstallModalOpen] = useState(false);

  // PWA & Network States
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(() => {
    if (typeof window === 'undefined') return false;
    try {
      if (Capacitor.isNativePlatform()) return true;
    } catch {}
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true
    );
  });
  const [isOnline, setIsOnline] = useState(() => {
    return typeof navigator !== 'undefined' ? navigator.onLine : true;
  });
  const [showInstallToast, setShowInstallToast] = useState(false);

  // Load Book Content when currentBookId changes
  useEffect(() => {
    let isMounted = true;

    async function loadData() {
      setIsLoadingBook(true);
      try {
        const [textData, kjvData, qaData] = await Promise.all([
          loadBookText(currentBookId),
          loadBookKjv(currentBookId),
          loadBookChapterQA(currentBookId)
        ]);

        if (isMounted) {
          setBookText(textData);
          setKjvBookData(kjvData);
          setChapterQaData(qaData);
        }
      } catch (err) {
        console.error('Error loading book assets:', err);
      } finally {
        if (isMounted) {
          setIsLoadingBook(false);
        }
      }
    }

    loadData();

    return () => {
      isMounted = false;
    };
  }, [currentBookId]);

  // Sync currentBookId and currentChapter to localStorage and URL params
  useEffect(() => {
    localStorage.setItem('holy_bible_current_book', currentBookId);
    localStorage.setItem('holy_bible_last_chapter', String(currentChapter));

    try {
      const url = new URL(window.location.href);
      url.searchParams.set('book', currentBookId);
      url.searchParams.set('ch', String(currentChapter));
      window.history.replaceState({}, '', url.toString());
    } catch {}
  }, [currentBookId, currentChapter]);

  // Sync settings with localStorage and document styling
  useEffect(() => {
    localStorage.setItem('holy_bible_theme', theme);
    const isDark = theme === 'dark' || theme === 'midnight';
    document.documentElement.className = isDark ? 'dark' : '';
    const themeBg = {
      paper: '#fbf9f5',
      sepia: '#f4ecd8',
      dark: '#1c1917',
      midnight: '#0b0f19',
    }[theme] || '#fbf9f5';
    const themeColor = {
      paper: '#1c1917',
      sepia: '#291e10',
      dark: '#f5f5f4',
      midnight: '#f8fafc',
    }[theme] || '#1c1917';
    document.documentElement.style.backgroundColor = themeBg;
    document.body.style.backgroundColor = themeBg;
    document.body.style.color = themeColor;

    if (Capacitor.isNativePlatform()) {
      try {
        StatusBar.setStyle({ style: isDark ? StatusBarStyle.Dark : StatusBarStyle.Light }).catch(() => {});
        StatusBar.setBackgroundColor({ color: themeBg }).catch(() => {});
      } catch {}
    }
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('holy_bible_font_size', fontSize);
  }, [fontSize]);

  useEffect(() => {
    localStorage.setItem('holy_bible_bookmarks', JSON.stringify(bookmarks));
  }, [bookmarks]);

  useEffect(() => {
    localStorage.setItem('holy_bible_highlights', JSON.stringify(highlights));
  }, [highlights]);

  useEffect(() => {
    localStorage.setItem('holy_bible_text_highlights', JSON.stringify(textHighlights));
  }, [textHighlights]);

  // Global keyboard shortcuts (Ctrl+K for search)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Online / Offline Status Listeners
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // PWA BeforeInstallPrompt and AppInstalled Event Handlers
  useEffect(() => {
    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setShowInstallToast(true);
      const timer = setTimeout(() => setShowInstallToast(false), 5000);
      return () => clearTimeout(timer);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  // Handle scroll position deep linking (e.g. ?scrollY=800)
  useEffect(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const scrollYParam = urlParams.get('scrollY');
      if (scrollYParam) {
        const offset = parseInt(scrollYParam, 10);
        if (!isNaN(offset)) {
          window.scrollTo({ top: offset, behavior: 'instant' });
        }
      }
    } catch {}
  }, [currentBookId, currentChapter]);

  // Current Chapter Data retrieval
  const currentBibleChapter = bookText?.chapters?.find((c) => c.chapter === currentChapter) || 
    bookText?.chapters?.[0] || 
    null;

  // Current Chapter QA retrieval
  const currentChapterQA = chapterQaData?.chapters?.[String(currentChapter)] || null;

  // Adjacent Books
  const adjacentBooks = getAdjacentBooks(currentBookId);

  // Persist reading position ("Continue Reading") without overwriting saved spot on initial mount
  const persistContinueSpot = useCallback((pos) => {
    if (!pos || !pos.bookId) return;
    const payload = {
      bookId: pos.bookId,
      bookName: pos.bookName || getBookMeta(pos.bookId)?.name || pos.bookId,
      chapter: pos.chapter || 1,
      verse: pos.verse || 1,
      scrollY: Math.max(0, Math.round(pos.scrollY || 0)),
      updatedAt: new Date().toISOString()
    };
    livePositionRef.current = payload;
    try {
      localStorage.setItem(CONTINUE_READING_KEY, JSON.stringify(payload));
      setContinueReadingSpot(payload);
    } catch {}
  }, []);

  const handleReadingPositionChange = useCallback((pos) => {
    livePositionRef.current = pos;
    if ((pos?.scrollY || 0) > 30) {
      hasUserNavigatedOrScrolledRef.current = true;
    }
    if (hasUserNavigatedOrScrolledRef.current) {
      persistContinueSpot(pos);
    }
  }, [persistContinueSpot]);

  // Flush exact spot when user closes, hides, or backgrounds the app
  useEffect(() => {
    const flushOnExit = () => {
      if (hasUserNavigatedOrScrolledRef.current && livePositionRef.current) {
        persistContinueSpot({
          ...livePositionRef.current,
          scrollY: Math.round(window.scrollY || livePositionRef.current.scrollY || 0)
        });
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flushOnExit();
      }
    };

    window.addEventListener('pagehide', flushOnExit);
    window.addEventListener('beforeunload', flushOnExit);
    document.addEventListener('visibilitychange', handleVisibility);

    let capListener = null;
    if (Capacitor.isNativePlatform()) {
      CapApp.addListener('appStateChange', ({ isActive }) => {
        if (!isActive) flushOnExit();
      }).then((h) => {
        capListener = h;
      }).catch(() => {});
    }

    return () => {
      window.removeEventListener('pagehide', flushOnExit);
      window.removeEventListener('beforeunload', flushOnExit);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (capListener) capListener.remove();
    };
  }, [persistContinueSpot]);

  const handleContinueReading = useCallback(() => {
    const spot = continueReadingSpot || readSavedContinueSpot();
    if (!spot) return;
    hasUserNavigatedOrScrolledRef.current = true;
    setShowContinueBanner(false);
    setPendingRestoreSpot(spot);
    if (spot.bookId !== currentBookId) {
      setCurrentBookId(spot.bookId);
    }
    if (spot.chapter !== currentChapter) {
      setCurrentChapter(spot.chapter);
    }
    if (spot.verse) {
      setTargetVerse(spot.verse);
    }
  }, [continueReadingSpot, currentBookId, currentChapter]);

  // Navigation Handlers
  const handleSelectBook = (newBookId) => {
    const meta = getBookMeta(newBookId);
    if (meta) {
      hasUserNavigatedOrScrolledRef.current = true;
      setShowContinueBanner(false);
      setCurrentBookId(meta.id);
      setCurrentChapter(1);
      setTargetVerse(null);
      persistContinueSpot({ bookId: meta.id, bookName: meta.name, chapter: 1, verse: 1, scrollY: 0 });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSelectChapter = (ch) => {
    const maxCh = currentBookMeta.chapters || 50;
    if (ch >= 1 && ch <= maxCh) {
      hasUserNavigatedOrScrolledRef.current = true;
      setShowContinueBanner(false);
      setCurrentChapter(ch);
      setTargetVerse(null);
      persistContinueSpot({ bookId: currentBookId, bookName: currentBookMeta.name, chapter: ch, verse: 1, scrollY: 0 });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handlePrevChapter = () => {
    if (currentChapter > 1) {
      handleSelectChapter(currentChapter - 1);
    } else if (adjacentBooks.prev) {
      handleSelectBook(adjacentBooks.prev.id);
    }
  };

  const handleNextChapter = () => {
    const maxCh = currentBookMeta.chapters || 50;
    if (currentChapter < maxCh) {
      handleSelectChapter(currentChapter + 1);
    } else if (adjacentBooks.next) {
      handleSelectBook(adjacentBooks.next.id);
    }
  };

  const handleNextBook = () => {
    if (adjacentBooks.next) {
      handleSelectBook(adjacentBooks.next.id);
    }
  };

  // Native Android hardware back button listener
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    let removeListener = null;
    CapApp.addListener('backButton', () => {
      if (isSearchOpen) {
        setIsSearchOpen(false);
        return;
      }
      if (isBookmarksOpen) {
        setIsBookmarksOpen(false);
        return;
      }
      if (isBookReviewOpen) {
        setIsBookReviewOpen(false);
        return;
      }
      if (isCopyrightOpen) {
        setIsCopyrightOpen(false);
        return;
      }
      if (isInstallModalOpen) {
        setIsInstallModalOpen(false);
        return;
      }

      if (currentChapter > 1) {
        handleSelectChapter(currentChapter - 1);
        return;
      }

      if (adjacentBooks.prev) {
        handleSelectBook(adjacentBooks.prev.id);
        return;
      }

      CapApp.exitApp();
    }).then((handle) => {
      removeListener = handle;
    });

    return () => {
      if (removeListener) {
        removeListener.remove();
      }
    };
  }, [
    isSearchOpen,
    isBookmarksOpen,
    isBookReviewOpen,
    isCopyrightOpen,
    isInstallModalOpen,
    currentChapter,
    adjacentBooks.prev
  ]);

  const handleToggleBookmark = (ch, verseNum, text) => {
    setBookmarks((prev) => {
      const exists = prev.some((b) => (b.bookId || 'GEN') === currentBookId && b.chapter === ch && b.verse === verseNum);
      if (exists) {
        return prev.filter((b) => !((b.bookId || 'GEN') === currentBookId && b.chapter === ch && b.verse === verseNum));
      } else {
        return [
          ...prev, 
          { 
            bookId: currentBookId, 
            bookName: currentBookMeta.name, 
            chapter: ch, 
            verse: verseNum, 
            text, 
            date: new Date().toISOString() 
          }
        ];
      }
    });
  };

  const handleRemoveBookmark = (ch, verseNum, bId) => {
    const targetBookId = bId || currentBookId;
    setBookmarks((prev) => prev.filter((b) => !((b.bookId || 'GEN') === targetBookId && b.chapter === ch && b.verse === verseNum)));
  };

  const handleSetHighlight = (verseKey, color, metaText = '') => {
    const scopedKey = `${currentBookId}-${verseKey}`;
    setHighlights((prev) => {
      const updated = { ...prev };
      if (!color) {
        delete updated[scopedKey];
      } else {
        const [chPart, vPart] = String(verseKey).split('-');
        updated[scopedKey] = {
          color,
          bookId: currentBookId,
          bookName: currentBookMeta.name,
          chapter: Number(chPart) || currentChapter,
          verse: Number(vPart) || 1,
          text: metaText || '',
          updatedAt: new Date().toISOString()
        };
      }
      return updated;
    });
  };

  const handleRemoveVerseHighlight = (scopedKey) => {
    setHighlights((prev) => {
      const updated = { ...prev };
      delete updated[scopedKey];
      return updated;
    });
  };

  const handleAddTextHighlights = (entries) => {
    if (!entries || entries.length === 0) return;
    setTextHighlights((prev) => [...entries, ...prev]);
  };

  const handleUpdateTextHighlightColor = (id, color) => {
    setTextHighlights((prev) =>
      prev.map((h) => (h.id === id ? { ...h, color } : h))
    );
  };

  const handleRemoveTextHighlight = (id) => {
    setTextHighlights((prev) => prev.filter((h) => h.id !== id));
  };

  const handleSelectVerseFromSearchOrBookmark = (ch, verseNum, bId) => {
    hasUserNavigatedOrScrolledRef.current = true;
    setShowContinueBanner(false);
    const targetBookId = bId || currentBookId;
    if (bId && bId !== currentBookId) {
      setCurrentBookId(bId);
    }
    setCurrentChapter(ch);
    setTargetVerse(verseNum);
    persistContinueSpot({
      bookId: targetBookId,
      bookName: getBookMeta(targetBookId)?.name || currentBookMeta.name,
      chapter: ch,
      verse: verseNum || 1,
      scrollY: 0
    });
  };

  // Font size classes
  const fontSizeMap = {
    small: 'text-[15px] sm:text-[16px] leading-[1.75]',
    medium: 'text-[17px] sm:text-[18px] md:text-[19px] leading-[1.8] sm:leading-[1.85]',
    large: 'text-[19px] sm:text-[21px] leading-[1.85] sm:leading-[1.9]',
    xlarge: 'text-[22px] sm:text-[24px] leading-[1.9]'
  };

  return (
    <div className={`min-h-screen theme-${theme} ${theme === 'dark' || theme === 'midnight' ? 'dark' : ''} transition-colors duration-200 flex flex-col pt-safe pb-safe pl-safe pr-safe touch-pan-y`}>
      {/* Top Navbar */}
      <Navbar
        currentBookId={currentBookId}
        currentBook={currentBookMeta.name}
        currentChapter={currentChapter}
        totalChapters={currentBookMeta.chapters}
        onSelectBook={handleSelectBook}
        onSelectChapter={handleSelectChapter}
        onPrevChapter={handlePrevChapter}
        onNextChapter={handleNextChapter}
        theme={theme}
        onChangeTheme={setTheme}
        fontSize={fontSize}
        onChangeFontSize={setFontSize}
        onOpenSearch={() => setIsSearchOpen(true)}
        onOpenBookmarks={() => {
          setDrawerTab('bookmarks');
          setIsBookmarksOpen(true);
        }}
        onOpenHighlights={() => {
          setDrawerTab('highlights');
          setIsBookmarksOpen(true);
        }}
        onOpenCopyright={() => setIsCopyrightOpen(true)}
        onOpenInstall={() => setIsInstallModalOpen(true)}
        onOpenBookReview={() => setIsBookReviewOpen(true)}
        continueReadingSpot={continueReadingSpot}
        onContinueReading={handleContinueReading}
        isInstalled={isInstalled}
        isOnline={isOnline}
        bookmarkCount={bookmarks.length}
        highlightCount={textHighlights.length + Object.keys(highlights).length}
      />

      {/* Main View: Dedicated Bible Reader */}
      <main className="flex-1 w-full touch-pan-y">
        {isLoadingBook ? (
          <div className="py-24 text-center text-stone-500 font-sans">
            <div className="w-8 h-8 mx-auto mb-3 border-2 border-amber-700 border-t-transparent rounded-full animate-spin" />
            Loading {currentBookMeta.name}...
          </div>
        ) : (
          <BibleReader
            chapterData={currentBibleChapter}
            bookMeta={currentBookMeta}
            kjvBookData={kjvBookData}
            chapterQA={currentChapterQA}
            onPrevChapter={handlePrevChapter}
            onNextChapter={handleNextChapter}
            onOpenBookReview={() => setIsBookReviewOpen(true)}
            onNextBook={adjacentBooks.next ? handleNextBook : null}
            nextBookMeta={adjacentBooks.next}
            fontSizeClass={fontSizeMap[fontSize] || 'text-base'}
            bookmarks={bookmarks}
            onToggleBookmark={handleToggleBookmark}
            targetVerse={targetVerse}
            clearTargetVerse={() => setTargetVerse(null)}
            highlights={highlights}
            onSetHighlight={handleSetHighlight}
            textHighlights={textHighlights}
            onAddTextHighlights={handleAddTextHighlights}
            onUpdateTextHighlightColor={handleUpdateTextHighlightColor}
            onRemoveTextHighlight={handleRemoveTextHighlight}
            onOpenHighlights={() => {
              setDrawerTab('highlights');
              setIsBookmarksOpen(true);
            }}
            onReadingPositionChange={handleReadingPositionChange}
            continueReadingSpot={continueReadingSpot}
            onContinueReading={handleContinueReading}
            showContinueBanner={showContinueBanner}
            onDismissContinueBanner={() => setShowContinueBanner(false)}
            pendingRestoreSpot={pendingRestoreSpot}
            onClearPendingRestore={() => setPendingRestoreSpot(null)}
          />
        )}
      </main>

      {/* 50-Question Comprehensive Book Review Assessment Modal */}
      <BookReviewModal
        isOpen={isBookReviewOpen}
        onClose={() => setIsBookReviewOpen(false)}
        bookId={currentBookId}
        bookName={currentBookMeta.name}
      />

      {/* Modals & Overlays */}
      <SearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onSelectVerse={handleSelectVerseFromSearchOrBookmark}
        currentBookText={bookText}
        bookName={currentBookMeta.name}
        bookId={currentBookId}
      />

      <BookmarksDrawer
        isOpen={isBookmarksOpen}
        onClose={() => setIsBookmarksOpen(false)}
        initialTab={drawerTab}
        bookmarks={bookmarks}
        onRemoveBookmark={handleRemoveBookmark}
        verseHighlights={highlights}
        textHighlights={textHighlights}
        onRemoveVerseHighlight={handleRemoveVerseHighlight}
        onRemoveTextHighlight={handleRemoveTextHighlight}
        onSelectVerse={handleSelectVerseFromSearchOrBookmark}
        currentChapter={currentChapter}
        totalChapters={currentBookMeta.chapters}
        bookName={currentBookMeta.name}
        bookId={currentBookId}
      />

      <AboutCopyrightModal
        isOpen={isCopyrightOpen}
        onClose={() => setIsCopyrightOpen(false)}
      />

      <InstallAppModal
        isOpen={isInstallModalOpen}
        onClose={() => setIsInstallModalOpen(false)}
        deferredPrompt={deferredPrompt}
        isInstalled={isInstalled}
        onInstallSuccess={() => {
          setIsInstalled(true);
          setShowInstallToast(true);
        }}
      />

      {/* Success Toast when App is Installed */}
      {showInstallToast && (
        <div className="fixed bottom-6 right-6 z-50 p-4 rounded-xl bg-emerald-800 text-white shadow-2xl flex items-center gap-3 animate-fade-in border border-emerald-600">
          <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" />
          <div className="text-xs sm:text-sm">
            <strong className="block font-semibold">Holy Bible Installed!</strong>
            You can now launch the app anytime from your home screen or desktop.
          </div>
        </div>
      )}
    </div>
  );
}
