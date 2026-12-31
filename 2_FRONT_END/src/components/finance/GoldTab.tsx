'use client';
import { GoldPurchase, GoldSummary } from '@/interfaces/asset';
import { deleteGoldPurchase, getChart, getGoldSummary, saveGoldPurchase } from '@/utils/apiService';
import {
  DeleteOutlined,
  EditOutlined,
  GoldOutlined,
  PlusOutlined,
  RiseOutlined,
  SaveOutlined,
  ShoppingCartOutlined,
  WalletOutlined,
} from '@ant-design/icons';
import { Button, DatePicker, Form, Grid, Input, InputNumber, message, Modal, Popconfirm, Select, Spin, Table, Tag } from 'antd';
import dayjs, { Dayjs } from 'dayjs';
import { useCallback, useEffect, useState } from 'react';
import { API_DATE_FORMAT, formatMoney, OWNER_OPTIONS, OWNERS, UNASSIGNED } from './format';
import MoneyInput from './MoneyInput';

interface FormValues {
  type: string;
  owner: string;
  purchaseDate: Dayjs;
  quantity: number;
  price: number;
  comment?: string;
}

const GOLD_TYPES = ['Miếng', 'Nhẫn'].map((type) => ({
  value: type,
  label: (
    <span className="fn-icon-text">
      <GoldOutlined />
      {type}
    </span>
  ),
}));
// Gia tri dien san khi them lan mua moi
const DEFAULT_TYPE = 'Nhẫn';
const DEFAULT_QUANTITY = 0.1;

// To xanh dong dang lai, do dong dang lo
const profitRowClass = ({ value, capital }: { value: number | null; capital: number }) => {
  if (value === null || value === capital) return '';
  return value > capital ? 'fn-row-up' : 'fn-row-down';
};

// So luong vang tinh bang cay (1 cay = 10 chi)
const formatQuantity = (quantity: number) => `${quantity.toLocaleString('vi-VN', { maximumFractionDigits: 2 })} cây`;
const formatDate = (value?: string) => (value ? dayjs(value).format('DD/MM/YYYY') : '-');

const Profit = ({ value, capital }: { value: number | null; capital: number }) => {
  if (value === null) return <span className="gc-unit">Chưa có giá</span>;
  const profit = value - capital;
  const percent = capital ? (profit / capital) * 100 : 0;
  return (
    <span className={profit < 0 ? 'gc-down' : 'gc-up'}>
      {profit > 0 ? '+' : ''}
      {formatMoney(profit)} ({percent.toLocaleString('vi-VN', { maximumFractionDigits: 2 })}%)
    </span>
  );
};

