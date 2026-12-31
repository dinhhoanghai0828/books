'use client';
import { Saving } from '@/interfaces/asset';
import { deleteSaving, getSavings, saveSaving } from '@/utils/apiService';
import {
  BankOutlined,
  DeleteOutlined,
  EditOutlined,
  PercentageOutlined,
  PlusOutlined,
  RiseOutlined,
  SaveOutlined,
} from '@ant-design/icons';
import { Button, DatePicker, Form, Input, InputNumber, message, Modal, Popconfirm, Table, Tag } from 'antd';
import dayjs, { Dayjs } from 'dayjs';
import { useCallback, useEffect, useState } from 'react';
import { API_DATE_FORMAT, formatMoney, isClosed } from './format';
import MoneyInput from './MoneyInput';

interface FormValues {
  name: string;
  amount: number;
  depositDate: Dayjs;
  interestRate?: number;
  termMonths?: number;
  closedDate?: Dayjs;
  comment?: string;
}

// Lai du kien khi dao han (lai don). Khong ky han hoac chua nhap lai suat thi khong tinh
const expectedInterest = (row: Saving) =>
  row.interestRate && row.termMonths ? (row.amount * row.interestRate * row.termMonths) / 1200 : 0;

const formatDate = (value?: string | null) => (value ? dayjs(value).format('DD/MM/YYYY') : '-');

// Gia tri dien san khi them so moi. Lai suat de trong vi moi ngan hang moi khac
const NEW_SAVING: Partial<Saving> = { name: 'Sổ tiết kiệm', amount: 10000000, termMonths: 12 };

const toFormValues = (saving: Partial<Saving>) => ({
  ...saving,
  depositDate: saving.depositDate ? dayjs(saving.depositDate) : dayjs(),
  closedDate: saving.closedDate ? dayjs(saving.closedDate) : undefined,
});

// onChanged: bao cho trang biet de tinh lai tong tai san
const SavingTab = ({ onChanged }: { onChanged: () => void }) => {
  const [rows, setRows] = useState<Saving[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<Saving> | null>(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm<FormValues>();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await getSavings());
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
    setSaving(true);
    try {
      await saveSaving({
        ...values,
        id: editing?.id,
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

  return (
    <>
      <div className="gc-stats fn-stats">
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
      </div>

      <section className="gc-card">
        <div className="gc-card-head">
          <h3 className="fn-icon-text">
            <BankOutlined />
            Sổ tiết kiệm
          </h3>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing({ ...NEW_SAVING, name: rows[0]?.name ?? NEW_SAVING.name })}>
            Thêm sổ tiết kiệm
          </Button>
        </div>
        <Table<Saving>
          dataSource={rows}
          rowKey="id"
          loading={loading}
          size="middle"
          scroll={{ x: 'max-content' }}
          pagination={{ pageSize: 10, showSizeChanger: false, hideOnSinglePage: true }}
          columns={[
            {
              title: 'Nơi gửi',
              dataIndex: 'name',
              render: (name: string) => (
                <span className="fn-icon-text">
                  <BankOutlined />
                  {name}
                </span>
              ),
            },
            { title: 'Số tiền', dataIndex: 'amount', align: 'right', render: formatMoney },
            { title: 'Ngày gửi', dataIndex: 'depositDate', render: formatDate },
            {
              title: 'Lãi suất',
              dataIndex: 'interestRate',
              align: 'right',
              render: (rate: number | null) => (rate === null ? '-' : `${rate.toLocaleString('vi-VN')}%/năm`),
            },
            {
              title: 'Đáo hạn',
              key: 'maturity',
              render: (_, row) =>
                row.termMonths
                  ? `${formatDate(dayjs(row.depositDate).add(row.termMonths, 'month').format(API_DATE_FORMAT))} (${row.termMonths} tháng)`
                  : 'Không kỳ hạn',
            },
            {
              title: 'Trạng thái',
              dataIndex: 'closedDate',
              render: (closed: string | null) =>
                isClosed(closed) ? <Tag>Tất toán {formatDate(closed)}</Tag> : <Tag color="green">Đang gửi</Tag>,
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
          <Form.Item name="name" label="Nơi gửi" rules={[{ required: true, whitespace: true, message: 'Nhập nơi gửi' }]}>
            <Input prefix={<BankOutlined />} maxLength={200} placeholder="Ví dụ: Vietcombank, sổ 1" />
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
          <Form.Item name="depositDate" label="Ngày gửi" rules={[{ required: true, message: 'Chọn ngày gửi' }]}>
            <DatePicker format="DD/MM/YYYY" className="fn-full" />
          </Form.Item>
          <Form.Item name="interestRate" label="Lãi suất (%/năm)">
            <InputNumber prefix={<PercentageOutlined />} className="fn-full" min={0} max={100} step={0.1} decimalSeparator="," />
          </Form.Item>
          <Form.Item name="termMonths" label="Kỳ hạn (tháng)" extra="Để trống nếu gửi không kỳ hạn">
            <InputNumber className="fn-full" min={1} max={600} precision={0} />
          </Form.Item>
          <Form.Item name="closedDate" label="Ngày tất toán" extra="Chỉ nhập khi đã rút sổ. Từ ngày này sổ không còn tính vào tổng">
            <DatePicker format="DD/MM/YYYY" className="fn-full" />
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
