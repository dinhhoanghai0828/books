'use client';

import { ContentType } from '@/interfaces/content';
import { Volume } from '@/interfaces/volume';
import { getContents, getVolumeDetail, runContentsExport, runVolumesExport, updateContent, updateVolume } from '@/utils/apiService';
import { checkTimings, formatTime, loadVoiceLevels, parseTime, TimingResult } from '@/utils/audioTimingCheck';
import { getMediaPath } from '@/utils/mediaPathHelper';
import { PauseOutlined, CaretRightOutlined } from '@ant-design/icons';
import { Alert, Button, Checkbox, Empty, Input, Modal, Radio, Space, Spin, Tag } from 'antd';
import type { NotificationInstance } from 'antd/es/notification/interface';
import { useEffect, useRef, useState } from 'react';

interface ReviewVolumeModalProps {
  open: boolean;
  volumes: Volume[];
  onClose: () => void;
  onUpdated?: () => void;
  notifApi: NotificationInstance;
}

interface Review {
  volume: Volume;
  original: ContentType[];
  rows: ContentType[];       // ban dang sua tren man hinh
  levels: number[];
  duration: number;
}

const isChanged = (a: ContentType, b: ContentType) =>
  (['eng', 'vi', 'startTime', 'endTime'] as const).some((key) => (a[key] ?? '') !== (b[key] ?? ''));

