'use client';
import GoldCharts, { COLORS } from '@/components/chart/GoldCharts';
import {
  findExtremes,
  formatMillion,
  formatUSD,
  formatVND,
  GoldRow,
  toRows,
} from '@/components/chart/goldData';
import { getChart } from '@/utils/apiService';
import { Button, DatePicker, Empty, Input, message, Segmented, Spin, Table, Tabs } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs, { Dayjs } from 'dayjs';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import '../../styles/chart.css';

// ============================================================
// CONSTANTS
// ============================================================

// Cac khoang thoi gian chon nhanh (so thang tinh lui tu hom nay)
const RANGES = [
  { label: '1 tháng', value: 1 },
  { label: '3 tháng', value: 3 },
  { label: '6 tháng', value: 6 },
  { label: '1 năm', value: 12 },
];

// Cac bo loc theo khoang gia
const PRICE_FILTERS = [
  { key: 'worldPrice', label: 'Giá thế giới (USD/oz)' },
  { key: 'ring', label: 'Giá nhẫn bán ra (VND)' },
  { key: 'sjc', label: 'Giá SJC bán ra (VND)' },
] as const;

type FilterKey = (typeof PRICE_FILTERS)[number]['key'];
type PriceFilters = Record<FilterKey, { min: string; max: string }>;

const EMPTY_FILTERS: PriceFilters = {
  worldPrice: { min: '', max: '' },
  ring: { min: '', max: '' },
  sjc: { min: '', max: '' },
};

const moneyColumn = (title: string, key: keyof GoldRow) => ({
  title,
  dataIndex: key,
  key,
  align: 'right' as const,
  render: (value: number) => formatVND(value),
});

// API tra ve chuoi dang "so - phan tram%" hoac "so - so"
const pairColumn = (title: string, key: keyof GoldRow) => ({
  title,
  dataIndex: key,
  key,
  align: 'right' as const,
  render: (value: string) => {
    const match = /^(-?[\d.]+) - (-?[\d.]+)(%?)$/.exec(value ?? '');
    if (!match) return value || '-';
    const [, first, second, percent] = match;
    const amount = Number(first);
    if (!percent) return `${formatVND(amount)} / ${formatVND(Number(second))}`;
    return (
      <span className={amount < 0 ? 'gc-down' : amount > 0 ? 'gc-up' : undefined}>
        {formatVND(amount)} <small>({Number(second).toLocaleString('vi-VN')}%)</small>
      </span>
    );
  },
});

// Cot dung chung cho ca 3 bang
const COLUMNS: ColumnsType<GoldRow> = [
  {
    title: 'Ngày',
    dataIndex: 'createdAt',
    key: 'createdAt',
    fixed: 'left',
    render: (text: string) => dayjs(text).format('DD/MM/YYYY'),
    sorter: (a, b) => a.time - b.time,
    defaultSortOrder: 'descend',
  },
  moneyColumn('Giá thế giới', 'worldPrice'),
  moneyColumn('Tỷ giá', 'dollarPrice'),
  moneyColumn('Quy đổi VND', 'worldPriceVND'),
  moneyColumn('SJC bán ra', 'domesticPurchasePrice'),
  moneyColumn('SJC mua vào', 'domesticSalePrice'),
  moneyColumn('Nhẫn bán ra', 'domesticRingPurchasePrice'),
  moneyColumn('Nhẫn mua vào', 'domesticRingSalePrice'),
  moneyColumn('Nhẫn − Thế giới', 'ringWorldDiff'),
  moneyColumn('SJC − Thế giới', 'domesticWorldDiff'),
  pairColumn('Tiền lãi SJC', 'profitGoldBar'),
  pairColumn('Tiền lãi nhẫn', 'profitGoldRing'),
  pairColumn('Tổng tiền lãi', 'totalProfit'),
  pairColumn('Giá trị hiện tại / Vốn', 'totalInvestment'),
];

// ============================================================
// THE TONG QUAN
// ============================================================

