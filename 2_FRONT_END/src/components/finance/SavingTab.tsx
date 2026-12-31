'use client';
import { Saving } from '@/interfaces/asset';
import { deleteSaving, getSavings, saveSaving } from '@/utils/apiService';
import {
  BankOutlined,
  ClockCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  PercentageOutlined,
  PlusOutlined,
  RiseOutlined,
  SaveOutlined,
} from '@ant-design/icons';
import { Button, DatePicker, Form, Grid, Input, InputNumber, message, Modal, Popconfirm, Select, Table, Tag } from 'antd';
import dayjs, { Dayjs } from 'dayjs';
import { useCallback, useEffect, useState } from 'react';
import { API_DATE_FORMAT, daysLeft, formatMoney, isClosed, OWNER_OPTIONS, OWNERS, UNASSIGNED } from './format';
import MoneyInput from './MoneyInput';

interface FormValues {
  name: string;
  owner: string;
  amount: number;
  depositDate: Dayjs;
  interestRate?: number;
  closedDate?: Dayjs; // ngay tat toan, ky han tinh tu ngay mo so den ngay nay
  comment?: string;
}

// Lai du kien khi dao han (lai don). Khong ky han hoac chua nhap lai suat thi khong tinh
const expectedInterest = (row: Saving) =>
  row.interestRate && row.termMonths ? (row.amount * row.interestRate * row.termMonths) / 1200 : 0;

const formatDate = (value?: string | null) => (value ? dayjs(value).format('DD/MM/YYYY') : '-');

const BANKS = ['VPBank', 'OCB', 'Techcombank', 'Vietcombank'];

// Ngay tat toan: lay ngay da luu, so cu chua co thi suy ra tu ky han
const endDate = (row: Saving) =>
  row.closedDate ??
  (row.termMonths ? dayjs(row.depositDate).add(row.termMonths, 'month').format(API_DATE_FORMAT) : null);

// So sap den han trong vong bao nhieu ngay thi to noi bat
const DUE_SOON = 30;

const CountDown = ({ row }: { row: Saving }) => {
  const end = endDate(row);
  if (!end || isClosed(row.closedDate)) return <span className="gc-unit">-</span>;
  const days = daysLeft(end);
  if (days <= 0) return <Tag color="red" className="fn-countdown">Đã đến hạn</Tag>;
  const color = days <= DUE_SOON ? 'red' : days <= 90 ? 'orange' : 'blue';
  return (
    <Tag color={color} className="fn-countdown" icon={<ClockCircleOutlined />}>
      Còn {days} ngày
    </Tag>
  );
};

// Gia tri dien san khi them so moi
const NEW_SAVING: Partial<Saving> = { name: BANKS[0], amount: 0, interestRate: 6, termMonths: 12, comment: 'Sổ của ' };

// Ky han tinh tron thang, le ngay thi lam tron
const termBetween = (start?: Dayjs, end?: Dayjs) =>
  start && end ? Math.round(end.startOf('day').diff(start.startOf('day'), 'month', true)) : null;

const toFormValues = (saving: Partial<Saving>) => {
  const depositDate = saving.depositDate ? dayjs(saving.depositDate) : dayjs();
  return {
    ...saving,
    depositDate,
    // So cu chua co ngay tat toan thi suy ra tu ky han
    closedDate: saving.closedDate
      ? dayjs(saving.closedDate)
      : saving.termMonths
        ? depositDate.add(saving.termMonths, 'month')
        : undefined,
  };
};

