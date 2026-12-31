'use client';
import { ContentType } from '@/interfaces/content';
import { getTests } from '@/utils/apiService';
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  PauseOutlined,
  PlayCircleOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import { Button, Empty, Modal, Progress, Spin, message } from 'antd';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import '../../styles/global.css';
import '../../styles/match.css';
import '../../styles/sort.css';
import '../../styles/exercise.css';

// So cau hoi mac dinh moi lan kiem tra
const DEFAULT_LIMIT = '20';

// Xao tron mang tu (tao ngan hang tu cho moi cau)
const shuffleArray = (arr: string[]): string[] => [...arr].sort(() => Math.random() - 0.5);

// ============================================================
// COMPONENT
// ============================================================

const TestPage = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const volumeSlug = searchParams?.get('volumeSlug') || '';

  const [sentences, setSentences] = useState<ContentType[]>([]);
  const [wordBank, setWordBank] = useState<Record<string, string[]>>({});
  const [selectedWords, setSelectedWords] = useState<Record<string, string[]>>({});
  const [checkedResults, setCheckedResults] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [isChecked, setIsChecked] = useState(false);
  const [score, setScore] = useState(0);
  const [openConfirmModal, setOpenConfirmModal] = useState(false);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [openResultModal, setOpenResultModal] = useState(false);
  const [limit] = useState(DEFAULT_LIMIT);

  // Quan ly audio bang ref de tranh stale closure
  const currentAudioRef = useRef<HTMLAudioElement | null>(null);
  // Roi trang thi dung audio dang phat
  useEffect(() => () => currentAudioRef.current?.pause(), []);
  const [currentPlayingId, setCurrentPlayingId] = useState<string | null>(null);

  // ============================================================
  // DATA FETCHING
  // ============================================================

  // Lay danh sach cau hoi va khoi tao ngan hang tu xao tron cho moi cau
  const fetchData = async (limitValue: string) => {
    setLoading(true);
    try {
      const response = await getTests(volumeSlug, volumeSlug ? '1000' : limitValue);
      setSentences(response);
      const shuffled = response.reduce((acc, sentence) => {
        acc[sentence.id] = shuffleArray(sentence.eng.split(' '));
        return acc;
      }, {} as Record<string, string[]>);
      setWordBank(shuffled);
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
  // WORD SELECTION
  // ============================================================

  // Nguoi dung click tu trong ngan hang -> chuyen tu vao vung da chon
  const handleWordClick = (sentenceId: string, word: string) => {
    if (isChecked) return;

    setSelectedWords((prev) => ({
      ...prev,
      [sentenceId]: [...(prev[sentenceId] || []), word],
    }));

    setWordBank((prev) => {
      const updated = [...prev[sentenceId]];
      const idx = updated.findIndex((w) => w === word);
      if (idx !== -1) updated.splice(idx, 1);
      return { ...prev, [sentenceId]: updated };
    });
  };

  // Nguoi dung click tu da chon -> tra lai tu ve ngan hang
  const handleSelectedWordClick = (sentenceId: string, word: string) => {
    if (isChecked) return;

    setSelectedWords((prev) => {
      const updated = [...(prev[sentenceId] || [])];
      const idx = updated.findIndex((w) => w === word);
      if (idx !== -1) updated.splice(idx, 1);
      return { ...prev, [sentenceId]: updated };
    });

    setWordBank((prev) => ({
      ...prev,
      [sentenceId]: [...prev[sentenceId], word],
    }));
  };

  // ============================================================
  // CHECK RESULTS
  // ============================================================

  // So sanh cau nguoi dung sap xep voi cau goc, tinh diem va hien modal ket qua
  const handleCheckResults = () => {
    setConfirmLoading(true);
    setTimeout(() => {
      setOpenConfirmModal(false);
      setConfirmLoading(false);

      const results = sentences.reduce((acc, sentence) => {
        const userAnswer = (selectedWords[sentence.id] || []).join(' ').trim();
        acc[sentence.id] = userAnswer === sentence.eng.trim();
        return acc;
      }, {} as Record<string, boolean>);

      setCheckedResults(results);
      setIsChecked(true);
      setScore(Object.values(results).filter(Boolean).length);
      setOpenResultModal(true);
    }, 100);
  };

  // Reset toan bo trang thai va lay bo cau hoi moi
  const reloadTest = async () => {
    stopAudio();
    setLoading(true);
    setSentences([]);
    setWordBank({});
    setSelectedWords({});
    setCheckedResults({});
    setIsChecked(false);
    setScore(0);
    await fetchData(limit);
  };

  // ============================================================
  // AUDIO
  // ============================================================

  // Chuyen chuoi "hh:mm:ss" thanh so giay
  const parseTimeToSeconds = (time: string): number => {
    const [h, m, s] = time.split(':').map(Number);
    return h * 3600 + m * 60 + s;
  };

  // Dung audio dang phat va reset trang thai
  const stopAudio = () => {
    if (currentAudioRef.current) {
      currentAudioRef.current.pause();
      currentAudioRef.current = null;
    }
    setCurrentPlayingId(null);
  };

  // Bat/dung audio cua 1 cau: neu dang phat thi dung, neu chua thi phat moi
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

    // Tu dong dung khi den endTime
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

  const total = sentences.length;
  // Cau da xep xong: da co tu duoc chon va ngan hang tu khong con tu nao
  const done = sentences.filter(
    (sentence) => selectedWords[sentence.id]?.length && !wordBank[sentence.id]?.length
  ).length;
  const allCorrect = score === total;

  return (
    <main className="match-page sort-page ex-page">
      <div className="match-toolbar">
        <div className="match-inner">
          <div className="match-heading">
            <Button shape="circle" icon={<ArrowLeftOutlined />} aria-label="Quay lại" onClick={() => router.back()} />
            <h1>Sắp xếp câu</h1>
            {total > 0 && <span className="match-count">Đã xếp {done}/{total}</span>}
            {isChecked && (
              <span className={`match-score ${allCorrect ? 'is-correct' : 'is-wrong'}`}>
                Đúng {score}/{total}
              </span>
            )}
            <div className="match-actions">
              <Button
                type="primary"
                icon={<CheckCircleOutlined />}
                onClick={() => setOpenConfirmModal(true)}
                disabled={isChecked || total === 0}
              >
                Kiểm tra kết quả
              </Button>
              <Button icon={<ReloadOutlined />} onClick={reloadTest}>
                Làm lại
              </Button>
            </div>
          </div>
          <Progress percent={total ? (done / total) * 100 : 0} showInfo={false} size="small" />
        </div>
      </div>

      <div className="match-inner">
        {loading ? (
          <div className="match-loading"><Spin size="large" /></div>
        ) : total === 0 ? (
          <Empty className="match-empty" description="Không có bài kiểm tra" />
        ) : (
          <div className="sort-list">
            {sentences.map((sentence, index) => {
              const result = isChecked ? checkedResults[sentence.id] : undefined;
              const picked = selectedWords[sentence.id] || [];

              return (
                <article
                  key={sentence.id}
                  className={`sort-card ${result === true ? 'is-correct' : result === false ? 'is-wrong' : ''}`}
                >
                  <div className="sort-head">
                    <span className="sort-number">{index + 1}</span>
                    <p className="sort-vi">{sentence.vi}</p>
                    <Button
                      shape="circle"
                      aria-label="Nghe câu này"
                      icon={currentPlayingId === sentence.id ? <PauseOutlined /> : <PlayCircleOutlined />}
                      onClick={() =>
                        toggleAudio(sentence.id, sentence.audio, sentence.startTime, sentence.endTime)
                      }
                    />
                  </div>

                  {/* Vung tu da chon */}
                  <div className="sort-answer">
                    {picked.length === 0 && (
                      <span className="sort-placeholder">Bấm vào các từ bên dưới để ghép thành câu</span>
                    )}
                    {picked.map((word, idx) => (
                      <button
                        type="button"
                        key={idx}
                        className="sort-chip is-picked"
                        disabled={isChecked}
                        onClick={() => handleSelectedWordClick(sentence.id, word)}
                      >
                        {word}
                      </button>
                    ))}
                  </div>

                  {/* Ngan hang tu (chua chon) */}
                  <div className="sort-bank">
                    {wordBank[sentence.id]?.map((word, idx) => (
                      <button
                        type="button"
                        key={idx}
                        className="sort-chip"
                        disabled={isChecked}
                        onClick={() => handleWordClick(sentence.id, word)}
                      >
                        {word}
                      </button>
                    ))}
                  </div>

                  {/* Cau sai thi hien dap an dung */}
                  {result === false && <p className="sort-correct">Đáp án đúng: {sentence.eng}</p>}

                  {sentence.bookEngName && <div className="sort-book">{sentence.bookEngName}</div>}
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal xac nhan truoc khi kiem tra */}
      <Modal
        title="Xác nhận"
        open={openConfirmModal}
        onOk={handleCheckResults}
        confirmLoading={confirmLoading}
        onCancel={() => setOpenConfirmModal(false)}
        okText="Kiểm tra"
        cancelText="Hủy"
        centered
      >
        <p>Bạn có chắc chắn muốn kiểm tra kết quả?</p>
      </Modal>

      {/* Modal hien thi diem sau khi kiem tra */}
      <Modal
        title="Kết quả"
        open={isChecked && openResultModal}
        onOk={() => { setOpenResultModal(false); reloadTest(); }}
        onCancel={() => setOpenResultModal(false)}
        okText="Làm lại"
        cancelText="Xem bài làm"
        width={420}
        centered
      >
        <div className={`match-result ${allCorrect ? 'is-correct' : 'is-wrong'}`}>
          {allCorrect ? <CheckCircleOutlined /> : <CloseCircleOutlined />}
          <strong>{score} / {total}</strong>
          <span>câu xếp đúng</span>
        </div>
      </Modal>
    </main>
  );
};

// Boc trong Suspense de dung useSearchParams an toan voi Next.js App Router
const TestPageWrapper = () => (
  <Suspense fallback={<Spin size="large" />}>
    <TestPage />
  </Suspense>
);

export default TestPageWrapper;
