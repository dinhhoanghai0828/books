import { highlightText } from '@/utils/highlight';
import WordPopup, { getPopupPosition, isWordPopupFocused, PopupPosition } from '@/components/common/WordPopup/WordPopup';
import { ContentType } from '@/interfaces/content';
import { getMeaningWords, updateContent } from '@/utils/apiService';
import { getMediaPath } from '@/utils/mediaPathHelper';
import {
  CheckOutlined,
  EditOutlined,
  PauseOutlined,
  CaretRightOutlined,
  RetweetOutlined,
  VideoCameraOutlined,
} from '@ant-design/icons';
import {
  Button,
  Empty,
  Form,
  Input,
  Layout,
  message,
  Modal,
  notification,
  Select,
  Space,
} from 'antd';
import debounce from 'lodash.debounce';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import React from 'react';
import CardSkeleton from '@/components/common/CardSkeleton/CardSkeleton';

const { Content } = Layout;

// ============================================================
// HOME CONTENT COMPONENT
// Component hien thi danh sach noi dung tren trang chu voi cac chuc nang:
// - Phat audio theo doan thoi gian
// - Lap lai audio
// - Xem video theo doan thoi gian
// - Tra nghia tu khi boi chon text
// - Chinh sua noi dung
// ============================================================

interface HomeContentProps {
  contents: ContentType[];
  loading: boolean;
  playbackSpeed: number;
  searchValueEn: string;
  searchValueVi: string;
  highlightedEnKeywords: string[];
  highlightedViKeywords: string[];
}

// ============================================================
// HELPERS
// ============================================================


// ============================================================
// COMPONENT
// ============================================================

