'use client';
import { insertWord, runWordGeneral } from '@/utils/apiService';
import { MinusCircleOutlined, PlusOutlined, SearchOutlined, SyncOutlined } from '@ant-design/icons';
import { App, Button, Form, Input, Modal, Space } from 'antd';
import { useState } from 'react';
import React from 'react';

// ============================================================
// WORDS SEARCH COMPONENT
// Component tim kiem va them tu moi voi cac chuc nang:
// - Tim kiem theo tieng Anh hoac tieng Viet
// - Them tu moi voi nhieu nghia (Form.List)
// - Tong hop du lieu tu (word-general)
// ============================================================

interface WordsSearchProps {
    onSearch: (eng: string, vi: string) => void;
    onWordAdded: () => void;
    total: number;
}

const WordsSearch = React.memo(({ onSearch, onWordAdded, total }: WordsSearchProps) => {
    const { notification } = App.useApp();

    const [searchEng, setSearchEng] = useState('');
    const [searchVi, setSearchVi] = useState('');
    const [loadingTonghop, setLoadingTonghop] = useState(false);
    const [addOpen, setAddOpen] = useState(false);
    const [addLoading, setAddLoading] = useState(false);
    const [addForm] = Form.useForm();

    // ============================================================
    // SEARCH HANDLERS
    // ============================================================

    const handleSearch = () => onSearch(searchEng.trim(), searchVi.trim());

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') handleSearch();
    };

    // ============================================================
    // TONG HOP HANDLER
    // Goi word-general, hien notification khi xong
    // ============================================================

    const handleTonghop = async () => {
        setLoadingTonghop(true);
        try {
            const msg = await runWordGeneral();
            notification.success({
                message: msg,
                description: 'Dữ liệu từ đã được tổng hợp.',
                placement: 'topRight',
                duration: 4,
                style: { backgroundColor: '#f6ffed', border: '1px solid #b7eb8f' },
            });
        } catch (error: any) {
            notification.error({
                message: 'Tổng hợp thất bại',
                description: error.message || 'Đã xảy ra lỗi, vui lòng thử lại.',
                placement: 'topRight',
                duration: 4,
                style: { backgroundColor: '#fff2f0', border: '1px solid #ffccc7' },
            });
        } finally {
            setLoadingTonghop(false);
        }
    };

    // ============================================================
    // ADD WORD HANDLERS
    // Them tu moi voi nhieu nghia (Form.List)
    // ============================================================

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
            notification.success({
                message: 'Thêm từ thành công',
                placement: 'topRight',
                duration: 3,
                style: { backgroundColor: '#f6ffed', border: '1px solid #b7eb8f' },
            });
            handleCancelAdd();
            onWordAdded();
        } catch (error: any) {
            if (error?.errorFields) return;
            notification.error({
                message: 'Thêm từ thất bại',
                description: error.message,
                placement: 'topRight',
                duration: 4,
                style: { backgroundColor: '#fff2f0', border: '1px solid #ffccc7' },
            });
        } finally {
            setAddLoading(false);
        }
    };

    // ============================================================
    // RENDER
    // ============================================================

    return (
        <>
            {/* Thanh cong cu: tieu de, nut thao tac va o tim kiem */}
            <div className="words-toolbar">
                <div className="words-inner">
                    <div className="words-heading">
                        <h1>Từ mới</h1>
                        {total > 0 && <span className="words-count">{total.toLocaleString('vi-VN')} từ</span>}
                        <div className="words-actions">
                            <Button type="primary" icon={<PlusOutlined />} onClick={handleOpenAdd}>
                                Thêm từ mới
                            </Button>
                            <Button
                                className="words-btn-merge"
                                icon={<SyncOutlined />}
                                loading={loadingTonghop}
                                onClick={handleTonghop}
                            >
                                Tổng hợp từ
                            </Button>
                        </div>
                    </div>

                    <div className="words-search">
                        <Input
                            value={searchEng}
                            onChange={(e) => setSearchEng(e.target.value)}
                            onKeyDown={handleKeyDown}
                            prefix={<SearchOutlined />}
                            placeholder="Tìm tiếng Anh"
                            allowClear
                            onClear={() => { setSearchEng(''); onSearch('', searchVi); }}
                            size="large"
                        />
                        <Input
                            value={searchVi}
                            onChange={(e) => setSearchVi(e.target.value)}
                            onKeyDown={handleKeyDown}
                            prefix={<SearchOutlined />}
                            placeholder="Tìm tiếng Việt"
                            allowClear
                            onClear={() => { setSearchVi(''); onSearch(searchEng, ''); }}
                            size="large"
                        />
                        <Button type="primary" size="large" onClick={handleSearch}>
                            Tìm kiếm
                        </Button>
                    </div>
                </div>
            </div>

            {/* Modal them tu moi — Form.List cho nhieu nghia */}
            <Modal
                title="Thêm từ mới"
                open={addOpen}
                onCancel={handleCancelAdd}
                footer={
                    <div style={{ textAlign: 'center' }}>
                        <Space>
                            <Button onClick={handleCancelAdd}>Hủy</Button>
                            <Button
                                type="primary"
                                loading={addLoading}
                                onClick={handleAdd}
                            >
                                Thêm mới
                            </Button>
                        </Space>
                    </div>
                }
            >
                <Form form={addForm} layout="vertical">
                    <Form.Item
                        label="Từ tiếng Anh"
                        name="eng"
                        rules={[{ required: true, message: 'Vui lòng nhập từ tiếng Anh' }]}
                    >
                        <Input placeholder="Nhập từ tiếng Anh..." size="large" />
                    </Form.Item>

                    <Form.List name="viList" initialValue={[{ vi: '' }]}>
                        {(fields, { add, remove }) => (
                            <>
                                {fields.map((field, index) => (
                                    <Form.Item
                                        key={field.key}
                                        label={index === 0 ? 'Nghĩa tiếng Việt' : ''}
                                        required={index === 0}
                                    >
                                        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                                            <Form.Item
                                                name={[field.name, 'vi']}
                                                noStyle
                                                rules={index === 0 ? [{ required: true, message: 'Vui lòng nhập nghĩa' }] : []}
                                            >
                                                <Input placeholder={`Nghĩa ${index + 1}...`} style={{ flex: 1 }} />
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
                                        Thêm nghĩa
                                    </Button>
                                </Form.Item>
                            </>
                        )}
                    </Form.List>
                </Form>
            </Modal>
        </>
    );
});

WordsSearch.displayName = 'WordsSearch';

export default WordsSearch;
