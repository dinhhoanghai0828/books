'use client';
import { MathCategoryType, MathQuestionType } from '@/interfaces/math';
import { getMathCategories, getMathQuestionsByCategoryCode } from '@/utils/apiService';
import { Layout, Menu, Spin, message, Button, Modal, Typography, Select, Space } from 'antd';
import { FolderOutlined, FileTextOutlined, CheckCircleOutlined, CloseCircleOutlined, ReloadOutlined } from '@ant-design/icons';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import MathQuizComponent from '@/components/math/MathQuizComponent';
import '@/styles/global.css';

const { Sider, Content } = Layout;
const { Title } = Typography;

// Utility function to shuffle array
const shuffleArray = <T,>(arr: T[]): T[] => [...arr].sort(() => Math.random() - 0.5);

const MathGradePage = () => {
  const params = useParams();
  const grade = params.grade as string;

  const [categories, setCategories] = useState<MathCategoryType[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [categoryName, setCategoryName] = useState<string>('');
  const [questions, setQuestions] = useState<MathQuestionType[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [userAnswers, setUserAnswers] = useState<Record<string, string>>({});
  const [isChecked, setIsChecked] = useState(false);
  const [openConfirmModal, setOpenConfirmModal] = useState(false);
  const [openResultModal, setOpenResultModal] = useState(false);
  const [defaultOpenKeys, setDefaultOpenKeys] = useState<string[]>([]);

  // Bộ lọc
  const [difficultyFilter, setDifficultyFilter] = useState<number>(0); // 0 = tất cả
  const [questionLimit, setQuestionLimit] = useState<number>(10); // 0 = tất cả
  const [questionOrder, setQuestionOrder] = useState<'random' | 'default'>('default');

  // Get display name from grade
  const getGradeDisplayName = (grade: string) => {
    if (grade === 'lop-1') return 'Toán Lớp 1';
    if (grade === 'lop-2') return 'Toán Lớp 2';
    if (grade === 'lop-3') return 'Toán Lớp 3';
    if (grade === 'lop-4') return 'Toán Lớp 4';
    if (grade === 'lop-5') return 'Toán Lớp 5';
    return `Bài tập Toán - ${grade}`;
  };

  // Fetch math categories theo fullPath = "toan/{grade}"
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const data: MathCategoryType[] = await getMathCategories(`toan/${grade}`);
        setCategories(data ?? []);

        // Set default: open first parent menu and select first child
        if (data && data.length > 0) {
          const firstCategory = data[0];
          if (firstCategory.children && firstCategory.children.length > 0) {
            // Open first parent menu
            setDefaultOpenKeys([firstCategory.categoryCode]);
            // Select first child
            const firstChild = firstCategory.children[0];
            setSelectedCategory(firstChild.categoryCode);
            setCategoryName(firstChild.categoryName);
          } else {
            // If no children, select the first category itself
            setSelectedCategory(firstCategory.categoryCode);
            setCategoryName(firstCategory.categoryName);
          }
        }
      } catch (error) {
        console.error('Lỗi khi lấy danh sách math categories:', error);
        message.error('Không thể tải danh sách danh mục');
      } finally {
        setLoading(false);
      }
    };
    fetchCategories();
  }, [grade]);

  // Fetch questions when category is selected
  useEffect(() => {
    let stale = false;
    if (selectedCategory) {
      const fetchQuestions = async () => {
        setLoadingQuestions(true);
        setUserAnswers({});
        setIsChecked(false);
        try {
          const isTongHop = selectedCategory.startsWith('__TONGHOP__');
          const isComprehensive = selectedCategory === 'COMPREHENSIVE';
          const code = isTongHop ? selectedCategory.replace('__TONGHOP__', '') : selectedCategory;
          const data = await getMathQuestionsByCategoryCode(code, isTongHop || isComprehensive);

          // Filter by difficulty
          let filteredQuestions = data;
          if (difficultyFilter !== 0) {
            filteredQuestions = data.filter(q => q.difficulty === difficultyFilter);
          }

          // Apply order
          const orderedQuestions = questionOrder === 'random'
            ? shuffleArray(filteredQuestions)
            : [...filteredQuestions];

          // Apply limit
          const finalQuestions = questionLimit > 0
            ? orderedQuestions.slice(0, questionLimit)
            : orderedQuestions;

          if (!stale) setQuestions(finalQuestions);
        } catch (error) {
          console.error('Lỗi khi lấy danh sách câu hỏi:', error);
          message.error('Không thể tải câu hỏi');
        } finally {
          if (!stale) setLoadingQuestions(false);
        }
      };
      fetchQuestions();
    }
    return () => {
      stale = true;
    };
  }, [selectedCategory, difficultyFilter, questionLimit, questionOrder]);

  // Build menu items from categories
  const buildMenuItems = (categories: MathCategoryType[]): any[] => {
    return categories.map(category => {
      const hasChildren = category.children && category.children.length > 0;
      // "Bài tập tổng hợp" được inject ở backend với parentCode != null nhưng categoryName đặc biệt
      const isTongHop = category.categoryName === 'Bài tập tổng hợp';
      return {
        key: isTongHop ? `__TONGHOP__${category.categoryCode}` : category.categoryCode,
        label: (
          <span style={{ whiteSpace: 'normal', wordWrap: 'break-word', display: 'block', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {category.categoryName}
          </span>
        ),
        icon: hasChildren ? <FolderOutlined /> : <FileTextOutlined />,
        children: hasChildren ? buildMenuItems(category.children) : undefined,
      };
    });
  };

  const handleMenuSelect = ({ key, item }: { key: string; item: any }) => {
    if (key.startsWith('__TONGHOP__')) {
      // Bài tập tổng hợp của từng phần
      const code = key.replace('__TONGHOP__', '');
      setSelectedCategory(`__TONGHOP__${code}`);
      setCategoryName('Bài tập tổng hợp');
    } else if (key === 'COMPREHENSIVE') {
      // Tư duy tổng hợp - lấy tất cả các dạng bài
      setSelectedCategory(key);
      setCategoryName(item.label);
      // Mặc định 30 câu và ngẫu nhiên
      setQuestionLimit(30);
      setQuestionOrder('random');
    } else {
      // Category bình thường
      setSelectedCategory(key);
      setCategoryName(item.label);
    }
  };

  const handleAnswerChange = (questionCode: string, answerCode: string) => {
    if (isChecked) return;
    setUserAnswers(prev => ({ ...prev, [questionCode]: answerCode }));
  };

  const handleSubmitQuiz = () => {
    const answeredCount = Object.keys(userAnswers).length;
    if (answeredCount === 0) {
      message.warning('Bạn chưa trả lời câu hỏi nào');
      return;
    }
    setOpenConfirmModal(true);
  };

  const handleConfirmSubmit = () => {
    setIsChecked(true);
    setOpenConfirmModal(false);
    setOpenResultModal(true);
  };

  const calculateScore = () => {
    let correct = 0;
    questions.forEach(question => {
      const userAnswer = userAnswers[question.questionCode];
      const correctAnswer = question.answers.find(a => a.isCorrect === 'Y');
      if (userAnswer === correctAnswer?.answerCode) {
        correct++;
      }
    });
    const answeredCount = Object.keys(userAnswers).length;
    return {
      correct,
      incorrect: answeredCount - correct,
      unanswered: questions.length - answeredCount,
      total: questions.length,
      answered: answeredCount,
      score: questions.length > 0 ? Math.round((correct / questions.length) * 100) : 0,
    };
  };

  const handleReloadQuestions = async () => {
    if (!selectedCategory) return;

    setLoadingQuestions(true);
    setUserAnswers({});
    setIsChecked(false);

    try {
      const isTongHop = selectedCategory.startsWith('__TONGHOP__');
      const isComprehensive = selectedCategory === 'COMPREHENSIVE';
      const code = isTongHop ? selectedCategory.replace('__TONGHOP__', '') : selectedCategory;
      const data = await getMathQuestionsByCategoryCode(code, isTongHop || isComprehensive);

      // Filter by difficulty
      let filteredQuestions = data;
      if (difficultyFilter !== 0) {
        filteredQuestions = data.filter(q => q.difficulty === difficultyFilter);
      }

      // Apply order (reshuffle if random)
      const orderedQuestions = questionOrder === 'random'
        ? shuffleArray(filteredQuestions)
        : [...filteredQuestions];

      // Apply limit
      const finalQuestions = questionLimit > 0
        ? orderedQuestions.slice(0, questionLimit)
        : orderedQuestions;

      setQuestions(finalQuestions);
      message.success('Đã tải lại câu hỏi!');
    } catch (error) {
      console.error('Lỗi khi tải lại câu hỏi:', error);
      message.error('Không thể tải lại câu hỏi');
    } finally {
      setLoadingQuestions(false);
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <Spin size="large" />
      </div>
    );
  }

  const score = calculateScore();

  return (
    <Layout style={{ minHeight: '100vh', paddingTop: '64px' }}>
      <Sider width={320} style={{ background: '#fff', borderRight: '1px solid #f0f0f0', height: 'calc(100vh - 64px)', position: 'fixed', left: 0, top: '64px' }}>
        <div style={{ padding: '16px', borderBottom: '1px solid #f0f0f0', fontWeight: 'bold', fontSize: '16px' }}>
          {getGradeDisplayName(grade)}
        </div>
        <Menu
          mode="inline"
          style={{
            height: 'calc(100% - 48px)',
            borderRight: 0,
            overflowY: 'auto',
            overflowX: 'hidden'
          }}
          items={buildMenuItems(categories)}
          onSelect={handleMenuSelect}
          defaultOpenKeys={defaultOpenKeys}
          defaultSelectedKeys={selectedCategory ? [selectedCategory] : []}
        />
      </Sider>
      <Content style={{ padding: '24px', background: '#f5f5f5', marginLeft: '320px' }}>
        {selectedCategory ? (
          loadingQuestions ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: '40px' }}>
              <Spin size="large" />
            </div>
          ) : (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                <Title level={3} style={{ margin: 0 }}>
                  {categoryName}
                </Title>
                {isChecked && (
                  <Space>
                    <Button
                      type="primary"
                      onClick={() => {
                        setOpenResultModal(true);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    >
                      Xem kết quả
                    </Button>
                    <Button
                      onClick={() => {
                        setIsChecked(false);
                        setUserAnswers({});
                        setOpenResultModal(false);
                      }}
                    >
                      Làm lại
                    </Button>
                  </Space>
                )}
              </div>

              {!isChecked && (
                <div style={{ background: '#fff', padding: '16px', borderRadius: '8px', marginBottom: '24px', boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}>
                  <Space size="middle" wrap>
                    <div>
                      <span style={{ marginRight: '8px', fontWeight: 'bold' }}>Độ khó:</span>
                      <Select
                        value={difficultyFilter}
                        onChange={setDifficultyFilter}
                        style={{ width: 150 }}
                        placeholder="Tất cả"
                      >
                        <Select.Option value={0}>Tất cả</Select.Option>
                        <Select.Option value={1}>Dễ</Select.Option>
                        <Select.Option value={2}>Bình thường</Select.Option>
                        <Select.Option value={3}>Khó</Select.Option>
                        <Select.Option value={4}>Rất khó</Select.Option>
                      </Select>
                    </div>
                    <div>
                      <span style={{ marginRight: '8px', fontWeight: 'bold' }}>Số câu:</span>
                      <Select
                        value={questionLimit}
                        onChange={setQuestionLimit}
                        style={{ width: 120 }}
                      >
                        <Select.Option value={0}>Tất cả</Select.Option>
                        <Select.Option value={5}>5 câu</Select.Option>
                        <Select.Option value={10}>10 câu</Select.Option>
                        <Select.Option value={20}>20 câu</Select.Option>
                        <Select.Option value={30}>30 câu</Select.Option>
                      </Select>
                    </div>
                    <div>
                      <span style={{ marginRight: '8px', fontWeight: 'bold' }}>Thứ tự:</span>
                      <Select
                        value={questionOrder}
                        onChange={(value: 'random' | 'default') => setQuestionOrder(value)}
                        style={{ width: 150 }}
                      >
                        <Select.Option value="default">Mặc định</Select.Option>
                        <Select.Option value="random">Ngẫu nhiên</Select.Option>
                      </Select>
                    </div>
                    {questionOrder === 'random' && (
                      <Button
                        icon={<ReloadOutlined />}
                        onClick={handleReloadQuestions}
                        loading={loadingQuestions}
                      >
                        Tải lại
                      </Button>
                    )}
                  </Space>
                </div>
              )}

              {questions.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '40px', color: '#999' }}>
                  Không có câu hỏi nào
                </div>
              ) : (
                <>
                  <MathQuizComponent
                    questions={questions}
                    userAnswers={userAnswers}
                    onAnswerChange={handleAnswerChange}
                    isChecked={isChecked}
                  />

                  {!isChecked && (
                    <div style={{ marginTop: '24px', textAlign: 'center' }}>
                      <Button
                        type="primary"
                        size="large"
                        icon={<CheckCircleOutlined />}
                        onClick={handleSubmitQuiz}
                        disabled={Object.keys(userAnswers).length === 0}
                      >
                        Nộp bài ({Object.keys(userAnswers).length}/{questions.length})
                      </Button>
                    </div>
                  )}

                  {isChecked && (
                    <div style={{ marginTop: '24px', textAlign: 'center' }}>
                      <Button
                        size="large"
                        onClick={() => {
                          setIsChecked(false);
                          setUserAnswers({});
                          setOpenResultModal(false);
                        }}
                      >
                        Làm lại
                      </Button>
                    </div>
                  )}
                </>
              )}
            </div>
          )
        ) : (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%', color: '#999' }}>
            Vui lòng chọn danh mục từ menu bên trái
          </div>
        )}
      </Content>

      <Modal
        title="Xác nhận nộp bài"
        open={openConfirmModal}
        onOk={handleConfirmSubmit}
        onCancel={() => setOpenConfirmModal(false)}
        okText="Nộp bài"
        cancelText="Hủy"
      >
        <p>Bạn đã trả lời {Object.keys(userAnswers).length}/{questions.length} câu hỏi.</p>
        <p>Bạn có chắc chắn muốn nộp bài không?</p>
      </Modal>

      <Modal
        title="Kết quả bài làm"
        open={openResultModal}
        onOk={() => {
          setOpenResultModal(false);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onCancel={() => {
          setOpenResultModal(false);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        okText="Đóng"
        footer={[
          <Button
            key="close"
            onClick={() => {
              setOpenResultModal(false);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            Đóng
          </Button>,
        ]}
      >
        <div style={{ textAlign: 'center', padding: '20px 0' }}>
          {score.score >= 80 ? (
            <CheckCircleOutlined style={{ color: '#52c41a', fontSize: 80 }} />
          ) : score.score >= 50 ? (
            <CheckCircleOutlined style={{ color: '#faad14', fontSize: 80 }} />
          ) : (
            <CloseCircleOutlined style={{ color: '#ff4d4f', fontSize: 80 }} />
          )}
        </div>
        <div style={{ marginTop: 20, fontSize: 18 }}>
          <Typography.Text style={{ display: 'block', marginBottom: 10 }}>
            <strong>Tổng số câu:</strong> {score.total}
          </Typography.Text>
          <Typography.Text style={{ display: 'block', marginBottom: 10, color: '#52c41a' }}>
            <strong>Đúng:</strong> {score.correct}
          </Typography.Text>
          <Typography.Text style={{ display: 'block', marginBottom: 10, color: '#ff4d4f' }}>
            <strong>Sai:</strong> {score.incorrect}
          </Typography.Text>
          <Typography.Text style={{ display: 'block', marginBottom: 10, color: '#faad14' }}>
            <strong>Chưa làm:</strong> {score.unanswered}
          </Typography.Text>
          <Typography.Text
            style={{
              display: 'block',
              marginTop: 10,
              fontSize: 24,
              fontWeight: 'bold',
              color: score.score >= 80 ? '#52c41a' : score.score >= 50 ? '#faad14' : '#ff4d4f'
            }}
          >
            Điểm: {score.score}/100 ({score.correct}/{score.total} câu đúng)
          </Typography.Text>
        </div>
      </Modal>
    </Layout>
  );
};

export default MathGradePage;
