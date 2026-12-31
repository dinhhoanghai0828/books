import {
  EyeInvisibleOutlined,
  EyeOutlined,
  PlusOutlined,
  FileWordOutlined,
  DownOutlined,
  CheckOutlined,
  AudioOutlined,
  BookOutlined,
  BulbOutlined,
  CheckSquareOutlined,
  CustomerServiceOutlined,
  FormOutlined,
  LinkOutlined,
  OrderedListOutlined,
  TranslationOutlined,
} from '@ant-design/icons';
import { Button, Segmented, notification, Dropdown } from 'antd';
import { App } from 'antd';
import React, { useState } from 'react';
import { lessonFont } from '@/utils/fonts';
import { runContentsExport, runWordGeneral, downloadSingleVolumeWord } from '@/utils/apiService';

// ============================================================
// TYPES
// ============================================================

export type ViewMode = 'video' | 'audio';

export interface ContentToolbarProps {
  viewMode: ViewMode;
  showEnglish: boolean;
  showVietnamese: boolean;
  highlightMissingWords: boolean;
  hasVideo: boolean;           // An nut Video neu tap khong co video
  onViewModeChange: (mode: ViewMode) => void;
  onToggleEnglish: () => void;
  onToggleVietnamese: () => void;
  onToggleMissingWords: () => void;
  onTest: () => void;
  onMatchSentences: () => void;
  onFillBlanks: () => void;
  onMultipleChoice: () => void;
  onDictation: () => void;
  onTranslation: () => void;
  onVocabulary: () => void;
  onRecall: () => void;
  onShadowing: () => void;
  onInsertWord: () => void;
  volumeSlug: string | string[];
}

// ============================================================
// COMPONENT
// ============================================================

