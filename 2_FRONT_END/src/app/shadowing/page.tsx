'use client';
import { parseTimeToSeconds } from '@/components/content/contentHelpers';
import { ContentType } from '@/interfaces/content';
import { getVolumeDetail } from '@/utils/apiService';
import { lessonFont } from '@/utils/fonts';
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  AudioOutlined,
  BorderOutlined,
  CustomerServiceOutlined,
  SoundOutlined,
} from '@ant-design/icons';
import { Button, Empty, message, Progress, Segmented, Spin, Switch } from 'antd';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import '../../styles/global.css';
import '../../styles/vocabulary.css';

// ============================================================
// SHADOWING: nghe cau mau, doc theo, roi nghe lai giong minh
// Ban ghi am chi nam trong trinh duyet, khong gui di dau
// ============================================================

const TAIL_MS = 1500; // ghi them sau khi cau mau ket thuc (che do doc cung luc)
const MAX_RECORD_MS = 30000;

type Status = 'idle' | 'sample' | 'recording' | 'mine';

const ShadowingPage = () => {
  const router = useRouter();
  const volumeSlug = useSearchParams()?.get('volumeSlug') || '';

  const [title, setTitle] = useState('');
  const [contents, setContents] = useState<ContentType[]>([]);
  const [loading, setLoading] = useState(true);
  const [index, setIndex] = useState(0);
  const [status, setStatus] = useState<Status>('idle');
  const [rate, setRate] = useState(0.75);
  const [together, setTogether] = useState(false);
  const [showText, setShowText] = useState(true);
  const [recordings, setRecordings] = useState<Record<number, string>>({});

  const audioSrc = useRef('');
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const runRef = useRef(0); // tang moi khi dung, de bo qua ket qua cua thao tac cu
  const urlsRef = useRef<string[]>([]);

  const sentence = contents[index];

  // Dung moi am thanh va ghi am dang chay
  const stopAll = () => {
    runRef.current++;
    clearTimeout(timerRef.current);
    audioRef.current?.pause();
    window.speechSynthesis?.cancel();
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
    setStatus('idle');
  };

  useEffect(() => {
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
        setIndex(0);
        setRecordings({});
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
  }, [volumeSlug]);

  // Roi trang: dung am thanh, tat micro va giai phong ban ghi
  useEffect(
    () => () => {
      stopAll();
      urlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    },
    []
  );

  // Phat 1 file (hoac 1 doan) roi goi onEnd dung 1 lan
  const playAudio = (src: string, speed: number, start: number, end: number, onEnd: () => void) => {
    const run = runRef.current;
    const audio = new Audio(src);
    let done = false;
    const finish = () => {
      if (done || run !== runRef.current) return;
      done = true;
      audio.pause();
      onEnd();
    };
    audio.playbackRate = speed;
    audio.currentTime = start;
    audio.addEventListener('timeupdate', () => {
      if (end && audio.currentTime >= end) finish();
    });
    audio.addEventListener('ended', finish);
    audioRef.current = audio;
    audio.play().catch((error) => {
      if (error.name === 'AbortError') return;
      message.error('Không thể phát âm thanh.');
      finish();
    });
  };

  // Cau mau: doan audio cua bai; khong co audio thi doc bang giong may
  const playSample = (onEnd: () => void) => {
    const end = parseTimeToSeconds(sentence.endTime);
    if (audioSrc.current && end) {
      playAudio(audioSrc.current, rate, parseTimeToSeconds(sentence.startTime), end, onEnd);
      return;
    }
    if (!('speechSynthesis' in window)) {
      onEnd();
      return;
    }
    const run = runRef.current;
    const utterance = new SpeechSynthesisUtterance(sentence.eng);
    utterance.lang = 'en-US';
    utterance.rate = rate;
    utterance.onend = () => {
      if (run === runRef.current) onEnd();
    };
    window.speechSynthesis.speak(utterance);
  };

  const listen = () => {
    stopAll();
    setStatus('sample');
    playSample(() => setStatus('idle'));
  };

  const listenMine = () => {
    stopAll();
    setStatus('mine');
    playAudio(recordings[index], 1, 0, 0, () => setStatus('idle'));
  };

  const finishRecording = () => {
    clearTimeout(timerRef.current);
    audioRef.current?.pause();
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
  };

  const record = async () => {
    stopAll();
    // Trinh duyet chi cho dung micro tren https hoac localhost
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      message.error('Trình duyệt không cho dùng micro. Hãy mở trang bằng https hoặc localhost.');
      return;
    }
    const run = runRef.current;
    const at = index;
    setStatus('recording');
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      if (run === runRef.current) {
        setStatus('idle');
        message.error('Chưa dùng được micro. Hãy cho phép trang web sử dụng micro.');
      }
      return;
    }
    const release = () => stream.getTracks().forEach((track) => track.stop());
    // Da chuyen cau hoac roi trang trong luc cho cap quyen
    if (run !== runRef.current) {
      release();
      return;
    }

    const recorder = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => chunks.push(e.data);
    recorder.onstop = () => {
      release();
      const url = URL.createObjectURL(new Blob(chunks, { type: recorder.mimeType }));
      urlsRef.current.push(url);
      setRecordings((list) => ({ ...list, [at]: url }));
      // Bam dung binh thuong (khong phai chuyen cau) thi trang thai ve nghi
      if (run === runRef.current) setStatus('idle');
    };
    recorderRef.current = recorder;
    recorder.start();
    timerRef.current = setTimeout(finishRecording, MAX_RECORD_MS);
    if (together) {
      playSample(() => {
        clearTimeout(timerRef.current);
        timerRef.current = setTimeout(finishRecording, TAIL_MS);
      });
    }
  };

  const goTo = (next: number) => {
    stopAll();
    setIndex(next);
  };

  const recordedCount = Object.keys(recordings).length;

  return (
    <main className={`vc-page ${lessonFont.className}`}>
      <div className="vc-inner">
        <div className="vc-heading">
          <Button shape="circle" icon={<ArrowLeftOutlined />} aria-label="Quay lại" onClick={() => router.back()} />
          <div>
            <h1>Shadowing – Nghe và đọc theo</h1>
            {title && <p>{title}</p>}
          </div>
        </div>

        {loading ? (
          <div className="vc-loading">
            <Spin size="large" />
          </div>
        ) : !sentence ? (
          <Empty description="Hãy mở một bài học rồi chọn Kiểm tra → Shadowing" />
        ) : (
          <>
            <div className="vc-filters">
              <Segmented<number>
                value={rate}
                onChange={(value) => {
                  stopAll();
                  setRate(value);
                }}
                options={[
                  { label: '🐢 Chậm', value: 0.75 },
                  { label: 'Bình thường', value: 1 },
                ]}
              />
              <label>
                <Switch size="small" checked={together} onChange={setTogether} /> Đọc cùng lúc với mẫu (nên đeo tai
                nghe)
              </label>
              <label>
                <Switch size="small" checked={showText} onChange={setShowText} /> Hiện chữ
              </label>
            </div>

            <div className="vc-card sd-card">
              <div className="vc-top">
                <span className="vc-step">
                  Câu {index + 1}/{contents.length}
                </span>
                <span className="vc-step">Đã đọc {recordedCount} câu</span>
              </div>
              <Progress percent={Math.round((recordedCount / contents.length) * 100)} showInfo={false} />

              <div className="sd-text">
                {showText ? (
                  <>
                    <p>{sentence.eng}</p>
                    <small>{sentence.vi}</small>
                  </>
                ) : (
                  <p>🎧 Con nghe thật kỹ nhé</p>
                )}
              </div>

              <div className="sd-actions" aria-live="polite">
                <Button
                  size="large"
                  icon={<SoundOutlined />}
                  type={status === 'sample' ? 'primary' : 'default'}
                  onClick={status === 'sample' ? stopAll : listen}
                >
                  {status === 'sample' ? 'Đang phát…' : '1. Nghe mẫu'}
                </Button>
                <Button
                  size="large"
                  type="primary"
                  danger={status === 'recording'}
                  icon={status === 'recording' ? <BorderOutlined /> : <AudioOutlined />}
                  onClick={status === 'recording' ? finishRecording : record}
                >
                  {status === 'recording' ? 'Đang ghi… bấm để dừng' : '2. Con đọc theo'}
                </Button>
                <Button
                  size="large"
                  icon={<CustomerServiceOutlined />}
                  type={status === 'mine' ? 'primary' : 'default'}
                  disabled={!recordings[index] || status === 'recording'}
                  onClick={status === 'mine' ? stopAll : listenMine}
                >
                  3. Nghe giọng con
                </Button>
              </div>

              <div className="vc-actions">
                <Button icon={<ArrowLeftOutlined />} disabled={index === 0} onClick={() => goTo(index - 1)}>
                  Câu trước
                </Button>
                <Button
                  type="primary"
                  icon={<ArrowRightOutlined />}
                  iconPosition="end"
                  disabled={index === contents.length - 1}
                  onClick={() => goTo(index + 1)}
                >
                  Câu sau
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </main>
  );
};

// Boc trong Suspense de dung useSearchParams an toan voi Next.js App Router
const ShadowingPageWrapper = () => (
  <Suspense fallback={<Spin size="large" />}>
    <ShadowingPage />
  </Suspense>
);

export default ShadowingPageWrapper;
