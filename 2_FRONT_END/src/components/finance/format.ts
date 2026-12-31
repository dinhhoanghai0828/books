import dayjs from 'dayjs';

export const API_DATE_FORMAT = 'YYYY-MM-DD';

export const formatMoney = (value: number) => `${Math.round(value).toLocaleString('vi-VN')} đ`;


// So tiet kiem chi coi la da tat toan khi ngay tat toan da den; ngay trong tuong lai thi van dang gui
export const OWNERS = ['Vợ', 'Chồng'];
export const OWNER_OPTIONS = OWNERS.map((owner) => ({ value: owner, label: owner }));
export const UNASSIGNED = 'Chưa phân loại';

// So ngay tu hom nay den ngay tat toan
export const daysLeft = (date: string) => dayjs(date).startOf('day').diff(dayjs().startOf('day'), 'day');

// Lai tich luy tu ngay mo so den hom nay (lai don, theo so ngay thuc gui). So mo trong tuong lai thi bang 0
export const accruedInterest = (amount: number, rate: number | null | undefined, depositDate: string) =>
  (amount * (rate ?? 0) * Math.max(0, -daysLeft(depositDate))) / 100 / 365;

// Moi ngay so sinh them bao nhieu lai, so chua toi ngay mo thi chua tinh
export const dailyInterest = (amount: number, rate: number | null | undefined, depositDate: string) =>
  daysLeft(depositDate) > 0 ? 0 : (amount * (rate ?? 0)) / 100 / 365;

export const isClosed = (closedDate?: string | null) => Boolean(closedDate) && !dayjs(closedDate).isAfter(dayjs(), 'day');
