'use client';
import { TeamOutlined } from '@ant-design/icons';
import { Table } from 'antd';
import { formatMoney, OWNERS, UNASSIGNED } from './format';

export interface OwnerAsset {
  owner?: string | null;
  value: number;
  quantity: number; // so cay vang, tiet kiem de 0
  accrued?: number; // lai tiet kiem tinh den hom nay
  expected?: number; // lai khi dao han
  daily?: number; // lai tang them moi ngay
}

const total = (rows: OwnerAsset[], key: 'value' | 'quantity' | 'accrued' | 'expected' | 'daily') =>
  rows.reduce((sum, row) => sum + (row[key] ?? 0), 0);
const formatQuantity = (quantity: number) => `${quantity.toLocaleString('vi-VN', { maximumFractionDigits: 2 })} cây`;

// Tiet kiem dang gui va vang cua vo, cua chong
const OwnerSummary = ({ savings, purchases }: { savings: OwnerAsset[]; purchases: OwnerAsset[] }) => {
  const rows = [...OWNERS, UNASSIGNED].map((owner) => {
    const mine = (row: OwnerAsset) => (row.owner || UNASSIGNED) === owner;
    const saving = total(savings.filter(mine), 'value');
    const gold = total(purchases.filter(mine), 'value');
    const quantity = total(purchases.filter(mine), 'quantity');
    const accrued = total(savings.filter(mine), 'accrued');
    const expected = total(savings.filter(mine), 'expected');
    const daily = total(savings.filter(mine), 'daily');
    return { owner, saving, daily, accrued, expected, gold, quantity, sum: saving + gold };
  });
  // Dong "Chua phan loai" chi hien khi con du lieu chua gan
  const visible = rows.filter((row) => row.owner !== UNASSIGNED || row.sum > 0 || row.quantity > 0);

  // Dong tong cong tat ca chu so huu
  const sumOf = (key: 'saving' | 'daily' | 'accrued' | 'expected' | 'quantity' | 'gold' | 'sum') =>
    visible.reduce((all, row) => all + row[key], 0);

  return (
    <section className="gc-card">
      <div className="gc-card-head">
        <h3 className="fn-icon-text">
          <TeamOutlined />
          Tài sản của vợ và chồng
        </h3>
      </div>
      <Table
        dataSource={visible}
        rowKey="owner"
        size="middle"
        pagination={false}
        scroll={{ x: 'max-content' }}
        summary={() => (
          <Table.Summary.Row className="fn-total">
            <Table.Summary.Cell index={0} className="fn-total-label">
              Tổng
            </Table.Summary.Cell>
            {(['saving', 'daily', 'accrued', 'expected', 'quantity', 'gold', 'sum'] as const).map((key, i) => (
              <Table.Summary.Cell key={key} index={i + 1} align="right">
                {key === 'quantity' ? formatQuantity(sumOf(key)) : formatMoney(sumOf(key))}
              </Table.Summary.Cell>
            ))}
          </Table.Summary.Row>
        )}
        columns={[
          { title: 'Chủ sở hữu', dataIndex: 'owner', fixed: 'left' },
          { title: 'Tiết kiệm', dataIndex: 'saving', align: 'right', render: formatMoney },
          {
            title: 'Lãi mỗi ngày',
            dataIndex: 'daily',
            align: 'right',
            render: (interest: number) => <span className="gc-up">+{formatMoney(interest)}</span>,
          },
          {
            title: 'Lãi đến hôm nay',
            dataIndex: 'accrued',
            align: 'right',
            render: (interest: number) => <span className="gc-up">+{formatMoney(interest)}</span>,
          },
          {
            title: 'Lãi khi đáo hạn',
            dataIndex: 'expected',
            align: 'right',
            render: (interest: number) => <span className="gc-up">+{formatMoney(interest)}</span>,
          },
          { title: 'Số vàng', dataIndex: 'quantity', align: 'right', render: formatQuantity },
          { title: 'Giá trị vàng', dataIndex: 'gold', align: 'right', render: formatMoney },
          { title: 'Tổng (chưa gồm lãi)', dataIndex: 'sum', align: 'right', render: (sum: number) => <strong>{formatMoney(sum)}</strong> },
        ]}
      />
    </section>
  );
};

export default OwnerSummary;
