'use client';
import { ContentType } from '@/interfaces/content';
import { getTests } from '@/utils/apiService';
import { ExerciseCard, ExerciseShell, sameAnswer } from '@/components/exercise/ExerciseShell';
import { Input, message, Spin } from 'antd';
const { TextArea } = Input;
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';

// So cau hoi mac dinh moi lan kiem tra
const DEFAULT_LIMIT = '20';

// ============================================================
// COMPONENT
// ============================================================

const DictationPage = () => {
  const searchParams = useSearchParams();
  const volumeSlug = searchParams?.get('volumeSlug') || '';

  const [sentences, setSentences] = useState<ContentType[]>([]);
  const [userAnswers, setUserAnswers] = useState<Record<string, string>>({});
  const [checkedResults, setCheckedResults] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [isChecked, setIsChecked] = useState(false);
  const [score, setScore] = useState(0);
  const [limit] = useState(DEFAULT_LIMIT);

  // Quan ly audio bang ref de tranh stale closure
  const currentAudioRef = useRef<HTMLAudioElement | null>(null);
  // Roi trang thi dung audio dang phat
  useEffect(() => () => currentAudioRef.current?.pause(), []);
  const [currentPlayingId, setCurrentPlayingId] = useState<string | null>(null);

  // ============================================================
  // DATA FETCHING
  // ============================================================

  const fetchData = async (limitValue: string) => {
    setLoading(true);
    try {
      const response = await getTests(volumeSlug, volumeSlug ? '1000' : limitValue);
      setSentences(response);
    } catch (error) {
      console.error('Loi khi lay du lieu kiem tra:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData(DEFAULT_LIMIT);
  }, [volumeSlug]);

  // ============================================================
  // ANSWER INPUT
  // ============================================================

  const handleAnswerChange = (sentenceId: string, value: string) => {
    if (isChecked) return;
    setUserAnswers((prev) => ({
      ...prev,
      [sentenceId]: value,
    }));
  };

  // ============================================================
  // CHECK RESULTS
  // ============================================================

  const handleCheckResults = () => {
    const results = sentences.reduce((acc, sentence) => {
      const userAnswer = userAnswers[sentence.id] || '';
      acc[sentence.id] = sameAnswer(userAnswer, sentence.eng);
      return acc;
    }, {} as Record<string, boolean>);

    setCheckedResults(results);
    setIsChecked(true);
    setScore(Object.values(results).filter(Boolean).length);
  };

  const reloadTest = async () => {
    stopAudio();
    setLoading(true);
    setSentences([]);
    setUserAnswers({});
    setCheckedResults({});
    setIsChecked(false);
    setScore(0);
    await fetchData(limit);
  };

  // ============================================================
  // AUDIO
  // ============================================================

  const parseTimeToSeconds = (time: string): number => {
    const [h, m, s] = time.split(':').map(Number);
    return h * 3600 + m * 60 + s;
  };

  const stopAudio = () => {
    if (currentAudioRef.current) {
      currentAudioRef.current.pause();
      currentAudioRef.current = null;
    }
    setCurrentPlayingId(null);
  };

  const toggleAudio = (
    itemId: string,
    audioPath: string,
    startTime: string,
    endTime: string
  ) => {
    if (!audioPath || !startTime || !endTime) {
      message.error('Không có tệp âm thanh hoặc thời gian không hợp lệ.');
      return;
    }

    const start = parseTimeToSeconds(startTime);
    const end = parseTimeToSeconds(endTime);

    if (start >= end) {
      message.error('Thời gian bắt đầu phải nhỏ hơn thời gian kết thúc.');
      return;
    }

    if (currentPlayingId === itemId) {
      stopAudio();
      return;
    }

    stopAudio();

    const audio = new Audio(`/media/${audioPath}`);
    audio.currentTime = start;

    audio.addEventListener('timeupdate', () => {
      if (audio.currentTime >= end) {
        audio.pause();
        currentAudioRef.current = null;
        setCurrentPlayingId(null);
      }
    });

    audio.addEventListener('ended', () => {
      currentAudioRef.current = null;
      setCurrentPlayingId(null);
    });

    currentAudioRef.current = audio;
    setCurrentPlayingId(itemId);

    audio.play().catch(() => message.error('Không thể phát âm thanh.'));
  };

  // ============================================================
  // RENDER
  // ============================================================

  return (
    <ExerciseShell
      title="Nghe viết toàn bộ câu"
      hint='Bấm nút nghe rồi viết lại câu tiếng Anh. Không cần gõ dấu câu.'
      loading={loading}
      total={sentences.length}
      done={sentences.filter((s) => userAnswers[s.id]?.trim()).length}
      isChecked={isChecked}
      score={score}
      onCheck={handleCheckResults}
      onReload={reloadTest}
    >
      {sentences.map((sentence, index) => (
        <ExerciseCard
          key={sentence.id}
          number={index + 1}
          heading={'Nghe và viết lại câu này'}
          result={checkedResults[sentence.id]}
          playing={currentPlayingId === sentence.id}
          onPlay={() => toggleAudio(sentence.id, sentence.audio, sentence.startTime, sentence.endTime)}
          answer={sentence.eng}
          book={sentence.bookEngName}
        >
            <TextArea
              placeholder="Nghe và viết câu tiếng Anh..."
              value={userAnswers[sentence.id] || ''}
              onChange={(e) => handleAnswerChange(sentence.id, e.target.value)}
              disabled={isChecked}
              autoSize={{ minRows: 2 }}
              spellCheck={false}
            />
        </ExerciseCard>
      ))}
    </ExerciseShell>
  );
};

const DictationPageWrapper = () => (
  <Suspense fallback={<Spin size="large" />}>
    <DictationPage />
  </Suspense>
);

export default DictationPageWrapper;
