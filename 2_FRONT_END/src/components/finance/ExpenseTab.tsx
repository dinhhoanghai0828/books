'use client';
import { Expense, ExpenseFilter, ExpenseSummary } from '@/interfaces/expense';
import {
  deleteExpense,
  getExpenseCategories,
  getExpenseSummary,
  saveExpense,
  searchExpenses,
} from '@/utils/apiService';
import { CategoryName } from './categoryIcons';
import { formatMoney } from './format';
import MoneyInput from './MoneyInput';
import {
  CalendarOutlined,
  DeleteOutlined,
  EditOutlined,
  PieChartOutlined,
  PlusOutlined,
  SaveOutlined,
  TrophyOutlined,
  UnorderedListOutlined,
  WalletOutlined,
} from '@ant-design/icons';
import {
  Button,
  DatePicker,
  Empty,
  Form,
  Input,
  message,
  Modal,
  Popconfirm,
  Progress,
  Segmented,
  Select,
  Table,
  Tag,
} from 'antd';
import dayjs, { Dayjs } from 'dayjs';
import { useCallback, useEffect, useRef, useState } from 'react';

// ============================================================
// KY XEM: ngay, thang, nam hoac khoang ngay tu chon
// ============================================================

type Mode = 'day' | 'month' | 'year' | 'range';

const MODES: { label: string; value: Mode }[] = [
  { label: 'Ngày', value: 'day' },
  { label: 'Tháng', value: 'month' },
  { label: 'Năm', value: 'year' },
  { label: 'Khoảng ngày', value: 'range' },
];

const API_DATE = 'YYYY-MM-DD';
const PAGE_SIZE = 10;
// Gia tri dien san khi them khoan chi moi
const DEFAULT_CATEGORY = 'AN_UONG';
const DEFAULT_AMOUNT = 50000;

const getPeriod = (mode: Mode, date: Dayjs, range: [Dayjs, Dayjs]): [Dayjs, Dayjs] =>
  mode === 'range' ? range : [date.startOf(mode), date.endOf(mode)];

const periodLabel = (mode: Mode, date: Dayjs, [from, to]: [Dayjs, Dayjs]) => {
  if (mode === 'day') return `ngày ${date.format('DD/MM/YYYY')}`;
  if (mode === 'month') return `tháng ${date.format('MM/YYYY')}`;
  if (mode === 'year') return `năm ${date.format('YYYY')}`;
  return `từ ${from.format('DD/MM/YYYY')} đến ${to.format('DD/MM/YYYY')}`;
};

const sum = (rows: ExpenseSummary[]) => rows.reduce((total, row) => total + row.amount, 0);
const countOf = (rows: ExpenseSummary[]) => rows.reduce((total, row) => total + row.count, 0);

// Bang tong tien theo ngay / thang / nam
const TotalsTable = ({
  title,
  rows,
  format,
  onSelect,
}: {
  title: string;
  rows: ExpenseSummary[];
  format: string;
  onSelect: (date: Dayjs) => void;
}) => (
  <section className="gc-card">
    <div className="gc-card-head">
      <h3 className="fn-icon-text">
        <CalendarOutlined />
        {title}
      </h3>
    </div>
    <Table
      dataSource={rows}
      rowKey="key"
      size="small"
      pagination={rows.length > 12 ? { pageSize: 12, showSizeChanger: false } : false}
      columns={[
        {
          title: 'Thời gian',
          dataIndex: 'key',
          render: (key: string) => (
            <Button type="link" className="fn-period" onClick={() => onSelect(dayjs(key))}>
              {dayjs(key).format(format)}
            </Button>
          ),
        },
        { title: 'Số khoản', dataIndex: 'count', align: 'right' },
        { title: 'Tổng tiền', dataIndex: 'amount', align: 'right', render: formatMoney },
      ]}
    />
  </section>
);

// ============================================================
// COMPONENT
// ============================================================

interface FormValues {
  expenseDate: Dayjs;
  category: string;
  amount: number;
  comment?: string;
}

interface PageData {
  items: Expense[];
  totalItems: number;
  byCategory: ExpenseSummary[];
  byTime: ExpenseSummary[];
  yearTotal: number;
  allYears: ExpenseSummary[];
}

const EMPTY_DATA: PageData = { items: [], totalItems: 0, byCategory: [], byTime: [], yearTotal: 0, allYears: [] };

