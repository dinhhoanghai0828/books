import { lessonFont } from '@/utils/fonts';
import { SoundOutlined } from '@ant-design/icons';
import { Button, Select, Switch } from 'antd';
import { createPortal } from 'react-dom';
import '@/styles/word-popup.css';

// ============================================================
// WORD POPUP
// Khung tra nghia tu khi boi den, dung chung cho cac trang.
// ============================================================

export interface PopupPosition {
  x: number;
  y?: number;
  bottom?: number;
}

// Dat khung ngay duoi tu; neu tu nam o nua duoi man hinh thi dat phia tren
export const getPopupPosition = (selection: Selection): PopupPosition => {
  const rect = selection.getRangeAt(0).getBoundingClientRect();
  const width = Math.min(360, window.innerWidth - 16);
  const x = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
  return rect.bottom > window.innerHeight * 0.55
    ? { x, bottom: window.innerHeight - rect.top + 8 }
    : { x, y: rect.bottom + 8 };
};

// Dang thao tac trong khung (vd. mo danh sach giong doc) thi khong xu ly boi den
export const isWordPopupFocused = (): boolean => !!document.activeElement?.closest('.wd-pop');

interface WordPopupProps {
  text: string;
  position: PopupPosition;
  enWords: string[];
  viWords: string[];
  voices: SpeechSynthesisVoice[];
  voice: string;
  onVoiceChange: (voice: string) => void;
  autoRead: boolean;
  onAutoReadChange: (checked: boolean) => void;
  onSpeak: (text: string) => void;
}

const WordPopup = ({
  text,
  position,
  enWords,
  viWords,
  voices,
  voice,
  onVoiceChange,
  autoRead,
  onAutoReadChange,
  onSpeak,
}: WordPopupProps) => {
  if (!text) return null;
  const isEnglish = /^[a-zA-Z ]+$/.test(text);

  return createPortal(
    <div
      className={`wd-pop ${lessonFont.className}`}
      style={{ left: position.x, top: position.y, bottom: position.bottom }}
      // Giu nguyen vung boi den khi bam vao khung
      onMouseDown={(e) => e.preventDefault()}
    >
      <div className="wd-head">
        <div className="wd-title">
          <span className="wd-dir">{isEnglish ? 'Anh → Việt' : 'Việt → Anh'}</span>
          <span className="wd-word">{text}</span>
        </div>
        <Button
          shape="circle"
          className="wd-speak"
          title="Đọc từ đã chọn"
          aria-label="Đọc từ đã chọn"
          icon={<SoundOutlined />}
          onClick={() => onSpeak(text)}
        />
      </div>

      {enWords.length > 0 && viWords.length > 0 && (
        <ul className="wd-list">
          {enWords.map((en, i) => (
            <li key={i}>
              <span className={isEnglish ? 'wd-en' : 'wd-vi'}>{isEnglish ? en : viWords[i]}</span>
              <span className={isEnglish ? 'wd-vi' : 'wd-en'}>{isEnglish ? viWords[i] : en}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="wd-foot">
        <Select
          value={voice || undefined}
          onChange={onVoiceChange}
          className="wd-voice"
          placeholder="Chọn giọng đọc"
          size="small"
          popupMatchSelectWidth={300}
          getPopupContainer={(triggerNode) => triggerNode.parentElement as HTMLElement}
          dropdownStyle={{ zIndex: 10001 }}
          options={voices.map((v) => ({ value: v.name, label: `${v.name} (${v.lang})` }))}
        />
        <label className="wd-auto">
          Tự động đọc
          <Switch size="small" checked={autoRead} onChange={onAutoReadChange} />
        </label>
      </div>
    </div>,
    document.body
  );
};

export default WordPopup;
