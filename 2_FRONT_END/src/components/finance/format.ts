import dayjs from 'dayjs';

export const API_DATE_FORMAT = 'YYYY-MM-DD';

export const formatMoney = (value: number) => `${Math.round(value).toLocaleString('vi-VN')} đ`;


// So tiet kiem chi coi la da tat toan khi ngay tat toan da den; ngay trong tuong lai thi van dang gui
export const isClosed = (closedDate?: string | null) => Boolean(closedDate) && !dayjs(closedDate).isAfter(dayjs(), 'day');
