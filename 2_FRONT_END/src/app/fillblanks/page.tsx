'use client';
import { ContentType } from '@/interfaces/content';
import { getTests } from '@/utils/apiService';
import { ExerciseCard, ExerciseShell, sameAnswer } from '@/components/exercise/ExerciseShell';
import { Button, Input, message, Spin } from 'antd';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';

// So cau hoi mac dinh moi lan kiem tra
const DEFAULT_LIMIT = '20';

// ============================================================
// COMPONENT
// ============================================================

const FillBlanksPage = () => {
  const searchParams = useSearchParams();
  const volumeSlug = searchParams?.get('volumeSlug') || '';

  const [sentences, setSentences] = useState<ContentType[]>([]);
  const [blanksData, setBlanksData] = useState<Record<string, { sentence: string[], blanks: string[] }>>({});
  const [blankAnswers, setBlankAnswers] = useState<Record<string, Record<number, string>>>({});
  const [checkedResults, setCheckedResults] = useState<Record<string, boolean>>({});
  const [individualChecked, setIndividualChecked] = useState<Record<string, boolean>>({});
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

  // Lay danh sach cau hoi va khoi tao blanks
  const fetchData = async (limitValue: string) => {
    setLoading(true);
    try {
      const response = await getTests(volumeSlug, volumeSlug ? '1000' : limitValue);
      setSentences(response);
      
      // Tạo blanks từ missingWords
      const blanks = response.reduce((acc, sentence) => {
        const missingWords = sentence.missingWords || [];
        if (missingWords.length === 0) {
          // Nếu không có missingWords, chọn ngẫu nhiên 1-2 từ để làm blanks
          const words = sentence.eng.split(' ');
          const numBlanks = Math.min(Math.floor(Math.random() * 2) + 1, words.length);
          const shuffledIndices = [...Array(words.length).keys()].sort(() => Math.random() - 0.5);
          const selectedIndices = shuffledIndices.slice(0, numBlanks);
          
          const sentenceParts: string[] = [];
          const blankWords: string[] = [];
          
          words.forEach((word, idx) => {
            if (selectedIndices.includes(idx)) {
              sentenceParts.push('___');
              blankWords.push(word);
            } else {
              sentenceParts.push(word);
            }
          });
          
          acc[sentence.id] = { sentence: sentenceParts, blanks: blankWords };
        } else {
          // Sử dụng missingWords từ data
          const words = sentence.eng.split(' ');
          const sentenceParts: string[] = [];
          
          words.forEach((word) => {
            if (missingWords.includes(word)) {
              sentenceParts.push('___');
            } else {
              sentenceParts.push(word);
            }
          });
          
          acc[sentence.id] = { sentence: sentenceParts, blanks: missingWords };
        }
        return acc;
      }, {} as Record<string, { sentence: string[], blanks: string[] }>);
      
      setBlanksData(blanks);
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

  const handleBlankChange = (sentenceId: string, blankIndex: number, value: string) => {
    if (isChecked) return;
    setBlankAnswers((prev) => ({
      ...prev,
      [sentenceId]: {
        ...(prev[sentenceId] || {}),
        [blankIndex]: value,
      },
    }));
  };

  // ============================================================
  // CHECK RESULTS
  // ============================================================

  const handleCheckIndividual = (sentenceId: string) => {
    const blanks = blanksData[sentenceId]?.blanks || [];
    const answers = blankAnswers[sentenceId] || {};
    
    // Kiểm tra từng blank
    let allCorrect = true;
    blanks.forEach((word, idx) => {
      const userAnswer = answers[idx] || '';
        if (!sameAnswer(userAnswer, word)) {
        allCorrect = false;
      }
    });
    
    setCheckedResults((prev) => ({
      ...prev,
      [sentenceId]: allCorrect,
    }));
    setIndividualChecked((prev) => ({
      ...prev,
      [sentenceId]: true,
    }));
  };

  const handleCheckResults = () => {
    const results = sentences.reduce((acc, sentence) => {
      const blanks = blanksData[sentence.id]?.blanks || [];
      const answers = blankAnswers[sentence.id] || {};
      
      // Kiểm tra từng blank
      let allCorrect = true;
      blanks.forEach((word, idx) => {
        const userAnswer = answers[idx] || '';
        if (!sameAnswer(userAnswer, word)) {
          allCorrect = false;
        }
      });
      
      acc[sentence.id] = allCorrect;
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
    setBlanksData({});
    setBlankAnswers({});
    setCheckedResults({});
    setIndividualChecked({});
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
      title="Điền từ còn thiếu"
      hint='Điền từ còn thiếu vào chỗ trống. Bấm "Kiểm tra" ở từng câu để biết đúng sai.'
      loading={loading}
      total={sentences.length}
      done={sentences.filter((s) => individualChecked[s.id] || (blanksData[s.id] && blanksData[s.id].blanks.every((_, i) => blankAnswers[s.id]?.[i]?.trim()))).length}
      isChecked={isChecked}
      score={score}
      onCheck={handleCheckResults}
      onReload={reloadTest}
    >
      {sentences.map((sentence, index) => (
        <ExerciseCard
          key={sentence.id}
          number={index + 1}
          heading={sentence.vi}
          result={checkedResults[sentence.id]}
          playing={currentPlayingId === sentence.id}
          onPlay={() => toggleAudio(sentence.id, sentence.audio, sentence.startTime, sentence.endTime)}
          answer={blanksData[sentence.id]?.blanks.join(', ') ?? ''}
          book={sentence.bookEngName}
        >
            {(() => {
              const blanks = blanksData[sentence.id];
              if (!blanks) return null;
              const revealed = isChecked || individualChecked[sentence.id];
              let blankIndex = 0;
              return (
                <>
                  <div className="ex-line">
                    {blanks.sentence.map((part, idx) => {
                      if (part !== '___') return <span key={idx}>{part} </span>;
                      const at = blankIndex++;
                      const value = blankAnswers[sentence.id]?.[at] || '';
                      return revealed ? (
                        <span key={idx} className="ex-filled">
                          {value || '?'}
                        </span>
                      ) : (
                        <Input
                          key={idx}
                          className="ex-input"
                          aria-label="Từ còn thiếu"
                          value={value}
                          onChange={(e) => handleBlankChange(sentence.id, at, e.target.value)}
                          onPressEnter={() => handleCheckIndividual(sentence.id)}
                          style={{ width: Math.max(5, (blanks.blanks[at]?.length ?? 5) + 3) + 'ch' }}
                          spellCheck={false}
                          autoComplete="off"
                        />
                      );
                    })}
                  </div>
                  {!revealed && (
                    <Button className="ex-check" type="primary" ghost onClick={() => handleCheckIndividual(sentence.id)}>
                      Kiểm tra
                    </Button>
                  )}
                </>
              );
            })()}
        </ExerciseCard>
      ))}
    </ExerciseShell>
  );
};

const FillBlanksPageWrapper = () => (
  <Suspense fallback={<Spin size="large" />}>
    <FillBlanksPage />
  </Suspense>
);

export default FillBlanksPageWrapper;
