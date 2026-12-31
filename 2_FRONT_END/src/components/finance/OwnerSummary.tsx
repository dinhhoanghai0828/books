'use client';
import { BankOutlined, GoldOutlined, TeamOutlined } from '@ant-design/icons';
import { Table } from 'antd';
import { formatMoney, OWNERS, UNASSIGNED } from './format';

export interface OwnerAsset {
  owner?: string | null;
  value: number;
  quantity: number; // so cay vang, tiet kiem de 0
  type?: string; // loai vang: Miếng (SJC) / Nhẫn
  accrued?: number; // lai tiet kiem tinh den hom nay
  expected?: number; // lai khi dao han
  daily?: number; // lai tang them moi ngay
}

const total = (rows: OwnerAsset[], key: 'value' | 'quantity' | 'accrued' | 'expected' | 'daily') =>
  rows.reduce((sum, row) => sum + (row[key] ?? 0), 0);
const formatQuantity = (quantity: number) => `${quantity.toLocaleString('vi-VN', { maximumFractionDigits: 2 })} cây`;

const interest = (value: number) => <span className="gc-up">+{formatMoney(value)}</span>;

// Tiet kiem dang gui va vang cua vo, cua chong
const OwnerSummary = ({ savings, purchases }: { savings: OwnerAsset[]; purchases: OwnerAsset[] }) => {
  const rows = [...OWNERS, UNASSIGNED].map((owner) => {
    const mine = (row: OwnerAsset) => (row.owner || UNASSIGNED) === owner;
    const saving = total(savings.filter(mine), 'value');
    const gold = total(purchases.filter(mine), 'value');
    const quantity = total(purchases.filter(mine), 'quantity');
    const sjc = total(purchases.filter((row) => mine(row) && row.type === 'Miếng'), 'quantity');
    const ring = total(purchases.filter((row) => mine(row) && row.type === 'Nhẫn'), 'quantity');
    const accrued = total(savings.filter(mine), 'accrued');
    const expected = total(savings.filter(mine), 'expected');
    const daily = total(savings.filter(mine), 'daily');
    const books = savings.filter(mine).length; // chi so dang gui
    return { owner, books, saving, daily, accrued, expected, gold, quantity, sjc, ring, sum: saving + gold };
  });
  // Dong "Chua phan loai" chi hien khi con du lieu chua gan
  const visible = rows.filter((row) => row.owner !== UNASSIGNED || row.sum > 0 || row.quantity > 0);

  // Dong tong cong tat ca chu so huu
  const sumOf = (key: 'books' | 'saving' | 'daily' | 'accrued' | 'expected' | 'quantity' | 'sjc' | 'ring' | 'gold' | 'sum') =>
    visible.reduce((all, row) => all + row[key], 0);

  // Phan tram tai san cua 1 nguoi tren tong tai san
  const share = (sum: number) => {
    const all = sumOf('sum');
    return all ? `${((sum / all) * 100).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%` : '-';
  };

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
        bordered
        summary={() => (
          <Table.Summary.Row className="fn-total">
            <Table.Summary.Cell index={0}>Tổng</Table.Summary.Cell>
            {(['books', 'saving', 'daily', 'accrued', 'expected', 'sjc', 'ring', 'quantity', 'gold', 'sum'] as const).map((key, i) => (
              <Table.Summary.Cell key={key} index={i + 1} align="right" className={key === 'sum' ? 'fn-highlight' : undefined}>
                {key === 'sum' ? <span className="fn-share-pill">{formatMoney(sumOf(key))}</span> : key === 'books' ? sumOf(key) : key === 'sjc' || key === 'ring' || key === 'quantity' ? formatQuantity(sumOf(key)) : formatMoney(sumOf(key))}
              </Table.Summary.Cell>
            ))}
            <Table.Summary.Cell index={11} align="right" className="fn-highlight"><span className="fn-share-pill">{share(sumOf('sum'))}</span></Table.Summary.Cell>
          </Table.Summary.Row>
        )}
        columns={[
          { title: 'Chủ sở hữu', dataIndex: 'owner', fixed: 'left' },
          {
            // Mau nhom trung voi bieu do ty trong
            title: (
              <span className="fn-icon-text">
                <BankOutlined />
                Tiết kiệm
              </span>
            ),
            className: 'fn-group-saving',
            children: [
              { title: 'Số sổ', dataIndex: 'books', align: 'right', className: 'fn-group-saving' },
              { title: 'Tiền gốc', dataIndex: 'saving', align: 'right', className: 'fn-group-saving', render: formatMoney },
              { title: 'Lãi mỗi ngày', dataIndex: 'daily', align: 'right', className: 'fn-group-saving', render: interest },
              { title: 'Lãi đến hôm nay', dataIndex: 'accrued', align: 'right', className: 'fn-group-saving', render: interest },
              { title: 'Lãi khi đáo hạn', dataIndex: 'expected', align: 'right', className: 'fn-group-saving', render: interest },
            ],
          },
          {
            title: (
              <span className="fn-icon-text">
                <GoldOutlined />
                Vàng
              </span>
            ),
            className: 'fn-group-gold',
            children: [
              { title: 'SJC', dataIndex: 'sjc', align: 'right', className: 'fn-group-gold', render: formatQuantity },
              { title: 'Nhẫn', dataIndex: 'ring', align: 'right', className: 'fn-group-gold', render: formatQuantity },
              { title: 'Tổng cây', dataIndex: 'quantity', align: 'right', className: 'fn-group-gold', render: (value: number) => <strong>{formatQuantity(value)}</strong> },
              { title: 'Giá trị hiện tại', dataIndex: 'gold', align: 'right', className: 'fn-group-gold', render: formatMoney },
            ],
          },
          {
            title: (
              <>
                Tổng tài sản
                <div className="gc-unit">Tiền gốc + vàng</div>
              </>
            ),
            dataIndex: 'sum',
            align: 'right',
            className: 'fn-highlight',
            render: (sum: number) => <span className="fn-share-pill">{formatMoney(sum)}</span>,
          },
          { title: 'Tỷ lệ', key: 'share', align: 'right', className: 'fn-highlight', render: (_, row) => <span className="fn-share-pill">{share(row.sum)}</span> },
        ]}
      />
    </section>
  );
};

export default OwnerSummary;