// onChanged: bao cho trang biet de tinh lai tong tai san
const GoldTab = ({ onChanged }: { onChanged: () => void }) => {
  const [data, setData] = useState<GoldSummary>();
  const [loading, setLoading] = useState(true);

  const [editing, setEditing] = useState<Partial<GoldPurchase> | null>(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm<FormValues>();
  const wide = Grid.useBreakpoint().md;
  // Gia tiem ban ra moi nhat theo loai vang, dung dien san gia mua
  const [shopPrices, setShopPrices] = useState<Record<string, number>>({});

  useEffect(() => {
    getChart(dayjs().subtract(1, 'month').format(API_DATE_FORMAT), dayjs().format(API_DATE_FORMAT))
      .then((rows) => {
        const latest = rows[rows.length - 1];
        if (latest) {
          setShopPrices({
            Miếng: Number(latest.domesticPurchasePrice),
            Nhẫn: Number(latest.domesticRingPurchasePrice),
          });
        }
      })
      // Khong lay duoc gia thi de trong cho nguoi dung nhap
      .catch(() => undefined);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await getGoldSummary());
    } catch (error: any) {
      message.error(`Không tải được thống kê vàng: ${error.message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const submit = async (values: FormValues) => {
    setSaving(true);
    try {
      await saveGoldPurchase({ ...values, id: editing?.id, purchaseDate: values.purchaseDate.format(API_DATE_FORMAT) });
      message.success(editing?.id ? 'Đã sửa lần mua vàng' : 'Đã thêm lần mua vàng');
      setEditing(null);
      load();
      onChanged();
    } catch (error: any) {
      message.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: number) => {
    try {
      await deleteGoldPurchase(id);
      message.success('Đã xóa lần mua vàng');
      load();
      onChanged();
    } catch (error: any) {
      message.error(error.message);
    }
  };

  const holdings = data?.holdings ?? [];
  // Gia tri tung lan mua = so cay x gia tiem mua lai moi nhat (bang CHARTS) cua loai vang do
  const purchases = (data?.purchases ?? []).map((row) => {
    const price = holdings.find((holding) => holding.type === row.type)?.sellPrice ?? null;
    return { ...row, currentPrice: price, value: price === null ? null : price * row.quantity };
  });
  const quantity = holdings.reduce((total, row) => total + row.quantity, 0);
  const capital = holdings.reduce((total, row) => total + row.capital, 0);
  const priceTitle = data?.priceDate ? `Giá ${formatDate(data.priceDate)} / cây` : 'Giá hiện tại / cây';
  // Thieu gia cua 1 loai thi khong cong tong, tranh hien so thap hon thuc te
  const value =
    data && holdings.every((row) => row.value !== null)
      ? holdings.reduce((total, row) => total + (row.value ?? 0), 0)
      : null;

  return (
    <Spin spinning={loading}>
      <div className="gc-stats">
        <div className="gc-card gc-stat">
          <div className="gc-stat-label">
            <GoldOutlined className="fn-stat-icon" />
            Vàng đang sở hữu
          </div>
          <div className="gc-stat-value">{data ? formatQuantity(quantity) : '-'}</div>
          <div className="gc-unit">
            {holdings.map((row) => `${row.type}: ${formatQuantity(row.quantity)}`).join(' · ')}
          </div>
        </div>
        <div className="gc-card gc-stat">
          <div className="gc-stat-label">
            <WalletOutlined className="fn-stat-icon" />
            Vốn đã bỏ ra
          </div>
          <div className="gc-stat-value">{data ? formatMoney(capital) : '-'}</div>
        </div>
        <div className="gc-card gc-stat">
          <div className="gc-stat-label">
            <GoldOutlined className="fn-stat-icon" />
            Giá trị hiện tại
          </div>
          <div className="gc-stat-value">{value !== null ? formatMoney(value) : '-'}</div>
          <div className="gc-unit">Theo giá ngày {formatDate(data?.priceDate)}</div>
        </div>
        <div className="gc-card gc-stat">
          <div className="gc-stat-label">
            <RiseOutlined className="fn-stat-icon" />
            Lãi / lỗ tạm tính
          </div>
          <div className="gc-stat-value fn-profit">
            <Profit value={value} capital={capital} />
          </div>
        </div>
      </div>

      <section className="gc-card">
        <div className="gc-card-head">
          <h3 className="fn-icon-text">
            <GoldOutlined />
            Theo loại vàng
          </h3>
          <span className="gc-unit">Giá tiệm mua lại mới nhất trong bảng giá vàng</span>
        </div>
        <Table
          dataSource={holdings}
          rowKey="type"
          rowClassName={profitRowClass}
          size="middle"
          pagination={false}
          scroll={{ x: 'max-content' }}
          summary={() =>
            holdings.length > 0 && (
              <Table.Summary.Row className={`fn-total ${profitRowClass({ value, capital })}`}>
                <Table.Summary.Cell index={0}>Tổng</Table.Summary.Cell>
                <Table.Summary.Cell index={1} align="right">{formatQuantity(quantity)}</Table.Summary.Cell>
                <Table.Summary.Cell index={2} align="right">{formatMoney(capital)}</Table.Summary.Cell>
                <Table.Summary.Cell index={3} />
                <Table.Summary.Cell index={4} align="right">{value === null ? '-' : formatMoney(value)}</Table.Summary.Cell>
                <Table.Summary.Cell index={5} align="right">
                  <Profit value={value} capital={capital} />
                </Table.Summary.Cell>
              </Table.Summary.Row>
            )
          }
          columns={[
            { title: 'Loại', dataIndex: 'type' },
            { title: 'Số lượng', dataIndex: 'quantity', align: 'right', render: formatQuantity },
            { title: 'Vốn', dataIndex: 'capital', align: 'right', render: formatMoney },
            {
              title: priceTitle,
              dataIndex: 'sellPrice',
              align: 'right',
              render: (price: number | null) => (price === null ? '-' : formatMoney(price)),
            },
            {
              title: 'Giá trị hiện tại',
              dataIndex: 'value',
              align: 'right',
              render: (amount: number | null) => (amount === null ? '-' : formatMoney(amount)),
            },
            { title: 'Lãi / lỗ', key: 'profit', align: 'right', render: (_, row) => <Profit value={row.value} capital={row.capital} /> },
          ]}
        />
      </section>

      <section className="gc-card">
        <div className="gc-card-head">
          <h3 className="fn-icon-text">
            <ShoppingCartOutlined />
            Các lần mua
          </h3>
          <Button type="primary" icon={<PlusOutlined />} onClick={() =>
              setEditing({ type: DEFAULT_TYPE, quantity: DEFAULT_QUANTITY, price: shopPrices[DEFAULT_TYPE] })
            }>
            Thêm lần mua
          </Button>
        </div>
        <Table<GoldPurchase & { currentPrice: number | null; value: number | null }>
          dataSource={purchases}
          rowKey="id"
          rowClassName={profitRowClass}
          size="middle"
          scroll={{ x: 'max-content' }}
          pagination={{ pageSize: 10, showSizeChanger: false, hideOnSinglePage: true }}
          columns={[
            { title: 'Ngày mua', dataIndex: 'purchaseDate', fixed: 'left', render: formatDate },
            {
              title: 'Chủ sở hữu',
              dataIndex: 'owner',
              filters: OWNERS.map((owner) => ({ text: owner, value: owner })),
              onFilter: (owner, row) => row.owner === owner,
              render: (owner?: string | null) =>
                owner ? <Tag color={owner === 'Vợ' ? 'magenta' : 'geekblue'}>{owner}</Tag> : <span className="gc-unit">{UNASSIGNED}</span>,
            },
            { title: 'Loại', dataIndex: 'type' },
            { title: 'Số lượng', dataIndex: 'quantity', align: 'right', render: formatQuantity },
            { title: 'Giá mua / cây', dataIndex: 'price', align: 'right', render: formatMoney },
            { title: 'Thành tiền', dataIndex: 'capital', align: 'right', render: formatMoney },
            {
              title: priceTitle,
              dataIndex: 'currentPrice',
              align: 'right',
              render: (price: number | null) => (price === null ? '-' : formatMoney(price)),
            },
            {
              title: 'Giá trị hiện tại',
              dataIndex: 'value',
              align: 'right',
              render: (amount: number | null) => (amount === null ? '-' : formatMoney(amount)),
            },
            { title: 'Lãi / lỗ', key: 'profit', align: 'right', render: (_, row) => <Profit value={row.value} capital={row.capital} /> },
            {
              title: 'Thao tác',
              key: 'actions',
              fixed: wide ? 'right' : undefined,
              align: 'center',
              render: (_, row) => (
                <>
                  <Button type="text" icon={<EditOutlined />} aria-label="Sửa" onClick={() => setEditing(row)} />
                  <Popconfirm
                    title="Xóa lần mua này?"
                    okText="Xóa"
                    cancelText="Hủy"
                    okButtonProps={{ danger: true }}
                    onConfirm={() => remove(row.id)}
                  >
                    <Button type="text" danger icon={<DeleteOutlined />} aria-label="Xóa" />
                  </Popconfirm>
                </>
              ),
            },
          ]}
        />
      </section>

      <Modal
        title={
          <span className="fn-icon-text">
            {editing?.id ? <EditOutlined /> : <PlusOutlined />}
            {editing?.id ? 'Sửa lần mua vàng' : 'Thêm lần mua vàng'}
          </span>
        }
        open={editing !== null}
        onCancel={() => setEditing(null)}
        onOk={() => form.submit()}
        okText="Lưu"
        okButtonProps={{ icon: <SaveOutlined /> }}
        cancelText="Hủy"
        confirmLoading={saving}
        destroyOnClose
      >
        <Form
          form={form}
          layout="vertical"
          preserve={false}
          initialValues={
            editing ? { ...editing, purchaseDate: editing.purchaseDate ? dayjs(editing.purchaseDate) : dayjs() } : undefined
          }
          onFinish={submit}
          onValuesChange={(changed) => {
            // Doi loai vang khi them moi thi doi gia dien san, tru khi da tu nhap gia
            if (changed.type && !editing?.id && !form.isFieldTouched('price')) {
              form.setFieldsValue({ price: shopPrices[changed.type] });
            }
          }}
        >
          <Form.Item name="type" label="Loại vàng" rules={[{ required: true, message: 'Chọn loại vàng' }]}>
            <Select options={GOLD_TYPES} placeholder="Chọn loại" />
          </Form.Item>
          <Form.Item name="owner" label="Chủ sở hữu" rules={[{ required: true, message: 'Chọn chủ sở hữu' }]}>
            <Select options={OWNER_OPTIONS} placeholder="Vợ hoặc chồng" />
          </Form.Item>
          <Form.Item name="purchaseDate" label="Ngày mua" rules={[{ required: true, message: 'Chọn ngày mua' }]}>
            <DatePicker format="DD/MM/YYYY" className="fn-full" />
          </Form.Item>
          <Form.Item
            name="quantity"
            label="Số lượng (cây)"
            extra="1 chỉ = 0,1 cây"
            rules={[{ required: true, message: 'Nhập số cây' }]}
          >
            <InputNumber className="fn-full" min={0.1} max={999.9} step={0.1} precision={1} decimalSeparator="," />
          </Form.Item>
          <Form.Item
            name="price"
            label="Giá mua 1 cây"
            rules={[
              { required: true, message: 'Nhập giá mua' },
              { type: 'number', min: 1, message: 'Giá mua phải lớn hơn 0' },
            ]}
          >
            <MoneyInput max={9999999999} />
          </Form.Item>
          <Form.Item name="comment" label="Ghi chú">
            <Input.TextArea rows={2} maxLength={500} showCount />
          </Form.Item>
        </Form>
      </Modal>
    </Spin>
  );
};

export default GoldTab;