const HomeContent = React.memo(({
  contents,
  loading,
  playbackSpeed,
  searchValueEn,
  searchValueVi,
  highlightedEnKeywords,
  highlightedViKeywords,
}: HomeContentProps) => {
  // Du lieu hien thi (dong bo voi contents tu props)
  const [filteredData, setFilteredData] = useState<ContentType[]>(contents);

  // Dung ref thay vi state de tranh stale closure va re-render khong can thiet
  const playStatesRef = useRef<Record<string, boolean>>({});
  const loopStatesRef = useRef<Record<string, boolean>>({});
  const currentAudioRef = useRef<HTMLAudioElement | null>(null);
  const currentPlayingIdRef = useRef<string | null>(null);

  // forceRender dung de ep React ve lai UI sau khi thay doi ref
  const [renderCount, setRenderCount] = useState(0);
  const forceRender = () => setRenderCount((c) => c + 1);

  // Trang thai tooltip tra nghia tu
  const [meaningEnKeywords, setMeaningEnKeywords] = useState<string[]>([]);
  const [meaningViKeywords, setMeaningViKeywords] = useState<string[]>([]);
  const [tooltipPosition, setTooltipPosition] = useState<PopupPosition>({ x: 0, y: 0 });
  const [selectedText, setSelectedText] = useState('');
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoice, setSelectedVoice] = useState('');
  const [autoRead, setAutoRead] = useState(false);
  const meaningEnRef = useRef<string[]>([]);
  const meaningViRef = useRef<string[]>([]);
  meaningEnRef.current = meaningEnKeywords;
  meaningViRef.current = meaningViKeywords;

  // Trang thai modal chinh sua noi dung
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ContentType | null>(null);
  const [editLoading, setEditLoading] = useState(false);
  const [editForm] = Form.useForm();
  const [notifApi, notifContextHolder] = notification.useNotification({
    top: 80,
  });

  // Trang thai modal xem video
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [videoSrc, setVideoSrc] = useState('');
  const [videoStartTime, setVideoStartTime] = useState(0);
  const [videoEndTime, setVideoEndTime] = useState(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  // ============================================================
  // EFFECTS
  // ============================================================

  // Dong bo du lieu va khoi tao trang thai play/loop khi contents thay doi
  useEffect(() => {
    // Danh sach doi thi nut dung cua cau cu khong con, nen dung luon audio
    currentAudioRef.current?.pause();
    currentAudioRef.current = null;
    currentPlayingIdRef.current = null;
    const playState: Record<string, boolean> = {};
    const loopState: Record<string, boolean> = {};
    contents.forEach((item) => {
      playState[item.id] = false;
      loopState[item.id] = false;
    });
    playStatesRef.current = playState;
    loopStatesRef.current = loopState;
    setFilteredData(contents);
  }, [contents]);

  // Roi trang thi dung audio dang phat
  useEffect(() => () => currentAudioRef.current?.pause(), []);

  // Cap nhat toc do phat khi playbackSpeed thay doi
  useEffect(() => {
    if (currentAudioRef.current) {
      currentAudioRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed]);

  // Load available voices for text-to-speech
  useEffect(() => {
    if ('speechSynthesis' in window) {
      const loadVoices = () => {
        const voices = window.speechSynthesis.getVoices();
        setAvailableVoices(voices);

        // Select default voice based on language if no voice is selected
        if (!selectedVoice) {
          const isEnglish = /^[a-zA-Z ]+$/.test(selectedText);
          const defaultVoice = voices.find(voice =>
            isEnglish ? voice.lang.startsWith('en') : voice.lang.startsWith('vi')
          );
          if (defaultVoice) {
            setSelectedVoice(defaultVoice.name);
          }
        }
      };

      // Load voices immediately
      loadVoices();

      // Some browsers load voices asynchronously
      window.speechSynthesis.onvoiceschanged = loadVoices;

      return () => {
        window.speechSynthesis.onvoiceschanged = null;
      };
    }
  }, [selectedText, selectedVoice]);

  // ============================================================
  // AUDIO HELPERS
  // ============================================================

  // Chuyen chuoi "hh:mm:ss" thanh so giay
  const parseTimeToSeconds = (time: string): number => {
    const [h, m, s] = time.split(':').map(Number);
    return h * 3600 + m * 60 + s;
  };

  // Dung audio dang phat va reset trang thai tat ca item
  const stopAudio = useCallback(() => {
    if (currentAudioRef.current) {
      currentAudioRef.current.pause();
      currentAudioRef.current = null;
    }
    currentPlayingIdRef.current = null;
    Object.keys(playStatesRef.current).forEach((key) => {
      playStatesRef.current[key] = false;
    });
    Object.keys(loopStatesRef.current).forEach((key) => {
      loopStatesRef.current[key] = false;
    });
    forceRender();
  }, []);

  // ============================================================
  // AUDIO HANDLERS
  // ============================================================

  // Bat/dung audio cua 1 item:
  // - Neu dang phat item nay: dung lai
  // - Neu chua phat: dung item cu, tao Audio moi va phat
  const toggleAudio = useCallback(
    (itemId: string, audioPath: string, startTime: string, endTime: string) => {
      // Ep itemId ve string de tranh type mismatch
      const normalizedId = String(itemId);

      if (!audioPath || !startTime || !endTime) {
        message.error('Khong co tep am thanh hoac thoi gian khong hop le.');
        return;
      }

      const start = parseTimeToSeconds(startTime);
      const end = parseTimeToSeconds(endTime);

      if (start >= end) {
        message.error('Thoi gian bat dau phai nho hon thoi gian ket thuc.');
        return;
      }

      if (currentPlayingIdRef.current === normalizedId) {
        stopAudio();
        return;
      }

      // Dung audio cu truoc khi phat moi
      if (currentAudioRef.current) {
        currentAudioRef.current.pause();
        currentAudioRef.current = null;
      }

      const audio = new Audio(getMediaPath(audioPath));
      audio.currentTime = start;
      audio.playbackRate = playbackSpeed;

      // Tu dong dung hoac lap lai khi den endTime
      audio.addEventListener('timeupdate', () => {
        if (audio.currentTime >= end) {
          if (loopStatesRef.current[normalizedId]) {
            // Dang loop: quay lai dau doan
            audio.currentTime = start;
          } else {
            // Khong loop: dung va reset trang thai
            audio.pause();
            currentAudioRef.current = null;
            currentPlayingIdRef.current = null;
            Object.keys(playStatesRef.current).forEach((k) => { playStatesRef.current[k] = false; });
            Object.keys(loopStatesRef.current).forEach((k) => { loopStatesRef.current[k] = false; });
            forceRender();
          }
        }
      });

      // Reset trang thai khi audio ket thuc tu nhien
      audio.addEventListener('ended', () => {
        currentAudioRef.current = null;
        currentPlayingIdRef.current = null;
        Object.keys(playStatesRef.current).forEach((k) => { playStatesRef.current[k] = false; });
        forceRender();
      });

      currentAudioRef.current = audio;
      currentPlayingIdRef.current = normalizedId;
      Object.keys(playStatesRef.current).forEach((k) => {
        playStatesRef.current[k] = k === normalizedId;
      });
      loopStatesRef.current[normalizedId] = false;
      forceRender();

      audio.play().catch(() => {
        message.error('Khong the phat am thanh.');
        stopAudio();
      });
    },
    [playbackSpeed, stopAudio]
  );

  // Bat/tat che do lap lai cho 1 item (chi hoat dong khi item dang phat)
  const onToggleLoop = useCallback((itemId: string) => {
    const normalizedId = String(itemId);
    loopStatesRef.current[normalizedId] = !loopStatesRef.current[normalizedId];
    forceRender();
  }, []);

  // ============================================================
  // TOOLTIP - TRA NGHIA TU
  // ============================================================

  // Lay nghia cua tu nguoi dung boi chon (debounce 300ms)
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

          const isEnglish = /^[a-zA-Z ]+$/.test(searchValue);
          const response = isEnglish
            ? await getMeaningWords(searchValue, null)
            : await getMeaningWords(null, searchValue);

          if (response.length > 0) {
            setMeaningEnKeywords(response.map((w) => w.eng));
            setMeaningViKeywords(response.map((w) => w.vi));
          } else {
            setMeaningEnKeywords([]);
            setMeaningViKeywords([]);
          }

          // Auto-read if enabled
          if (autoRead) {
            speakText(searchValue);
          }
        } catch (error) {
          console.error('Loi khi tra nghia tu:', error);
          // Still show tooltip even if API fails
          setMeaningEnKeywords([]);
          setMeaningViKeywords([]);
        }
      }, 300),
    [autoRead, selectedVoice]
  );

  useEffect(() => {
    document.addEventListener('selectionchange', handleGetMeaning);
    return () => {
      document.removeEventListener('selectionchange', handleGetMeaning);
      handleGetMeaning.cancel();
    };
  }, [handleGetMeaning]);

  // Dong tooltip khi nguoi dung click ra ngoai vung boi
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      // Check if click is inside the tooltip or any dropdown
      const target = event.target as HTMLElement;
      const tooltip = document.querySelector('.wd-pop');

      // Check all possible dropdown containers
      const dropdowns = document.querySelectorAll('.ant-select-dropdown');
      const isInDropdown = Array.from(dropdowns).some(dropdown => dropdown.contains(target));

      // Don't close if clicking inside tooltip or any dropdown
      if (tooltip?.contains(target) || isInDropdown) {
        return;
      }

      // Only close if clicking outside and no text is selected
      if (window.getSelection()?.toString().trim() === '') {
        setMeaningEnKeywords([]);
        setMeaningViKeywords([]);
        setSelectedText('');
      }
    };

    // Also prevent closing when selection is lost but dropdown is still open
    const handleSelectionChange = () => {
      if (isWordPopupFocused()) return;

      const dropdowns = document.querySelectorAll('.ant-select-dropdown');
      const isDropdownOpen = Array.from(dropdowns).some(dropdown => {
        const htmlDropdown = dropdown as HTMLElement;
        return htmlDropdown.style.display !== 'none' && htmlDropdown.style.visibility !== 'hidden';
      });

      // Don't close if dropdown is open, even if selection is lost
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

  // Text-to-speech function
  const speakText = (text: string) => {
    if (!text || text.trim().length === 0) {
      message.error('Vui long chon text de doc.');
      return;
    }

    if ('speechSynthesis' in window) {
      // Cancel any ongoing speech
      window.speechSynthesis.cancel();

      // Clean text - remove extra whitespace and special characters that might cause issues
      const cleanedText = text
        .replace(/\s+/g, ' ')  // Replace multiple spaces with single space
        .replace(/[\u200B-\u200D\uFEFF]/g, '')  // Remove zero-width characters
        .trim();

      try {
        const utterance = new SpeechSynthesisUtterance(cleanedText);
        utterance.rate = playbackSpeed;
        utterance.lang = /^[a-zA-Z ]+$/.test(cleanedText) ? 'en-US' : 'vi-VN';

        // Set selected voice if available
        if (selectedVoice) {
          const voice = availableVoices.find(v => v.name === selectedVoice);
          if (voice) {
            utterance.voice = voice;
          }
        }

        utterance.onerror = (event) => {
          console.error('TTS Error:', event.error, event);
          message.error(`Loi khi doc text: ${event.error}`);
        };

        utterance.onend = () => {
          console.log('TTS finished successfully');
        };

        window.speechSynthesis.speak(utterance);
      } catch (error) {
        console.error('TTS Exception:', error);
        message.error('Loi khi khoi tao text-to-speech.');
      }
    } else {
      message.error('Trinh duyet khong ho tro text-to-speech.');
    }
  };

  // ============================================================
  // EDIT MODAL HANDLERS
  // ============================================================

  // Chuyen chuoi "hh:mm:ss" thanh so giay
  const parseVideoTime = (time: string): number => {
    const [h, m, s] = time.split(':').map(Number);
    return h * 3600 + m * 60 + s;
  };

  // Mo modal va dat duong dan + khoang thoi gian can phat cua video
  const handleOpenVideo = (videoPath: string, startTime: string, endTime: string) => {
    setVideoSrc(getMediaPath(videoPath));
    setVideoStartTime(parseVideoTime(startTime));
    setVideoEndTime(parseVideoTime(endTime));
    setVideoModalOpen(true);
  };

  // Dong modal video va xoa src de dung phat ngam khi dong
  const handleCloseVideo = () => {
    setVideoModalOpen(false);
    setVideoSrc('');
    setVideoStartTime(0);
    setVideoEndTime(0);
  };

  // Khi video da load xong metadata: seek den startTime va bat dau phat
  const handleVideoLoaded = () => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = videoStartTime;
    video.play();
  };

  // Tu dong dong modal khi video den endTime
  const handleVideoTimeUpdate = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.currentTime >= videoEndTime) {
      handleCloseVideo();
    }
  };

  // Mo modal chinh sua voi du lieu cua item duoc chon
  const handleOpenEdit = (item: ContentType) => {
    setEditingItem(item);
    editForm.setFieldsValue({
      eng: item.eng,
      vi: item.vi,
      startTime: item.startTime,
      endTime: item.endTime,
    });
    setEditModalOpen(true);
  };

  // Dong modal va reset form
  const handleCancelEdit = () => {
    setEditModalOpen(false);
    setEditingItem(null);
    editForm.resetFields();
  };

  // Gui yeu cau cap nhat, cap nhat du lieu local neu thanh cong
  const handleUpdate = async () => {
    if (!editingItem) return;
    try {
      const values = await editForm.validateFields();
      setEditLoading(true);
      await updateContent(editingItem.id, values.eng, values.vi, values.startTime, values.endTime);

      notifApi.success({
        message: 'Cap nhat thanh cong',
        description: 'Noi dung da duoc luu lai.',
        placement: 'topRight',
        duration: 3,
        style: { backgroundColor: '#f6ffed', border: '1px solid #b7eb8f' },
      });

      // Cap nhat du lieu hien thi truc tiep, khong can reload
      setFilteredData((prev) =>
        prev.map((it) =>
          it.id === editingItem.id
            ? { ...it, eng: values.eng, vi: values.vi, startTime: values.startTime, endTime: values.endTime }
            : it
        )
      );
      handleCancelEdit();
    } catch (error: any) {
      if (error?.errorFields) return;
      notifApi.error({
        message: 'Cap nhat that bai',
        description: error.message || 'Da xay ra loi, vui long thu lai.',
        placement: 'topRight',
        duration: 4,
        style: { backgroundColor: '#fff2f0', border: '1px solid #ffccc7' },
      });
    } finally {
      setEditLoading(false);
    }
  };

  // ============================================================
  // RENDER
  // ============================================================

  // Chi dung lai danh sach the khi du lieu hoac trang thai phat thay doi,
  // khong phai moi lan boi den tra tu / mo modal
  const cards = useMemo(
    () =>
      filteredData?.map((item) => {
        const playing = !!playStatesRef.current[item.id];
        const looping = !!loopStatesRef.current[item.id];
        return (
          <article key={item.id} className={`hm-card${playing ? ' is-playing' : ''}`}>
            <div className="hm-card-main">
              {/* Nut Play / Pause */}
              <Button
                shape="circle"
                className="hm-play"
                aria-label={playing ? 'Tạm dừng' : 'Phát'}
                icon={playing ? <PauseOutlined /> : <CaretRightOutlined />}
                onClick={() => toggleAudio(item.id, item.audio, item.startTime, item.endTime)}
              />
              <div className="hm-text">
                <div className="hm-eng">
                  {highlightText(
                    item.eng,
                    highlightedEnKeywords.length > 0 ? highlightedEnKeywords : searchValueEn
                  )}
                </div>
                <div className="hm-vi">
                  {highlightText(
                    item.vi,
                    highlightedViKeywords.length > 0 ? highlightedViKeywords : searchValueVi
                  )}
                </div>
              </div>
            </div>

            <div className="hm-footer">
              <span className="hm-book">{item.bookEngName}</span>
              {item.isReviewCompleted === 1 && (
                <span className="hm-approved"><CheckOutlined /> Đã duyệt</span>
              )}
              <div className="hm-tools">
                {/* Nut bat/tat lap lai, chi hoat dong khi item dang phat */}
                <Button
                  type="text"
                  title="Lặp lại"
                  className={looping ? 'is-on' : undefined}
                  icon={<RetweetOutlined />}
                  disabled={!playing}
                  onClick={() => onToggleLoop(item.id)}
                />
                {/* Nut xem video (chi hien khi item co video) */}
                {item.video && (
                  <Button
                    type="text"
                    title="Xem video"
                    icon={<VideoCameraOutlined />}
                    onClick={() => handleOpenVideo(item.video!, item.startTime, item.endTime)}
                  />
                )}
                {/* Nut mo modal chinh sua */}
                <Button type="text" title="Chỉnh sửa" icon={<EditOutlined />} onClick={() => handleOpenEdit(item)} />
              </div>
            </div>
          </article>
        );
      }),
    // renderCount bao hieu playStatesRef / loopStatesRef da doi
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filteredData, renderCount, toggleAudio, searchValueEn, searchValueVi, highlightedEnKeywords, highlightedViKeywords]
  );

  return (
    <Content className="hm-results">
      {notifContextHolder}

      {filteredData && filteredData.length > 0 ? (
        <div className={`hm-grid${loading ? ' is-loading' : ''}`}>
          {cards}

          {/* Khung tra nghia tu khi boi den */}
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
        </div>
      ) : loading || contents.length > 0 ? (
        <CardSkeleton className="hm-grid" cardClassName="hm-card" />
      ) : (
        <Empty description="Không có dữ liệu" className="hm-empty" />
      )}

      {/* Modal xem video */}
      <Modal
        title="Xem video"
        open={videoModalOpen}
        onCancel={handleCloseVideo}
        footer={null}
        width={800}
        centered
        destroyOnClose
      >
        <video
          ref={videoRef}
          src={videoSrc}
          controls
          onLoadedMetadata={handleVideoLoaded}
          onTimeUpdate={handleVideoTimeUpdate}
          style={{ width: '100%', borderRadius: 8 }}
        />
      </Modal>

      {/* Modal chinh sua noi dung */}
      <Modal
        title="Chinh sua noi dung"
        open={editModalOpen}
        onCancel={handleCancelEdit}
        footer={
          <div style={{ textAlign: 'center' }}>
            <Space>
              <Button onClick={handleCancelEdit}>Huy</Button>
              <Button type="primary" loading={editLoading} onClick={handleUpdate}>
                Cap nhat
              </Button>
            </Space>
          </div>
        }
      >
        {editingItem && (
          <Form form={editForm} layout="vertical">
            <Form.Item label="ID">
              <Input value={editingItem.id} disabled />
            </Form.Item>
            <Form.Item
              label="Nghia tieng Anh"
              name="eng"
              rules={[{ required: true, message: 'Vui long nhap nghia tieng Anh' }]}
            >
              <Input.TextArea rows={4} maxLength={1000} showCount />
            </Form.Item>
            <Form.Item
              label="Nghia tieng Viet"
              name="vi"
              rules={[{ required: true, message: 'Vui long nhap nghia tieng Viet' }]}
            >
              <Input.TextArea rows={4} maxLength={1000} showCount />
            </Form.Item>
            <Form.Item
              label="Start Time"
              name="startTime"
              rules={[{ pattern: /^\d{2}:\d{2}:\d{2}\.\d{3}$/, message: 'Dinh dang: 00:00:00.000' }]}
            >
              <Input placeholder="00:00:00.000" />
            </Form.Item>
            <Form.Item
              label="End Time"
              name="endTime"
              rules={[{ pattern: /^\d{2}:\d{2}:\d{2}\.\d{3}$/, message: 'Dinh dang: 00:00:00.000' }]}
            >
              <Input placeholder="00:00:00.000" />
            </Form.Item>
          </Form>
        )}
      </Modal>
    </Content>
  );
});

HomeContent.displayName = 'HomeContent';

export default HomeContent;