const ExpenseTab = () => {
  const [categories, setCategories] = useState<Record<string, string>>({});
  const [mode, setMode] = useState<Mode>('month');
  const [date, setDate] = useState<Dayjs>(() => dayjs());
  const [range, setRange] = useState<[Dayjs, Dayjs]>(() => [dayjs().subtract(1, 'month'), dayjs()]);
  const [category, setCategory] = useState<string>();
  const [keyword, setKeyword] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PageData>(EMPTY_DATA);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm<FormValues>();
  // Chi nhan ket qua cua lan goi moi nhat
  const latestRequest = useRef(0);

  const period = getPeriod(mode, date, range);
  const startDate = period[0].format(API_DATE);
  const endDate = period[1].format(API_DATE);
  // Nam duoc tong ket: nam cua ngay dang chon, hoac nam cuoi cua khoang ngay
  const year = period[1].year();

  const load = useCallback(async () => {
    const requestId = ++latestRequest.current;
    const filter: ExpenseFilter = { startDate, endDate, category, keyword };
    setLoading(true);
    try {
      const [list, byCategory, byTime, yearRows, allYears] = await Promise.all([
        searchExpenses(filter, page, PAGE_SIZE),
        getExpenseSummary(filter, 'category'),
        getExpenseSummary(filter, mode === 'year' ? 'month' : 'day'),
        getExpenseSummary({ startDate: `${year}-01-01`, endDate: `${year}-12-31` }, 'year'),
        getExpenseSummary({}, 'year'),
      ]);
      if (requestId !== latestRequest.current) return;
      // Xoa dong cuoi cua trang thi lui ve trang truoc
      if (!list.data.length && page > 1) {
        setPage(page - 1);
        return;
      }
      setData({
        items: list.data,
        totalItems: list.totalElements,
        byCategory,
        byTime,
        yearTotal: sum(yearRows),
        allYears,
      });
    } catch (error: any) {
      if (requestId !== latestRequest.current) return;
      setData(EMPTY_DATA);
      message.error(`Không tải được dữ liệu chi tiêu: ${error.message}`);
    } finally {
      if (requestId === latestRequest.current) setLoading(false);
    }
  }, [startDate, endDate, category, keyword, page, mode, year]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    getExpenseCategories()
      .then(setCategories)
      .catch((error) => message.error(`Không tải được loại chi tiêu: ${error.message}`));
  }, []);

  const categoryOptions = Object.entries(categories).map(([value, name]) => ({
    value,
    label: <CategoryName code={value} name={name} />,
  }));

  // Doi dieu kien loc thi quay ve trang 1
  const changeView = (next: Mode, nextDate = date) => {
    setMode(next);
    setDate(nextDate);
    setPage(1);
  };

  const openForm = (expense?: Expense) => {
    // Them moi: mac dinh la hom nay, hoac ngay dang xem
    const defaultDate = mode === 'day' ? date : dayjs();
    setEditing(expense ?? { expenseDate: defaultDate.format(API_DATE), category: data.items[0]?.category ?? DEFAULT_CATEGORY, amount: DEFAULT_AMOUNT });
  };

  const submit = async (values: FormValues) => {
    setSaving(true);
    try {
      await saveExpense({ ...values, id: editing?.id, expenseDate: values.expenseDate.format(API_DATE) });
      message.success(editing?.id ? 'Đã sửa khoản chi' : 'Đã thêm khoản chi');
      setEditing(null);
      load();
    } catch (error: any) {
      message.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: number) => {
    try {
      await deleteExpense(id);
      message.success('Đã xóa khoản chi');
      load();
    } catch (error: any) {
      message.error(error.message);
    }
  };

  const total = sum(data.byCategory);
  const filtered = Boolean(category || keyword);

  return (
    <>
        {/* Bo loc */}
        <div className="gc-card gc-filters">
          <div className="gc-filter-row">
            <Segmented options={MODES} value={mode} onChange={(value) => changeView(value)} />
            {mode === 'range' ? (
              <DatePicker.RangePicker
                value={range}
                format="DD/MM/YYYY"
                allowClear={false}
                onChange={(values) => {
                  if (values?.[0] && values[1]) {
                    setRange([values[0], values[1]]);
                    setPage(1);
                  }
                }}
              />
            ) : (
              <DatePicker
                picker={mode === 'day' ? 'date' : mode}
                value={date}
                format={mode === 'day' ? 'DD/MM/YYYY' : mode === 'month' ? 'MM/YYYY' : 'YYYY'}
                allowClear={false}
                onChange={(value) => value && changeView(mode, value)}
              />
            )}
            <Select
              className="fn-category"
              placeholder="Tất cả loại chi tiêu"
              aria-label="Loại chi tiêu"
              allowClear
              options={categoryOptions}
              value={category}
              onChange={(value) => {
                setCategory(value);
                setPage(1);
              }}
            />
            <Input.Search
              className="fn-keyword"
              placeholder="Tìm trong ghi chú"
              aria-label="Từ khóa"
              allowClear
              onSearch={(value) => {
                setKeyword(value.trim());
                setPage(1);
              }}
            />
            <div className="gc-actions">
              <Button type="primary" icon={<PlusOutlined />} onClick={() => openForm()}>
                Thêm khoản chi
              </Button>
            </div>
          </div>
        </div>

        {/* Tong ket */}
        <div className="gc-stats fn-stats">
          <div className="gc-card gc-stat">
            <div className="gc-stat-label">
              <WalletOutlined className="fn-stat-icon" />
              Đã chi {periodLabel(mode, date, period)}
              {filtered ? ' (theo bộ lọc)' : ''}
            </div>
            <div className="gc-stat-value">{formatMoney(total)}</div>
            <div className="gc-unit">{countOf(data.byCategory)} khoản chi</div>
          </div>
          <div className="gc-card gc-stat fn-year">
            <div className="gc-stat-label">
              <TrophyOutlined className="fn-stat-icon" />
              Tổng kết năm {year}
            </div>
            <div className="gc-stat-value">{formatMoney(data.yearTotal)}</div>
            <div className="gc-unit">Tất cả các loại chi tiêu trong năm</div>
          </div>
        </div>

        <section className="gc-card">
          <div className="gc-card-head">
            <h3 className="fn-icon-text">
              <UnorderedListOutlined />
              Danh sách khoản chi
            </h3>
          </div>
          <Table<Expense>
            dataSource={data.items}
            rowKey="id"
            loading={loading}
            size="middle"
            scroll={{ x: 'max-content' }}
            pagination={{
              current: page,
              pageSize: PAGE_SIZE,
              total: data.totalItems,
              showSizeChanger: false,
              onChange: setPage,
            }}
            columns={[
              { title: 'Ngày', dataIndex: 'expenseDate', render: (value) => dayjs(value).format('DD/MM/YYYY') },
              { title: 'Loại', dataIndex: 'category', render: (value) => (
                <Tag>
                  <CategoryName code={value} name={categories[value]} />
                </Tag>
              ) },
              { title: 'Ghi chú', dataIndex: 'comment', className: 'fn-comment' },
              { title: 'Số tiền', dataIndex: 'amount', align: 'right', render: formatMoney },
              {
                title: 'Thao tác',
                key: 'actions',
                align: 'center',
                render: (_, expense) => (
                  <>
                    <Button type="text" icon={<EditOutlined />} aria-label="Sửa" onClick={() => openForm(expense)} />
                    <Popconfirm
                      title="Xóa khoản chi này?"
                      okText="Xóa"
                      cancelText="Hủy"
                      okButtonProps={{ danger: true }}
                      onConfirm={() => remove(expense.id!)}
                    >
                      <Button type="text" danger icon={<DeleteOutlined />} aria-label="Xóa" />
                    </Popconfirm>
                  </>
                ),
              },
            ]}
          />
        </section>

        <div className="gc-grid-2">
          <section className="gc-card">
            <div className="gc-card-head">
              <h3 className="fn-icon-text">
                <PieChartOutlined />
                Theo loại chi tiêu
              </h3>
            </div>
            {data.byCategory.length ? (
              data.byCategory.map((row) => (
                <div key={row.key} className="fn-share">
                  <div className="fn-share-head">
                    <CategoryName code={row.key} name={categories[row.key]} />
                    <strong>{formatMoney(row.amount)}</strong>
                  </div>
                  <Progress percent={Math.round((row.amount / total) * 1000) / 10} size="small" />
                </div>
              ))
            ) : (
              <Empty description="Chưa có khoản chi nào" />
            )}
          </section>

          {mode === 'year' ? (
            <TotalsTable
              title={`Theo tháng trong năm ${year}`}
              rows={data.byTime}
              format="[Tháng] MM/YYYY"
              onSelect={(value) => changeView('month', value)}
            />
          ) : (
            <TotalsTable
              title="Theo ngày"
              rows={data.byTime}
              format="DD/MM/YYYY"
              onSelect={(value) => changeView('day', value)}
            />
          )}
        </div>

        {mode === 'year' && (
          <TotalsTable
            title="Tổng chi qua các năm"
            rows={data.allYears}
            format="[Năm] YYYY"
            onSelect={(value) => changeView('year', value)}
          />
        )}

      <Modal
        title={
          <span className="fn-icon-text">
            {editing?.id ? <EditOutlined /> : <PlusOutlined />}
            {editing?.id ? 'Sửa khoản chi' : 'Thêm khoản chi'}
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
          initialValues={editing ? { ...editing, expenseDate: dayjs(editing.expenseDate) } : undefined}
          onFinish={submit}
        >
          <Form.Item name="expenseDate" label="Ngày chi" rules={[{ required: true, message: 'Chọn ngày chi' }]}>
            <DatePicker format="DD/MM/YYYY" className="fn-full" />
          </Form.Item>
          <Form.Item name="category" label="Loại chi tiêu" rules={[{ required: true, message: 'Chọn loại chi tiêu' }]}>
            <Select options={categoryOptions} placeholder="Chọn loại" />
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
          <Form.Item name="comment" label="Ghi chú">
            <Input.TextArea rows={2} maxLength={500} showCount />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
};

export default ExpenseTab;
