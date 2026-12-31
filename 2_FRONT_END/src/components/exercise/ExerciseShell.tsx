'use client';
import { lessonFont } from '@/utils/fonts';
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  PauseOutlined,
  PlayCircleOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import { Button, Empty, Modal, Progress, Spin } from 'antd';
import { useRouter } from 'next/navigation';
import { ReactNode, useEffect, useState } from 'react';
import '../../styles/global.css';
import '../../styles/match.css';
import '../../styles/sort.css';
import '../../styles/exercise.css';

// ============================================================
// KHUNG CHUNG CUA CAC BAI LUYEN: thanh cong cu, danh sach cau, ket qua
// ============================================================

interface ShellProps {
  title: string;
  hint: string;
  loading: boolean;
  total: number;
  done: number; // so cau da lam
  isChecked: boolean;
  score: number;
  onCheck: () => void;
  onReload: () => void;
  children: ReactNode;
}

export const ExerciseShell = (props: ShellProps) => {
  const { title, hint, loading, total, done, isChecked, score, onCheck, onReload, children } = props;
  const router = useRouter();
  const [showResult, setShowResult] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const allCorrect = score === total;

  // Cham xong thi hien bang diem
  useEffect(() => setShowResult(isChecked), [isChecked]);

  return (
    <main className={`match-page sort-page ex-page ${lessonFont.className}`}>
      <div className="match-toolbar">
        <div className="match-inner">
          <div className="match-heading">
            <Button shape="circle" icon={<ArrowLeftOutlined />} aria-label="Quay lại" onClick={() => router.back()} />
            <h1>{title}</h1>
            {total > 0 && (
              <span className="match-count">
                Đã làm {done}/{total}
              </span>
            )}
            {isChecked && (
              <span className={`match-score ${allCorrect ? 'is-correct' : 'is-wrong'}`}>
                Đúng {score}/{total}
              </span>
            )}
            <div className="match-actions">
              <Button
                type="primary"
                icon={<CheckCircleOutlined />}
                onClick={() => setConfirming(true)}
                disabled={isChecked || total === 0}
              >
                Kiểm tra kết quả
              </Button>
              <Button icon={<ReloadOutlined />} onClick={onReload}>
                Làm lại
              </Button>
            </div>
          </div>
          <Progress percent={total ? (done / total) * 100 : 0} showInfo={false} size="small" />
        </div>
      </div>

      <div className="match-inner">
        {loading ? (
          <div className="match-loading">
            <Spin size="large" />
          </div>
        ) : total === 0 ? (
          <Empty className="match-empty" description="Không có bài kiểm tra" />
        ) : (
          <>
            <p className="match-hint">{hint}</p>
            <div className="sort-list">{children}</div>
          </>
        )}
      </div>

      <Modal
        title="Xác nhận"
        open={confirming}
        onOk={() => {
          setConfirming(false);
          onCheck();
        }}
        onCancel={() => setConfirming(false)}
        okText="Kiểm tra"
        cancelText="Hủy"
        centered
      >
        <p>Bạn có chắc chắn muốn kiểm tra kết quả?</p>
      </Modal>

      <Modal
        title="Kết quả"
        open={showResult}
        onOk={() => {
          setShowResult(false);
          onReload();
        }}
        onCancel={() => setShowResult(false)}
        okText="Làm lại"
        cancelText="Xem bài làm"
        width={420}
        centered
      >
        <div className={`match-result ${allCorrect ? 'is-correct' : 'is-wrong'}`}>
          {allCorrect ? <CheckCircleOutlined /> : <CloseCircleOutlined />}
          <strong>
            {score} / {total}
          </strong>
          <span>câu đúng</span>
        </div>
      </Modal>
    </main>
  );
};

interface CardProps {
  number: number;
  heading: ReactNode;
  result?: boolean; // undefined: chua cham
  playing: boolean;
  onPlay: () => void;
  answer: string; // hien khi lam sai
  book?: string;
  children: ReactNode;
}

export const ExerciseCard = ({ number, heading, result, playing, onPlay, answer, book, children }: CardProps) => (
  <article className={`sort-card ${result === true ? 'is-correct' : result === false ? 'is-wrong' : ''}`}>
    <div className="sort-head">
      <span className="sort-number">{number}</span>
      <div className="sort-vi">{heading}</div>
      <Button
        shape="circle"
        aria-label="Nghe câu này"
        icon={playing ? <PauseOutlined /> : <PlayCircleOutlined />}
        onClick={onPlay}
      />
    </div>
    {children}
    {result === false && <p className="sort-correct">Đáp án đúng: {answer}</p>}
    {book && <div className="sort-book">{book}</div>}
  </article>
);

// So sanh cau tra loi: khong tinh hoa thuong, dau cau va khoang trang thua
export const sameAnswer = (a: string, b: string) => {
  const clean = (text: string) =>
    text
      .toLowerCase()
      .replace(/[’‘]/g, "'")
      .replace(/[^\p{L}\p{N}' ]+/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  return clean(a) === clean(b);
};
