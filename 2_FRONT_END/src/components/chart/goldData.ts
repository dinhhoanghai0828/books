import { Chart } from '@/interfaces/chart';
import dayjs from 'dayjs';

// ============================================================
// Xu ly du lieu gia vang: chuyen chuoi tu API sang so mot lan duy nhat
// ============================================================

export interface GoldRow {
  createdAt: string;
  time: number;
  worldPrice: number;          // USD/oz
  dollarPrice: number;         // Ty gia USD/VND
  worldPriceVND: number;       // VND/luong
  domesticPurchasePrice: number;     // SJC ban ra
  domesticSalePrice: number;         // SJC mua vao
  domesticRingPurchasePrice: number; // Nhan ban ra
  domesticRingSalePrice: number;     // Nhan mua vao
  ringWorldDiff: number;
  domesticWorldDiff: number;
  profitGoldBar: string;
  profitGoldRing: string;
  totalProfit: string;
  totalInvestment: string;
  totalInvestmentDiff: number;
}

export const toRows = (data: Chart[]): GoldRow[] =>
  data.map((item) => {
    const worldPriceVND = Number(item.worldPriceVND);
    const domesticPurchasePrice = Number(item.domesticPurchasePrice);
    const domesticRingPurchasePrice = Number(item.domesticRingPurchasePrice);

    return {
      createdAt: item.createdAt,
      time: dayjs(item.createdAt).valueOf(),
      worldPrice: Number(item.worldPrice),
      dollarPrice: Number(item.dollarPrice),
      worldPriceVND,
      domesticPurchasePrice,
      domesticSalePrice: Number(item.domesticSalePrice),
      domesticRingPurchasePrice,
      domesticRingSalePrice: Number(item.domesticRingSalePrice),
      ringWorldDiff: domesticRingPurchasePrice - worldPriceVND,
      domesticWorldDiff: domesticPurchasePrice - worldPriceVND,
      profitGoldBar: item.profitGoldBar,
      profitGoldRing: item.profitGoldRing,
      totalProfit: item.totalProfit,
      totalInvestment: item.totalInvestment,
      totalInvestmentDiff: Number(item.totalInvestmentDiff),
    };
  });

// Dong co gia tri nho nhat va lon nhat theo mot truong
export const findExtremes = (rows: GoldRow[], key: 'worldPrice' | 'totalInvestmentDiff'): GoldRow[] => {
  if (rows.length === 0) return [];
  let min = rows[0];
  let max = rows[0];
  for (const row of rows) {
    if (row[key] < min[key]) min = row;
    if (row[key] > max[key]) max = row;
  }
  return min === max ? [min] : [min, max];
};

export const formatVND = (value: number): string =>
  Number.isFinite(value) ? value.toLocaleString('vi-VN', { maximumFractionDigits: 0 }) : '-';

// Don vi trieu dong, dung cho truc bieu do va the tong quan
export const formatMillion = (value: number, digits = 1): string =>
  Number.isFinite(value)
    ? (value / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: digits })
    : '-';

export const formatUSD = (value: number): string =>
  Number.isFinite(value) ? value.toLocaleString('vi-VN', { maximumFractionDigits: 1 }) : '-';
