'use client';
import { highlightText } from '@/utils/highlight';
import { WordItem } from '@/interfaces/word';
import { updateWord } from '@/utils/apiService';
import { DeleteOutlined, EditOutlined } from '@ant-design/icons';
import {
    App,
    Button,
    Empty,
    Form,
    Input,
    Modal,
    Popconfirm,
    Skeleton,
    Space,
} from 'antd';
import { useState } from 'react';
import apiClient from '@/utils/apiClient';
import React from 'react';

// ============================================================
// WORDS LIST COMPONENT
// Hien thi danh sach tu voi cac chuc nang:
// - Highlight tu khop voi tu khoa tim kiem
// - Chinh sua tu
// - Xoa tu
// ============================================================

interface WordsListProps {
    words: WordItem[];
    loading: boolean;
    onRefresh: () => void;
    searchEng: string;
    searchVi: string;
}

const WordsList = React.memo(({
                                  words,
                                  loading,
                                  onRefresh,
                                  searchEng,
                                  searchVi,
                              }: WordsListProps) => {
    const { notification } = App.useApp();

    // State modal chinh sua
    const [editOpen, setEditOpen] = useState(false);
    const [editItem, setEditItem] = useState<WordItem | null>(null);
    const [editLoading, setEditLoading] = useState(false);
    const [editForm] = Form.useForm();

    // ============================================================
    // EDIT HANDLERS
    // ============================================================

    const handleOpenEdit = (item: WordItem) => {
        setEditItem(item);
        editForm.setFieldsValue({ eng: item.eng, vi: item.vi });
        setEditOpen(true);
    };

    const handleCancelEdit = () => {
        setEditOpen(false);
        setEditItem(null);
        editForm.resetFields();
    };

    const handleUpdate = async () => {
        if (!editItem) return;
        try {
            const values = await editForm.validateFields();
            setEditLoading(true);
            await updateWord(editItem.id, values.eng, values.vi);
            notification.success({
                message: 'Cập nhật thành công',
                placement: 'topRight',
                duration: 3,
                style: { backgroundColor: '#f6ffed', border: '1px solid #b7eb8f' },
            });
            handleCancelEdit();
            onRefresh();
        } catch (error: any) {
            if (error?.errorFields) return;
            notification.error({
                message: 'Cập nhật thất bại',
                description: error.message,
                placement: 'topRight',
                duration: 4,
                style: { backgroundColor: '#fff2f0', border: '1px solid #ffccc7' },
            });
        } finally {
            setEditLoading(false);
        }
    };

    // ============================================================
    // DELETE HANDLER
    // ============================================================

    const handleDelete = async (item: WordItem) => {
        try {
            await apiClient.delete(`/word/delete/${item.id}`);
            notification.success({
                message: `Đã xóa "${item.eng}"`,
                placement: 'topRight',
                duration: 3,
                style: { backgroundColor: '#f6ffed', border: '1px solid #b7eb8f' },
            });
            onRefresh();
        } catch (error: any) {
            notification.error({
                message: 'Xóa thất bại',
                description: error.message,
                placement: 'topRight',
                duration: 4,
                style: { backgroundColor: '#fff2f0', border: '1px solid #ffccc7' },
            });
        }
    };

    // ============================================================
    // RENDER
    // ============================================================

    return (
        <div className="words-inner">

            {loading && words.length === 0 ? (
                <div className="words-grid">
                    {Array.from({ length: 8 }, (_, i) => (
                        <div key={i} className="word-card is-skeleton">
                            <Skeleton active title={{ width: '50%' }} paragraph={{ rows: 1 }} />
                        </div>
                    ))}
                </div>
            ) : words.length > 0 ? (
                <div className="words-grid">
                    {words.map((item) => (
                        <article key={item.id} className="word-card">
                            <div className="word-eng">{highlightText(item.eng, searchEng)}</div>
                            <div className="word-vi">{highlightText(item.vi, searchVi)}</div>

                            {/* ID + nut sua/xoa */}
                            <div className="word-foot">
                                <span className="word-id">#{item.id}</span>
                                <div className="word-tools">
                                    <Button
                                        type="text"
                                        icon={<EditOutlined />}
                                        aria-label={`Sửa từ ${item.eng}`}
                                        onClick={() => handleOpenEdit(item)}
                                    />
                                    <Popconfirm
                                        title={`Xóa từ "${item.eng}"?`}
                                        description="Hành động này không thể hoàn tác."
                                        onConfirm={() => handleDelete(item)}
                                        okText="Xóa"
                                        cancelText="Hủy"
                                        okButtonProps={{ danger: true }}
                                    >
                                        <Button type="text" danger icon={<DeleteOutlined />} aria-label={`Xóa từ ${item.eng}`} />
                                    </Popconfirm>
                                </div>
                            </div>
                        </article>
                    ))}
                </div>
            ) : (
                <Empty className="words-empty" description="Không tìm thấy từ nào" />
            )}

            {/* Modal chinh sua */}
            <Modal
                title="Chỉnh sửa từ"
                open={editOpen}
                onCancel={handleCancelEdit}
                footer={
                    <div style={{ textAlign: 'center' }}>
                        <Space>
                            <Button onClick={handleCancelEdit}>Hủy</Button>
                            <Button type="primary" loading={editLoading} onClick={handleUpdate}>
                                Cập nhật
                            </Button>
                        </Space>
                    </div>
                }
            >
                <Form form={editForm} layout="vertical">
                    <Form.Item label="ID">
                        <Input value={editItem?.id ?? ''} disabled />
                    </Form.Item>
                    <Form.Item
                        label="Tiếng Anh"
                        name="eng"
                        rules={[{ required: true, message: 'Vui lòng nhập tiếng Anh' }]}
                    >
                        <Input size="large" />
                    </Form.Item>
                    <Form.Item
                        label="Tiếng Việt"
                        name="vi"
                        rules={[{ required: true, message: 'Vui lòng nhập tiếng Việt' }]}
                    >
                        <Input size="large" />
                    </Form.Item>
                </Form>
            </Modal>
        </div>
    );
});

WordsList.displayName = 'WordsList';

export default WordsList;
