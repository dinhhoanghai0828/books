'use client';
import dayjs from 'dayjs';
import { memo } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatMillion, formatUSD, GoldRow } from './goldData';

// Mau gan theo doi tuong, dung thong nhat cho ca trang (da kiem tra an toan mu mau)
export const COLORS = {
  world: '#2a78d6',
  sjc: '#d63c3b',
  ring: '#c98500',
};

interface Series {
  key: keyof GoldRow;
  name: string;
  color: string;
}

const PRICE_SERIES: Series[] = [
  { key: 'domesticPurchasePrice', name: 'SJC bán ra', color: COLORS.sjc },
  { key: 'domesticRingPurchasePrice', name: 'Nhẫn bán ra', color: COLORS.ring },
  { key: 'worldPriceVND', name: 'Thế giới quy đổi', color: COLORS.world },
];

const DIFF_SERIES: Series[] = [
  { key: 'domesticWorldDiff', name: 'SJC − Thế giới', color: COLORS.sjc },
  { key: 'ringWorldDiff', name: 'Nhẫn − Thế giới', color: COLORS.ring },
];

const WORLD_SERIES: Series[] = [{ key: 'worldPrice', name: 'Thế giới', color: COLORS.world }];

interface TooltipProps {
  active?: boolean;
  label?: string;
  payload?: { name: string; value: number; color: string }[];
  format: (value: number) => string;
}

const ChartTooltip = ({ active, label, payload, format }: TooltipProps) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="gc-tooltip">
      <div className="gc-tooltip-date">{dayjs(label).format('DD/MM/YYYY')}</div>
      {payload.map((entry) => (
        <div key={entry.name} className="gc-tooltip-row">
          <span className="gc-key" style={{ background: entry.color }} />
          <span>{entry.name}</span>
          <strong>{format(entry.value)}</strong>
        </div>
      ))}
    </div>
  );
};

interface PanelProps {
  title: string;
  unit: string;
  data: GoldRow[];
  series: Series[];
  size: 'main' | 'small';
  axisFormat: (value: number) => string;
  valueFormat: (value: number) => string;
}

const Panel = ({ title, unit, data, series, size, axisFormat, valueFormat }: PanelProps) => {
  // Nhieu diem thi an cham va tat hieu ung de bieu do muot hon
  const dense = data.length > 45;
  const dateFormat =
    data.length > 1 && data[data.length - 1].time - data[0].time > 366 * 86_400_000
      ? 'MM/YYYY'
      : 'DD/MM';

  return (
    <section className="gc-card">
      <header className="gc-card-head">
        <h3>
          {title} <span className="gc-unit">{unit}</span>
        </h3>
        {series.length > 1 && (
          <ul className="gc-legend">
            {series.map((s) => (
              <li key={s.name}>
                <span className="gc-key" style={{ background: s.color }} />
                {s.name}
              </li>
            ))}
          </ul>
        )}
      </header>
      <div className={`gc-plot-${size}`}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} syncId="gold" margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="#ece7e0" />
            <XAxis
              dataKey="createdAt"
              tickFormatter={(tick) => dayjs(tick).format(dateFormat)}
              tick={{ fontSize: 12, fill: '#8a7d70' }}
              tickLine={false}
              axisLine={{ stroke: '#d8cfc3' }}
              minTickGap={28}
            />
            <YAxis
              tickFormatter={axisFormat}
              tick={{ fontSize: 12, fill: '#8a7d70' }}
              tickLine={false}
              axisLine={false}
              width={48}
              domain={['auto', 'auto']}
            />
            <Tooltip
              content={<ChartTooltip format={valueFormat} />}
              cursor={{ stroke: '#b9ab9a', strokeDasharray: '4 4' }}
            />
            {series.map((s) => (
              <Line
                key={s.key}
                type="monotone"
                dataKey={s.key}
                name={s.name}
                stroke={s.color}
                strokeWidth={2}
                dot={dense ? false : { r: 2.5, fill: s.color, strokeWidth: 0 }}
                activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }}
                isAnimationActive={!dense}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
};

const millionAxis = (value: number) => formatMillion(value);
const millionValue = (value: number) => `${formatMillion(value, 2)} tr`;

// memo: go vao o loc gia khong lam ve lai bieu do
const GoldCharts = ({ data }: { data: GoldRow[] }) => (
  <>
    <Panel
      title="Giá vàng trong nước và thế giới"
      unit="triệu đồng / lượng"
      data={data}
      series={PRICE_SERIES}
      size="main"
      axisFormat={millionAxis}
      valueFormat={millionValue}
    />
    <div className="gc-grid-2">
      <Panel
        title="Chênh lệch với thế giới"
        unit="triệu đồng / lượng"
        data={data}
        series={DIFF_SERIES}
        size="small"
        axisFormat={millionAxis}
        valueFormat={millionValue}
      />
      <Panel
        title="Giá vàng thế giới"
        unit="USD / oz"
        data={data}
        series={WORLD_SERIES}
        size="small"
        axisFormat={formatUSD}
        valueFormat={(value) => `${formatUSD(value)} USD`}
      />
    </div>
  </>
);

export default memo(GoldCharts);
