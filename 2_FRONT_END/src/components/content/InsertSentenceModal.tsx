import { ContentType } from '@/interfaces/content';
import { insertContentAfter } from '@/utils/apiService';
import { Button, Col, Divider, Form, Input, Modal, Row } from 'antd';
import type { NotificationInstance } from 'antd/es/notification/interface';
import { useEffect, useRef, useState } from 'react';

interface InsertSentenceModalProps {
  item: ContentType | null;   // cau dung truoc cau moi; null = dong modal
  onClose: () => void;
  onInserted: () => void;
  notifApi: NotificationInstance;
}

const TIME_RULE = { pattern: /^\d{2}:\d{2}:\d{2}\.\d{3}$/, message: 'Định dạng: 00:00:00.000' };

const SentenceFields = ({ name, textAreaRef }: { name: 'current' | 'next'; textAreaRef?: React.Ref<any> }) => (
  <>
    <Form.Item label="Tiếng Anh" name={[name, 'eng']}
      rules={[{ required: true, whitespace: true, message: 'Vui lòng nhập tiếng Anh' }]}>
      <Input.TextArea ref={textAreaRef} autoSize={{ minRows: 2 }} maxLength={1000} />
    </Form.Item>
    <Form.Item label="Tiếng Việt" name={[name, 'vi']}
      rules={[{ required: true, whitespace: true, message: 'Vui lòng nhập tiếng Việt' }]}>
      <Input.TextArea autoSize={{ minRows: 2 }} maxLength={1000} />
    </Form.Item>
    <Row gutter={12}>
      <Col span={12}>
        <Form.Item label="Start Time" name={[name, 'startTime']} rules={[TIME_RULE]}>
          <Input placeholder="00:00:00.000" />
        </Form.Item>
      </Col>
      <Col span={12}>
        <Form.Item label="End Time" name={[name, 'endTime']} rules={[TIME_RULE]}>
          <Input placeholder="00:00:00.000" />
        </Form.Item>
      </Col>
    </Row>
  </>
);

// Chen cau moi ngay sau mot cau, dong thoi cho sua cau hien tai de tach thanh 2 cau
const InsertSentenceModal = ({ item, onClose, onInserted, notifApi }: InsertSentenceModalProps) => {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const engRef = useRef<any>(null);

  useEffect(() => {
    if (!item) return;
    form.resetFields();
    form.setFieldsValue({
      current: { eng: item.eng, vi: item.vi, startTime: item.startTime, endTime: item.endTime },
      next: { eng: '', vi: '', startTime: item.endTime, endTime: item.endTime },
    });
  }, [item, form]);

  // Chuyen phan tieng Anh tu vi tri con tro tro di xuong cau moi
  const splitAtCursor = () => {
    const textArea: HTMLTextAreaElement | undefined = engRef.current?.resizableTextArea?.textArea;
    const eng: string = form.getFieldValue(['current', 'eng']) ?? '';
    const position = textArea?.selectionStart ?? 0;
    const head = eng.slice(0, position).trim();
    const tail = eng.slice(position).trim();
    if (!head || !tail) {
      notifApi.warning({ message: 'Hãy đặt con trỏ vào chỗ cần tách trong ô tiếng Anh.', placement: 'topRight' });
      return;
    }
    form.setFieldValue(['current', 'eng'], head);
    form.setFieldValue(['next', 'eng'], tail);
  };

  const handleSave = async () => {
    if (!item) return;
    let values;
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    try {
      setSaving(true);
      await insertContentAfter(item.id, values.next, values.current);
      notifApi.success({ message: 'Đã thêm câu mới', placement: 'topRight' });
      onClose();
      onInserted();
    } catch (error: any) {
      notifApi.error({ message: 'Thêm câu thất bại', description: error.message, placement: 'topRight' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title="Thêm câu sau câu hiện tại"
      open={!!item}
      onCancel={onClose}
      onOk={handleSave}
      okText="Lưu"
      cancelText="Hủy"
      confirmLoading={saving}
      maskClosable={false}
      width={640}
    >
      <Form form={form} layout="vertical">
        <Divider orientation="left" plain>Câu hiện tại</Divider>
        <SentenceFields name="current" textAreaRef={engRef} />
        <Button size="small" onClick={splitAtCursor}>Tách tiếng Anh tại con trỏ</Button>
        <Divider orientation="left" plain>Câu mới (nằm ngay sau)</Divider>
        <SentenceFields name="next" />
      </Form>
    </Modal>
  );
};

export default InsertSentenceModal;