const StatCard = ({
  label,
  color,
  value,
  unit,
  change,
  percent,
}: {
  label: string;
  color: string;
  value: string;
  unit: string;
  change: string;
  percent: number;
}) => (
  <div className="gc-card gc-stat">
    <div className="gc-stat-label">
      <span className="gc-key" style={{ background: color }} />
      {label}
    </div>
    <div className="gc-stat-value">
      {value} <span className="gc-unit">{unit}</span>
    </div>
    <div className={percent > 0 ? 'gc-up' : percent < 0 ? 'gc-down' : 'gc-unit'}>
      {percent > 0 ? '▲' : percent < 0 ? '▼' : '•'} {change} (
      {Math.abs(percent).toLocaleString('vi-VN', { maximumFractionDigits: 2 })}%)
    </div>
  </div>
);

const STATS = [
  { label: 'SJC bán ra', key: 'domesticPurchasePrice', color: COLORS.sjc, usd: false },
  { label: 'Nhẫn bán ra', key: 'domesticRingPurchasePrice', color: COLORS.ring, usd: false },
  { label: 'Thế giới quy đổi', key: 'worldPriceVND', color: COLORS.world, usd: false },
  { label: 'Thế giới', key: 'worldPrice', color: COLORS.world, usd: true },
] as const;

// ============================================================
// COMPONENT
// ============================================================

