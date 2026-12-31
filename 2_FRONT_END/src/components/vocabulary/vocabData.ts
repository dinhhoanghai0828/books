import { ContentType } from '@/interfaces/content';
import { getWordSearch } from '@/utils/apiService';

// ============================================================
// DU LIEU LUYEN TU VUNG
// Tim tu / cum tu cua tu dien (bang WORDS) co trong bai, va luu tien do hoc
// ============================================================

export interface VocabItem {
  eng: string;
  meanings: string[];
  example: ContentType; // cau dau tien trong bai co tu nay
}

// Cum dai nhat duoc do trong cau
const MAX_PHRASE_WORDS = 6;

// Tu qua co ban, mac dinh khong dua vao danh sach can hoc
const BASIC_WORDS = new Set(
  (
    'a an the and or but if so as of to in on at by for from with about into over under up down out off ' +
    'i you he she it we they me him her us them my your his its our their mine yours ' +
    'this that these those there here who what which when where why how ' +
    'am is are was were be been being do does did done have has had having ' +
    'will would can could shall should may might must not no yes ' +
    'all any some each every one two three many much more most other another such ' +
    'very too also just only then than now again still even ever never always ' +
    'go goes went get got make made see saw say said come came take took know knew ' +
    'good new old big small little day time way man woman boy girl people thing'
  ).split(' ')
);

export const isBasic = (eng: string) => BASIC_WORDS.has(eng);

export const normalize = (text: string) => text.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();

// Tu dien chi tai 1 lan cho ca phien (khoang 16.000 dong)
let dictionaryCache: Promise<Map<string, string[]>> | null = null;

export const loadDictionary = () => {
  dictionaryCache ??= getWordSearch(null, null, 1, 100000)
    .then((response) => {
      const map = new Map<string, string[]>();
      response.data.forEach((word) => {
        const eng = normalize(word.eng);
        const meanings = map.get(eng) ?? [];
        if (!meanings.includes(word.vi)) meanings.push(word.vi);
        map.set(eng, meanings);
      });
      return map;
    })
    .catch((error) => {
      dictionaryCache = null;
      throw error;
    });
  return dictionaryCache;
};

export const resetDictionary = () => {
  dictionaryCache = null;
};

// Tu va cum tu cua tu dien xuat hien trong bai, theo thu tu gap lan dau
export const buildLessonVocab = (contents: ContentType[], dictionary: Map<string, string[]>): VocabItem[] => {
  const found = new Map<string, VocabItem>();

  contents.forEach((content) => {
    const sentenceVi = normalize(content.vi ?? '');
    // Cum tu khong vat qua dau cau
    normalize(content.eng ?? '')
      .split(/[^a-z0-9'\- ]+/)
      .forEach((part) => {
        const words = part.split(' ').map((w) => w.replace(/^'+|'+$/g, '')).filter(Boolean);
        for (let i = 0; i < words.length; i++) {
          for (let n = 1; n <= MAX_PHRASE_WORDS && i + n <= words.length; n++) {
            let eng = words.slice(i, i + n).join(' ');
            if (!dictionary.has(eng) && n === 1) eng = eng.replace(/'s$/, '');
            const meanings = dictionary.get(eng);
            if (!meanings || found.has(eng) || !/[a-z]{2}/.test(eng)) continue;
            // Nghia xuat hien trong ban dich cua cau duoc dua len dau
            const ordered = [...meanings].sort(
              (a, b) => Number(sentenceVi.includes(normalize(b))) - Number(sentenceVi.includes(normalize(a)))
            );
            found.set(eng, { eng, meanings: ordered, example: content });
          }
        }
      });
  });

  return Array.from(found.values());
};

// ============================================================
// TIEN DO HOC (luu trong trinh duyet)
// Lap lai ngat quang: nho dung thi lan on sau cach xa hon
// ============================================================

export type Progress = Record<string, { level: number; due: number }>;

const STORAGE_KEY = 'vocab-progress';
const INTERVAL_DAYS = [1, 3, 7, 14, 30];
export const MAX_LEVEL = INTERVAL_DAYS.length;

export const loadProgress = (): Progress => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
  } catch {
    return {};
  }
};

// level = 0 nghia la xoa tien do cua tu
export const saveLevel = (eng: string, level: number): Progress => {
  const progress = loadProgress();
  if (level <= 0) {
    delete progress[eng];
  } else {
    const capped = Math.min(level, MAX_LEVEL);
    const due = new Date();
    due.setHours(0, 0, 0, 0);
    due.setDate(due.getDate() + INTERVAL_DAYS[capped - 1]);
    progress[eng] = { level: capped, due: due.getTime() };
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Bo nho trinh duyet day hoac bi chan: van hoc tiep, chi khong luu duoc
  }
  return progress;
};

// Can hoc: tu chua hoc, hoac da den han on
export const isDue = (progress: Progress, eng: string) => !progress[eng] || progress[eng].due <= Date.now();
