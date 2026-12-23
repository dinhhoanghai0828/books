'use client';

import { ContentType } from '@/interfaces/content';
import { Volume } from '@/interfaces/volume';
import { getContents, getVolumeDetail, runContentsExport, runVolumesExport, updateContent, updateVolume } from '@/utils/apiService';
import { checkTimings, formatTime, loadVoiceLevels, parseTime, TimingResult } from '@/utils/audioTimingCheck';
import { getMediaPath } from '@/utils/mediaPathHelper';
import { AuditOutlined, CaretRightOutlined, CheckCircleOutlined, DatabaseOutlined, PauseOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { Alert, Button, Checkbox, Empty, Grid, Input, Modal, Radio, Spin, Tag } from 'antd';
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
    <div style={{ display: 'flex', alignItems: 'center', gap: '2px 12px', marginBottom: 8, flexWrap: 'wrap' }}>
      <audio ref={audioRef} src={src} controls preload="auto" style={{ flex: '1 1 280px', minWidth: 0 }}
        onPause={(e) => { if (e.currentTarget.paused) onPause(); }} />
      <span style={{ fontSize: 20, fontWeight: 600, fontVariantNumeric: 'tabular-nums', marginLeft: 'auto' }}>{formatTime(time)}</span>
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

  const mobile = !Grid.useBreakpoint().md;
  const buttonStyle = mobile ? { flex: '1 1 40%' } : undefined;
  const approvedCount = volumes.length - pending.length;

  const footer = review ? (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'flex-end' }}>
      <Button size="large" style={buttonStyle} onClick={reset} disabled={saving}>Chọn tập khác</Button>
      <Button size="large" style={buttonStyle} icon={<DatabaseOutlined />} onClick={saveAndExportSql} loading={exporting} disabled={saving}>
        {mobile ? 'SQL' : 'Tổng hợp SQL'} ({changedRows.length} câu)
      </Button>
      <Button size="large" type="primary" icon={<CheckCircleOutlined />} style={mobile ? { flex: '1 1 100%' } : undefined}
        onClick={confirmApprove} loading={saving} disabled={exporting}>
        Xác nhận đã duyệt
      </Button>
    </div>
  ) : (
    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
      <Button size="large" style={buttonStyle} onClick={handleClose}>Hủy</Button>
      <Button size="large" type="primary" icon={<AuditOutlined />} style={buttonStyle} onClick={handleCheck} loading={checking} disabled={!selectedSlug}>
        Duyệt bài
      </Button>
    </div>
  );

  const timeInput = (row: ContentType, key: 'startTime' | 'endTime', label: string) => (
    <Input
      prefix={<span style={{ color: '#8c8c8c', display: 'inline-block', width: 34 }}>{label}</span>}
      size="large"
      style={{ width: mobile ? '100%' : 200, borderRadius: 10, fontVariantNumeric: 'tabular-nums' }}
      inputMode="decimal"
      value={row[key] ?? ''}
      onChange={(e) => changeTime(row, { [key]: e.target.value })}
      onPressEnter={() => playSegment(row)}
    />
  );

  return (
    <Modal
      title={
        <div style={{ paddingRight: 32 }}>
          <div style={{ fontSize: mobile ? 17 : 21, fontWeight: 700, color: '#1f1f1f' }}>
            <AuditOutlined style={{ color: '#fa8c16', marginRight: 10 }} />
            {review ? `Duyệt Tập ${review.volume.number}: ${review.volume.eng}` : 'Chọn tập chưa duyệt'}
          </div>
          <div style={{ fontSize: 13, fontWeight: 400, color: '#8c8c8c', marginTop: 2 }}>
            {review ? review.volume.vi : `Còn ${pending.length} tập chờ duyệt, ${approvedCount} tập đã duyệt`}
          </div>
        </div>
      }
      open={open}
      onCancel={handleClose}
      footer={footer}
      width={mobile ? '100vw' : 'min(1400px, 96vw)'}
      style={mobile ? { top: 0, margin: 0, padding: 0, maxWidth: '100vw' } : { top: '3vh', paddingBottom: 0 }}
      styles={{
        content: {
          display: 'flex',
          flexDirection: 'column',
          height: mobile ? '100dvh' : '94vh',
          padding: 0,
          overflow: 'hidden',
          borderRadius: mobile ? 0 : 16,
        },
        header: { margin: 0, padding: mobile ? '12px 16px' : '16px 24px', borderBottom: '1px solid #f0f0f0' },
        body: { flex: 1, minHeight: 0, overflowY: 'auto', padding: mobile ? '0 10px 10px' : '0 24px 16px', background: '#f5f7fa' },
        footer: { margin: 0, padding: mobile ? '10px 12px' : '12px 24px', borderTop: '1px solid #f0f0f0' },
      }}
      maskClosable={false}
      zIndex={10002}   // header cua trang dung z-index 10000
    >
      {modalContextHolder}
      {!review ? (
        <Spin spinning={checking} tip="Đang đọc audio và kiểm tra...">
          <div style={{ paddingTop: 16 }}>
            {pending.length === 0 && <Empty description="Không còn tập nào chưa duyệt" />}
            <Radio.Group
              value={selectedSlug}
              onChange={(e) => setSelectedSlug(e.target.value)}
              style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(300px, 100%), 1fr))', gap: 12, width: '100%' }}
            >
              {pending.map((volume) => (
                <Radio
                  key={volume.slug}
                  value={volume.slug}
                  style={{
                    margin: 0,
                    padding: '16px 18px',
                    alignItems: 'center',
                    background: selectedSlug === volume.slug ? '#f5f1ec' : '#fff',
                    border: `2px solid ${selectedSlug === volume.slug ? '#fa8c16' : '#f0f0f0'}`,
                    borderRadius: 12,
                    boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
                  }}
                >
                  <div style={{ fontSize: 16, fontWeight: 600 }}>Tập {volume.number}: {volume.eng}</div>
                  <div style={{ fontSize: 14, color: '#8c8c8c' }}>{volume.vi}</div>
                </Radio>
              ))}
            </Radio.Group>
          </div>
        </Spin>
      ) : (
        <>
          {/* Thanh phat audio dinh o dau khi cuon danh sach cau */}
          <div style={{
            position: 'sticky',
            top: 0,
            zIndex: 2,
            margin: mobile ? '0 -10px 12px' : '0 -24px 16px',
            padding: mobile ? '10px 10px 8px' : '14px 24px 10px',
            background: '#fff',
            boxShadow: '0 4px 12px rgba(0,0,0,0.06)',
          }}>
            <AudioClock src={getMediaPath(review.volume.audio!)} audioRef={audioRef} onPause={clearPlaying} />
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px 12px' }}>
              <Tag style={{ margin: 0 }} color="blue">{review.rows.length} câu</Tag>
              <Tag style={{ margin: 0 }} color={issueCount ? 'warning' : 'success'}>{issueCount} cần xem lại</Tag>
              <Checkbox checked={onlyIssues} onChange={(e) => setOnlyIssues(e.target.checked)}>
                Chỉ hiện câu cần xem lại
              </Checkbox>
              <Button size="small" icon={<ThunderboltOutlined />} style={{ marginLeft: mobile ? 0 : 'auto' }}
                onClick={applyAll} disabled={saving || !review.rows.some((r, i) => suggestion(r, results[i]))}>
                Áp dụng tất cả gợi ý
              </Button>
            </div>
          </div>

          <Alert
            type="info"
            showIcon
            message="Kiểm tra dựa trên độ to / nhỏ của audio, không nhận dạng lời đọc. Hãy bấm nghe trước khi áp dụng gợi ý hoặc xác nhận."
            style={{ marginBottom: 12 }}
          />

          {review.rows.map((row, i) => {
            const result = results[i];
            if (onlyIssues && result.issues.length === 0 && !isChanged(row, review.original[i])) return null;
            const suggested = suggestion(row, result);
            const active = playing === row.id;
            const accent = active ? '#6f4528' : result.issues.length ? '#faad14' : '#52c41a';
            return (
              <div
                key={row.id}
                style={{
                  padding: mobile ? 10 : '14px 18px',
                  marginBottom: 12,
                  background: active ? '#f0f7ff' : '#fff',
                  borderRadius: 12,
                  borderLeft: `5px solid ${accent}`,
                  boxShadow: '0 1px 4px rgba(0,0,0,0.08)',
                }}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                  <b style={{ fontSize: 16, marginRight: 4 }}>Câu {i + 1}</b>
                  {result.issues.length === 0 && <Tag color="success">Ổn</Tag>}
                  {result.issues.map((issue) => <Tag color="warning" key={issue}>{issue}</Tag>)}
                  {isChanged(row, review.original[i]) && <Tag color="processing">Đã sửa, chưa lưu</Tag>}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 10 }}>
                  <Input.TextArea autoSize value={row.eng ?? ''} placeholder="Tiếng Anh" disabled={saving}
                    style={{ fontSize: mobile ? 17 : 20, fontWeight: 500, padding: '8px 14px', borderRadius: 10 }}
                    onChange={(e) => editRow(row.id, { eng: e.target.value })} />
                  <Input.TextArea autoSize value={row.vi ?? ''} placeholder="Tiếng Việt" disabled={saving}
                    style={{ fontSize: mobile ? 16 : 18, color: '#1d39c4', background: '#fafcff', padding: '8px 14px', borderRadius: 10 }}
                    onChange={(e) => editRow(row.id, { vi: e.target.value })} />
                </div>

                <div style={{ display: 'flex', flexDirection: mobile ? 'column' : 'row', flexWrap: 'wrap', alignItems: mobile ? 'stretch' : 'center', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Button
                      type={active ? 'primary' : 'default'}
                      shape="circle"
                      size="large"
                      style={{ flexShrink: 0 }}
                      icon={active ? <PauseOutlined /> : <CaretRightOutlined />}
                      onClick={() => playRow(row)}
                      title="Nghe đoạn này"
                    />
                    <div style={{ display: 'flex', flex: 1, flexDirection: mobile ? 'column' : 'row', gap: 8 }}>
                      {timeInput(row, 'startTime', 'Từ')}
                      {timeInput(row, 'endTime', 'Đến')}
                    </div>
                  </div>
                  {suggested && (
                    <Button type="dashed" icon={<ThunderboltOutlined />} onClick={() => changeTime(row, suggested, 0)}
                      style={{ height: 'auto', minHeight: 32, whiteSpace: 'normal', color: '#d46b08', borderColor: '#ffc069' }}>
                      Gợi ý: {suggested.startTime} → {suggested.endTime}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </>
      )}
    </Modal>
  );
};

export default ReviewVolumeModal;