// onChanged: bao cho trang biet de tinh lai tong tai san
const SavingTab = ({ onChanged }: { onChanged: () => void }) => {
  const [rows, setRows] = useState<Saving[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<Saving> | null>(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm<FormValues>();
  // Man hinh hep khong ghim cot thao tac, tranh che het phan cuon
  const wide = Grid.useBreakpoint().md;
  const term = termBetween(Form.useWatch('depositDate', form), Form.useWatch('closedDate', form));

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // So dang gui len truoc, so sap den han dung dau
      const list = await getSavings();
      setRows(
        [...list].sort(
          (a, b) =>
            Number(isClosed(a.closedDate)) - Number(isClosed(b.closedDate)) ||
            (endDate(a) ?? '9999-12-31').localeCompare(endDate(b) ?? '9999-12-31')
        )
      );
    } catch (error: any) {
      message.error(`Không tải được sổ tiết kiệm: ${error.message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const submit = async (values: FormValues) => {
    const months = termBetween(values.depositDate, values.closedDate);
    setSaving(true);
    try {
      await saveSaving({
        ...values,
        id: editing?.id,
        termMonths: months || null, // duoi nua thang coi nhu khong ky han
        depositDate: values.depositDate.format(API_DATE_FORMAT),
        closedDate: values.closedDate ? values.closedDate.format(API_DATE_FORMAT) : null,
      });
      message.success(editing?.id ? 'Đã sửa sổ tiết kiệm' : 'Đã thêm sổ tiết kiệm');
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
      await deleteSaving(id);
      message.success('Đã xóa sổ tiết kiệm');
      load();
      onChanged();
    } catch (error: any) {
      message.error(error.message);
    }
  };

  // Chi tinh cac so chua tat toan
  const active = rows.filter((row) => !isClosed(row.closedDate));
  const total = active.reduce((sum, row) => sum + row.amount, 0);
  const interest = active.reduce((sum, row) => sum + expectedInterest(row), 0);
  // So dang gui co ngay tat toan gan nhat
  const next = active
    .flatMap((row) => {
      const end = endDate(row);
      return end ? [{ row, end, days: daysLeft(end) }] : [];
    })
    .sort((a, b) => a.days - b.days)[0];

  return (
    <>
      <div className="gc-stats fn-assets">
        <div className="gc-card gc-stat fn-year">
          <div className="gc-stat-label">
            <BankOutlined className="fn-stat-icon" />
            Tiền tiết kiệm đang sở hữu
          </div>
          <div className="gc-stat-value">{formatMoney(total)}</div>
          <div className="gc-unit">{active.length} sổ đang gửi</div>
        </div>
        <div className="gc-card gc-stat">
          <div className="gc-stat-label">
            <RiseOutlined className="fn-stat-icon" />
            Lãi dự kiến khi đáo hạn
          </div>
          <div className="gc-stat-value">{formatMoney(interest)}</div>
          <div className="gc-unit">Chỉ tính sổ có lãi suất và kỳ hạn</div>
        </div>
        <div className={`gc-card gc-stat${next && next.days <= DUE_SOON ? ' fn-due-card' : ''}`}>
          <div className="gc-stat-label">
            <ClockCircleOutlined className="fn-stat-icon" />
            Sổ sắp tất toán
          </div>
          <div className="gc-stat-value">{next ? (next.days <= 0 ? 'Đã đến hạn' : `Còn ${next.days} ngày`) : '-'}</div>
          <div className="gc-unit">
            {next
              ? `${next.row.name}${next.row.owner ? ` (${next.row.owner})` : ''} · ${formatMoney(next.row.amount)} · ${formatDate(next.end)}`
              : 'Không có sổ có kỳ hạn'}
          </div>
        </div>
      </div>

      <section className="gc-card">
        <div className="gc-card-head">
          <h3 className="fn-icon-text">
            <BankOutlined />
            Sổ tiết kiệm
          </h3>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing(NEW_SAVING)}>
            Thêm sổ tiết kiệm
          </Button>
        </div>
        <Table<Saving>
          dataSource={rows}
          rowKey="id"
          rowClassName={(row) => {
            const end = endDate(row);
            return end && !isClosed(row.closedDate) && daysLeft(end) <= DUE_SOON ? 'fn-row-due' : '';
          }}
          loading={loading}
          size="middle"
          scroll={{ x: 'max-content' }}
          pagination={{ pageSize: 10, showSizeChanger: false, hideOnSinglePage: true }}
          columns={[
            {
              title: 'Nơi gửi',
              dataIndex: 'name',
              fixed: 'left',
              render: (name: string) => (
                <span className="fn-icon-text">
                  <BankOutlined />
                  {name}
                </span>
              ),
            },
            {
              title: 'Chủ sở hữu',
              dataIndex: 'owner',
              filters: OWNERS.map((owner) => ({ text: owner, value: owner })),
              onFilter: (owner, row) => row.owner === owner,
              render: (owner?: string | null) =>
                owner ? <Tag color={owner === 'Vợ' ? 'magenta' : 'geekblue'}>{owner}</Tag> : <span className="gc-unit">{UNASSIGNED}</span>,
            },
            { title: 'Số tiền', dataIndex: 'amount', align: 'right', render: formatMoney },
            { title: 'Ngày mở sổ', dataIndex: 'depositDate', render: formatDate },
            {
              title: 'Lãi suất',
              dataIndex: 'interestRate',
              align: 'right',
              render: (rate: number | null) => (rate === null ? '-' : `${rate}%/năm`),
            },
            {
              title: 'Ngày tất toán',
              key: 'maturity',
              render: (_, row) => {
                const end = endDate(row);
                if (!end) return 'Không kỳ hạn';
                return row.termMonths ? `${formatDate(end)} (${row.termMonths} tháng)` : formatDate(end);
              },
            },
            {
              title: 'Còn lại',
              key: 'countdown',
              sorter: (a, b) => daysLeft(endDate(a) ?? '9999-12-31') - daysLeft(endDate(b) ?? '9999-12-31'),
              render: (_, row) => <CountDown row={row} />,
            },
            {
              title: 'Trạng thái',
              dataIndex: 'closedDate',
              render: (closed: string | null) =>
                isClosed(closed) ? <Tag>Đã tất toán</Tag> : <Tag color="green">Đang gửi</Tag>,
            },
            {
              title: 'Lãi cuối kỳ',
              key: 'interest',
              align: 'right',
              render: (_, row) =>
                expectedInterest(row) ? (
                  <span className="gc-up">+{formatMoney(expectedInterest(row))}</span>
                ) : (
                  <span className="gc-unit">{row.termMonths ? 'Chưa nhập lãi suất' : 'Không kỳ hạn'}</span>
                ),
            },
            {
              title: 'Nhận khi đáo hạn',
              key: 'payout',
              align: 'right',
              render: (_, row) => (expectedInterest(row) ? formatMoney(row.amount + expectedInterest(row)) : '-'),
            },
            { title: 'Ghi chú', dataIndex: 'comment', className: 'fn-comment' },
            {
              title: 'Thao tác',
              key: 'actions',
              fixed: wide ? 'right' : undefined,
              align: 'center',
              render: (_, row) => (
                <>
                  <Button type="text" icon={<EditOutlined />} aria-label="Sửa" onClick={() => setEditing(row)} />
                  <Popconfirm
                    title="Xóa sổ tiết kiệm này?"
                    okText="Xóa"
                    cancelText="Hủy"
                    okButtonProps={{ danger: true }}
                    onConfirm={() => remove(row.id!)}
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
            {editing?.id ? 'Sửa sổ tiết kiệm' : 'Thêm sổ tiết kiệm'}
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
          initialValues={editing ? toFormValues(editing) : undefined}
          onFinish={submit}
        >
          <Form.Item name="name" label="Nơi gửi" rules={[{ required: true, message: 'Chọn nơi gửi' }]}>
            <Select suffixIcon={<BankOutlined />} options={BANKS.map((bank) => ({ value: bank, label: bank }))} />
          </Form.Item>
          <Form.Item name="owner" label="Chủ sở hữu" rules={[{ required: true, message: 'Chọn chủ sở hữu' }]}>
            <Select options={OWNER_OPTIONS} placeholder="Vợ hoặc chồng" />
          </Form.Item>
          <Form.Item
            name="amount"
            label="Số tiền"
            rules={[
              { required: true, message: 'Nhập số tiền' },
              { type: 'number', min: 1, message: 'Số tiền phải lớn hơn 0' },
            ]}
          >
            <MoneyInput />
          </Form.Item>
          <Form.Item name="depositDate" label="Ngày mở sổ" rules={[{ required: true, message: 'Chọn ngày mở sổ' }]}>
            <DatePicker format="DD/MM/YYYY" className="fn-full" />
          </Form.Item>
          <Form.Item
            name="closedDate"
            label="Ngày tất toán"
            extra="Từ ngày này sổ không còn tính vào tổng. Để trống nếu gửi không kỳ hạn"
            dependencies={['depositDate']}
            rules={[
              ({ getFieldValue }) => ({
                validator: (_, end?: Dayjs) => {
                  const months = termBetween(getFieldValue('depositDate'), end);
                  const before = end && end.isBefore(getFieldValue('depositDate'), 'day');
                  return !before && (months === null || months <= 600)
                    ? Promise.resolve()
                    : Promise.reject(new Error('Ngày tất toán phải từ ngày mở sổ trở đi, tối đa 600 tháng'));
                },
              }),
            ]}
          >
            <DatePicker format="DD/MM/YYYY" className="fn-full" />
          </Form.Item>
          {/* Chi de xem: tu tinh tu ngay mo so den ngay tat toan */}
          <Form.Item label="Kỳ hạn">
            <Input
              disabled
              className="fn-term"
              prefix={<ClockCircleOutlined />}
              value={term ? `${term} tháng` : 'Không kỳ hạn'}
              aria-label="Kỳ hạn"
            />
          </Form.Item>
          <Form.Item name="interestRate" label="Lãi suất (%/năm)">
            <InputNumber prefix={<PercentageOutlined />} className="fn-full" min={0} max={100} step={0.1} decimalSeparator="." />
          </Form.Item>
          <Form.Item name="comment" label="Ghi chú">
            <Input.TextArea rows={2} maxLength={500} showCount />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
};

export default SavingTab;
