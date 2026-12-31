'use client';
import WordPopup, { getPopupPosition, isWordPopupFocused, PopupPosition } from '@/components/common/WordPopup/WordPopup';
import { ContentType } from '@/interfaces/content';
import { getTests, getMeaningWords } from '@/utils/apiService';
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  CloseOutlined,
  ReloadOutlined,
  PlayCircleOutlined,
  PauseOutlined,
} from '@ant-design/icons';
import { Button, Empty, Modal, Pagination, Progress, Spin, message } from 'antd';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState, useRef, useMemo, useCallback } from 'react';
import debounce from 'lodash.debounce';
import '../../styles/global.css';
import '../../styles/match.css';
import '../../styles/exercise.css';

// So cau hoi mac dinh moi lan kiem tra
const DEFAULT_LIMIT = '20';

// Xao tron mang

const shuffleArray = <T,>(arr: T[]): T[] => [...arr].sort(() => Math.random() - 0.5);

const PAGE_SIZE = 10; // so cap cau tren 1 trang

// Xao tron trong tung trang de cau Anh va cau Viet cua no luon cung trang
const shuffleByPage = <T,>(arr: T[]): T[] =>
  Array.from({ length: Math.ceil(arr.length / PAGE_SIZE) }, (_, i) =>
    shuffleArray(arr.slice(i * PAGE_SIZE, (i + 1) * PAGE_SIZE))
  ).flat();

// Chuyen doi thoi gian tu format HH:MM:SS.mmm sang milliseconds
const parseTimeToMs = (timeStr: string): number => {
  if (!timeStr) return 0;

  // Format: HH:MM:SS.mmm
  const parts = timeStr.split(':');
  if (parts.length !== 3) return 0;

  const hours = parseInt(parts[0], 10) || 0;
  const minutes = parseInt(parts[1], 10) || 0;
  const secondsParts = parts[2].split('.');
  const seconds = parseInt(secondsParts[0], 10) || 0;
  const milliseconds = secondsParts.length > 1 ? parseInt(secondsParts[1], 10) || 0 : 0;

  return (hours * 3600 + minutes * 60 + seconds) * 1000 + milliseconds;
};

// ============================================================
// COMPONENT
// ============================================================