const ChartPage = () => {
  const [rows, setRows] = useState<GoldRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [startDate, setStartDate] = useState<Dayjs>(() => dayjs().subtract(1, 'month'));
  const [endDate, setEndDate] = useState<Dayjs>(() => dayjs());
  const [filters, setFilters] = useState<PriceFilters>(EMPTY_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  // Chi nhan ket qua cua lan goi moi nhat
  const latestRequest = useRef(0);

  const fetchData = useCallback(async (from: Dayjs, to: Dayjs, price: PriceFilters) => {
    const requestId = ++latestRequest.current;
    setLoading(true);
    try {
      const data = await getChart(
        from.format('YYYY-MM-DD'),
        to.format('YYYY-MM-DD'),
        price.worldPrice.min,
        price.worldPrice.max,
        price.ring.min,
        price.ring.max,
        price.sjc.min,
        price.sjc.max
      );
      if (requestId === latestRequest.current) setRows(toRows(data));
    } catch {
      if (requestId === latestRequest.current) message.error('Lỗi khi tải dữ liệu biểu đồ!');
    } finally {
      if (requestId === latestRequest.current) setLoading(false);
    }
  }, []);

  // Tai du lieu 1 thang gan nhat khi mo trang
  useEffect(() => {
    fetchData(dayjs().subtract(1, 'month'), dayjs(), EMPTY_FILTERS);
  }, [fetchData]);

  const selectRange = (months: number) => {
    const to = dayjs();
    const from = to.subtract(months, 'month');
    setStartDate(from);
    setEndDate(to);
    fetchData(from, to, filters);
  };

  // Chi giu chu so, hien thi co dau cham ngan cach
  const setPrice = (key: FilterKey, side: 'min' | 'max', value: string) =>
    setFilters((prev) => ({ ...prev, [key]: { ...prev[key], [side]: value.replace(/\D/g, '') } }));

  const search = () => fetchData(startDate, endDate, filters);

  const activeRange = endDate.isSame(dayjs(), 'day')
    ? RANGES.find((r) => startDate.isSame(endDate.subtract(r.value, 'month'), 'day'))?.value
    : undefined;
  const activeFilters = Object.values(filters).filter((f) => f.min || f.max).length;

  const worldExtremes = useMemo(() => findExtremes(rows, 'worldPrice'), [rows]);
  const investmentExtremes = useMemo(() => findExtremes(rows, 'totalInvestmentDiff'), [rows]);

  const first = rows[0];
  const last = rows[rows.length - 1];

  const renderTable = (dataSource: GoldRow[], paginate = false) => (
    <Table
      dataSource={dataSource}
      columns={COLUMNS}
      rowKey="createdAt"
      size="middle"
      scroll={{ x: 'max-content' }}
      pagination={paginate ? { pageSize: 10, showSizeChanger: false } : false}
    />
  );

  return (
    <main className="gc-page">
      <div className="gc-container">
        <header className="gc-head">
          <div>
            <h1>Biểu đồ giá vàng</h1>
            {last && <p>Cập nhật đến ngày {dayjs(last.createdAt).format('DD/MM/YYYY')}</p>}
          </div>
          <Segmented options={RANGES} value={activeRange ?? 0} onChange={selectRange} />
        </header>

        {/* Bo loc */}
        <form
          className="gc-card gc-filters"
          onSubmit={(e) => {
            e.preventDefault();
            search();
          }}
        >
          <div className="gc-filter-row">
            <label>
              Từ ngày
              <DatePicker
                value={startDate}
                onChange={(date) => date && setStartDate(date)}
                format="DD/MM/YYYY"
                allowClear={false}
              />
            </label>
            <label>
              Đến ngày
              <DatePicker
                value={endDate}
                onChange={(date) => date && setEndDate(date)}
                format="DD/MM/YYYY"
                allowClear={false}
              />
            </label>
            <div className="gc-actions">
              <Button onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters}>
                Lọc theo giá{activeFilters > 0 ? ` (${activeFilters})` : ''}
              </Button>
              <Button type="primary" htmlType="submit" loading={loading}>
                Tìm kiếm
              </Button>
            </div>
          </div>

          {showFilters && (
            <div className="gc-price-filters">
              {PRICE_FILTERS.map(({ key, label }) => (
                <fieldset key={key}>
                  <legend>{label}</legend>
                  {(['min', 'max'] as const).map((side) => (
                    <Input
                      key={side}
                      inputMode="numeric"
                      allowClear
                      placeholder={side === 'min' ? 'Từ' : 'Đến'}
                      aria-label={`${label} ${side === 'min' ? 'từ' : 'đến'}`}
                      value={filters[key][side] && formatVND(Number(filters[key][side]))}
                      onChange={(e) => setPrice(key, side, e.target.value)}
                    />
                  ))}
                </fieldset>
              ))}
              <Button type="link" onClick={() => setFilters(EMPTY_FILTERS)} disabled={!activeFilters}>
                Xóa lọc giá
              </Button>
            </div>
          )}
        </form>

        <Spin spinning={loading}>
          {!last ? (
            <div className="gc-card gc-empty">
              <Empty description={loading ? 'Đang tải dữ liệu…' : 'Không có dữ liệu trong khoảng đã chọn'} />
            </div>
          ) : (
            <>
              {/* The tong quan: gia moi nhat va thay doi so voi dau ky */}
              <div className="gc-stats">
                {STATS.map(({ label, key, color, usd }) => {
                  const change = last[key] - first[key];
                  return (
                    <StatCard
                      key={key}
                      label={label}
                      color={color}
                      value={usd ? formatUSD(last[key]) : formatMillion(last[key], 2)}
                      unit={usd ? 'USD/oz' : 'triệu'}
                      change={usd ? formatUSD(Math.abs(change)) : formatMillion(Math.abs(change), 2)}
                      percent={first[key] ? (change / first[key]) * 100 : 0}
                    />
                  );
                })}
              </div>

              <GoldCharts data={rows} />

              <section className="gc-card">
                <Tabs
                  items={[
                    { key: 'all', label: 'Thống kê chi tiết', children: renderTable(rows, true) },
                    {
                      key: 'world',
                      label: 'Giá thế giới thấp / cao nhất',
                      children: renderTable(worldExtremes),
                    },
                    {
                      key: 'investment',
                      label: 'Giá trị đầu tư thấp / cao nhất',
                      children: renderTable(investmentExtremes),
                    },
                  ]}
                />
              </section>
            </>
          )}
        </Spin>
      </div>
    </main>
  );
};

export default ChartPage;
