'use client';
import { shuffle } from '@/components/vocabulary/Practice';
import { parseTimeToSeconds } from '@/components/content/contentHelpers';
import { ContentType } from '@/interfaces/content';
import { getVolumeDetail } from '@/utils/apiService';
import { lessonFont } from '@/utils/fonts';
import { ArrowLeftOutlined, SoundOutlined } from '@ant-design/icons';
import { Button, Empty, message, Progress, Spin } from 'antd';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import '../../styles/global.css';
import '../../styles/vocabulary.css';

// ============================================================
// KE LAI CAU CHUYEN
// Bai duoc chia thanh tung phan ngan. Nghe lai phan do, roi tu chon
// lan luot "cau tiep theo la gi" de ghep lai thanh cau chuyen.
// ============================================================

const PART_SIZE = 5;
const CHOICES = 3;

// Chia phan; phan cuoi qua ngan thi gop vao phan truoc
const splitParts = (list: ContentType[]) => {
  const parts: ContentType[][] = [];
  for (let i = 0; i < list.length; i += PART_SIZE) parts.push(list.slice(i, i + PART_SIZE));
  if (parts.length > 1 && parts[parts.length - 1].length < 3) {
    const last = parts.pop()!;
    parts[parts.length - 1].push(...last);
  }
  return parts;
};

