import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const CATALOG_PATH = path.join(ROOT, 'src', 'data', 'bible_catalog.json');
const BOOKS_DIR = path.join(ROOT, 'src', 'data', 'books');
const GENESIS_QA_PATH = path.join(ROOT, 'src', 'data', 'genesis_qa.json');

function createRng(seedStr) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(arr, rng) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const OT_PLACES = [
  'Egypt', 'Canaan', 'Jerusalem', 'Bethlehem', 'Hebron', 'Bethel', 'Beersheba',
  'Shechem', 'Shiloh', 'Jericho', 'Mount Sinai', 'Mount Carmel', 'Mount Zion',
  'Jordan River', 'Red Sea', 'Midian', 'Moab', 'Edom', 'Babylon', 'Nineveh',
  'Damascus', 'Samaria', 'Gilead', 'Bashan', 'Philistia', 'Ur', 'Haran', 'Goshen'
];

const NT_PLACES = [
  'Jerusalem', 'Bethlehem', 'Nazareth', 'Capernaum', 'Galilee', 'Sea of Galilee',
  'Jordan River', 'Judea', 'Samaria', 'Mount of Olives', 'Jericho', 'Bethany',
  'Damascus', 'Antioch', 'Ephesus', 'Corinth', 'Philippi', 'Thessalonica',
  'Athens', 'Rome', 'Caesarea', 'Joppa', 'Cyprus', 'Berea', 'Troas', 'Patmos'
];

const ALL_PLACES = Array.from(new Set([...OT_PLACES, ...NT_PLACES])).sort((a, b) => b.length - a.length);

const OT_PEOPLE = [
  'Abraham', 'Abram', 'Sarah', 'Isaac', 'Rebekah', 'Jacob', 'Joseph', 'Moses',
  'Aaron', 'Miriam', 'Pharaoh', 'Joshua', 'Caleb', 'Gideon', 'Samson', 'Ruth',
  'Naomi', 'Boaz', 'Hannah', 'Samuel', 'Eli', 'Saul', 'David', 'Jonathan',
  'Goliath', 'Jesse', 'Solomon', 'Elijah', 'Elisha', 'Ahab', 'Jezebel',
  'Hezekiah', 'Josiah', 'Isaiah', 'Jeremiah', 'Ezekiel', 'Daniel',
  'Nebuchadnezzar', 'Esther', 'Mordecai', 'Ezra', 'Nehemiah', 'Job', 'Jonah', 'Noah'
];

const NT_PEOPLE = [
  'Jesus', 'John the Baptist', 'Mary', 'Joseph', 'Peter', 'Simon Peter',
  'Andrew', 'James', 'John', 'Matthew', 'Thomas', 'Philip', 'Judas',
  'Mary Magdalene', 'Martha', 'Lazarus', 'Herod', 'Pilate', 'Caiaphas',
  'Stephen', 'Paul', 'Saul', 'Barnabas', 'Silas', 'Timothy', 'Titus',
  'Apollos', 'Priscilla', 'Aquila', 'Cornelius', 'Lydia', 'Nicodemus', 'Zacchaeus'
];

const POETRY_BOOKS = new Set(['JOB', 'PSA', 'PRO', 'ECC', 'SNG', 'LAM']);
const EPISTLE_BOOKS = new Set([
  'ROM', '1CO', '2CO', 'GAL', 'EPH', 'PHP', 'COL', '1TH', '2TH',
  '1TI', '2TI', 'TIT', 'PHM', 'HEB', 'JAS', '1PE', '2PE', '1JN', '2JN', '3JN', 'JUD'
]);

const IRREGULAR_PLURALS = {
  woman: 'women', women: 'women',
  man: 'men', men: 'men',
  child: 'children', children: 'children',
  person: 'people', people: 'people',
  sheep: 'sheep', fish: 'fish',
  city: 'cities', cities: 'cities'
};

const PAST_TO_BASE = {
  went: 'go', came: 'come', gave: 'give', took: 'take', made: 'make',
  sent: 'send', left: 'leave', fled: 'flee', ran: 'run', built: 'build',
  kept: 'keep', brought: 'bring', led: 'lead', told: 'tell', saw: 'see',
  heard: 'hear', knew: 'know', became: 'become', began: 'begin', fell: 'fall',
  put: 'put', set: 'set', stood: 'stand', sat: 'sit', chose: 'choose',
  forgave: 'forgive', blessed: 'bless', punished: 'punish', destroyed: 'destroy',
  saved: 'save', helped: 'help', feared: 'fear', trusted: 'trust', obeyed: 'obey',
  refused: 'refuse', followed: 'follow', worshipped: 'worship', prayed: 'pray',
  lived: 'live', died: 'die', stayed: 'stay', returned: 'return', gathered: 'gather',
  offered: 'offer', turned: 'turn', loved: 'love', hated: 'hate', fought: 'fight',
  killed: 'kill', attacked: 'attack', escaped: 'escape', cried: 'cry', travelled: 'travel'
};

