'use client';
import { getSuggestions, runContentsExport, insertWord } from '@/utils/apiService';
import { Word } from '@/interfaces/word';
import { App, AutoComplete, Button, Form, Input, Modal, notification, Select, Space } from 'antd';
import { MinusCircleOutlined, PlusOutlined, SearchOutlined, SyncOutlined } from '@ant-design/icons';
import debounce from 'lodash.debounce';
import { useEffect, useMemo, useRef, useState } from 'react';
import React from 'react';

// ============================================================
// HOME SEARCH COMPONENT
// Component tim kiem cau noi tren trang chu voi cac chuc nang:
// - Tim kiem theo tieng Anh hoac tieng Viet
// - AutoComplete goi y tu khi nhap
// - Chon toc do phat audio
// - Tong hop du lieu (word-general + contents-export)
// ============================================================

// Danh sach toc do phat co the chon
const SPEED_OPTIONS = [
  { value: '60%', label: '60%' },
  { value: '80%', label: '80%' },
  { value: '100%', label: '100%' },
  { value: '120%', label: '120%' },
  { value: '150%', label: '150%' },
  { value: '200%', label: '200%' },
];

// Danh sach trang thai review
const REVIEW_STATUS_OPTIONS = [
  { value: 'all', label: 'Tất cả' },
  { value: 'approved', label: 'Đã duyệt' },
  { value: 'not_approved', label: 'Chưa duyệt' },
];

interface HomeSearchProps {
  onSearch: (searchEn: string, searchVi: string, reviewStatus?: string) => void;
  onSelectChange: (value: string) => void;
  onWordAdded?: () => void;
  total?: number;
}