const MatchSentencesPage = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const volumeSlug = searchParams?.get('volumeSlug') || '';

  const [sentences, setSentences] = useState<ContentType[]>([]);
  const [shuffledEn, setShuffledEn] = useState<ContentType[]>([]);
  const [shuffledVi, setShuffledVi] = useState<ContentType[]>([]);
  const [selectedEn, setSelectedEn] = useState<string | null>(null);
  const [selectedVi, setSelectedVi] = useState<string | null>(null);
  const [matchedPairs, setMatchedPairs] = useState<{ enId: string; viId: string; matchNumber: number }[]>([]);
  const [checkedResults, setCheckedResults] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [isChecked, setIsChecked] = useState(false);
  const [score, setScore] = useState(0);
  const [openConfirmModal, setOpenConfirmModal] = useState(false);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [openResultModal, setOpenResultModal] = useState(false);
  const [limit] = useState(DEFAULT_LIMIT);

  const boardRef = useRef<HTMLDivElement>(null);
  const enRefs = useRef<Record<string, HTMLDivElement>>({});
  const viRefs = useRef<Record<string, HTMLDivElement>>({});
  const [matchedLinePaths, setMatchedLinePaths] = useState<Array<{ enId: string; viId: string; path: string; color: string }>>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  // Roi trang thi dung audio dang phat
  useEffect(() => () => audioRef.current?.pause(), []);
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);

  // State for word meaning tooltip
  const [meaningEnKeywords, setMeaningEnKeywords] = useState<string[]>([]);
  const [meaningViKeywords, setMeaningViKeywords] = useState<string[]>([]);
  const [tooltipPosition, setTooltipPosition] = useState<PopupPosition>({ x: 0, y: 0 });
  const [selectedText, setSelectedText] = useState('');
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoice, setSelectedVoice] = useState('');
  const [autoRead, setAutoRead] = useState(true);
  const meaningEnRef = useRef<string[]>([]);
  const meaningViRef = useRef<string[]>([]);
  meaningEnRef.current = meaningEnKeywords;
  meaningViRef.current = meaningViKeywords;

  // Load available voices for TTS
  useEffect(() => {
    if ('speechSynthesis' in window) {
      const loadVoices = () => {
        const voices = window.speechSynthesis.getVoices();
        setAvailableVoices(voices);
        // Select default English voice
        const enVoice = voices.find(v => v.lang.startsWith('en'));
        if (enVoice) {
          setSelectedVoice(enVoice.name);
        }
      };

      loadVoices();
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  }, []);

  // Text-to-speech function
  const speakText = useCallback((text: string) => {
    if (!text || text.trim().length === 0) {
      return;
    }

    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();

      const cleanedText = text
          .replace(/\s+/g, ' ')
          .replace(/[\u200B-\u200D\uFEFF]/g, '')
          .trim();

      try {
        const utterance = new SpeechSynthesisUtterance(cleanedText);
        utterance.rate = 1.0;
        utterance.lang = /^[a-zA-Z ]+$/.test(cleanedText) ? 'en-US' : 'vi-VN';

        if (selectedVoice) {
          const voice = availableVoices.find(v => v.name === selectedVoice);
          if (voice) {
            utterance.voice = voice;
          }
        }

        utterance.onerror = (event) => {
          console.error('TTS Error:', event.error);
        };

        window.speechSynthesis.speak(utterance);
      } catch (error) {
        console.error('TTS Exception:', error);
      }
    }
  }, [selectedVoice, availableVoices]);

  // ============================================================
  // DATA FETCHING
  // ============================================================

  const fetchData = async (limitValue: string) => {
    setLoading(true);
    try {
      const response = await getTests(volumeSlug, volumeSlug ? '1000' : limitValue);
      setSentences(response);

      // Tạo bản sao xáo trộn cho EN và VI
      const shuffledEn = shuffleByPage(response);
      const shuffledVi = shuffleByPage(response);
      setPage(1);

      setShuffledEn(shuffledEn);
      setShuffledVi(shuffledVi);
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
  // MATCHING LOGIC
  // ============================================================

  const handleEnClick = (id: string) => {
    if (isChecked) return;

    // Nếu đã match rồi, không cho chọn lại
    if (matchedPairs.some(p => p.enId === id)) return;

    // Nếu click lại vào item đã chọn, bỏ chọn
    if (selectedEn === id) {
      setSelectedEn(null);
      return;
    }

    setSelectedEn(id);

    // Nếu đã chọn VI, thực hiện match ngay
    if (selectedVi) {
      handleMatch(id, selectedVi);
    }
  };

  const handleViClick = (id: string) => {
    if (isChecked) return;

    // Nếu đã match rồi, không cho chọn lại
    if (matchedPairs.some(p => p.viId === id)) return;

    // Nếu click lại vào item đã chọn, bỏ chọn
    if (selectedVi === id) {
      setSelectedVi(null);
      return;
    }

    setSelectedVi(id);

    // Nếu đã chọn EN, thực hiện match ngay
    if (selectedEn) {
      handleMatch(selectedEn, id);
    }
  };

  const handleMatch = (enId: string, viId: string) => {
    const matchNumber = matchedPairs.length + 1;
    setMatchedPairs((prev) => [...prev, { enId, viId, matchNumber }]);
    // Clear selections to allow continuous matching
    setSelectedEn(null);
    setSelectedVi(null);
  };

  const handleUnmatch = (enId: string) => {
    if (isChecked) return;
    setMatchedPairs((prev) => {
      const removed = prev.filter(p => p.enId !== enId);
      // Re-number remaining matches
      return removed.map((p, idx) => ({ ...p, matchNumber: idx + 1 }));
    });
  };

  const handlePlayAudio = (audioUrl: string, startTime: string, endTime: string, itemId: string) => {
    if (!audioUrl) {
      message.warning('Không có file audio cho câu này');
      return;
    }

    // Format audio URL to include /media/ prefix (same as Sort Sentences page)
    let formattedAudioUrl = audioUrl;
    if (!audioUrl.startsWith('/media/')) {
      formattedAudioUrl = `/media/${audioUrl}`;
    }

    // Check if this audio is already playing
    if (playingAudioId === itemId && audioRef.current) {
      // Pause the audio
      audioRef.current.pause();
      audioRef.current = null;
      setPlayingAudioId(null);
      return;
    }

    // Stop any currently playing audio
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setPlayingAudioId(null);

    try {
      const audio = new Audio(formattedAudioUrl);
      audioRef.current = audio;

      // Parse time strings to milliseconds
      const validStartTime = parseTimeToMs(startTime);
      const validEndTime = parseTimeToMs(endTime);

      const handleTimeUpdate = () => {
        const currentTime = audio.currentTime * 1000;
        if (isFinite(validEndTime) && validEndTime > 0 && currentTime >= validEndTime) {
          audio.pause();
          audio.removeEventListener('timeupdate', handleTimeUpdate);
          audioRef.current = null;
          setPlayingAudioId(null);
        }
      };

      const handleError = (e: Event) => {
        console.error('Audio error:', e);
        message.error('Không thể phát audio. File có thể không tồn tại hoặc định dạng không được hỗ trợ.');
        audio.removeEventListener('error', handleError);
        audio.removeEventListener('timeupdate', handleTimeUpdate);
        audioRef.current = null;
        setPlayingAudioId(null);
      };

      const handleEnded = () => {
        audioRef.current = null;
        setPlayingAudioId(null);
        audio.removeEventListener('ended', handleEnded);
      };

      audio.addEventListener('timeupdate', handleTimeUpdate);
      audio.addEventListener('error', handleError);
      audio.addEventListener('ended', handleEnded);

      // Set start time before playing
      if (isFinite(validStartTime) && validStartTime > 0) {
        audio.currentTime = validStartTime / 1000;
      }

      setPlayingAudioId(itemId);

      audio.play().catch(err => {
        console.error('Error playing audio:', err);
        message.error('Không thể phát audio. Vui lòng thử lại sau.');
        audioRef.current = null;
        setPlayingAudioId(null);
      });
    } catch (err) {
      console.error('Error creating audio:', err);
      message.error('Lỗi khi khởi tạo audio.');
      setPlayingAudioId(null);
    }
  };

  // ============================================================
  // WORD MEANING HANDLER
  // ============================================================

  const handleGetMeaning = useMemo(
      () =>
          debounce(async () => {
            try {
              if (isWordPopupFocused()) return;
              const selection = window.getSelection();
              const searchValue = selection?.toString().trim();
              if (!searchValue) {
                setMeaningEnKeywords([]);
                setMeaningViKeywords([]);
                setSelectedText('');
                return;
              }

              setSelectedText(searchValue);
              if (selection?.rangeCount) setTooltipPosition(getPopupPosition(selection));

              const alreadyShown =
                  searchValue === meaningEnRef.current.join(' ') ||
                  searchValue === meaningViRef.current.join(' ');
              if (alreadyShown) return;

              const isEng = /^[a-zA-Z ]+$/.test(searchValue);
              const res = isEng
                  ? await getMeaningWords(searchValue, null)
                  : await getMeaningWords(null, searchValue);

              if (res.length > 0) {
                setMeaningEnKeywords(res.map((w) => w.eng));
                setMeaningViKeywords(res.map((w) => w.vi));
              } else {
                setMeaningEnKeywords([]);
                setMeaningViKeywords([]);
              }


              // Auto-read if enabled
              if (autoRead) {
                speakText(searchValue);
              }
            } catch (e) {
              console.error(e);
            }
          }, 300),
      [autoRead, selectedVoice, speakText]
  );

  useEffect(() => {
    document.addEventListener('selectionchange', handleGetMeaning);
    return () => {
      document.removeEventListener('selectionchange', handleGetMeaning);
      handleGetMeaning.cancel();
    };
  }, [handleGetMeaning]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      const tooltip = document.querySelector('.wd-pop');

      const dropdowns = document.querySelectorAll('.ant-select-dropdown');
      const isInDropdown = Array.from(dropdowns).some(dropdown => dropdown.contains(target));

      if (tooltip?.contains(target) || isInDropdown) {
        return;
      }

      if (window.getSelection()?.toString().trim() === '') {
        setMeaningEnKeywords([]);
        setMeaningViKeywords([]);
        setSelectedText('');
      }
    };

    const handleSelectionChange = () => {
        if (isWordPopupFocused()) return;
      const dropdowns = document.querySelectorAll('.ant-select-dropdown');
      const isDropdownOpen = Array.from(dropdowns).some(dropdown => {
        const htmlDropdown = dropdown as HTMLElement;
        return htmlDropdown.style.display !== 'none' && htmlDropdown.style.visibility !== 'hidden';
      });

      if (isDropdownOpen) {
        return;
      }

      if (window.getSelection()?.toString().trim() === '') {
        setMeaningEnKeywords([]);
        setMeaningViKeywords([]);
        setSelectedText('');
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('selectionchange', handleSelectionChange);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('selectionchange', handleSelectionChange);
    };
  }, []);

  // Render tooltip for word meaning
  const renderTooltip = useCallback((): React.ReactNode => (
    <WordPopup
      text={selectedText}
      position={tooltipPosition}
      enWords={meaningEnKeywords}
      viWords={meaningViKeywords}
      voices={availableVoices}
      voice={selectedVoice}
      onVoiceChange={setSelectedVoice}
      autoRead={autoRead}
      onAutoReadChange={setAutoRead}
      onSpeak={speakText}
    />
  ), [selectedText, selectedVoice, availableVoices, autoRead, meaningEnKeywords, meaningViKeywords, tooltipPosition, speakText]);

  // ============================================================
  // CHECK RESULTS
  // ============================================================

  const handleCheckResults = () => {
    setConfirmLoading(true);
    setTimeout(() => {
      setOpenConfirmModal(false);
      setConfirmLoading(false);

      const results = matchedPairs.reduce((acc, pair) => {
        // Kiểm tra xem EN và VI có cùng id không (cùng 1 câu)
        acc[pair.enId] = pair.enId === pair.viId;
        return acc;
      }, {} as Record<string, boolean>);

      setCheckedResults(results);
      setIsChecked(true);
      setScore(Object.values(results).filter(Boolean).length);
      setOpenResultModal(true);
    }, 100);
  };

  const reloadTest = async () => {
    setLoading(true);
    setSentences([]);
    setShuffledEn([]);
    setShuffledVi([]);
    setSelectedEn(null);
    setSelectedVi(null);
    setMatchedPairs([]);
    setCheckedResults({});
    setIsChecked(false);
    setScore(0);
    await fetchData(limit);
  };

  // Ve duong noi giua cac cap da ghep, toa do tinh theo khung chua hai cot
  useEffect(() => {
    const board = boardRef.current;
    if (!board) return;

    const drawLines = () => {
      const boardRect = board.getBoundingClientRect();

      const lines = matchedPairs.map((pair) => {
        const enEl = enRefs.current[pair.enId];
        const viEl = viRefs.current[pair.viId];
        if (!enEl?.isConnected || !viEl?.isConnected) return null;

        const enRect = enEl.getBoundingClientRect();
        const viRect = viEl.getBoundingClientRect();
        const enX = enRect.right - boardRect.left;
        const enY = enRect.top + enRect.height / 2 - boardRect.top;
        const viX = viRect.left - boardRect.left;
        const viY = viRect.top + viRect.height / 2 - boardRect.top;
        const midX = (enX + viX) / 2;

        const isCorrect = checkedResults[pair.enId];
        const color = isCorrect === true ? '#52c41a' : isCorrect === false ? '#ff4d4f' : '#b08763';
        const path = `M ${enX} ${enY} C ${midX} ${enY}, ${midX} ${viY}, ${viX} ${viY}`;

        return { enId: pair.enId, viId: pair.viId, path, color };
      }).filter((line): line is { enId: string; viId: string; path: string; color: string } => line !== null);

      setMatchedLinePaths(lines);
    };

    // Ve lai khi the doi kich thuoc (doi be rong man hinh, xuong dong...)
    const observer = new ResizeObserver(drawLines);
    observer.observe(board);
    board.querySelectorAll('.match-column').forEach((column) => observer.observe(column));
    drawLines();

    return () => observer.disconnect();
  }, [matchedPairs, checkedResults, shuffledEn, shuffledVi, loading, page]);

  // ============================================================
  // RENDER
  // ============================================================

  const total = sentences.length;
  const allCorrect = score === matchedPairs.length;
  const pageStart = (page - 1) * PAGE_SIZE;
  const changePage = (next: number) => {
    setSelectedEn(null);
    setSelectedVi(null);
    setPage(next);
    window.scrollTo({ top: 0 });
  };

  const renderCard = (item: ContentType, side: 'en' | 'vi') => {
    const match = matchedPairs.find(p => (side === 'en' ? p.enId : p.viId) === item.id);
    const isCorrect = match ? checkedResults[match.enId] : undefined;
    const isSelected = (side === 'en' ? selectedEn : selectedVi) === item.id;
    const onPick = () => (side === 'en' ? handleEnClick(item.id) : handleViClick(item.id));

    const state = isSelected ? 'is-selected'
        : isCorrect === true ? 'is-correct'
            : isCorrect === false ? 'is-wrong'
                : match ? 'is-matched'
                    : isChecked ? 'is-missed' : '';

    return (
        <div
            key={item.id}
            ref={(el) => { if (el) (side === 'en' ? enRefs : viRefs).current[item.id] = el; }}
            className={`match-card ${state}`}
            role="button"
            tabIndex={0}
            aria-pressed={isSelected}
            onClick={onPick}
            onKeyDown={(e) => {
              if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                onPick();
              }
            }}
        >
          {match && <span className="match-number">{match.matchNumber}</span>}

          <span
              className="match-text"
              onMouseUp={side === 'vi' ? (e) => e.stopPropagation() : undefined}
              onTouchEnd={side === 'vi' ? (e) => e.stopPropagation() : undefined}
          >
            {side === 'en' ? item.eng : item.vi}
          </span>

          {side === 'en' && item.audio && (
              <Button
                  type="text"
                  shape="circle"
                  aria-label="Nghe câu này"
                  icon={playingAudioId === item.id ? <PauseOutlined /> : <PlayCircleOutlined />}
                  onClick={(e) => {
                    e.stopPropagation();
                    handlePlayAudio(item.audio, item.startTime || '0', item.endTime || '0', item.id);
                  }}
              />
          )}

          {side === 'en' && match && !isChecked && (
              <Button
                  type="text"
                  shape="circle"
                  danger
                  className="match-unpair"
                  aria-label="Hủy ghép"
                  title="Hủy ghép"
                  icon={<CloseOutlined />}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleUnmatch(item.id);
                  }}
              />
          )}
        </div>
    );
  };

  return (
      <main className="match-page ex-page">
        <div className="match-toolbar">
          <div className="match-inner">
            <div className="match-heading">
              <Button shape="circle" icon={<ArrowLeftOutlined />} aria-label="Quay lại" onClick={() => router.back()} />
              <h1>Ghép câu</h1>
              <span className="match-count">Đã ghép {matchedPairs.length}/{total}</span>
              {isChecked && (
                  <span className={`match-score ${allCorrect ? 'is-correct' : 'is-wrong'}`}>
                    Đúng {score}/{matchedPairs.length}
                  </span>
              )}
              <div className="match-actions">
                <Button
                    type="primary"
                    icon={<CheckCircleOutlined />}
                    onClick={() => setOpenConfirmModal(true)}
                    disabled={isChecked || matchedPairs.length === 0}
                >
                  Kiểm tra kết quả
                </Button>
                <Button icon={<ReloadOutlined />} onClick={reloadTest}>
                  Làm lại
                </Button>
              </div>
            </div>
            <Progress percent={total ? (matchedPairs.length / total) * 100 : 0} showInfo={false} size="small" />
          </div>
        </div>

        <div className="match-inner">
          {loading ? (
              <div className="match-loading"><Spin size="large" /></div>
          ) : total === 0 ? (
              <Empty className="match-empty" description="Chưa có câu nào để ghép" />
          ) : (
              <>
                <p className="match-hint">Chọn một câu tiếng Anh rồi chọn câu tiếng Việt tương ứng.</p>
                <div className="match-board" ref={boardRef}>
                  <svg className="match-lines" aria-hidden="true">
                    {matchedLinePaths.map((line) => (
                        <path key={`${line.enId}-${line.viId}`} d={line.path} stroke={line.color} />
                    ))}
                  </svg>

                  <section className="match-column">
                    <h2>Tiếng Anh</h2>
                    {shuffledEn.slice(pageStart, pageStart + PAGE_SIZE).map((item) => renderCard(item, 'en'))}
                  </section>

                  <section className="match-column">
                    <h2>Tiếng Việt</h2>
                    {shuffledVi.slice(pageStart, pageStart + PAGE_SIZE).map((item) => renderCard(item, 'vi'))}
                  </section>
                </div>
                <Pagination
                  className="match-pages"
                  align="center"
                  current={page}
                  pageSize={PAGE_SIZE}
                  total={total}
                  onChange={changePage}
                  showSizeChanger={false}
                  hideOnSinglePage
                />
              </>
          )}
        </div>

        <Modal
            title="Xác nhận"
            open={openConfirmModal}
            onOk={handleCheckResults}
            confirmLoading={confirmLoading}
            onCancel={() => setOpenConfirmModal(false)}
            centered
            okText="Kiểm tra"
            cancelText="Hủy"
        >
          <p style={{ fontSize: 16 }}>Bạn có chắc chắn muốn kiểm tra kết quả?</p>
        </Modal>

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
            <strong>{score} / {matchedPairs.length}</strong>
            <span>câu ghép đúng</span>
          </div>
        </Modal>

        {/* Tooltip for word meaning */}
        {renderTooltip()}
      </main>
  );
};

const MatchSentencesPageWrapper = () => (
    <Suspense fallback={<Spin size="large" />}>
      <MatchSentencesPage />
    </Suspense>
);

export default MatchSentencesPageWrapper;