function cleanSpaces(s) {
  return String(s || '')
    .replace(/\[.*?\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function capFirst(s) {
  const t = cleanSpaces(s);
  if (!t) return '';
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function lowerFirst(s) {
  const t = cleanSpaces(s);
  if (!t) return '';
  if (/^(God|Lord|LORD|Jesus|Christ|Holy|Israel|Israelites|Judah|Egypt|Egyptians|Jerusalem|Moses|David|Paul|Peter|John|Abraham|Abram|Jacob|Joseph|Solomon|Samuel|Saul|Elijah|Elisha|Isaiah|Jeremiah|Daniel|Ruth|Esther|Mary|I\b)/.test(t)) {
    return t;
  }
  return t.charAt(0).toLowerCase() + t.slice(1);
}

function pluralizeUnit(unit) {
  const u = unit.toLowerCase();
  if (IRREGULAR_PLURALS[u]) return IRREGULAR_PLURALS[u];
  return u.endsWith('s') ? u : `${u}s`;
}

function stripQuotes(text) {
  return cleanSpaces(text)
    .replace(/[‘“"][^’”"]*[’”"]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isSpeechOrQuoteSentence(sentence) {
  const s = cleanSpaces(sentence);
  if (!s) return true;
  if (/^[‘“'"]/.test(s) || /[’”'"]$/.test(s)) return true;
  if (/\b(said|asked|replied|answered|spoke|shouted|cried|whispered|called out|told them|told him|told her)\s*[:,]/i.test(s)) {
    return true;
  }
  return false;
}

function splitSentences(text) {
  return cleanSpaces(text)
    .split(/(?<=[.!?])\s+/)
    .map(s => cleanSpaces(s))
    .filter(Boolean);
}

function trimClause(s, maxLen = 95) {
  let out = cleanSpaces(s).replace(/[,;:\-]+$/, '').replace(/\.$/, '').trim();
  if (out.length <= maxLen) return out;
  // Prefer trimming at a comma/semicolon boundary if one exists in the second half
  const sub = out.slice(0, maxLen);
  const commaIdx = Math.max(sub.lastIndexOf(','), sub.lastIndexOf(';'));
  if (commaIdx >= 38) {
    return sub.slice(0, commaIdx).trim();
  }
  const lastSpace = sub.lastIndexOf(' ');
  let cut = lastSpace > 40 ? sub.slice(0, lastSpace) : sub;
  cut = cut
    .replace(/[,;:\-]+$/, '')
    .replace(/\b(and|but|or|if|when|while|so|than|then|the|a|an|to|of|in|on|at|by|from|into|with|for|that|which|who|as)$/i, '')
    .replace(/[,;:\-]+$/, '')
    .trim();
  return cut;
}

function isCleanPhrase(s) {
  if (!s) return false;
  if (s.length < 15 || s.length > 110) return false;
  if (/[‘“’”]/.test(s)) return false;
  if (/\bwhat did\b/i.test(s)) return false;
  if (/^\s*(he|she|they|it|him|her|them|his|their|its|this|that|of|your|our|my)\b/i.test(s)) return false;
  if (/,\s*(if|when|while|and|but|or)$/i.test(s)) return false;
  return true;
}

function invertPastVerb(verb) {
  const v = verb.toLowerCase();
  if (PAST_TO_BASE[v]) return PAST_TO_BASE[v];
  if (v.endsWith('ed') && v.length > 4) {
    let base = v.slice(0, -2);
    if (v.endsWith('ied')) base = v.slice(0, -3) + 'y';
    else if (/(?:bb|dd|gg|nn|pp|tt)$/.test(base)) base = base.slice(0, -1);
    else if (/(?:c|g|v|s|z)$/.test(base) && !/(?:ss|zz)$/.test(base)) base = base + 'e';
    return base;
  }
  return null;
}

function parseChapterContent(chObj) {
  const sections = [];
  const verseMap = new Map();

  for (const sec of chObj.sections || []) {
    const heading = cleanSpaces(sec.heading || '');
    const secVerses = [];
    for (const para of sec.items || []) {
      for (const item of para || []) {
        const vNum = Number(item.verse);
        const txt = cleanSpaces(item.text || '');
        if (!vNum || !txt) continue;
        if (verseMap.has(vNum)) {
          const existing = verseMap.get(vNum);
          existing.text = cleanSpaces(`${existing.text} ${txt}`);
        } else {
          const entry = { verse: vNum, text: txt, heading };
          verseMap.set(vNum, entry);
          secVerses.push(entry);
        }
      }
    }
    if (secVerses.length > 0) {
      sections.push({
        heading,
        startVerse: secVerses[0].verse,
        endVerse: secVerses[secVerses.length - 1].verse,
        verses: secVerses
      });
    }
  }

  const verses = Array.from(verseMap.values()).sort((a, b) => a.verse - b.verse);
  return {
    chapter: chObj.chapter,
    sections,
    verses
  };
}

function buildQuestionClause(subjectClause) {
  const s = cleanSpaces(subjectClause).replace(/^(then|so|therefore|later|after that|meanwhile|however),?\s+/i, '');
  if (!s || s.length < 10) return null;
  if (/^(he|she|they|it|we|you|your|my|our|his|her|their)\b/i.test(s)) return null;

  const auxMatch = s.match(/^([A-Z][A-Za-z'’\- ]{1,45}?)\s+(was|were|had|could|would|should|must|will|can|did|are|is)\s+(.+)$/);
  if (auxMatch) {
    const [, subj, aux, rest] = auxMatch;
    const cleanRest = lowerFirst(rest).replace(/[.?!]+$/, '');
    if (cleanRest.length > 85) return null;
    return `${aux.toLowerCase()} ${lowerFirst(subj)} ${cleanRest}`;
  }

  const verbMatch = s.match(/^([A-Z][A-Za-z'’\- ]{1,45}?)\s+([a-z]+)\s+(.+)$/);
  if (verbMatch) {
    const [, subj, verb, rest] = verbMatch;
    const base = invertPastVerb(verb);
    const cleanRest = lowerFirst(rest).replace(/[.?!]+$/, '');
    if (base && cleanRest.length <= 80) {
      return `did ${lowerFirst(subj)} ${base} ${cleanRest}`;
    }
  }
  return null;
}

function extractChapterCandidates(bookMeta, parsedCh, bookPool, testamentPool, rng, allowDeepVerse = false) {
  const { id: bookId, name: bookName, testamentId } = bookMeta;
  const { chapter: chNum, sections, verses } = parsedCh;
  const isPoetry = POETRY_BOOKS.has(bookId);
  const isEpistle = EPISTLE_BOOKS.has(bookId);
  const placesPool = testamentId === 'OT' ? OT_PLACES : NT_PLACES;
  const bookPeople = bookPool.people.length >= 6 ? bookPool.people : (testamentId === 'OT' ? OT_PEOPLE : NT_PEOPLE);
  const fallbackPeople = testamentId === 'OT' ? OT_PEOPLE : NT_PEOPLE;

  const candidates = [];
  const usedQuestions = new Set();

  const addCandidate = (item) => {
    if (!item || !item.question || !item.correctAnswer) return;
    if (usedQuestions.has(item.question)) return;
    if (/[‘“’”]/.test(item.correctAnswer)) return;
    if (/\bwhat did .* say\b/i.test(item.question)) return;
    const cleanAns = capFirst(trimClause(item.correctAnswer, 100));
    if (!cleanAns || cleanAns.length < 2) return;

    const shuffledPool = shuffle(item.distractors || [], rng);
    const uniqDistractors = [];
    for (const d of shuffledPool) {
      const cleanD = capFirst(trimClause(d, 100));
      if (!cleanD || cleanD.toLowerCase() === cleanAns.toLowerCase()) continue;
      if (uniqDistractors.some(x => x.toLowerCase() === cleanD.toLowerCase())) continue;
      if (/[‘“’”]/.test(cleanD)) continue;
      uniqDistractors.push(cleanD);
      if (uniqDistractors.length === 3) break;
    }
    if (uniqDistractors.length < 3) return;
    usedQuestions.add(item.question);
    candidates.push({
      ...item,
      correctAnswer: cleanAns,
      distractors: uniqDistractors
    });
  };

  const headings = sections.map(s => s.heading).filter(Boolean);
  const currentHeadingWords = new Set(headings.join(' ').toLowerCase().split(/\W+/).filter(w => w.length > 3));
  const isTooSimilarHeading = (h) => {
    const words = h.toLowerCase().split(/\W+/).filter(w => w.length > 3);
    const overlap = words.filter(w => currentHeadingWords.has(w)).length;
    return overlap >= 3;
  };
  const otherHeadingsInBook = bookPool.headings.filter(
    h => !headings.some(cur => cur.toLowerCase() === h.toLowerCase()) && !isTooSimilarHeading(h)
  );
  const fallbackHeadings = Array.from(new Set([
    ...otherHeadingsInBook,
    ...testamentPool.headings.filter(h => !headings.some(cur => cur.toLowerCase() === h.toLowerCase()) && !isTooSimilarHeading(h))
  ]));

  // 1. Section Sequence & Story Arc questions (avoid overlapping arc-next & arc-end)
  if (headings.length >= 2) {
    addCandidate({
      type: 'arc-open',
      priority: 10,
      verse: sections[0].startVerse,
      question: `How does ${bookName} Chapter ${chNum} begin?`,
      correctAnswer: headings[0],
      distractors: fallbackHeadings,
      reference: `${bookName} ${chNum}:${sections[0].startVerse}–${sections[0].endVerse}`,
      explanation: `${bookName} Chapter ${chNum} opens with "${headings[0]}".`
    });

    if (headings.length === 2) {
      const sec2 = sections[1];
      addCandidate({
        type: 'arc-next',
        priority: 9,
        verse: sec2.startVerse,
        question: `In ${bookName} Chapter ${chNum}, what happens after "${headings[0]}"?`,
        correctAnswer: headings[1],
        distractors: fallbackHeadings,
        reference: `${bookName} ${chNum}:${sec2.startVerse}–${sec2.endVerse}`,
        explanation: `Following ${lowerFirst(headings[0])}, the chapter moves to ${lowerFirst(headings[1])}.`
      });
    } else {
      // Only add arc-next for intermediate sections (never duplicating final section which arc-end covers)
      for (let i = 0; i < headings.length - 2 && i < 2; i++) {
        const curSec = sections[i];
        const nextSec = sections[i + 1];
        if (!curSec.heading || !nextSec.heading) continue;
        addCandidate({
          type: 'arc-next',
          priority: 9,
          verse: nextSec.startVerse,
          question: `In ${bookName} Chapter ${chNum}, what happens right after "${curSec.heading}"?`,
          correctAnswer: nextSec.heading,
          distractors: fallbackHeadings,
          reference: `${bookName} ${chNum}:${nextSec.startVerse}–${nextSec.endVerse}`,
          explanation: `After ${lowerFirst(curSec.heading)}, the narrative moves to ${lowerFirst(nextSec.heading)}.`
        });
      }

      const lastSec = sections[sections.length - 1];
      addCandidate({
        type: 'arc-end',
        priority: 9,
        verse: lastSec.startVerse,
        question: `Which event brings ${bookName} Chapter ${chNum} to a close?`,
        correctAnswer: lastSec.heading,
        distractors: fallbackHeadings,
        reference: `${bookName} ${chNum}:${lastSec.startVerse}–${lastSec.endVerse}`,
        explanation: `The final section of ${bookName} Chapter ${chNum} covers ${lowerFirst(lastSec.heading)}.`
      });
    }
  } else if (headings.length === 1) {
    addCandidate({
      type: 'arc-theme',
      priority: 9,
      verse: 1,
      question: `What is the main focus of ${bookName} Chapter ${chNum}?`,
      correctAnswer: headings[0],
      distractors: fallbackHeadings,
      reference: `${bookName} ${chNum}:1–${verses.length}`,
      explanation: `${bookName} Chapter ${chNum} centers on ${lowerFirst(headings[0])}.`
    });
  }

  const reasonPool = Array.from(new Set([...bookPool.reasons, ...testamentPool.reasons]));
  const summaryPool = Array.from(new Set([...bookPool.summaries, ...testamentPool.summaries]));

  // 2. Scan every verse for narrative comprehension facts
  for (const v of verses) {
    const cleanText = stripQuotes(v.text);
    const sentences = splitSentences(v.text);

    for (const rawSent of sentences) {
      if (isSpeechOrQuoteSentence(rawSent)) continue;
      const sent = cleanSpaces(rawSent);
      if (/[‘“’”]/.test(sent)) continue;

      // Cause & Effect: "... because of ..." vs "... because ..."
      const becauseOfMatch = sent.match(/^(.{15,80}?)\s+because of\s+(.{8,90}?)[.!?]?$/i);
      if (becauseOfMatch) {
        const [, clause, causeObj] = becauseOfMatch;
        const qInner = buildQuestionClause(clause);
        const cleanCause = `Because of ${lowerFirst(trimClause(causeObj, 80))}`;
        if (qInner && cleanCause.length >= 16 && cleanCause.length <= 100 && !/^(his|her|their|this|that)\b/i.test(causeObj)) {
          addCandidate({
            type: 'why',
            priority: 10,
            verse: v.verse,
            question: `In ${bookName} ${chNum}:${v.verse}, why ${qInner}?`,
            correctAnswer: cleanCause,
            distractors: reasonPool.filter(r => r !== cleanCause),
            reference: `${bookName} ${chNum}:${v.verse}`,
            explanation: `${bookName} ${chNum}:${v.verse} explains that this happened ${lowerFirst(cleanCause)}.`
          });
        }
      } else {
        const becauseMatch = sent.match(/^(.{15,80}?)\s+because\s+(.{14,95}?)[.!?]?$/i);
        if (becauseMatch) {
          const [, clause, reason] = becauseMatch;
          const qInner = buildQuestionClause(clause);
          const cleanReason = trimClause(reason, 95);
          if (qInner && isCleanPhrase(cleanReason)) {
            addCandidate({
              type: 'why',
              priority: 10,
              verse: v.verse,
              question: `In ${bookName} ${chNum}:${v.verse}, why ${qInner}?`,
              correctAnswer: cleanReason,
              distractors: reasonPool.filter(r => r !== cleanReason),
              reference: `${bookName} ${chNum}:${v.verse}`,
              explanation: `${bookName} ${chNum}:${v.verse} explains that ${lowerFirst(clause)} because ${lowerFirst(cleanReason)}.`
            });
          }
        }
      }

      // Purpose ("... so that ...")
      const soThatMatch = sent.match(/^(.{15,80}?)\s+so that\s+(.{14,90}?)[.!?]?$/i);
      if (soThatMatch) {
        const [, action, purpose] = soThatMatch;
        const qInner = buildQuestionClause(action);
        const cleanPurpose = trimClause(purpose, 95);
        if (qInner && isCleanPhrase(cleanPurpose)) {
          addCandidate({
            type: 'why-purpose',
            priority: 9,
            verse: v.verse,
            question: `In ${bookName} ${chNum}:${v.verse}, why ${qInner}?`,
            correctAnswer: cleanPurpose,
            distractors: reasonPool.filter(r => r !== cleanPurpose),
            reference: `${bookName} ${chNum}:${v.verse}`,
            explanation: `In ${bookName} ${chNum}:${v.verse}, this took place so that ${lowerFirst(cleanPurpose)}.`
          });
        }
      }

      // Quantity / Duration
      const numMatch = sent.match(/\b(\d+|two|three|four|five|six|seven|eight|nine|ten|twelve|forty|seventy)\s+(days?|nights?|years?|months?|weeks?|sons?|daughters?|brothers?|sisters?|disciples?|apostles?|tribes?|cities|towns|kings?|men|women|people|descendants|stones|loaves|fish|plagues|altars|chariots|horsemen|shepherds|talents|coins)\b/i);
      if (numMatch && !/^(he|she|they|it|his|her|their)\b/i.test(sent)) {
        const [fullPhrase, numToken, unit] = numMatch;
        const cleanSent = sent.replace(/[.!?]+$/, '');
        if (cleanSent.length >= 20 && cleanSent.length <= 105) {
          const beforeNum = cleanSpaces(cleanSent.slice(0, cleanSent.indexOf(fullPhrase))).replace(/\b(for|about|around|nearly|over|of|with)\s*$/i, '').trim();
          const afterNum = cleanSpaces(cleanSent.slice(cleanSent.indexOf(fullPhrase) + fullPhrase.length));
          const pluralUnit = pluralizeUnit(unit);
          let naturalQ = `According to ${bookName} ${chNum}:${v.verse}, how many ${pluralUnit} are involved in this account?`;
          if (beforeNum.length >= 8 && beforeNum.length <= 65 && !/^(and|but|so|then)$/i.test(beforeNum)) {
            naturalQ = `In ${bookName} ${chNum}:${v.verse}, ${lowerFirst(beforeNum)} how many ${pluralUnit}${afterNum ? ' ' + lowerFirst(afterNum) : ''}?`;
          }
          const baseNums = ['2', '3', '5', '7', '10', '12', '14', '20', '30', '40', '50', '70', '100', '120'];
          const wordToNum = { two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10', twelve: '12', forty: '40', seventy: '70' };
          const normNum = wordToNum[numToken.toLowerCase()] || numToken;
          const numDistractors = baseNums
            .filter(n => n !== normNum)
            .map(n => `${n} ${pluralUnit}`);

          addCandidate({
            type: 'quantity',
            priority: 8,
            verse: v.verse,
            question: naturalQ,
            correctAnswer: `${numToken} ${unit.toLowerCase()}`,
            distractors: numDistractors,
            reference: `${bookName} ${chNum}:${v.verse}`,
            explanation: `${bookName} ${chNum}:${v.verse} notes ${numToken} ${unit.toLowerCase()} in this passage.`
          });
        }
      }

      // Where / Geography question (only when grammatical inversion produces a natural question)
      for (const place of ALL_PLACES) {
        const rePlace = new RegExp(`\\b(in|to|at|from|near|into|toward)\\s+(?:the\\s+)?${place.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:\\b|,|\\.)`);
        const m = sent.match(rePlace);
        if (m && !/^(he|she|they|it|his|her|their|there|many)\b/i.test(sent) && sent.length >= 22 && sent.length <= 95) {
          const cleanSent = sent.replace(/[.!?]+$/, '');
          const idx = cleanSent.indexOf(m[0]);
          const prefix = cleanSpaces(cleanSent.slice(0, idx));
          const qInner = buildQuestionClause(prefix);
          if (qInner && qInner.length >= 14) {
            const prep = m[1].toLowerCase();
            const whereWord = prep === 'from' ? 'From where' : 'Where';
            const qStr = `${whereWord} ${qInner} in ${bookName} ${chNum}:${v.verse}?`;
            const mentionedPlaces = ALL_PLACES.filter(p => v.text.includes(p));
            const placeDistractors = placesPool.filter(p => !mentionedPlaces.includes(p));
            addCandidate({
              type: 'where',
              priority: 9,
              verse: v.verse,
              question: qStr,
              correctAnswer: place,
              distractors: placeDistractors,
              reference: `${bookName} ${chNum}:${v.verse}`,
              explanation: `${bookName} ${chNum}:${v.verse} places this event in/at ${place}.`
            });
            break;
          }
        }
      }

      // Who / Character question
      if (!isPoetry && !isEpistle) {
        for (const person of bookPeople) {
          if (person === 'God' || person === 'Jesus') continue;
          const escaped = person.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const m = sent.match(new RegExp(`^${escaped}\\s+([a-z][^.!?]{15,80})[.!?]?$`));
          if (m) {
            const predicate = trimClause(m[1], 80);
            if (/^(said|asked|replied|answered|spoke|told|called|and)\b/i.test(predicate)) continue;
            const otherMentioned = ALL_PLACES.concat(bookPeople, fallbackPeople).filter(p => p !== person && v.text.includes(p));
            const candidatePeople = Array.from(new Set([...bookPeople, ...fallbackPeople]))
              .filter(p => p !== person && !otherMentioned.includes(p));
            addCandidate({
              type: 'who',
              priority: 8,
              verse: v.verse,
              question: `In ${bookName} ${chNum}:${v.verse}, who ${predicate}?`,
              correctAnswer: person,
              distractors: candidatePeople,
              reference: `${bookName} ${chNum}:${v.verse}`,
              explanation: `${bookName} ${chNum}:${v.verse} records that ${person} ${predicate}.`
            });
            break;
          }
        }
      }
    }

    // 3. Narrative / Poetic / Epistle Comprehension Insight
    const cleanSents = splitSentences(cleanText).filter(
      s => !isSpeechOrQuoteSentence(s) && isCleanPhrase(trimClause(s, 95))
    );
    for (const cs of cleanSents) {
      const summary = trimClause(cs, 95);
      if (!isCleanPhrase(summary)) continue;
      const secLabel = v.heading || `${bookName} Chapter ${chNum}`;
      let qText;
      if (isPoetry) {
        qText = `In ${bookName} ${chNum}:${v.verse} (${secLabel}), what truth or reflection is expressed?`;
      } else if (isEpistle) {
        qText = `In ${bookName} ${chNum}:${v.verse} (${secLabel}), what teaching or encouragement is given?`;
      } else {
        qText = `During "${secLabel}" (${bookName} ${chNum}:${v.verse}), what takes place?`;
      }
      addCandidate({
        type: 'summary',
        priority: 4,
        verse: v.verse,
        question: qText,
        correctAnswer: summary,
        distractors: summaryPool.filter(s => s !== summary),
        reference: `${bookName} ${chNum}:${v.verse}`,
        explanation: `${bookName} ${chNum}:${v.verse} notes: ${lowerFirst(summary)}.`
      });
      if (!allowDeepVerse) break;
    }
  }

  // Fallback for ultra-short chapters (like Psalm 133 with 3 verses) or short 1-chapter books needing 50 items
  if (candidates.length < 5 || allowDeepVerse) {
    for (const v of verses) {
      const sents = splitSentences(v.text);
      for (const s of sents) {
        const noQuotes = cleanSpaces(stripQuotes(s) || s);
        const clean = trimClause(noQuotes, 95);
        if (clean.length < 16 || /[‘“’”]/.test(clean)) continue;
        if (/^(he|she|they|his|her|their)\b/i.test(clean)) continue;
        if (/^it\b/i.test(clean) && !/^it (is|brings|makes|shows|means)/i.test(clean)) continue;
        const secLabel = v.heading || `${bookName} Chapter ${chNum}`;

        addCandidate({
          type: 'verse-point',
          priority: 3,
          verse: v.verse,
          question: `What key idea appears in ${bookName} ${chNum}:${v.verse} (${secLabel})?`,
          correctAnswer: clean,
          distractors: summaryPool.filter(x => x !== clean),
          reference: `${bookName} ${chNum}:${v.verse}`,
          explanation: `${bookName} ${chNum}:${v.verse} states: ${lowerFirst(clean)}.`
        });

        // Additional angle for very short chapters/books (e.g. "Which verse in <Book> <Ch> highlights...?")
        if (allowDeepVerse || verses.length <= 6) {
          const otherVerses = verses.filter(ov => ov.verse !== v.verse).map(ov => `${bookName} ${chNum}:${ov.verse}`);
          if (otherVerses.length >= 2) {
            const extraRef = `${bookName} ${chNum}:${verses.length + 1}`;
            const distRefs = otherVerses.length >= 3 ? otherVerses : [...otherVerses, extraRef];
            addCandidate({
              type: 'verse-ref',
              priority: 2,
              verse: v.verse,
              question: `Which verse in ${bookName} Chapter ${chNum} highlights that ${lowerFirst(clean)}?`,
              correctAnswer: `${bookName} ${chNum}:${v.verse}`,
              distractors: distRefs,
              reference: `${bookName} ${chNum}:${v.verse}`,
              explanation: `This point is found in ${bookName} ${chNum}:${v.verse}.`
            });
          }
        }
      }
    }
  }

  return candidates;
}

function formatQuestion(cand, id, questionNumber, rng) {
  const options = shuffle([cand.correctAnswer, ...cand.distractors.slice(0, 3)], rng);
  const correctAnswerIndex = options.indexOf(cand.correctAnswer);
  return {
    id,
    questionNumber,
    question: cand.question,
    options,
    correctAnswerIndex,
    correctAnswer: cand.correctAnswer,
    reference: cand.reference,
    explanation: cand.explanation
  };
}

function selectFiveDiverseQuestions(candidates, rng) {
  const sorted = [...candidates].sort((a, b) => b.priority - a.priority || a.verse - b.verse);
  const selected = [];
  const usedTypes = new Map();
  const usedVerses = new Set();

  for (const c of sorted) {
    if (selected.length >= 5) break;
    const typeCount = usedTypes.get(c.type) || 0;
    if (c.type !== 'arc-next' && typeCount >= 2) continue;
    if (usedVerses.has(c.verse) && !c.type.startsWith('arc-')) continue;
    selected.push(c);
    usedTypes.set(c.type, typeCount + 1);
    usedVerses.add(c.verse);
  }

  for (const c of sorted) {
    if (selected.length >= 5) break;
    if (selected.includes(c)) continue;
    selected.push(c);
  }

  selected.sort((a, b) => a.verse - b.verse);
  return selected.slice(0, 5);
}

function selectFiftyBookQuestions(bookMeta, chaptersParsed, allChapterCandidates, bookPool, testamentPool, rng) {
  const { id: bookId, name: bookName } = bookMeta;
  const slug = bookId.toLowerCase();
  const pool = [];
  const seenQ = new Set();

  if (chaptersParsed.length >= 4) {
    const step = Math.max(1, Math.floor(chaptersParsed.length / 15));
    for (let i = 0; i < chaptersParsed.length; i += step) {
      const pch = chaptersParsed[i];
      const h = pch.sections[0]?.heading;
      if (!h) continue;
      const otherChapters = chaptersParsed
        .filter(c => c.chapter !== pch.chapter && c.sections[0]?.heading !== h)
        .map(c => `${bookName} Chapter ${c.chapter}`);
      const distractors = shuffle(otherChapters, rng).slice(0, 3);
      if (distractors.length < 3) continue;
      const q = `Which chapter of ${bookName} tells about "${h}"?`;
      if (!seenQ.has(q)) {
        seenQ.add(q);
        pool.push({
          chapter: pch.chapter,
          verse: 1,
          priority: 10,
          question: q,
          correctAnswer: `${bookName} Chapter ${pch.chapter}`,
          distractors,
          reference: `${bookName} ${pch.chapter}:1–${pch.verses.length}`,
          explanation: `The account of ${lowerFirst(h)} begins in ${bookName} Chapter ${pch.chapter}.`
        });
      }
    }
  }

  for (const ch of chaptersParsed) {
    const cands = allChapterCandidates.get(ch.chapter) || [];
    for (const c of cands) {
      if (seenQ.has(c.question)) continue;
      seenQ.add(c.question);
      pool.push({ ...c, chapter: ch.chapter });
    }
  }

  // If a very short book (<50 items) still needs more questions, generate deep-verse candidates
  if (pool.length < 50) {
    for (const ch of chaptersParsed) {
      const deepCands = extractChapterCandidates(bookMeta, ch, bookPool, testamentPool, rng, true);
      for (const c of deepCands) {
        if (seenQ.has(c.question)) continue;
        seenQ.add(c.question);
        pool.push({ ...c, chapter: ch.chapter });
      }
    }
  }

  // Final guarantee for 1-chapter epistles (e.g. 2JN 13 verses): add section-placement questions
  if (pool.length < 50) {
    for (const ch of chaptersParsed) {
      const headings = ch.sections.map(s => s.heading).filter(Boolean);
      if (headings.length >= 2) {
        for (const v of ch.verses) {
          if (pool.length >= 50) break;
          if (!v.heading) continue;
          const otherH = headings.filter(h => h !== v.heading);
          if (otherH.length < 1) continue;
          const dist = shuffle(Array.from(new Set([...otherH, ...testamentPool.headings])), rng).filter(h => h !== v.heading).slice(0, 3);
          if (dist.length < 3) continue;
          const q = `Which section of ${bookName} ${ch.chapter} includes verse ${v.verse}?`;
          if (!seenQ.has(q)) {
            seenQ.add(q);
            pool.push({
              chapter: ch.chapter,
              verse: v.verse,
              priority: 1,
              question: q,
              correctAnswer: v.heading,
              distractors: dist,
              reference: `${bookName} ${ch.chapter}:${v.verse}`,
              explanation: `${bookName} ${ch.chapter}:${v.verse} belongs to the section "${v.heading}".`
            });
          }
        }
      }
    }
  }

  const byChapter = new Map();
  for (const item of pool) {
    if (!byChapter.has(item.chapter)) byChapter.set(item.chapter, []);
    byChapter.get(item.chapter).push(item);
  }
  for (const arr of byChapter.values()) {
    arr.sort((a, b) => b.priority - a.priority || a.verse - b.verse);
  }

  const chosen = [];
  const usedQ = new Set();
  const chNums = chaptersParsed.map(c => c.chapter);

  let round = 0;
  while (chosen.length < 50 && round < 60) {
    for (const chNum of chNums) {
      if (chosen.length >= 50) break;
      const arr = byChapter.get(chNum) || [];
      if (round < arr.length) {
        const item = arr[round];
        if (!usedQ.has(item.question)) {
          usedQ.add(item.question);
          chosen.push(item);
        }
      }
    }
    round++;
  }

  chosen.sort((a, b) => a.chapter - b.chapter || a.verse - b.verse);
  return chosen.slice(0, 50).map((item, idx) =>
    formatQuestion(item, `${slug}-book-q${idx + 1}`, idx + 1, rng)
  );
}

function buildGenesisFromHandcrafted() {
  const genQa = JSON.parse(fs.readFileSync(GENESIS_QA_PATH, 'utf8'));
  const chaptersOut = {};
  let totalQuestions = 0;

  for (const [chKey, qs] of Object.entries(genQa.chapters)) {
    const scored = qs.map((q, idx) => {
      const isQuotePrompt = /what (call|question) did|what did .* say/i.test(q.question) || /^['‘“]/.test(q.correctAnswer.trim());
      return { q, idx, score: isQuotePrompt ? 0 : 10 };
    });
    scored.sort((a, b) => b.score - a.score || a.idx - b.idx);
    const picked = scored.slice(0, 5).sort((a, b) => a.idx - b.idx).map((item, idx) => ({
      ...item.q,
      id: `gen-${chKey}-q${idx + 1}`,
      questionNumber: idx + 1
    }));
    chaptersOut[chKey] = picked;
    totalQuestions += picked.length;
  }

  return {
    book: 'Genesis',
    bookId: 'GEN',
    totalChapters: Object.keys(chaptersOut).length,
    totalQuestions,
    questionsPerChapter: 5,
    chapters: chaptersOut
  };
}

function main() {
  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
  const allBooks = [];
  for (const t of catalog.testaments) {
    for (const b of t.books) {
      allBooks.push({ ...b, testamentId: t.id });
    }
  }

  const parsedBooks = new Map();
  const bookPools = new Map();
  const testamentPools = {
    OT: { headings: [], reasons: [], summaries: [] },
    NT: { headings: [], reasons: [], summaries: [] }
  };

  for (const book of allBooks) {
    const textPath = path.join(BOOKS_DIR, book.id, 'text.json');
    const raw = JSON.parse(fs.readFileSync(textPath, 'utf8'));
    const parsedChapters = (raw.chapters || []).map(parseChapterContent);
    parsedBooks.set(book.id, parsedChapters);

    const bPool = { headings: [], reasons: [], summaries: [], people: [] };
    const candidatePeople = book.testamentId === 'OT' ? OT_PEOPLE : NT_PEOPLE;
    const peopleCounts = new Map();

    for (const ch of parsedChapters) {
      for (const s of ch.sections) {
        if (s.heading && !bPool.headings.includes(s.heading)) {
          bPool.headings.push(s.heading);
        }
      }
      for (const v of ch.verses) {
        for (const p of candidatePeople) {
          if (v.text.includes(p)) {
            peopleCounts.set(p, (peopleCounts.get(p) || 0) + 1);
          }
        }
        const cleanText = stripQuotes(v.text);
        for (const sent of splitSentences(v.text)) {
          if (isSpeechOrQuoteSentence(sent)) continue;
          const mOf = sent.match(/\bbecause of\s+(.{8,80}?)[.!?]?$/i);
          if (mOf && !/^(his|her|their|this|that)\b/i.test(mOf[1])) {
            const r = `Because of ${lowerFirst(trimClause(mOf[1], 80))}`;
            if (r.length >= 16 && r.length <= 100) bPool.reasons.push(r);
          } else {
            const m = sent.match(/\bbecause\s+(.{14,90}?)[.!?]?$/i);
            if (m) {
              const r = trimClause(m[1], 95);
              if (isCleanPhrase(r)) bPool.reasons.push(r);
            }
          }
        }
        for (const cs of splitSentences(cleanText)) {
          if (isSpeechOrQuoteSentence(cs)) continue;
          const sm = trimClause(cs, 95);
          if (isCleanPhrase(sm)) bPool.summaries.push(sm);
        }
      }
    }

    bPool.people = Array.from(peopleCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([p]) => p);

    bookPools.set(book.id, bPool);
    const tPool = testamentPools[book.testamentId];
    tPool.headings.push(...bPool.headings.slice(0, 30));
    tPool.reasons.push(...bPool.reasons.slice(0, 30));
    tPool.summaries.push(...bPool.summaries.slice(0, 40));
  }

  let totalChapterQ = 0;
  let totalBookQ = 0;
  const under5 = [];
  const under50 = [];

  for (const book of allBooks) {
    const bookDir = path.join(BOOKS_DIR, book.id);
    const chapterQaPath = path.join(bookDir, 'chapter_qa.json');
    const bookQaPath = path.join(bookDir, 'book_qa.json');
    const rng = createRng(`holy-bible-${book.id}-story-v3`);

    if (book.id === 'GEN') {
      const genPayload = buildGenesisFromHandcrafted();
      fs.writeFileSync(chapterQaPath, JSON.stringify(genPayload, null, 2) + '\n', 'utf8');
      totalChapterQ += genPayload.totalQuestions;
      const existingBookQa = JSON.parse(fs.readFileSync(bookQaPath, 'utf8'));
      totalBookQ += (existingBookQa.questions || []).length;
      continue;
    }

    const parsedChapters = parsedBooks.get(book.id);
    const bPool = bookPools.get(book.id);
    const tPool = testamentPools[book.testamentId];
    const slug = book.id.toLowerCase();

    const chaptersOut = {};
    const allChapterCandidates = new Map();
    let bookChapterQCount = 0;

    for (const pch of parsedChapters) {
      const cands = extractChapterCandidates(book, pch, bPool, tPool, rng, false);
      allChapterCandidates.set(pch.chapter, cands);
      const selected = selectFiveDiverseQuestions(cands, rng);
      if (selected.length < 5) {
        under5.push(`${book.id} ${pch.chapter}: ${selected.length}`);
      }
      const formatted = selected.map((c, idx) =>
        formatQuestion(c, `${slug}-${pch.chapter}-q${idx + 1}`, idx + 1, rng)
      );
      chaptersOut[String(pch.chapter)] = formatted;
      bookChapterQCount += formatted.length;
    }

    const chapterPayload = {
      book: book.name,
      bookId: book.id,
      totalChapters: parsedChapters.length,
      totalQuestions: bookChapterQCount,
      questionsPerChapter: 5,
      chapters: chaptersOut
    };
    fs.writeFileSync(chapterQaPath, JSON.stringify(chapterPayload, null, 2) + '\n', 'utf8');
    totalChapterQ += bookChapterQCount;

    const bookQuestions = selectFiftyBookQuestions(book, parsedChapters, allChapterCandidates, bPool, tPool, rng);
    if (bookQuestions.length < 50) {
      under50.push(`${book.id}: ${bookQuestions.length}`);
    }
    const bookPayload = {
      book: book.name,
      bookId: book.id,
      title: `The Book of ${book.name} — Comprehensive Review`,
      totalQuestions: bookQuestions.length,
      questions: bookQuestions
    };
    fs.writeFileSync(bookQaPath, JSON.stringify(bookPayload, null, 2) + '\n', 'utf8');
    totalBookQ += bookQuestions.length;
  }

  console.log(JSON.stringify({
    booksProcessed: allBooks.length,
    totalChapterQuestions: totalChapterQ,
    totalBookQuestions: totalBookQ,
    chaptersUnder5: under5.length,
    chaptersUnder5Sample: under5.slice(0, 15),
    booksUnder50: under50.length,
    booksUnder50Sample: under50.slice(0, 15)
  }, null, 2));
}

main();