const HomeSearch = React.memo(({
  onSearch,
  onSelectChange,
  onWordAdded,
  total = 0,
}: HomeSearchProps) => {
  const { message } = App.useApp();
  const [searchValueEn, setSearchValueEn] = useState('');
  const [searchValueVi, setSearchValueVi] = useState('');
  const [suggestionsEn, setSuggestionsEn] = useState<string[]>([]);
  const [suggestionsVi, setSuggestionsVi] = useState<string[]>([]);
  const [selectedSpeed, setSelectedSpeed] = useState('100%');
  const [reviewStatus, setReviewStatus] = useState('all');
  const [loadingTonghop, setLoadingTonghop] = useState(false);
  const [notifApi, notifContextHolder] = notification.useNotification({
    top: 80,
  });

  // State cho modal them tu moi
  const [addOpen, setAddOpen] = useState(false);
  const [addLoading, setAddLoading] = useState(false);
  const [addForm] = Form.useForm();

  // Chi nhan goi y cua lan go moi nhat
  const latestEn = useRef(0);
  const latestVi = useRef(0);

  // Lay goi y tu tieng Anh (debounce 300ms)
  const fetchEn = useMemo(
    () =>
      debounce(async (value: string) => {
        const id = ++latestEn.current;
        const results: Word[] = value.trim() ? await getSuggestions(value, '') : [];
        if (id === latestEn.current) setSuggestionsEn(results.map((item) => item.eng));
      }, 300),
    []
  );

  // Lay goi y tu tieng Viet (debounce 300ms)
  const fetchVi = useMemo(
    () =>
      debounce(async (value: string) => {
        const id = ++latestVi.current;
        const results: Word[] = value.trim() ? await getSuggestions('', value) : [];
        if (id === latestVi.current) setSuggestionsVi(results.map((item) => item.vi));
      }, 300),
    []
  );

  useEffect(() => () => {
    fetchEn.cancel();
    fetchVi.cancel();
  }, [fetchEn, fetchVi]);

  // Xu ly thay doi o nhap tieng Anh
  const handleChangeEn = (value: string) => {
    setSearchValueEn(value);
    fetchEn(value);
  };

  // Xu ly thay doi o nhap tieng Viet
  const handleChangeVi = (value: string) => {
    setSearchValueVi(value);
    fetchVi(value);
  };

  // Thuc hien tim kiem voi gia tri hien tai
  const handleSearch = () => {
    onSearch(searchValueEn.trim(), searchValueVi.trim(), reviewStatus);
  };

  // Xu ly phim Enter de tim kiem nhanh
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleSearch();
  };

  // Cap nhat toc do phat va thong bao cho parent
  const handleSpeedChange = (value: string) => {
    setSelectedSpeed(value);
    onSelectChange(value);
  };

  // Goi lan luot 2 API: word-general roi contents-export
  const handleTonghop = async () => {
    setLoadingTonghop(true);
    try {
      const msgExport = await runContentsExport();
      notifApi.success({
        message: msgExport,
        description: 'Noi dung da duoc luu lai.',
        placement: 'topRight',
        duration: 3,
        style: { backgroundColor: '#f6ffed', border: '1px solid #b7eb8f' },
      });
    } catch (error: any) {
      // message.error('Tổng hợp thất bại: ' + error.message);
      notifApi.error({
        message: 'Cap nhat that bai',
        description: error.message || 'Da xay ra loi, vui long thu lai.',
        placement: 'topRight',
        duration: 4,
        style: { backgroundColor: '#fff2f0', border: '1px solid #ffccc7' },
      });
    } finally {
      setLoadingTonghop(false);
    }
  };

  // Handlers cho modal them tu moi
  const handleOpenAdd = () => {
    addForm.resetFields();
    setAddOpen(true);
  };

  const handleCancelAdd = () => {
    setAddOpen(false);
    addForm.resetFields();
  };

  const handleAdd = async () => {
    try {
      const values = await addForm.validateFields();
      const viList: string[] = values.viList
        .map((it: { vi: string }) => it.vi?.trim())
        .filter(Boolean);
      if (!viList.length) {
        addForm.setFields([{ name: ['viList', 0, 'vi'], errors: ['Vui lòng nhập ít nhất 1 nghĩa'] }]);
        return;
      }
      setAddLoading(true);
      await insertWord(values.eng.trim(), viList);
      notifApi.success({
        message: 'Them tu thanh cong',
        placement: 'topRight',
        duration: 3,
        style: { backgroundColor: '#f6ffed', border: '1px solid #b7eb8f' },
      });
      handleCancelAdd();
      // Trigger search to refresh content with new word highlighted
      onWordAdded?.();
    } catch (error: any) {
      if (error?.errorFields) return;
      notifApi.error({
        message: 'Them tu that bai',
        description: error.message,
        placement: 'topRight',
        duration: 4,
        style: { backgroundColor: '#fff2f0', border: '1px solid #ffccc7' },
      });
    } finally {
      setAddLoading(false);
    }
  };

  return (
    <section className="hm-search">
      {notifContextHolder}
      <header className="hm-hero">
        <h1>Tìm kiếm câu nói</h1>
        <p>{total.toLocaleString('vi-VN')} câu · Bôi đen một từ để tra nghĩa</p>
      </header>

      <div className="hm-panel">
        {/* Hai o tim kiem tieng Anh / tieng Viet + nut tim */}
        <div className="hm-query">
        <AutoComplete
          className="hm-field"
          value={searchValueEn}
          onChange={handleChangeEn}
          onSelect={(value) => setSearchValueEn(value)}
          onClear={() => setSearchValueEn('')}
          options={suggestionsEn.map((item) => ({ value: item }))}
        >
          <Input
            prefix={<span className="hm-lang">EN</span>}
            placeholder="Nhập câu tiếng Anh"
            allowClear
            onKeyDown={handleKeyDown}
          />
        </AutoComplete>
        <AutoComplete
          className="hm-field"
          value={searchValueVi}
          onChange={handleChangeVi}
          onSelect={(value) => setSearchValueVi(value)}
          onClear={() => setSearchValueVi('')}
          options={suggestionsVi.map((item) => ({ value: item }))}
        >
          <Input
            prefix={<span className="hm-lang">VI</span>}
            placeholder="Nhập câu tiếng Việt"
            allowClear
            onKeyDown={handleKeyDown}
          />
        </AutoComplete>
          <Button type="primary" size="large" icon={<SearchOutlined />} onClick={handleSearch} className="hm-submit">
            Tìm
          </Button>
        </div>

        {/* Bo loc va tac vu */}
        <div className="hm-controls">
          <label className="hm-control">
            <span>Trạng thái</span>
            <Select value={reviewStatus} onChange={setReviewStatus} options={REVIEW_STATUS_OPTIONS} />
          </label>
          <label className="hm-control">
            <span>Tốc độ</span>
            <Select value={selectedSpeed} onChange={handleSpeedChange} options={SPEED_OPTIONS} />
          </label>
          <div className="hm-actions">
            <Button icon={<PlusOutlined />} onClick={handleOpenAdd}>
              Thêm từ mới
            </Button>
            <Button icon={<SyncOutlined />} onClick={handleTonghop} loading={loadingTonghop}>
              Tổng hợp câu
            </Button>
          </div>
        </div>
      </div>

      {/* Modal them tu moi */}
      <Modal
        title="Them tu moi"
        open={addOpen}
        onCancel={handleCancelAdd}
        footer={
          <div style={{ textAlign: 'center' }}>
            <Space>
              <Button onClick={handleCancelAdd}>Huy</Button>
              <Button
                type="primary"
                loading={addLoading}
                onClick={handleAdd}
                style={{ backgroundColor: '#6f4528', borderColor: '#6f4528' }}
              >
                Them moi
              </Button>
            </Space>
          </div>
        }
      >
        <Form form={addForm} layout="vertical">
          <Form.Item
            label="Tu tieng Anh"
            name="eng"
            rules={[{ required: true, message: 'Vui long nhap tu tieng Anh' }]}
          >
            <Input placeholder="Nhap tu tieng Anh..." size="large" />
          </Form.Item>

          <Form.List name="viList" initialValue={[{ vi: '' }]}>
            {(fields, { add, remove }) => (
              <>
                {fields.map((field, index) => (
                  <Form.Item
                    key={field.key}
                    label={index === 0 ? 'Nghia tieng Viet' : ''}
                    required={index === 0}
                  >
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <Form.Item
                        name={[field.name, 'vi']}
                        noStyle
                        rules={index === 0 ? [{ required: true, message: 'Vui long nhap nghia' }] : []}
                      >
                        <Input placeholder={`Nghia ${index + 1}...`} style={{ flex: 1 }} />
                      </Form.Item>
                      {fields.length > 1 && (
                        <MinusCircleOutlined
                          onClick={() => remove(field.name)}
                          style={{ color: '#ff4d4f', fontSize: 18, cursor: 'pointer' }}
                        />
                      )}
                    </div>
                  </Form.Item>
                ))}
                <Form.Item>
                  <Button
                    type="dashed"
                    onClick={() => add({ vi: '' })}
                    icon={<PlusOutlined />}
                    block
                  >
                    Them nghia
                  </Button>
                </Form.Item>
              </>
            )}
          </Form.List>
        </Form>
      </Modal>
    </section>
  );
});

HomeSearch.displayName = 'HomeSearch';

export default HomeSearch;