const RecallPage = () => {
  const router = useRouter();
  const volumeSlug = useSearchParams()?.get('volumeSlug') || '';
  const storageKey = `recall-stars:${volumeSlug}`;

  const [title, setTitle] = useState('');
  const [contents, setContents] = useState<ContentType[]>([]);
  const [loading, setLoading] = useState(true);
  const [stars, setStars] = useState<Record<number, number>>({});
  const [part, setPart] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false); // false: dang nghe lai, true: dang chon cau
  const [step, setStep] = useState(0);
  const [wrong, setWrong] = useState<string[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioSrc = useRef('');
  const endRef = useRef<HTMLDivElement | null>(null);

  const parts = useMemo(() => splitParts(contents), [contents]);
  const sentences = part === null ? [] : (parts[part] ?? []);
  const answer = sentences[step];
  const finished = playing && sentences.length > 0 && step >= sentences.length;

  useEffect(() => {
    try {
      setStars(JSON.parse(localStorage.getItem(storageKey) ?? '{}'));
    } catch {
      setStars({});
    }
    setPart(null);
    if (!volumeSlug) {
      setLoading(false);
      return;
    }
    let stale = false;
    setLoading(true);
    getVolumeDetail(volumeSlug)
      .then((volume) => {
        if (stale) return;
        audioSrc.current = volume.audio ? `/media/${volume.audio}` : '';
        setTitle(volume.eng);
        setContents((volume.contents ?? []).filter((c) => c.eng?.trim()));
      })
      .catch((error) => {
        console.error('Lỗi khi tải bài học:', error);
        message.error('Không thể tải bài học');
      })
      .finally(() => {
        if (!stale) setLoading(false);
      });
    return () => {
      stale = true;
    };
  }, [volumeSlug, storageKey]);

  const stopSound = () => {
    audioRef.current?.pause();
    window.speechSynthesis?.cancel();
  };

  // Roi trang thi dung am thanh dang phat
  useEffect(() => stopSound, []);

  // Phat dung doan audio cua cau; khong co audio thi doc bang giong may
  const play = (sentence: ContentType) => {
    stopSound();
    const end = parseTimeToSeconds(sentence.endTime);
    if (!audioSrc.current || !end) {
      if (!('speechSynthesis' in window)) return;
      const utterance = new SpeechSynthesisUtterance(sentence.eng);
      utterance.lang = 'en-US';
      utterance.rate = 0.9;
      window.speechSynthesis.speak(utterance);
      return;
    }
    const audio = new Audio(audioSrc.current);
    audio.currentTime = parseTimeToSeconds(sentence.startTime);
    audio.addEventListener('timeupdate', () => {
      if (audio.currentTime >= end) audio.pause();
    });
    audioRef.current = audio;
    audio.play().catch((error) => {
      // Bam cau khac khi cau cu chua kip phat thi khong phai la loi
      if (error.name !== 'AbortError') message.error('Không thể phát âm thanh.');
    });
  };

  // Lua chon: cau dung + cau nhieu (uu tien cau phia sau cua cung phan de phai nho thu tu)
  const options = useMemo(() => {
    if (!playing || !answer) return [];
    const later = shuffle(sentences.slice(step + 1));
    const others = shuffle(contents.filter((c) => !sentences.includes(c)));
    const wrongOnes = [...later, ...others].filter((c) => c.eng !== answer.eng).slice(0, CHOICES - 1);
    return shuffle([answer, ...wrongOnes]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, part, step]);

  const openPart = (index: number) => {
    stopSound();
    setPart(index);
    setPlaying(false);
    setStep(0);
    setWrong([]);
    setMistakes(0);
  };

  const startChoosing = () => {
    stopSound();
    setPlaying(true);
    setStep(0);
    setWrong([]);
    setMistakes(0);
  };

  const choose = (option: ContentType) => {
    if (!answer || part === null) return;
    if (option.eng !== answer.eng) {
      setWrong((list) => [...list, option.eng]);
      setMistakes((n) => n + 1);
      return;
    }
    play(answer);
    setWrong([]);
    setStep(step + 1);
    if (step + 1 === sentences.length) {
      // Cham sao, giu ket qua tot nhat
      const earned = mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1;
      const next = { ...stars, [part]: Math.max(earned, stars[part] ?? 0) };
      setStars(next);
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // Khong luu duoc thi van hoc tiep
      }
    }
  };

  // Cuon xuong cac lua chon khi cau chuyen dai dan
  useEffect(() => {
    if (step > 0) endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [step]);

  const sentenceRow = (sentence: ContentType, index: number) => (
    <li key={sentence.id} className="rc-line">
      <Button shape="circle" icon={<SoundOutlined />} aria-label={`Nghe câu ${index + 1}`} onClick={() => play(sentence)} />
      <div>
        <p>{sentence.eng}</p>
        <small>{sentence.vi}</small>
      </div>
    </li>
  );

  const offset = part === null ? 0 : parts.slice(0, part).reduce((n, p) => n + p.length, 0);

  return (
    <main className={`vc-page ${lessonFont.className}`}>
      <div className="vc-inner">
        <div className="vc-heading">
          <Button
            shape="circle"
            icon={<ArrowLeftOutlined />}
            aria-label="Quay lại"
            onClick={() => {
              stopSound();
              if (part === null) router.back();
              else setPart(null);
            }}
          />
          <div>
            <h1>Kể lại câu chuyện</h1>
            {title && <p>{title}</p>}
          </div>
        </div>

        {loading ? (
          <div className="vc-loading">
            <Spin size="large" />
          </div>
        ) : !contents.length ? (
          <Empty description="Hãy mở một bài học rồi chọn Kiểm tra → Kể lại câu chuyện" />
        ) : part === null ? (
          <ul className="rc-parts">
            {parts.map((list, i) => (
              <li key={list[0].id}>
                <button type="button" className="rc-part" onClick={() => openPart(i)}>
                  <strong>Phần {i + 1}</strong>
                  <span>{list.length} câu</span>
                  <span className="rc-stars" aria-label={`${stars[i] ?? 0} trên 3 sao`}>
                    {'★'.repeat(stars[i] ?? 0)}
                    {'☆'.repeat(3 - (stars[i] ?? 0))}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="vc-card">
            <div className="vc-top">
              <span className="vc-step">
                Phần {part + 1}/{parts.length} · {playing ? 'Câu tiếp theo là gì?' : 'Nghe và đọc lại'}
              </span>
            </div>
            {playing && <Progress percent={Math.round((step / sentences.length) * 100)} showInfo={false} />}

            <ol className="rc-story">
              {(playing ? sentences.slice(0, step) : sentences).map((s, i) => sentenceRow(s, offset + i))}
            </ol>

            {!playing && (
              <div className="vc-actions">
                <Button type="primary" size="large" onClick={startChoosing}>
                  Con nhớ rồi, bắt đầu
                </Button>
              </div>
            )}

            {playing && !finished && (
              <div className="rc-choices">
                {options.map((option) => (
                  <div key={option.id} className="rc-choice">
                    <button
                      type="button"
                      className={`vc-option${wrong.includes(option.eng) ? ' is-wrong' : ''}`}
                      disabled={wrong.includes(option.eng)}
                      onClick={() => choose(option)}
                    >
                      <span>
                        {option.eng}
                        <small>{option.vi}</small>
                      </span>
                    </button>
                    <Button shape="circle" icon={<SoundOutlined />} aria-label="Nghe câu này" onClick={() => play(option)} />
                  </div>
                ))}
              </div>
            )}

            {finished && (
              <div className="vc-done">
                <div className="rc-stars is-big">{'★'.repeat(stars[part] ?? 1)}</div>
                <h2>Con đã kể lại xong phần {part + 1}! 🎉</h2>
                <div className="vc-actions">
                  <Button onClick={() => openPart(part)}>Làm lại</Button>
                  {part + 1 < parts.length ? (
                    <Button type="primary" onClick={() => openPart(part + 1)}>
                      Phần tiếp theo
                    </Button>
                  ) : (
                    <Button type="primary" onClick={() => setPart(null)}>
                      Xem các phần
                    </Button>
                  )}
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>
        )}
      </div>
    </main>
  );
};

// Boc trong Suspense de dung useSearchParams an toan voi Next.js App Router
const RecallPageWrapper = () => (
  <Suspense fallback={<Spin size="large" />}>
    <RecallPage />
  </Suspense>
);

export default RecallPageWrapper;
