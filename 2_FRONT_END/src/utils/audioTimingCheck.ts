// ============================================================
// AUDIO TIMING CHECK
// Kiem tra startTime/endTime cua tung cau dua tren muc am luong dai giong noi.
// Luu y: chi do to / nho, KHONG nhan dang noi dung cau. File co nhac nen
// co the bi canh bao nham, nen moi ket qua deu can nghe lai.
// ============================================================

export interface TimedSentence {
  startTime: string;
  endTime: string;
}

export interface TimingResult {
  issues: string[];
  suggestStart: number; // giay — bang gia tri hien tai neu khong co goi y
  suggestEnd: number;
}

const FRAME = 0.01;      // do dai 1 khung phan tich (giay)
const EDGE = 0.06;       // khung xet 2 ben moc thoi gian
const CUT_DB = 10;       // ca 2 ben moc con to (kem muc doc < 10 dB) => cat ngang
const QUIET_DB = 18;     // nho hon muc doc 18 dB => coi la khoang nghi
const MAX_LEAD = 1.0;    // im lang dau cau toi da
const MAX_TAIL = 1.5;    // im lang cuoi cau toi da
const PAD_START = 0.15;
const PAD_END = 0.25;
const SEARCH = 0.6;      // chi goi y moc moi trong pham vi nay

export const parseTime = (time: string): number => {
  const m = /^(\d{2}):(\d{2}):(\d{2})\.(\d{3})$/.exec(time || '');
  if (!m) return NaN;
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000;
};

export const formatTime = (seconds: number): string => {
  const ms = Math.max(0, Math.round(seconds * 1000));
  const pad = (n: number, len = 2) => String(n).padStart(len, '0');
  return `${pad(Math.floor(ms / 3600000))}:${pad(Math.floor(ms / 60000) % 60)}:${pad(Math.floor(ms / 1000) % 60)}.${pad(ms % 1000, 3)}`;
};

// Loc lay dai giong noi (300-3000 Hz) de giam anh huong cua nhac nen,
// tra ve muc am luong (dB) cua tung khung 10ms
export const loadVoiceLevels = async (url: string): Promise<{ levels: number[]; duration: number }> => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Không đọc được file audio ${url} (${response.status})`);
  const context = new AudioContext();
  let audio: AudioBuffer;
  try {
    audio = await context.decodeAudioData(await response.arrayBuffer());
  } catch {
    throw new Error(`File ${url} không phải audio hợp lệ`);
  } finally {
    context.close();
  }

  const offline = new OfflineAudioContext(1, audio.length, audio.sampleRate);
  const source = offline.createBufferSource();
  source.buffer = audio;
  let node: AudioNode = source;
  const filters: [BiquadFilterType, number][] = [['highpass', 300], ['highpass', 300], ['lowpass', 3000], ['lowpass', 3000]];
  for (const [type, frequency] of filters) {
    const filter = offline.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    node.connect(filter);
    node = filter;
  }
  node.connect(offline.destination);
  source.start();
  const samples = (await offline.startRendering()).getChannelData(0);

  const size = Math.round(audio.sampleRate * FRAME);
  const levels: number[] = [];
  for (let i = 0; i + size <= samples.length; i += size) {
    let sum = 0;
    for (let j = i; j < i + size; j++) sum += samples[j] * samples[j];
    levels.push(10 * Math.log10(sum / size + 1e-10));
  }
  return { levels, duration: audio.duration };
};

const percentile = (values: number[], p: number) =>
  [...values].sort((a, b) => a - b)[Math.floor((values.length - 1) * p)];

export const checkTimings = (
  sentences: TimedSentence[],
  levels: number[],
  duration: number
): TimingResult[] => {
  const slice = (from: number, to: number) =>
    levels.slice(Math.max(0, Math.round(from / FRAME)), Math.max(0, Math.round(to / FRAME)));
  // Muc trung binh (theo nang luong) cua mot khoang
  const level = (from: number, to: number) => {
    const frames = slice(from, to);
    if (frames.length === 0) return -100;
    return 10 * Math.log10(frames.reduce((sum, db) => sum + 10 ** (db / 10), 0) / frames.length);
  };
  const loudest = percentile(levels, 0.95);

  return sentences.map((sentence, index) => {
    const start = parseTime(sentence.startTime);
    const end = parseTime(sentence.endTime);
    const issues: string[] = [];
    let suggestStart = start;
    let suggestEnd = end;
    const done = () => ({ issues, suggestStart, suggestEnd });

    if (isNaN(start) || isNaN(end)) {
      issues.push('Sai định dạng thời gian (hh:mm:ss.mmm)');
      return done();
    }
    const prevEnd = index > 0 ? parseTime(sentences[index - 1].endTime) || 0 : 0;
    const nextStart = index < sentences.length - 1 ? parseTime(sentences[index + 1].startTime) || duration : duration;

    if (index > 0 && start < prevEnd - 0.05) issues.push('Chồng lên câu trước');
    if (end > duration + 0.1) issues.push(`endTime vượt độ dài audio (${formatTime(duration)})`);
    if (end <= start) {
      issues.push('endTime phải lớn hơn startTime');
      return done();
    }

    const frames = slice(start, end);
    const voice = frames.length ? percentile(frames, 0.9) : -100;
    if (voice < loudest - 25) {
      issues.push('Gần như không có tiếng trong khoảng này');
      return done();
    }

    const isCut = (t: number) =>
      level(t - EDGE, t) > voice - CUT_DB && level(t, t + EDGE) > voice - CUT_DB;
    // Khoang nghi gan moc t nhat thoa dieu kien
    const nearestQuiet = (t: number, allowed: (q: number) => boolean) => {
      for (let step = 0.01; step <= SEARCH; step += 0.01) {
        for (const q of [t - step, t + step]) {
          if (q >= 0 && q <= duration && allowed(q) && level(q - EDGE, q + EDGE) < voice - QUIET_DB) return q;
        }
      }
      return t;
    };

    const first = frames.findIndex((db) => db > voice - QUIET_DB);
    const last = frames.length - 1 - [...frames].reverse().findIndex((db) => db > voice - QUIET_DB);
    const lead = first * FRAME;
    const tail = end - (start + (last + 1) * FRAME);

    if (isCut(start)) {
      issues.push('startTime có thể cắt ngang tiếng đọc');
      suggestStart = nearestQuiet(start, (q) => q >= prevEnd - 0.05 && q < end);
    } else if (lead > MAX_LEAD) {
      issues.push(`startTime sớm ${lead.toFixed(1)}s so với tiếng đọc`);
      suggestStart = start + lead - PAD_START;
    }

    if (isCut(end)) {
      issues.push('endTime có thể cắt ngang tiếng đọc');
      suggestEnd = nearestQuiet(end, (q) => q <= nextStart + 0.05 && q > start);
    } else if (tail > MAX_TAIL) {
      issues.push(`endTime trễ ${tail.toFixed(1)}s so với tiếng đọc`);
      suggestEnd = end - tail + PAD_END;
    }

    return done();
  });
};
