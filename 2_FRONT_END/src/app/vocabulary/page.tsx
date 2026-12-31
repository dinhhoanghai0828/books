'use client';
import Meanings from '@/components/vocabulary/Meanings';
import Practice, { shuffle } from '@/components/vocabulary/Practice';
import {
  buildLessonVocab,
  isBasic,
  isDue,
  loadDictionary,
  loadProgress,
  MAX_LEVEL,
  normalize,
  Progress,
  resetDictionary,
  saveLevel,
  VocabItem,
} from '@/components/vocabulary/vocabData';
import { parseTimeToSeconds } from '@/components/content/contentHelpers';
import { ContentType } from '@/interfaces/content';
import { getMissingWordsFromContents, getVolumeDetail, insertWord } from '@/utils/apiService';
import { lessonFont } from '@/utils/fonts';
import { ArrowLeftOutlined, SoundOutlined } from '@ant-design/icons';
import { Button, Checkbox, Empty, Input, message, Segmented, Spin, Switch } from 'antd';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import '../../styles/global.css';
import '../../styles/vocabulary.css';

const ROUND_SIZE = 8;

type Kind = 'all' | 'word' | 'phrase';

const VocabularyPage = () => {
  const router = useRouter();
  const volumeSlug = useSearchParams()?.get('volumeSlug') || '';

  const [title, setTitle] = useState('');
  const [contents, setContents] = useState<ContentType[]>([]);
  const [items, setItems] = useState<VocabItem[]>([]);
  const [unknown, setUnknown] = useState<{ eng: string; example: ContentType }[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [progress, setProgress] = useState<Progress>({});
  const [loading, setLoading] = useState(true);
  const [kind, setKind] = useState<Kind>('all');
  const [withBasic, setWithBasic] = useState(false);
  const [round, setRound] = useState<VocabItem[] | null>(null);
  const [roundId, setRoundId] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioSrc = useRef('');

  useEffect(() => {
    setProgress(loadProgress());
    if (!volumeSlug) {
      setLoading(false);
      return;
    }
    let stale = false;
    setLoading(true);
    setRound(null);
    (async () => {
      try {
        const [volume, dictionary] = await Promise.all([getVolumeDetail(volumeSlug), loadDictionary()]);
        if (stale) return;
        const sentences = volume.contents ?? [];
        audioSrc.current = volume.audio ? `/media/${volume.audio}` : '';
        setTitle(volume.eng);
        setContents(sentences);
        setItems(buildLessonVocab(sentences, dictionary));

        // Tu trong bai chua co nghia trong tu dien
        const missing = await getMissingWordsFromContents(sentences).catch(() => null);
        if (stale || !missing) return;
        const list = new Map<string, ContentType>();
        sentences.forEach((sentence) =>
          (missing[String(sentence.id)] ?? []).forEach((raw) => {
            const eng = normalize(raw).replace(/^[^a-z]+|[^a-z]+$/g, '').replace(/'s$/, '');
            if (eng.length > 1 && !dictionary.has(eng) && !list.has(eng)) list.set(eng, sentence);
          })
        );
        setUnknown(Array.from(list, ([eng, example]) => ({ eng, example })));
      } catch (error) {
        console.error('Lỗi khi lấy dữ liệu từ vựng:', error);
        message.error('Không thể tải từ vựng của bài');
      } finally {
        if (!stale) setLoading(false);
      }
    })();
    return () => {
      stale = true;
    };
  }, [volumeSlug]);

  // Roi trang thi dung am thanh dang phat
  useEffect(
    () => () => {
      audioRef.current?.pause();
      window.speechSynthesis?.cancel();
    },
    []
  );

  const speak = (text: string) => {
    if (!('speechSynthesis' in window)) return;
    audioRef.current?.pause();
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = 0.9;
    window.speechSynthesis.speak(utterance);
  };

  // Phat dung doan audio cua cau vi du; khong co audio thi doc bang giong may
  const playSentence = ({ example }: VocabItem) => {
    const end = parseTimeToSeconds(example.endTime);
    if (!audioSrc.current || !end) {
      speak(example.eng);
      return;
    }
    window.speechSynthesis?.cancel();
    audioRef.current?.pause();
    const audio = new Audio(audioSrc.current);
    audio.currentTime = parseTimeToSeconds(example.startTime);
    audio.addEventListener('timeupdate', () => {
      if (audio.currentTime >= end) audio.pause();
    });
    audioRef.current = audio;
    audio.play().catch((error) => {
      // Bam cau khac khi cau cu chua kip phat thi khong phai la loi
      if (error.name !== 'AbortError') message.error('Không thể phát âm thanh.');
    });
  };

  const addMeaning = async (eng: string, example: ContentType) => {
    const vi = drafts[eng]?.trim().toLowerCase();
    if (!vi) return;
    try {
      await insertWord(eng, [vi]);
      resetDictionary();
      setItems((list) => [...list, { eng, meanings: [vi], example }]);
      setUnknown((list) => list.filter((word) => word.eng !== eng));
      message.success(`Đã thêm "${eng}"`);
    } catch (error: any) {
      message.error(error.message || 'Chưa thêm được từ');
    }
  };

  // Tu co ban bi an, tru khi nguoi dung bat
  const base = items.filter((item) => withBasic || !isBasic(item.eng));
  const shown = base.filter((item) => kind === 'all' || (kind === 'phrase') === item.eng.includes(' '));
  const due = shown.filter((item) => isDue(progress, item.eng));
  // On tu den han truoc, roi den tu moi
  const queue = [...due].sort((a, b) => Number(!!progress[b.eng]) - Number(!!progress[a.eng]));
  const learnedCount = shown.filter((item) => progress[item.eng]).length;

  const startRound = (list: VocabItem[]) => {
    setRound(list.slice(0, ROUND_SIZE));
    setRoundId((n) => n + 1);
  };
  // Het tu den han thi van cho on lai, lay ngau nhien de moi luot mot khac
  const startNext = () => startRound(queue.length ? queue : shuffle(shown));

  const finishWord = (eng: string, hadMistake: boolean) => {
    const state = loadProgress()[eng];
    // On som (chua den han) ma khong sai thi giu nguyen lich on
    if (!hadMistake && state && state.due > Date.now()) return;
    // Sai trong luot: quay ve muc 1 de mai on lai
    setProgress(saveLevel(eng, hadMistake ? 1 : (state?.level ?? 0) + 1));
  };

  return (
    <main className={`vc-page ${lessonFont.className}`}>
      <div className="vc-inner">
        <div className="vc-heading">
          <Button shape="circle" icon={<ArrowLeftOutlined />} aria-label="Quay lại" onClick={() => router.back()} />
          <div>
            <h1>Học từ &amp; cụm từ</h1>
            {title && <p>{title}</p>}
          </div>
        </div>

        {loading ? (
          <div className="vc-loading">
            <Spin size="large" />
          </div>
        ) : !contents.length ? (
          <Empty description="Hãy mở một bài học rồi chọn Kiểm tra → Học từ & cụm từ" />
        ) : round ? (
          <Practice
            key={roundId}
            items={round}
            pool={items}
            onSpeak={speak}
            onPlaySentence={playSentence}
            onLearned={finishWord}
            onExit={() => setRound(null)}
            onNext={startNext}
          />
        ) : (
          <>
            <div className="vc-summary">
              <div>
                <strong>{due.length}</strong> từ cần học hoặc ôn hôm nay
                <span>
                  Đã học {learnedCount}/{shown.length}
                </span>
              </div>
              <Button type="primary" size="large" disabled={!shown.length} onClick={startNext}>
                {queue.length || !shown.length ? 'Bắt đầu học' : 'Ôn lại'} ({Math.min(ROUND_SIZE, queue.length || shown.length)} từ)
              </Button>
            </div>

            <div className="vc-filters">
              <Segmented<Kind>
                value={kind}
                onChange={setKind}
                options={[
                  { label: `Tất cả (${base.length})`, value: 'all' },
                  { label: `Từ (${base.filter((i) => !i.eng.includes(' ')).length})`, value: 'word' },
                  { label: `Cụm từ (${base.filter((i) => i.eng.includes(' ')).length})`, value: 'phrase' },
                ]}
              />
              <label>
                <Switch size="small" checked={withBasic} onChange={setWithBasic} /> Gồm cả từ cơ bản
              </label>
            </div>

            {shown.length === 0 && <Empty description="Bài này chưa có từ nào trong từ điển" />}
            <ul className="vc-list">
              {shown.map((item) => {
                const state = progress[item.eng];
                return (
                  <li key={item.eng}>
                    <Button
                      type="text"
                      shape="circle"
                      icon={<SoundOutlined />}
                      aria-label={`Đọc ${item.eng}`}
                      onClick={() => speak(item.eng)}
                    />
                    <div className="vc-list-text">
                      <strong>{item.eng}</strong>
                      <Meanings list={item.meanings} max={3} />
                    </div>
                    {state && (
                      <span className="vc-level">
                        {isDue(progress, item.eng) ? 'Đến hạn ôn' : `Mức ${state.level}/${MAX_LEVEL}`}
                      </span>
                    )}
                    <Checkbox
                      checked={state?.level === MAX_LEVEL}
                      onChange={(e) => setProgress(saveLevel(item.eng, e.target.checked ? MAX_LEVEL : 0))}
                    >
                      Đã thuộc
                    </Checkbox>
                  </li>
                );
              })}
            </ul>

            {unknown.length > 0 && (
              <details className="vc-unknown">
                <summary>{unknown.length} từ trong bài chưa có nghĩa (thêm nghĩa để đưa vào luyện tập)</summary>
                <ul className="vc-list">
                  {unknown.map(({ eng, example }) => (
                    <li key={eng}>
                      <div className="vc-list-text">
                        <strong>{eng}</strong>
                        <span>{example.eng}</span>
                      </div>
                      <Input
                        className="vc-draft"
                        placeholder="Nghĩa tiếng Việt, nhấn Enter"
                        value={drafts[eng] ?? ''}
                        onChange={(e) => setDrafts((d) => ({ ...d, [eng]: e.target.value }))}
                        onPressEnter={() => addMeaning(eng, example)}
                      />
                      <Button onClick={() => addMeaning(eng, example)}>Thêm</Button>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </>
        )}
      </div>
    </main>
  );
};

// Boc trong Suspense de dung useSearchParams an toan voi Next.js App Router
const VocabularyPageWrapper = () => (
  <Suspense fallback={<Spin size="large" />}>
    <VocabularyPage />
  </Suspense>
);

export default VocabularyPageWrapper;
