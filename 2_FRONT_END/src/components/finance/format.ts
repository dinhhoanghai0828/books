import dayjs from 'dayjs';

export const API_DATE_FORMAT = 'YYYY-MM-DD';

export const formatMoney = (value: number) => `${Math.round(value).toLocaleString('vi-VN')} đ`;


// So tiet kiem chi coi la da tat toan khi ngay tat toan da den; ngay trong tuong lai thi van dang gui
export const OWNERS = ['Vợ', 'Chồng'];
export const OWNER_OPTIONS = OWNERS.map((owner) => ({ value: owner, label: owner }));
export const UNASSIGNED = 'Chưa phân loại';

// So ngay tu hom nay den ngay tat toan
export const daysLeft = (date: string) => dayjs(date).startOf('day').diff(dayjs().startOf('day'), 'day');

export const isClosed = (closedDate?: string | null) => Boolean(closedDate) && !dayjs(closedDate).isAfter(dayjs(), 'day');
