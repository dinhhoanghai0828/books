import { ArrowRightOutlined, CustomerServiceOutlined, SoundOutlined } from '@ant-design/icons';
import { Button, Progress as ProgressBar } from 'antd';
import { useEffect, useMemo, useState } from 'react';
import Meanings from './Meanings';
import { normalize, VocabItem } from './vocabData';

// ============================================================
// LUYEN TAP
// Danh cho tre nho nen chi bam chon, khong phai go.
// Moi tu di qua 4 buoc: lam quen -> chon nghia -> chon tu -> nghe roi chon.
// Tra loi sai thi buoc do quay lai sau vai the.
// ============================================================

type Step = 'meet' | 'en2vi' | 'vi2en' | 'listen';
const STEPS: Step[] = ['meet', 'en2vi', 'vi2en', 'listen'];

const STEP_TITLES: Record<Step, string> = {
  meet: 'Làm quen',
  en2vi: 'Chọn nghĩa tiếng Việt',
  vi2en: 'Chọn từ tiếng Anh',
  listen: 'Nghe rồi chọn từ',
};

interface Card {
  item: VocabItem;
  step: Step;
}

interface PracticeProps {
  items: VocabItem[];
  pool: VocabItem[]; // tat ca tu cua bai, dung lam dap an nhieu
  onSpeak: (text: string) => void;
  onPlaySentence: (item: VocabItem) => void;
  onLearned: (eng: string, hadMistake: boolean) => void;
  onExit: () => void;
  onNext?: () => void;
}

export const shuffle = <T,>(list: T[]): T[] => {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

// Thay tu can hoc trong cau bang cho trong
const blankOut = (sentence: string, eng: string) => {
  const escaped = eng.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/'/g, "['’]");
  return sentence.replace(new RegExp(`(?<![a-z])${escaped}(?![a-z])`, 'gi'), '_____');
};

const makeOptions = ({ item, step }: Card, pool: VocabItem[]): string[] => {
  if (step === 'meet') return [];
  const text = (v: VocabItem) => (step === 'en2vi' ? v.meanings[0] : v.eng);
  const answer = text(item);
  // Dap an nhieu khong duoc cung nghia voi dap an dung; uu tien cung loai (tu / cum tu)
  const others = shuffle(pool.filter((v) => v.eng !== item.eng && !v.meanings.some((m) => item.meanings.includes(m))));
  const samekind = (v: VocabItem) => v.eng.includes(' ') === item.eng.includes(' ');
  others.sort((a, b) => Number(samekind(b)) - Number(samekind(a)));
  const wrong = Array.from(new Set(others.map(text))).filter((t) => t !== answer).slice(0, 3);
  return shuffle([answer, ...wrong]);
};

