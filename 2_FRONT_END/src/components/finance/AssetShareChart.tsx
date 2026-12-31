'use client';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { formatMoney } from './format';

// Cung mau vang voi duong gia nhan o trang bieu do
const COLORS = { gold: '#c98500', saving: '#2a78d6' };

const formatPercent = (value: number) => `${value.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`;

// Ty trong vang / tiet kiem tren tong tai san
const AssetShareChart = ({ saving, gold }: { saving: number; gold: number }) => {
  const total = saving + gold;
  // Lam tron 1 ben roi lay phan con lai, de 2 ty le cong lai dung 100%
  const goldPercent = Math.round((gold / total) * 1000) / 10;
  const slices = [
    { key: 'gold', name: 'Vàng', value: gold, percent: goldPercent, color: COLORS.gold },
    { key: 'saving', name: 'Tiết kiệm', value: saving, percent: 100 - goldPercent, color: COLORS.saving },
  ];

  return (
    <div className="gc-card fn-allocation">
      <div className="gc-card-head">
        <h3>Tỷ trọng tài sản</h3>
      </div>
      <div className="fn-allocation-body">
        <div className="fn-allocation-chart">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={slices.filter((slice) => slice.value > 0)}
                dataKey="value"
                nameKey="name"
                innerRadius="62%"
                outerRadius="100%"
                startAngle={90}
                endAngle={-270}
                stroke="#fff"
                strokeWidth={2}
              >
                {slices
                  .filter((slice) => slice.value > 0)
                  .map((slice) => (
                    <Cell key={slice.key} fill={slice.color} />
                  ))}
              </Pie>
              <Tooltip formatter={(value) => formatMoney(Number(value))} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <ul className="fn-allocation-legend">
          {slices.map((slice) => (
            <li key={slice.key}>
              <span className="fn-allocation-dot" style={{ background: slice.color }} />
              <span className="fn-allocation-name">{slice.name}</span>
              <strong>{formatPercent(slice.percent)}</strong>
              <span className="gc-unit">{formatMoney(slice.value)}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

export default AssetShareChart;
