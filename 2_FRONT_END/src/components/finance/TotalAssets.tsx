'use client';
import { getGoldSummary, getSavings } from '@/utils/apiService';
import { BankOutlined, GoldOutlined, TrophyOutlined } from '@ant-design/icons';
import { useEffect, useState } from 'react';
import AssetShareChart from './AssetShareChart';
import { formatMoney, isClosed } from './format';

interface Totals {
  saving: number | null; // null la khong tai duoc / chua co gia
  gold: number | null;
}

const show = (value: number | null | undefined) => (value === null || value === undefined ? '-' : formatMoney(value));

// Tong tien tiet kiem dang gui (tien goc) + gia tri vang hien co theo gia moi nhat
const TotalAssets = ({ version }: { version: number }) => {
  const [totals, setTotals] = useState<Totals>();

  useEffect(() => {
    let latest = true;
    const saving = getSavings()
      .then((rows) => rows.filter((row) => !isClosed(row.closedDate)).reduce((sum, row) => sum + row.amount, 0))
      .catch(() => null);
    const gold = getGoldSummary()
      .then(({ holdings }) =>
        holdings.some((row) => row.value === null) ? null : holdings.reduce((sum, row) => sum + (row.value ?? 0), 0)
      )
      .catch(() => null);
    Promise.all([saving, gold]).then(([savingTotal, goldTotal]) => {
      if (latest) setTotals({ saving: savingTotal, gold: goldTotal });
    });
    return () => {
      latest = false;
    };
  }, [version]);

  // Thieu 1 trong 2 thi khong cong, tranh hien tong thap hon thuc te
  const total = totals && totals.saving !== null && totals.gold !== null ? totals.saving + totals.gold : null;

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
      {/* Chi ve khi co du ca 2 so, thieu 1 ben thi ty le se sai */}
      {totals && total !== null && total > 0 && <AssetShareChart saving={totals.saving!} gold={totals.gold!} />}
    </>
  );
};

export default TotalAssets;
