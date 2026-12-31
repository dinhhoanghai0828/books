'use client';
import { getGoldSummary, getSavings } from '@/utils/apiService';
import { BankOutlined, GoldOutlined, PieChartOutlined, TrophyOutlined } from '@ant-design/icons';
import { Empty, Spin, Tabs, TabsProps } from 'antd';
import { useEffect, useState } from 'react';
import AssetShareChart from './AssetShareChart';
import { accruedInterest, dailyInterest, formatMoney, isClosed } from './format';
import OwnerSummary, { OwnerAsset } from './OwnerSummary';

interface Totals {
  saving: number | null; // null la khong tai duoc / chua co gia
  gold: number | null;
  savings: OwnerAsset[] | null;
  purchases: OwnerAsset[] | null;
}

const show = (value: number | null | undefined) => (value === null || value === undefined ? '-' : formatMoney(value));

// 3 o tong luon hien, ben duoi la cac tab; bieu do va bang vo/chong nam o tab Tong quan
// Tong tien tiet kiem dang gui (tien goc) + gia tri vang hien co theo gia moi nhat
const TotalAssets = ({ version, tabs }: { version: number; tabs: NonNullable<TabsProps['items']> }) => {
  const [totals, setTotals] = useState<Totals>();

  useEffect(() => {
    let latest = true;
    const saving = getSavings()
      .then((rows) =>
        rows
          .filter((row) => !isClosed(row.closedDate))
          .map((row) => ({
            owner: row.owner,
            value: row.amount,
            quantity: 0,
            accrued: accruedInterest(row.amount, row.interestRate, row.depositDate),
            daily: dailyInterest(row.amount, row.interestRate, row.depositDate),
            expected: (row.amount * (row.interestRate ?? 0) * (row.termMonths ?? 0)) / 1200,
          }))
      )
      .catch(() => null);
    const gold = getGoldSummary()
      .then(({ holdings, purchases }) => {
        // Gia tri tung lan mua = so cay x gia tiem mua lai cua loai vang do
        const price = (type: string) => holdings.find((row) => row.type === type)?.sellPrice ?? null;
        if (holdings.some((row) => row.value === null)) return null;
        return purchases.map((row) => ({ owner: row.owner, value: (price(row.type) ?? 0) * row.quantity, quantity: row.quantity, type: row.type }));
      })
      .catch(() => null);
    const sum = (rows: OwnerAsset[] | null) => (rows ? rows.reduce((total, row) => total + row.value, 0) : null);
    Promise.all([saving, gold]).then(([savings, purchases]) => {
      if (latest) setTotals({ saving: sum(savings), gold: sum(purchases), savings, purchases });
    });
    return () => {
      latest = false;
    };
  }, [version]);

  // Thieu 1 trong 2 thi khong cong, tranh hien tong thap hon thuc te
  const total = totals && totals.saving !== null && totals.gold !== null ? totals.saving + totals.gold : null;

  const overview = !totals ? (
    <Spin className="fn-loading" />
  ) : total === null ? (
    <Empty description="Chưa đủ dữ liệu tiết kiệm và giá vàng để tổng hợp" />
  ) : (
    <>
      {/* Chi ve khi co du ca 2 so, thieu 1 ben thi ty le se sai */}
      {total > 0 && <AssetShareChart saving={totals.saving!} gold={totals.gold!} />}
      {totals.savings && totals.purchases && <OwnerSummary savings={totals.savings} purchases={totals.purchases} />}
    </>
  );

  return (
    <>
      <div className="gc-stats fn-assets">
        <div className="gc-card gc-stat fn-year">
          <div className="gc-stat-label">
            <TrophyOutlined className="fn-stat-icon" />
            Tổng tiết kiệm + vàng
          </div>
          <div className="gc-stat-value">{show(total)}</div>
          <div className="gc-unit">Vàng tính theo giá tiệm mua lại mới nhất</div>
        </div>
        <div className="gc-card gc-stat">
          <div className="gc-stat-label">
            <BankOutlined className="fn-stat-icon" />
            Tiền tiết kiệm
          </div>
          <div className="gc-stat-value">{show(totals?.saving)}</div>
          <div className="gc-unit">Tiền gốc đang gửi, chưa gồm lãi</div>
        </div>
        <div className="gc-card gc-stat">
          <div className="gc-stat-label">
            <GoldOutlined className="fn-stat-icon" />
            Vàng hiện có
          </div>
          <div className="gc-stat-value">{show(totals?.gold)}</div>
          <div className="gc-unit">Giá trị hiện tại của số vàng đang giữ</div>
        </div>
      </div>
      <Tabs
        destroyInactiveTabPane
        items={[{ key: 'overview', label: 'Tổng quan', icon: <PieChartOutlined />, children: overview }, ...tabs]}
      />
    </>
  );
};

export default TotalAssets;