const Practice = ({ items, pool, onSpeak, onPlaySentence, onLearned, onExit, onNext }: PracticeProps) => {
  const [queue, setQueue] = useState<Card[]>(() => items.map((item) => ({ item, step: 'meet' })));
  const [turn, setTurn] = useState(0);
  const [answer, setAnswer] = useState<string | null>(null); // null = chua tra loi
  const [mistakes, setMistakes] = useState<string[]>([]);
  const [doneSteps, setDoneSteps] = useState(0);

  const card = queue[0];
  // turn doi moi lan sang the, ke ca khi van la the cu
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const options = useMemo(() => (card ? makeOptions(card, pool) : []), [turn]);

  const expected = !card ? '' : card.step === 'en2vi' ? card.item.meanings[0] : card.item.eng;
  const answered = answer !== null;
  const correct = answered && normalize(answer) === normalize(expected);

  const next = () => {
    if (!card) return;
    const rest = queue.slice(1);
    if (card.step !== 'meet' && !correct) {
      // Sai: hoi lai sau 2 the
      rest.splice(Math.min(2, rest.length), 0, card);
    } else {
      setDoneSteps((n) => n + 1);
      const following = STEPS[STEPS.indexOf(card.step) + 1];
      if (following) rest.push({ item: card.item, step: following });
      else onLearned(card.item.eng, mistakes.includes(card.item.eng));
    }
    setQueue(rest);
    setTurn((n) => n + 1);
    setAnswer(null);
  };

  const submit = (value: string) => {
    if (!card || answered) return;
    setAnswer(value);
    if (normalize(value) !== normalize(expected)) {
      setMistakes((list) => (list.includes(card.item.eng) ? list : [...list, card.item.eng]));
    }
    onSpeak(card.item.eng);
  };

  // Tu doc o the lam quen va the nghe
  useEffect(() => {
    if (card?.step === 'meet' || card?.step === 'listen') onSpeak(card.item.eng);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn]);

  // Phim tat: 1-4 chon dap an, Enter sang the tiep
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!card || e.repeat) return;
      const target = e.target as HTMLElement;
      if (e.key === 'Enter' && (card.step === 'meet' || answered)) {
        // Nut dang duoc chon tu xu ly Enter, tranh nhay 2 the
        if (target.tagName === 'BUTTON') return;
        e.preventDefault();
        next();
      } else if (!answered && options[Number(e.key) - 1]) {
        submit(options[Number(e.key) - 1]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!card) {
    return (
      <div className="vc-card vc-done">
        <h2>Xong lượt này 🎉</h2>
        <p>
          Bạn đã luyện {items.length} từ, trong đó {items.length - mistakes.length} từ không sai lần nào.
        </p>
        {mistakes.length > 0 && <p>Cần ôn lại vào ngày mai: {mistakes.join(', ')}</p>}
        <div className="vc-actions">
          <Button onClick={onExit}>Về danh sách</Button>
          {onNext && (
            <Button type="primary" onClick={onNext}>
              Học lượt tiếp
            </Button>
          )}
        </div>
      </div>
    );
  }

  const { item, step } = card;
  const total = items.length * STEPS.length;

  return (
    <div className="vc-card">
      <div className="vc-top">
        <span className="vc-step">{STEP_TITLES[step]}</span>
        <Button type="link" onClick={onExit}>
          Dừng
        </Button>
      </div>
      <ProgressBar percent={Math.round((doneSteps / total) * 100)} showInfo={false} />

      <div className="vc-question" key={turn}>
        {step === 'listen' ? (
          <Button
            className="vc-hear"
            shape="circle"
            icon={<SoundOutlined />}
            aria-label="Nghe lại"
            onClick={() => onSpeak(item.eng)}
          />
        ) : step === 'meet' || step === 'en2vi' ? (
          <div className="vc-word">{item.eng}</div>
        ) : (
          <div className="vc-word is-vi">
            <Meanings list={item.meanings} max={3} />
          </div>
        )}

        {step === 'meet' && (
          <div className="vc-meanings">
            <Meanings list={item.meanings} max={4} />
          </div>
        )}

        {(step === 'meet' || step === 'en2vi' || answered) && (
          <div className="vc-listen">
            <Button icon={<SoundOutlined />} onClick={() => onSpeak(item.eng)}>
              Đọc từ
            </Button>
            <Button icon={<CustomerServiceOutlined />} onClick={() => onPlaySentence(item)}>
              Nghe câu trong bài
            </Button>
          </div>
        )}

        <div className="vc-example">
          <div>{step === 'meet' || answered ? item.example.eng : blankOut(item.example.eng, item.eng)}</div>
          {/* Cau tieng Viet se lo dap an o buoc chon nghia */}
          {(step !== 'en2vi' || answered) && <small>{item.example.vi}</small>}
        </div>

        {options.length > 0 && (
          <div className="vc-options">
            {options.map((option, i) => {
              const state = !answered
                ? ''
                : option === expected
                  ? ' is-correct'
                  : option === answer
                    ? ' is-wrong'
                    : '';
              return (
                <button key={option} type="button" className={`vc-option${state}`} disabled={answered} onClick={() => submit(option)}>
                  <kbd>{i + 1}</kbd>
                  {option}
                </button>
              );
            })}
          </div>
        )}

        {/* Dung/sai the hien bang mau cua dap an; dong nay chi cho trinh doc man hinh */}
        <span className="vc-sr" role="status">
          {answered ? (correct ? 'Đúng' : `Đáp án: ${expected}`) : ''}
        </span>
      </div>

      <div className="vc-actions">
        {(step === 'meet' || answered) && (
          <Button type="primary" size="large" icon={<ArrowRightOutlined />} iconPosition="end" onClick={next}>
            Tiếp tục
          </Button>
        )}
      </div>
    </div>
  );
};

export default Practice;
