import { Volume } from '@/interfaces/volume';
import { CheckOutlined, EditOutlined, DownloadOutlined, BookOutlined, FilePdfOutlined, FileWordOutlined, DownOutlined, CloseOutlined, AuditOutlined } from '@ant-design/icons';
import { Button, Checkbox, Empty, Form, Input, Modal, Select, Spin, notification, Dropdown } from 'antd';
import { Content } from 'antd/es/layout/layout';
import Link from 'next/link';
import { useParams, usePathname } from 'next/navigation';
import { useState } from 'react';
import { updateVolume, runVolumesExport, markAsRead, markAsUnread, downloadVolumeWord, downloadVolumePdf, downloadSelectedVolumesWord, downloadSelectedVolumesWordEnglish } from '@/utils/apiService';

import ReviewVolumeModal from './ReviewVolumeModal';
import { lessonFont } from '@/utils/fonts';
import '@/styles/volume-list.css';

interface VolumeContentComponentProps {
  volumes: Volume[];
  loading: boolean;
  onVolumeUpdate?: () => void;
}

// Hien thi danh sach cac tap duoi dang luoi 2 cot, moi tap la 1 link den trang noi dung
const VolumeContentComponent = ({ volumes, loading, onVolumeUpdate }: VolumeContentComponentProps) => {
  const params = useParams();
  const pathname = usePathname();
  const { categorySlug, subcategorySlug, bookSlug } = params;
  // URL 2 cap (/cat/subcat) khong co bookSlug — khi do subcategorySlug chinh la book slug
  const resolvedBookSlug = (Array.isArray(bookSlug) ? bookSlug[0] : bookSlug)
    ?? (Array.isArray(subcategorySlug) ? subcategorySlug[0] : subcategorySlug);
  // basePath = pathname hiện tại, dùng để build link tới volume (tránh undefined khi URL ít segment)
  const basePath = pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingVolume, setEditingVolume] = useState<Volume | null>(null);
  const [editLoading, setEditLoading] = useState(false);
  const [editForm] = Form.useForm();
  const [notifApi, notifContextHolder] = notification.useNotification({
    top: 80,
  });
  const [exportLoading, setExportLoading] = useState(false);
  const [markReadLoading, setMarkReadLoading] = useState<string | null>(null);
  const [checkedLoading, setCheckedLoading] = useState<string | null>(null);
  const [reviewLoading, setReviewLoading] = useState<string | null>(null);
  const [downloadLoading, setDownloadLoading] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [selectModalOpen, setSelectModalOpen] = useState(false);
  const [selectedVolumes, setSelectedVolumes] = useState<string[]>([]);
  const [downloadSelectedLoading, setDownloadSelectedLoading] = useState(false);
  const [downloadEnglishOnlyLoading, setDownloadEnglishOnlyLoading] = useState(false);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [exportMode, setExportMode] = useState<'full' | 'english'>('full');

  const handleOpenEdit = (volume: Volume, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setEditingVolume(volume);
    editForm.setFieldsValue({
      id: volume.id,
      eng: volume.eng,
      vi: volume.vi,
      startTime: volume.startTime,
      endTime: volume.endTime,
      isLanguageApproved: volume.isLanguageApproved,
      isReviewCompleted: volume.isReviewCompleted,
    });
    setEditModalOpen(true);
  };

  const handleCancelEdit = () => {
    setEditModalOpen(false);
    setEditingVolume(null);
    editForm.resetFields();
  };

  const handleUpdate = async () => {
    if (!editingVolume) return;
    try {
      const values = await editForm.validateFields();
      setEditLoading(true);
      await updateVolume(values.id, values.eng, values.vi, values.startTime, values.endTime, values.isLanguageApproved, values.isReviewCompleted);
      notifApi.success({
        message: 'Cap nhat thanh cong',
        description: 'Thong tin tap da duoc luu lai.',
        placement: 'topRight',
        duration: 3,
        style: { backgroundColor: '#f6ffed', border: '1px solid #b7eb8f' },
      });
      handleCancelEdit();
      onVolumeUpdate?.();
    } catch (error: any) {
      if (error?.errorFields) return;
      notifApi.error({
        message: 'Cap nhat that bai',
        description: error.message || 'Da xay ra loi, vui long thu lai.',
        placement: 'topRight',
        duration: 4,
        style: { backgroundColor: '#fff2f0', border: '1px solid #ffccc7' },
      });
    } finally {
      setEditLoading(false);
    }
  };

  const handleVolumesExport = async () => {
    try {
      setExportLoading(true);
      const message = await runVolumesExport();
      notifApi.success({
        message: 'Xuat SQL thanh cong',
        description: message,
        placement: 'topRight',
        duration: 3,
        style: { backgroundColor: '#f6ffed', border: '1px solid #b7eb8f' },
      });
    } catch (error: any) {
      notifApi.error({
        message: 'Xuat SQL that bai',
        description: error.message || 'Da xay ra loi, vui long thu lai.',
        placement: 'topRight',
        duration: 4,
        style: { backgroundColor: '#fff2f0', border: '1px solid #ffccc7' },
      });
    } finally {
      setExportLoading(false);
    }
  };

  const handleMarkAsRead = async (volume: Volume, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      setMarkReadLoading(volume.slug);
      await markAsRead(volume.slug);
      notifApi.success({
        message: 'Danh dau thanh cong',
        description: 'Tập đã được đánh dấu là đã đọc xong.',
        placement: 'topRight',
        duration: 3,
        style: { backgroundColor: '#f6ffed', border: '1px solid #b7eb8f' },
      });
      onVolumeUpdate?.();
    } catch (error: any) {
      notifApi.error({
        message: 'Danh dau that bai',
        description: error.message || 'Da xay ra loi, vui long thu lai.',
        placement: 'topRight',
        duration: 4,
        style: { backgroundColor: '#fff2f0', border: '1px solid #ffccc7' },
      });
    } finally {
      setMarkReadLoading(null);
    }
  };

  const handleMarkAsUnread = async (volume: Volume, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      setMarkReadLoading(volume.slug);
      await markAsUnread(volume.slug);
      notifApi.success({
        message: 'Danh dau thanh cong',
        description: 'Tập đã được đánh dấu là chưa đọc.',
        placement: 'topRight',
        duration: 3,
        style: { backgroundColor: '#f6ffed', border: '1px solid #b7eb8f' },
      });
      onVolumeUpdate?.();
    } catch (error: any) {
      notifApi.error({
        message: 'Danh dau that bai',
        description: error.message || 'Da xay ra loi, vui long thu lai.',
        placement: 'topRight',
        duration: 4,
        style: { backgroundColor: '#fff2f0', border: '1px solid #ffccc7' },
      });
    } finally {
      setMarkReadLoading(null);
    }
  };

  const handleToggleChecked = async (volume: Volume, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      setCheckedLoading(volume.slug);
      const newIsLanguageApproved = volume.isLanguageApproved === 1 ? 0 : 1;
      await updateVolume(volume.id, volume.eng, volume.vi, volume.startTime, volume.endTime, newIsLanguageApproved, volume.isReviewCompleted);
      notifApi.success({
        message: 'Cap nhat thanh cong',
        description: `Tập đã được đánh dấu là ${newIsLanguageApproved === 1 ? 'đã dịch' : 'chưa dịch'}.`,
        placement: 'topRight',
        duration: 3,
        style: { backgroundColor: '#f6ffed', border: '1px solid #b7eb8f' },
      });
      onVolumeUpdate?.();
    } catch (error: any) {
      notifApi.error({
        message: 'Cap nhat that bai',
        description: error.message || 'Da xay ra loi, vui long thu lai.',
        placement: 'topRight',
        duration: 4,
        style: { backgroundColor: '#fff2f0', border: '1px solid #ffccc7' },
      });
    } finally {
      setCheckedLoading(null);
    }
  };

  const handleToggleReview = async (volume: Volume, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      setReviewLoading(volume.slug);
      const newIsReviewCompleted = volume.isReviewCompleted === 1 ? 0 : 1;
      await updateVolume(volume.id, volume.eng, volume.vi, volume.startTime, volume.endTime, volume.isLanguageApproved, newIsReviewCompleted);
      notifApi.success({
        message: 'Cap nhat thanh cong',
        description: `Tập đã được đánh dấu là ${newIsReviewCompleted === 1 ? 'đã duyệt' : 'chưa duyệt'}.`,
        placement: 'topRight',
        duration: 3,
        style: { backgroundColor: '#f6ffed', border: '1px solid #b7eb8f' },
      });
      onVolumeUpdate?.();
    } catch (error: any) {
      notifApi.error({
        message: 'Cap nhat that bai',
        description: error.message || 'Da xay ra loi, vui long thu lai.',
        placement: 'topRight',
        duration: 4,
        style: { backgroundColor: '#fff2f0', border: '1px solid #ffccc7' },
      });
    } finally {
      setReviewLoading(null);
    }
  };

  const handleDownloadWord = async () => {
    try {
      setDownloadLoading(true);
      // Download all volumes for this book as a single Word file
      const slug = resolvedBookSlug;
      await downloadVolumeWord(slug || '');
      notifApi.success({
        message: 'Download thanh cong',
        description: 'File Word da duoc tai xuong.',
        placement: 'topRight',
        duration: 3,
        style: { backgroundColor: '#f6ffed', border: '1px solid #b7eb8f' },
      });
    } catch (error: any) {
      notifApi.warning({
        message: 'Download that bai',
        description: 'Chuc nang nay can backend ho tro. Vui long kiem tra API.',
        placement: 'topRight',
        duration: 4,
        style: { backgroundColor: '#fff2f0', border: '1px solid #ffccc7' },
      });
    } finally {
      setDownloadLoading(false);
    }
  };

  const handleDownloadPdf = async () => {
    try {
      setPdfLoading(true);
      // Download all volumes for this book as a single PDF file
      const slug = resolvedBookSlug;
      await downloadVolumePdf(slug || '');
      notifApi.success({
        message: 'Download thanh cong',
        description: 'File PDF da duoc tai xuong.',
        placement: 'topRight',
        duration: 3,
        style: { backgroundColor: '#f6ffed', border: '1px solid #b7eb8f' },
      });
    } catch (error: any) {
      notifApi.warning({
        message: 'Download that bai',
        description: 'Chuc nang nay can backend ho tro. Vui long kiem tra API.',
        placement: 'topRight',
        duration: 4,
        style: { backgroundColor: '#fff2f0', border: '1px solid #ffccc7' },
      });
    } finally {
      setPdfLoading(false);
    }
  };

  const handleDownloadSelectedWord = async () => {
    if (selectedVolumes.length === 0) {
      notifApi.warning({
        message: 'Canh bao',
        description: 'Vui long chon it nhat mot volume de export.',
        placement: 'topRight',
        duration: 3,
        style: { backgroundColor: '#fffbe6', border: '1px solid #ffe58f' },
      });
      return;
    }

    try {
      const slug = resolvedBookSlug;

      if (exportMode === 'full') {
        setDownloadSelectedLoading(true);
        await downloadSelectedVolumesWord(slug || '', selectedVolumes);
        notifApi.success({
          message: 'Download thanh cong',
          description: `File Word da duoc tai xuong (${selectedVolumes.length} volumes).`,
          placement: 'topRight',
          duration: 3,
          style: { backgroundColor: '#f6ffed', border: '1px solid #b7eb8f' },
        });
      } else {
        setDownloadEnglishOnlyLoading(true);
        await downloadSelectedVolumesWordEnglish(slug || '', selectedVolumes);
        notifApi.success({
          message: 'Download thanh cong',
          description: `File Word (Tiếng Anh) da duoc tai xuong (${selectedVolumes.length} volumes).`,
          placement: 'topRight',
          duration: 3,
          style: { backgroundColor: '#f6ffed', border: '1px solid #b7eb8f' },
        });
      }

      setSelectModalOpen(false);
      setSelectedVolumes([]);
    } catch (error: any) {
      notifApi.error({
        message: 'Download that bai',
        description: error.message || 'Da xay ra loi, vui long thu lai.',
        placement: 'topRight',
        duration: 4,
        style: { backgroundColor: '#fff2f0', border: '1px solid #ffccc7' },
      });
    } finally {
      setDownloadSelectedLoading(false);
      setDownloadEnglishOnlyLoading(false);
    }
  };

  const downloadMenuItems = [
    {
      key: 'word',
      label: (
        <span>
          {downloadSelectedLoading ? 'Đang download...' : 'Download Word'}
        </span>
      ),
      onClick: () => {
        setExportMode('full');
        setSelectModalOpen(true);
      },
      disabled: downloadSelectedLoading || pdfLoading || downloadEnglishOnlyLoading,
      icon: <FileWordOutlined />,
    },
    {
      key: 'word-english',
      label: (
        <span>
          {downloadEnglishOnlyLoading ? 'Đang download...' : 'Download Word (Tiếng Anh)'}
        </span>
      ),
      onClick: () => {
        setExportMode('english');
        setSelectModalOpen(true);
      },
      disabled: downloadSelectedLoading || pdfLoading || downloadEnglishOnlyLoading,
      icon: <FileWordOutlined />,
    },
    {
      key: 'pdf',
      label: (
        <span>
          {pdfLoading ? 'Đang download...' : 'Download PDF'}
        </span>
      ),
      onClick: handleDownloadPdf,
      disabled: downloadSelectedLoading || pdfLoading || downloadEnglishOnlyLoading,
      icon: <FilePdfOutlined />,
    },
  ];

  const readCount = volumes.filter((v) => v.isRead === 1).length;
  const reviewedCount = volumes.filter((v) => v.isReviewCompleted === 1).length;

  return (
    <Content className={`vl-page ${lessonFont.className}`}>
      {notifContextHolder}
      <div className="vl-sticky">
        <header className="vl-hero">
          <div>
            <h1>{(resolvedBookSlug || '').replace(/-/g, ' ')}</h1>
            <p>{volumes.length} bài đọc · {reviewedCount} bài đã duyệt</p>
          </div>
          <div className="vl-progress">
            Đã đọc {readCount}/{volumes.length} bài
            <div className="vl-bar">
              <span style={{ width: `${volumes.length ? (readCount / volumes.length) * 100 : 0}%` }} />
            </div>
          </div>
        </header>

        <div className="vl-toolbar">
          <Button
            icon={<DownloadOutlined />}
            onClick={handleVolumesExport}
            loading={exportLoading}
            style={{ color: '#6f4528', borderColor: '#d9ccbb', background: '#efe9e1' }}
          >
            Cập nhật Volume
          </Button>
          <Dropdown menu={{ items: downloadMenuItems }} trigger={['click']}>
            <Button icon={<DownloadOutlined />}>
              Tác vụ <DownOutlined />
            </Button>
          </Dropdown>
          <Button type="primary" icon={<AuditOutlined />} onClick={() => setReviewModalOpen(true)}>
            Duyệt Bài
          </Button>
        </div>
      </div>

      <Spin spinning={loading}>
        {volumes && volumes.length > 0 ? (
          <div className="vl-grid">
            {volumes.map((volume) => (
              <article key={volume.uuid} className={`vl-card${volume.isRead === 1 ? ' is-read' : ''}`}>
                <Link href={`${basePath}/${volume.slug}`} className="vl-body">
                  <div className="vl-meta">
                    <span className="vl-number">{volume.number}</span>
                    {!!volume.contentCount && <span className="vl-count">{volume.contentCount} câu</span>}
                    {volume.isRead === 1 && <span className="vl-read">Đã đọc</span>}
                  </div>
                  <div className="vl-eng">{volume.eng}</div>
                  <div className="vl-vi">{volume.vi}</div>
                </Link>

                <div className="vl-footer">
                  <Button
                    size="small"
                    className={`vl-chip${volume.isReviewCompleted === 1 ? ' is-on' : ''}`}
                    icon={volume.isReviewCompleted === 1 ? <CheckOutlined /> : <CloseOutlined />}
                    onClick={(e) => handleToggleReview(volume, e)}
                    loading={reviewLoading === volume.slug}
                    title={volume.isReviewCompleted === 1 ? 'Đánh dấu chưa duyệt' : 'Đánh dấu đã duyệt'}
                  >
                    {volume.isReviewCompleted === 1 ? 'Đã duyệt' : 'Chưa duyệt'}
                  </Button>
                  <Button
                    size="small"
                    className={`vl-chip${volume.isLanguageApproved === 1 ? ' is-on' : ''}`}
                    icon={volume.isLanguageApproved === 1 ? <CheckOutlined /> : <CloseOutlined />}
                    onClick={(e) => handleToggleChecked(volume, e)}
                    loading={checkedLoading === volume.slug}
                    title={volume.isLanguageApproved === 1 ? 'Đánh dấu chưa dịch' : 'Đánh dấu đã dịch'}
                  >
                    {volume.isLanguageApproved === 1 ? 'Đã dịch' : 'Chưa dịch'}
                  </Button>
                  <div className="vl-tools">
                    <Button
                      type="text"
                      icon={<EditOutlined />}
                      onClick={(e) => handleOpenEdit(volume, e)}
                      title="Sửa thông tin bài"
                    />
                    <Button
                      type="text"
                      icon={<BookOutlined />}
                      onClick={(e) => (volume.isRead === 1 ? handleMarkAsUnread(volume, e) : handleMarkAsRead(volume, e))}
                      loading={markReadLoading === volume.slug}
                      style={volume.isRead === 1 ? { color: '#059669' } : undefined}
                      title={volume.isRead === 1 ? 'Đánh dấu chưa đọc' : 'Đánh dấu đã đọc xong'}
                    />
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <Empty description="Không có dữ liệu" />
        )}
      </Spin>

      <ReviewVolumeModal
        open={reviewModalOpen}
        volumes={volumes ?? []}
        onClose={() => setReviewModalOpen(false)}
        onUpdated={onVolumeUpdate}
        notifApi={notifApi}
      />

      <Modal
        title="Chinh sua thong tin tap"
        open={editModalOpen}
        onCancel={handleCancelEdit}
        footer={
          <div style={{ textAlign: 'center' }}>
            <Button onClick={handleCancelEdit}>Huy</Button>
            <Button type="primary" loading={editLoading} onClick={handleUpdate}>
              Cap nhat
            </Button>
          </div>
        }
      >
        {editingVolume && (
          <Form form={editForm} layout="vertical">
            <Form.Item label="ID" name="id">
              <Input disabled />
            </Form.Item>
            <Form.Item
              label="Ten tieng Anh"
              name="eng"
              rules={[{ required: true, message: 'Vui long nhap ten tieng Anh' }]}
            >
              <Input.TextArea rows={3} maxLength={500} showCount />
            </Form.Item>
            <Form.Item
              label="Ten tieng Viet"
              name="vi"
              rules={[{ required: true, message: 'Vui long nhap ten tieng Viet' }]}
            >
              <Input.TextArea rows={3} maxLength={500} showCount />
            </Form.Item>
            <Form.Item
              label="Start Time"
              name="startTime"
              rules={[{ pattern: /^\d{2}:\d{2}:\d{2}\.\d{3}$/, message: 'Dinh dang: 00:00:00.000' }]}
            >
              <Input placeholder="00:00:00.000" />
            </Form.Item>
            <Form.Item
              label="End Time"
              name="endTime"
              rules={[{ pattern: /^\d{2}:\d{2}:\d{2}\.\d{3}$/, message: 'Dinh dang: 00:00:00.000' }]}
            >
              <Input placeholder="00:00:00.000" />
            </Form.Item>
            <Form.Item
              label="Trang thai duyet ngon ngu"
              name="isLanguageApproved"
              rules={[{ required: true, message: 'Vui long chon trang thai' }]}
            >
              <Select placeholder="Chọn trạng thái">
                <Select.Option value={1}>YES</Select.Option>
                <Select.Option value={0}>NO</Select.Option>
              </Select>
            </Form.Item>
            <Form.Item
              label="Trang thai hoan thanh review"
              name="isReviewCompleted"
              rules={[{ required: true, message: 'Vui long chon trang thai' }]}
            >
              <Select placeholder="Chọn trạng thái">
                <Select.Option value={1}>YES</Select.Option>
                <Select.Option value={0}>NO</Select.Option>
              </Select>
            </Form.Item>
          </Form>
        )}
      </Modal>

      <Modal
        title={`Chọn volume để export Word${exportMode === 'english' ? ' (Tiếng Anh)' : ''}`}
        open={selectModalOpen}
        onCancel={() => setSelectModalOpen(false)}
        footer={
          <div style={{ textAlign: 'center', display: 'flex', gap: 12, justifyContent: 'center' }}>
            <Button onClick={() => setSelectModalOpen(false)}>Hủy</Button>
            <Button
              type="primary"
              onClick={handleDownloadSelectedWord}
              loading={downloadSelectedLoading || downloadEnglishOnlyLoading}
              disabled={selectedVolumes.length === 0}
            >
              Download Word{exportMode === 'english' ? ' (Tiếng Anh)' : ''} ({selectedVolumes.length} volume)
            </Button>
          </div>
        }
        width={600}
      >
        <div style={{ maxHeight: '400px', overflowY: 'auto', padding: '8px 0' }}>
          <div style={{
            padding: '12px 16px',
            backgroundColor: '#f5f5f5',
            borderRadius: '8px',
            marginBottom: '16px'
          }}>
            <Checkbox
              checked={selectedVolumes.length === volumes.length && volumes.length > 0}
              indeterminate={selectedVolumes.length > 0 && selectedVolumes.length < volumes.length}
              onChange={(e) => {
                if (e.target.checked) {
                  setSelectedVolumes(volumes.map(v => v.slug));
                } else {
                  setSelectedVolumes([]);
                }
              }}
              style={{ fontWeight: 'bold', fontSize: '14px' }}
            >
              Chọn tất cả ({volumes.length} volume)
            </Checkbox>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {volumes.map((volume) => (
              <div
                key={volume.slug}
                style={{
                  padding: '12px 16px',
                  border: selectedVolumes.includes(volume.slug) ? '2px solid #52c41a' : '1px solid #d9d9d9',
                  borderRadius: '8px',
                  backgroundColor: selectedVolumes.includes(volume.slug) ? '#f6ffed' : '#ffffff',
                  transition: 'all 0.2s',
                  cursor: 'pointer'
                }}
                onClick={() => {
                  if (selectedVolumes.includes(volume.slug)) {
                    setSelectedVolumes(selectedVolumes.filter(v => v !== volume.slug));
                  } else {
                    setSelectedVolumes([...selectedVolumes, volume.slug]);
                  }
                }}
              >
                <Checkbox
                  checked={selectedVolumes.includes(volume.slug)}
                  onChange={(e) => {
                    e.stopPropagation();
                    if (e.target.checked) {
                      setSelectedVolumes([...selectedVolumes, volume.slug]);
                    } else {
                      setSelectedVolumes(selectedVolumes.filter(v => v !== volume.slug));
                    }
                  }}
                  style={{ marginBottom: 4 }}
                >
                  <span style={{
                    fontWeight: volume.isRead === 1 ? 'bold' : '500',
                    fontSize: '14px',
                    color: volume.isRead === 1 ? '#6f4528' : '#000'
                  }}>
                    Tập {volume.number}: {volume.eng}
                  </span>
                  {volume.isRead === 1 && (
                    <span style={{
                      color: '#52c41a',
                      marginLeft: 8,
                      fontSize: '12px',
                      fontWeight: 'normal'
                    }}>(Đã đọc)</span>
                  )}
                </Checkbox>
                <div style={{
                  fontSize: '13px',
                  color: '#666',
                  marginLeft: 24,
                  marginTop: 4
                }}>
                  {volume.vi}
                </div>
              </div>
            ))}
          </div>
        </div>
      </Modal>
    </Content>
  );
};

export default VolumeContentComponent;