const ContentToolbar: React.FC<ContentToolbarProps> = ({
  viewMode,
  showEnglish,
  showVietnamese,
  highlightMissingWords,
  hasVideo,
  onViewModeChange,
  onToggleEnglish,
  onToggleVietnamese,
  onToggleMissingWords,
  onTest,
  onMatchSentences,
  onFillBlanks,
  onMultipleChoice,
  onDictation,
  onTranslation,
  onVocabulary,
  onRecall,
  onShadowing,
  onInsertWord,
  volumeSlug,
}) => {
  const [notifApi, notifContextHolder] = notification.useNotification({
    top: 80,
  });
  const [loadingTonghopCau, setLoadingTonghopCau] = useState(false);
  const [loadingTonghopTu, setLoadingTonghopTu] = useState(false);
  const [loadingDownloadWord, setLoadingDownloadWord] = useState(false);

  const handleTonghopCau = async () => {
    setLoadingTonghopCau(true);
    try {
      const msgExport = await runContentsExport();
      notifApi.success({
        message: msgExport,
        description: 'Noi dung da duoc luu lai.',
        placement: 'topRight',
        duration: 3,
        style: { backgroundColor: '#f6ffed', border: '1px solid #b7eb8f' },
      });
    } catch (error: any) {
      notifApi.error({
        message: 'Cap nhat that bai',
        description: error.message || 'Da xay ra loi, vui long thu lai.',
        placement: 'topRight',
        duration: 4,
        style: { backgroundColor: '#fff2f0', border: '1px solid #ffccc7' },
      });
    } finally {
      setLoadingTonghopCau(false);
    }
  };

  const handleTonghopTu = async () => {
    setLoadingTonghopTu(true);
    try {
      const msg = await runWordGeneral();
      notifApi.success({
        message: msg,
        description: 'Du lieu tu da duoc tong hop.',
        placement: 'topRight',
        duration: 4,
        style: { backgroundColor: '#f6ffed', border: '1px solid #b7eb8f' },
      });
    } catch (error: any) {
      notifApi.error({
        message: 'Tong hop that bai',
        description: error.message || 'Da xay ra loi, vui long thu lai.',
        placement: 'topRight',
        duration: 4,
        style: { backgroundColor: '#fff2f0', border: '1px solid #ffccc7' },
      });
    } finally {
      setLoadingTonghopTu(false);
    }
  };

  const handleDownloadWord = async () => {
    setLoadingDownloadWord(true);
    try {
      const slug = Array.isArray(volumeSlug) ? volumeSlug[0] : volumeSlug;
      await downloadSingleVolumeWord(slug || '');
      notifApi.success({
        message: 'Download thanh cong',
        description: 'File Word da duoc tai xuong.',
        placement: 'topRight',
        duration: 3,
        style: { backgroundColor: '#f6ffed', border: '1px solid #b7eb8f' },
      });
    } catch (error: any) {
      notifApi.error({
        message: 'Download that bai',
        description: error.message || 'Da xay ra loi, vui long thu lai.',
        placement: 'topRight',
        duration: 4,
        style: { backgroundColor: '#fff2f0', border: '1px solid #ffccc7' },
      });
    } finally {
      setLoadingDownloadWord(false);
    }
  };

  const adminMenuItems = [
    {
      key: 'tonghopcau',
      label: (
        <span>
          {loadingTonghopCau ? 'Đang tổng hợp...' : 'Tổng hợp Câu'}
        </span>
      ),
      onClick: handleTonghopCau,
      disabled: loadingTonghopCau || loadingTonghopTu || loadingDownloadWord,
    },
    {
      key: 'tonghoptu',
      label: (
        <span>
          {loadingTonghopTu ? 'Đang tổng hợp...' : 'Tổng hợp Từ'}
        </span>
      ),
      onClick: handleTonghopTu,
      disabled: loadingTonghopCau || loadingTonghopTu || loadingDownloadWord,
    },
    {
      key: 'download',
      label: (
        <span>
          {loadingDownloadWord ? 'Đang download...' : 'Download Word'}
        </span>
      ),
      onClick: handleDownloadWord,
      disabled: loadingTonghopCau || loadingTonghopTu || loadingDownloadWord,
      icon: <FileWordOutlined />,
    },
  ];

  const displayMenuItems = [
    {
      key: 'eng',
      label: (
        <span>
          {showEnglish ? 'Ẩn Tiếng Anh' : 'Hiện Tiếng Anh'}
        </span>
      ),
      onClick: onToggleEnglish,
    },
    {
      key: 'vi',
      label: (
        <span>
          {showVietnamese ? 'Ẩn Tiếng Việt' : 'Hiện Tiếng Việt'}
        </span>
      ),
      onClick: onToggleVietnamese,
    },
    {
      key: 'words',
      label: (
        <span>
          {highlightMissingWords ? 'Ẩn từ mới' : 'Hiện từ mới'}
        </span>
      ),
      onClick: onToggleMissingWords,
    },
  ];
  // Menu "Kiem tra": chia nhom, moi muc co so thu tu, bieu tuong va mo ta ngan
  const studyGroups = [
    {
      title: 'Ghi nhớ bài',
      tone: 'vocab',
      entries: [
        { title: 'Học từ & cụm từ', hint: 'Ghi nhớ từ mới trong bài', icon: <BulbOutlined />, onClick: onVocabulary },
        { title: 'Kể lại câu chuyện', hint: 'Nhớ các câu theo đúng thứ tự', icon: <BookOutlined />, onClick: onRecall },
      ],
    },
    {
      title: 'Luyện câu',
      tone: 'sentence',
      entries: [
        { title: 'Ghép câu', hint: 'Nối câu Anh với câu Việt', icon: <LinkOutlined />, onClick: onMatchSentences },
        { title: 'Sắp xếp câu', hint: 'Xếp các từ thành câu đúng', icon: <OrderedListOutlined />, onClick: onTest },
        { title: 'Điền từ còn thiếu', hint: 'Hoàn thành chỗ trống', icon: <FormOutlined />, onClick: onFillBlanks },
      ],
    },
    {
      title: 'Nghe, nói & dịch',
      tone: 'listen',
      entries: [
        { title: 'Shadowing', hint: 'Nghe rồi đọc theo, ghi âm giọng mình', icon: <AudioOutlined />, onClick: onShadowing },
        { title: 'Nghe viết toàn bộ câu', hint: 'Nghe audio rồi gõ lại', icon: <CustomerServiceOutlined />, onClick: onDictation },
        { title: 'Dịch thuật', hint: 'Dịch câu Việt sang tiếng Anh', icon: <TranslationOutlined />, onClick: onTranslation },
      ],
    },
    {
      title: 'Trắc nghiệm',
      tone: 'quiz',
      entries: [
        { title: 'Lựa chọn đáp án đúng', hint: 'Trả lời câu hỏi về bài', icon: <CheckSquareOutlined />, onClick: onMultipleChoice },
      ],
    },
  ];
  // So thu tu chay lien tuc qua cac nhom
  const studyOrder = studyGroups.flatMap((group) => group.entries.map((entry) => entry.title));
  const studyMenuItems = studyGroups.map((group) => ({
    type: 'group' as const,
    key: group.tone,
    label: group.title,
    children: group.entries.map((entry) => ({
      key: entry.title,
      className: `study-item is-${group.tone}`,
      onClick: entry.onClick,
      label: (
        <div className="study-row">
          <span className="study-icon">{entry.icon}</span>
          <span className="study-text">
            <strong>{studyOrder.indexOf(entry.title) + 1}. {entry.title}</strong>
            <small>{entry.hint}</small>
          </span>
        </div>
      ),
    })),
  }));

  return (
    <>
      {notifContextHolder}
      <div className="lesson-toolbar">
      {/* Chuyen doi che do hoc: chi hien khi tap co video */}
      {hasVideo && (
        <Segmented
          value={viewMode}
          onChange={(val) => onViewModeChange(val as ViewMode)}
          options={[
            { label: '🎬 Video', value: 'video' },
            { label: '🎧 Audio', value: 'audio' },
          ]}
        />
      )}

      <div className="lesson-toolbar-actions">
        {/* Group 1: Hiển thị - Dropdown */}
        <Dropdown
          menu={{
            items: displayMenuItems.map(item => ({
              key: item.key,
              label: item.label,
              onClick: item.onClick,
            })),
          }}
          trigger={['click']}
        >
          <Button icon={<EyeOutlined />}>
            Hiển thị
          </Button>
        </Dropdown>

        {/* Group 2: Học tập */}
        <Dropdown
          menu={{ items: studyMenuItems }}
          trigger={['click']}
          placement="bottom"
          overlayClassName={`study-menu ${lessonFont.className}`}
        >
          <Button type="primary" icon={<CheckOutlined />}>
            Kiểm tra
          </Button>
        </Dropdown>

        <Button
          icon={<PlusOutlined />}
          onClick={onInsertWord}
          style={{ color: '#6f4528', borderColor: '#d9ccbb', background: '#efe9e1' }}
        >
          Thêm từ mới
        </Button>

        {/* Group 3: Admin functions - Dropdown */}
        <Dropdown
          menu={{
            items: adminMenuItems.map(item => ({
              key: item.key,
              label: item.label,
              onClick: item.onClick,
              icon: item.icon,
              disabled: item.disabled,
            })),
          }}
          trigger={['click']}
        >
          <Button icon={<DownOutlined />}>
            Tác vụ khác
          </Button>
        </Dropdown>
      </div>
    </div>
    </>
  );
};

export default ContentToolbar;