// Thanh phat audio kem thoi gian dang chay, cung dinh dang voi startTime/endTime.
// Tach rieng de thoi gian nhay lien tuc khong lam ve lai ca danh sach cau.
const AudioClock = ({ src, audioRef, onPause }: {
  src: string;
  audioRef: React.MutableRefObject<HTMLAudioElement | null>;
  onPause: () => void;
}) => {
  const [time, setTime] = useState(0);

  useEffect(() => {
    let frame = 0;
    const tick = () => {
      setTime(audioRef.current?.currentTime ?? 0);
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [audioRef]);

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
      <audio ref={audioRef} src={src} controls preload="auto" style={{ flex: 1 }}
        onPause={(e) => { if (e.currentTarget.paused) onPause(); }} />
      <span style={{ fontSize: 20, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{formatTime(time)}</span>
    </div>
  );
};

// Chon 1 tap chua duyet -> doc file audio trong public/media -> kiem tra startTime/endTime tung cau
const ReviewVolumeModal = ({ open, volumes, onClose, onUpdated, notifApi }: ReviewVolumeModalProps) => {
  const pending = volumes.filter((v) => v.isReviewCompleted !== 1);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [onlyIssues, setOnlyIssues] = useState(false);
  const [playing, setPlaying] = useState<string | null>(null);
  const [modalApi, modalContextHolder] = Modal.useModal();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const replayRef = useRef<number | null>(null);   // lich phat lai sau khi sua thoi gian

  // Audio da dung: bo moc dung doan va bieu tuong dang phat
  const clearPlaying = () => {
    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    timerRef.current = null;
    setPlaying(null);
  };

  const stopAudio = () => {
    audioRef.current?.pause();
    if (replayRef.current !== null) window.clearTimeout(replayRef.current);
    replayRef.current = null;
    clearPlaying();
  };

  useEffect(() => stopAudio, []);

  const reset = () => {
    stopAudio();
    setReview(null);
    setSelectedSlug(null);
    setOnlyIssues(false);
  };

  const handleClose = () => {
    if (saving) return;
    reset();
    onClose();
  };

  const notifyError = (message: string, error: any) =>
    notifApi.error({ message, description: error?.message || 'Đã xảy ra lỗi, vui lòng thử lại.', placement: 'topRight' });

  const handleCheck = async () => {
    const volume = pending.find((v) => v.slug === selectedSlug);
    if (!volume) return;
    try {
      setChecking(true);
      if (!volume.audio) throw new Error('Tập này chưa có file audio.');
      const [response, voice] = await Promise.all([
        getContents(volume.slug),
        loadVoiceLevels(getMediaPath(volume.audio)),
      ]);
      const contents: ContentType[] = (response as any).data ?? [];
      if (contents.length === 0) throw new Error('Tập này chưa có câu nào.');
      setReview({ volume, original: contents, rows: contents, ...voice });
    } catch (error) {
      notifyError('Không kiểm tra được bài', error);
    } finally {
      setChecking(false);
    }
  };

  // Phat tu startTime den endTime cua cau; thoi gian chua hop le thi khong phat
  const playSegment = (row: ContentType) => {
    const audio = audioRef.current;
    stopAudio();
    const start = parseTime(row.startTime);
    const end = parseTime(row.endTime);
    if (!audio || isNaN(start) || isNaN(end) || end <= start) return;
    audio.currentTime = start;
    audio.play().catch((error) => {
      // AbortError: bi dung giua chung de phat doan khac, khong phai loi
      if (error.name !== 'AbortError') notifyError('Không phát được audio', error);
    });
    setPlaying(row.id);
    // timeupdate qua thua (~250ms) nen dung interval de dung dung moc
    timerRef.current = window.setInterval(() => {
      if (audio.currentTime >= end || audio.ended) stopAudio();
    }, 20);
  };

  const playRow = (row: ContentType) => (playing === row.id ? stopAudio() : playSegment(row));

  const editRow = (id: string, patch: Partial<ContentType>) =>
    setReview((current) => current && {
      ...current,
      rows: current.rows.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    });

  // Sua thoi gian xong thi tu phat lai cau do. Cho nguoi dung go xong roi moi phat
  const changeTime = (row: ContentType, patch: Partial<ContentType>, delay = 800) => {
    editRow(row.id, patch);
    stopAudio();
    replayRef.current = window.setTimeout(() => playSegment({ ...row, ...patch }), delay);
  };

  const results: TimingResult[] = review ? checkTimings(review.rows, review.levels, review.duration) : [];
  const issueCount = results.filter((r) => r.issues.length > 0).length;
  const changedRows = review ? review.rows.filter((r, i) => isChanged(r, review.original[i])) : [];

  const suggestion = (row: ContentType, result: TimingResult) => {
    const startTime = isNaN(result.suggestStart) ? row.startTime : formatTime(result.suggestStart);
    const endTime = isNaN(result.suggestEnd) ? row.endTime : formatTime(result.suggestEnd);
    return startTime === row.startTime && endTime === row.endTime ? null : { startTime, endTime };
  };

  const applyAll = () =>
    setReview((current) => current && {
      ...current,
      rows: current.rows.map((r, i) => ({ ...r, ...suggestion(r, results[i]) })),
    });

  // Luu cac cau da sua; approve = true thi danh dau tap la da duyet
  const save = async (approve: boolean) => {
    if (!review) return false;
    if (review.rows.some((r) => isNaN(parseTime(r.startTime)) || isNaN(parseTime(r.endTime)))) {
      notifApi.warning({ message: 'Thời gian phải đúng dạng 00:00:00.000', placement: 'topRight' });
      return false;
    }
    if (changedRows.some((r) => !r.eng?.trim())) {
      notifApi.warning({ message: 'Câu tiếng Anh không được để trống', placement: 'topRight' });
      return false;
    }
    try {
      setSaving(true);
      stopAudio();
      for (const row of changedRows) {
        await updateContent(row.id, row.eng, row.vi, row.startTime, row.endTime);
      }
      if (changedRows.length > 0) {
        // API tra ve 200 ca khi luu that bai nen doc lai de xac nhan
        const saved: ContentType[] = (await getContents(review.volume.slug) as any).data ?? [];
        const failed = changedRows.filter((row) => {
          const found = saved.find((s) => s.id === row.id);
          return !found || isChanged(found, row);
        });
        if (failed.length > 0) throw new Error(`${failed.length} câu chưa được lưu vào database.`);
        setReview({ ...review, original: review.rows });
      }
      if (approve) {
        const v = review.volume;
        await updateVolume(v.id, v.eng, v.vi, v.startTime, v.endTime, v.isLanguageApproved, 1);
        const after = await getVolumeDetail(v.slug);
        if (after.isReviewCompleted !== 1) throw new Error('Chưa đánh dấu được tập là đã duyệt.');
      }
      notifApi.success({
        message: approve ? 'Đã duyệt bài' : 'Đã lưu nội dung',
        description: `Tập ${review.volume.number}: ${review.volume.eng} — đã sửa ${changedRows.length} câu.`,
        placement: 'topRight',
      });
      onUpdated?.();
      if (approve) {
        // Ghi VOLUMES ra file SQL (nhu nut "Cap nhat Volume"). Tap da duyet roi nen loi o day chi bao, khong chan
        try {
          const message = await runVolumesExport();
          notifApi.success({ message: 'Xuất SQL thành công', description: message, placement: 'topRight' });
        } catch (error) {
          notifyError('Đã duyệt bài nhưng xuất SQL Volume thất bại', error);
        }
        reset();
        onClose();
      }
      return true;
    } catch (error) {
      notifyError('Lưu thất bại', error);
      return false;
    } finally {
      setSaving(false);
    }
  };

  // Luu cac cau da sua roi ghi CONTENTS ra cac file APP_*.sql (nhu nut "Tong hop Cau")
  const saveAndExportSql = async () => {
    try {
      setExporting(true);
      // Luu that bai thi dung lai, khong ghi file SQL bang du lieu cu
      if (changedRows.length > 0 && !(await save(false))) return;
      const message = await runContentsExport();
      notifApi.success({ message, description: 'Nội dung đã được ghi ra file SQL.', placement: 'topRight' });
    } catch (error) {
      notifyError('Tổng hợp SQL thất bại', error);
    } finally {
      setExporting(false);
    }
  };

  const confirmApprove = () => {
    if (issueCount === 0) return save(true);
    modalApi.confirm({
      title: `Còn ${issueCount} câu bị cảnh báo`,
      content: 'Bạn đã nghe lại các câu này và vẫn muốn đánh dấu tập là đã duyệt?',
      okText: 'Vẫn duyệt',
      cancelText: 'Xem lại',
      onOk: () => save(true),
    });
  };

  const footer = review ? (
    <Space wrap>
      <Button onClick={reset} disabled={saving}>Chọn tập khác</Button>
      <Button onClick={saveAndExportSql} loading={exporting} disabled={saving}>
        Tổng hợp SQL ({changedRows.length} câu)
      </Button>
      <Button type="primary" onClick={confirmApprove} loading={saving} disabled={exporting}>Xác nhận đã duyệt</Button>
    </Space>
  ) : (
    <Space>
      <Button onClick={handleClose}>Hủy</Button>
      <Button type="primary" onClick={handleCheck} loading={checking} disabled={!selectedSlug}>
        Duyệt bài
      </Button>
    </Space>
  );

  return (
    <Modal
      title={review ? `Duyệt Tập ${review.volume.number}: ${review.volume.eng}` : 'Chọn tập chưa duyệt'}
      open={open}
      onCancel={handleClose}
      footer={footer}
      width={review ? 'min(1200px, 96vw)' : 600}
      style={review ? { top: 16 } : undefined}
      maskClosable={false}
    >
      {modalContextHolder}
      {!review ? (
        <Spin spinning={checking} tip="Đang đọc audio và kiểm tra...">
          <div style={{ maxHeight: 400, overflowY: 'auto', padding: '8px 0' }}>
            {pending.length === 0 && <Empty description="Không còn tập nào chưa duyệt" />}
            <Radio.Group
              value={selectedSlug}
              onChange={(e) => setSelectedSlug(e.target.value)}
              style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
            >
              {pending.map((volume) => (
                <Radio
                  key={volume.slug}
                  value={volume.slug}
                  style={{
                    padding: '12px 16px',
                    border: selectedSlug === volume.slug ? '2px solid #52c41a' : '1px solid #d9d9d9',
                    borderRadius: 8,
                  }}
                >
                  <b>Tập {volume.number}: {volume.eng}</b>
                  <div style={{ fontSize: 13, color: '#666' }}>{volume.vi}</div>
                </Radio>
              ))}
            </Radio.Group>
          </div>
        </Spin>
      ) : (
        <>
          <Alert
            type={issueCount ? 'warning' : 'success'}
            showIcon
            message={`${review.rows.length} câu, ${issueCount} câu cần xem lại`}
            description="Kiểm tra dựa trên độ to / nhỏ của audio, không nhận dạng lời đọc. Hãy bấm nghe trước khi áp dụng gợi ý hoặc xác nhận."
            style={{ marginBottom: 12 }}
          />
          <AudioClock src={getMediaPath(review.volume.audio!)} audioRef={audioRef} onPause={clearPlaying} />
          <Space style={{ marginBottom: 8 }} wrap>
            <Checkbox checked={onlyIssues} onChange={(e) => setOnlyIssues(e.target.checked)}>
              Chỉ hiện câu cần xem lại
            </Checkbox>
            <Button size="small" onClick={applyAll} disabled={saving || !review.rows.some((r, i) => suggestion(r, results[i]))}>
              Áp dụng tất cả gợi ý
            </Button>
          </Space>
          <div style={{ maxHeight: '60vh', overflowY: 'auto' }}>
            {review.rows.map((row, i) => {
              const result = results[i];
              if (onlyIssues && result.issues.length === 0 && !isChanged(row, review.original[i])) return null;
              const suggested = suggestion(row, result);
              return (
                <div
                  key={row.id}
                  style={{
                    padding: '12px 16px',
                    marginBottom: 12,
                    borderRadius: 8,
                    border: result.issues.length ? '1px solid #faad14' : '1px solid #d9d9d9',
                  }}
                >
                  <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                    <b style={{ fontSize: 18, lineHeight: '36px', minWidth: 32 }}>{i + 1}.</b>
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <Input.TextArea autoSize value={row.eng ?? ''} placeholder="Tiếng Anh" disabled={saving}
                        style={{ fontSize: 18, fontWeight: 500 }}
                        onChange={(e) => editRow(row.id, { eng: e.target.value })} />
                      <Input.TextArea autoSize value={row.vi ?? ''} placeholder="Tiếng Việt" disabled={saving}
                        style={{ fontSize: 16, color: '#1d39c4' }}
                        onChange={(e) => editRow(row.id, { vi: e.target.value })} />
                    </div>
                  </div>
                  <Space wrap>
                    <Button
                      shape="circle"
                      icon={playing === row.id ? <PauseOutlined /> : <CaretRightOutlined />}
                      onClick={() => playRow(row)}
                      title="Nghe đoạn này"
                    />
                    <Input style={{ width: 140, fontSize: 16 }} value={row.startTime ?? ''}
                      onChange={(e) => changeTime(row, { startTime: e.target.value })}
                      onPressEnter={() => playSegment(row)} />
                    <Input style={{ width: 140, fontSize: 16 }} value={row.endTime ?? ''}
                      onChange={(e) => changeTime(row, { endTime: e.target.value })}
                      onPressEnter={() => playSegment(row)} />
                    {result.issues.length === 0 && <Tag color="success">Ổn</Tag>}
                    {result.issues.map((issue) => <Tag color="warning" key={issue}>{issue}</Tag>)}
                  </Space>
                  {suggested && (
                    <div style={{ marginTop: 4 }}>
                      <Button type="link" size="small" style={{ padding: 0 }} onClick={() => changeTime(row, suggested, 0)}>
                        Áp dụng gợi ý: {suggested.startTime} → {suggested.endTime}
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </Modal>
  );
};

export default ReviewVolumeModal;
