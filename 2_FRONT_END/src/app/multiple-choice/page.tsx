'use client';
import WordPopup, { getPopupPosition, isWordPopupFocused, PopupPosition } from '@/components/common/WordPopup/WordPopup';
import {QuestionType, QuizResultType} from '@/interfaces/question';
import {getMeaningWords, getQuestionsWithAnswersByVolumeSlug, submitQuiz} from '@/utils/apiService';
import {
    CheckCircleOutlined,
    CloseCircleOutlined,
    EyeOutlined,
    EyeInvisibleOutlined,
    FileWordOutlined,
    PauseOutlined,
    PlayCircleOutlined,
    ReloadOutlined,
    SoundOutlined,
} from '@ant-design/icons';
import {Button, Modal, Radio, Select, Spin, Tooltip, Typography, message} from 'antd';
import debounce from 'lodash.debounce';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import type {Paragraph, TableCell, TableRow} from 'docx';
import '../../styles/global.css';

const {Text} = Typography;

// ============================================================
// TOOLTIP STYLE — giống ContentComponent
// ============================================================


// ============================================================
// UTILITY
// ============================================================

const shuffleArray = <T,>(arr: T[]): T[] => [...arr].sort(() => Math.random() - 0.5);

// Helper: lấy mã đáp án ưu tiên answerCode, fallback optionCode
const getAnswerCode = (answer: QuestionType['answers'][0]) =>
    answer.answerCode ?? answer.optionCode;

// Helper: lấy text đáp án EN ưu tiên answerText, fallback optionText
const getAnswerTextEn = (answer: QuestionType['answers'][0]) =>
    answer.answerText ?? answer.optionText;

// ============================================================
// MAIN COMPONENT
// ============================================================

const MultipleChoicePage = () => {
    const router = useRouter();
    const searchParams = useSearchParams();
    const volumeSlug = searchParams?.get('volumeSlug') || '';

    // Quiz state
    const [questions, setQuestions] = useState<QuestionType[]>([]);
    const [userAnswers, setUserAnswers] = useState<Record<string, string>>({});
    const [loading, setLoading] = useState(true);
    const [isChecked, setIsChecked] = useState(false);
    const [quizResult, setQuizResult] = useState<QuizResultType | null>(null);
    const [openConfirmModal, setOpenConfirmModal] = useState(false);
    const [confirmLoading, setConfirmLoading] = useState(false);
    const [openResultModal, setOpenResultModal] = useState(false);

    // Số câu muốn làm (0 = tất cả)
    const [questionLimit, setQuestionLimit] = useState<number>(10);

    // Thứ tự câu hỏi: 'random' | 'default'
    const [questionOrder, setQuestionOrder] = useState<'random' | 'default'>('default');

    // Toggle hiển thị nghĩa tiếng Việt
    // key: questionCode → hiện/ẩn nghĩa câu hỏi
    // key: `${questionCode}-${answerCode}` → hiện/ẩn nghĩa từng đáp án
    const [shownVi, setShownVi] = useState<Record<string, boolean>>({});
    const [showAllVi, setShowAllVi] = useState(false);

    const toggleVi = (key: string) =>
        setShownVi(prev => ({...prev, [key]: !prev[key]}));

    // Hiện/ẩn toàn bộ tiếng Việt cùng lúc
    const toggleAllViHandler = () => {
        const next = !showAllVi;
        setShowAllVi(next);
        if (next) {
            // Hiện tất cả — build map với mọi key = true
            const all: Record<string, boolean> = {};
            questions.forEach(q => {
                all[q.questionCode] = true;
                q.answers.forEach(a => {
                    all[`${q.questionCode}-${getAnswerCode(a)}`] = true;
                });
            });
            setShownVi(all);
        } else {
            setShownVi({});
        }
    };

    // TTS
    const currentAudioRef = useRef<HTMLAudioElement | null>(null);
    const [currentPlayingId, setCurrentPlayingId] = useState<string | null>(null);

    // Tooltip / meaning (bôi chọn từ) — giống ContentComponent
    const [meaningEnKeywords, setMeaningEnKeywords] = useState<string[]>([]);
    const [meaningViKeywords, setMeaningViKeywords] = useState<string[]>([]);
    const [tooltipPosition, setTooltipPosition] = useState<PopupPosition>({ x: 0, y: 0 });
    const [selectedText, setSelectedText] = useState('');
    const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
    const [selectedVoice, setSelectedVoice] = useState('');
    const [autoRead, setAutoRead] = useState(true);
    const meaningEnRef = useRef<string[]>([]);
    const meaningViRef = useRef<string[]>([]);
    meaningEnRef.current = meaningEnKeywords;
    meaningViRef.current = meaningViKeywords;

    // ============================================================
    // LOAD VOICES
    // ============================================================

    useEffect(() => {
        if (!('speechSynthesis' in window)) return;
        const loadVoices = () => {
            const voices = window.speechSynthesis.getVoices();
            setAvailableVoices(voices);
            if (!selectedVoice && voices.length > 0) {
                const def = voices.find(v => v.lang.startsWith('en')) ?? voices[0];
                setSelectedVoice(def.name);
            }
        };
        loadVoices();
        window.speechSynthesis.onvoiceschanged = loadVoices;
        const timeout = setTimeout(() => {
            if (window.speechSynthesis.getVoices().length === 0) loadVoices();
        }, 1000);
        return () => {
            window.speechSynthesis.onvoiceschanged = null;
            clearTimeout(timeout);
        };
    }, [selectedVoice]);

    // ============================================================
    // DATA FETCHING
    // ============================================================

    const fetchData = async (limit?: number, order?: 'random' | 'default') => {
        setLoading(true);
        try {
            const response = await getQuestionsWithAnswersByVolumeSlug(volumeSlug);
            const resolvedOrder = order ?? questionOrder;
            const arranged = resolvedOrder === 'random' ? shuffleArray(response) : [...response];
            const cap = limit ?? questionLimit;
            setQuestions(cap > 0 ? arranged.slice(0, cap) : arranged);
        } catch (error) {
            console.error('Lỗi khi lấy dữ liệu câu hỏi:', error);
            message.error('Không thể tải dữ liệu câu hỏi');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchData(); }, [volumeSlug]);

    // ============================================================
    // ANSWER SELECTION
    // ============================================================

    const handleAnswerChange = (questionCode: string, code: string) => {
        if (isChecked) return;
        setUserAnswers(prev => ({...prev, [questionCode]: code}));
    };

    // ============================================================
    // TTS
    // ============================================================

    const speakText = useCallback((text: string) => {
        if (!text?.trim() || !('speechSynthesis' in window)) return;
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(
            text.replace(/\s+/g, ' ').replace(/[\u200B-\u200D\uFEFF]/g, '').trim()
        );
        utterance.rate = 1.0;
        utterance.lang = /^[a-zA-Z ]+$/.test(text) ? 'en-US' : 'vi-VN';
        if (selectedVoice) {
            const voice = availableVoices.find(v => v.name === selectedVoice);
            if (voice) utterance.voice = voice;
        }
        utterance.onerror = (e) => console.error('TTS Error:', e.error);
        window.speechSynthesis.speak(utterance);
    }, [selectedVoice, availableVoices]);

    const stopSpeaking = () => {
        if (window.speechSynthesis) window.speechSynthesis.cancel();
        setCurrentPlayingId(null);
    };

    const speakFull = (text: string, itemId: string) => {
        if (!('speechSynthesis' in window)) { message.error('Trình duyệt không hỗ trợ TTS'); return; }
        if (currentPlayingId === itemId) { stopSpeaking(); return; }
        stopSpeaking();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'en-US';
        utterance.rate = 0.9;
        if (selectedVoice) {
            const voice = availableVoices.find(v => v.name === selectedVoice);
            if (voice) utterance.voice = voice;
        }
        utterance.onend = () => setCurrentPlayingId(null);
        utterance.onerror = () => setCurrentPlayingId(null);
        currentAudioRef.current = null;
        setCurrentPlayingId(itemId);
        window.speechSynthesis.speak(utterance);
    };

    // ============================================================
    // TOOLTIP bôi chọn từ — giống ContentComponent
    // ============================================================

    const handleGetMeaning = useMemo(
        () =>
            debounce(async () => {
                try {
                    if (isWordPopupFocused()) return;
                    const selection = window.getSelection();
                    const searchValue = selection?.toString().trim();
                    if (!searchValue) {
                        setMeaningEnKeywords([]);
                        setMeaningViKeywords([]);
                        setSelectedText('');
                        return;
                    }
                    setSelectedText(searchValue);
                    if (selection?.rangeCount) setTooltipPosition(getPopupPosition(selection));
                    const alreadyShown =
                        searchValue === meaningEnRef.current.join(' ') ||
                        searchValue === meaningViRef.current.join(' ');
                    if (alreadyShown) return;
                    const isEng = /^[a-zA-Z ]+$/.test(searchValue);
                    const res = isEng
                        ? await getMeaningWords(searchValue, null)
                        : await getMeaningWords(null, searchValue);
                    if (res.length > 0) {
                        setMeaningEnKeywords(res.map(w => w.eng));
                        setMeaningViKeywords(res.map(w => w.vi));
                    } else {
                        setMeaningEnKeywords([]);
                        setMeaningViKeywords([]);
                    }
                    if (autoRead) speakText(searchValue);
                } catch (e) {
                    console.error(e);
                }
            }, 300),
        [autoRead, speakText]
    );

    useEffect(() => {
        document.addEventListener('selectionchange', handleGetMeaning);
        return () => {
            document.removeEventListener('selectionchange', handleGetMeaning);
            handleGetMeaning.cancel();
        };
    }, [handleGetMeaning]);

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            const target = e.target as HTMLElement;
            const tooltip = document.querySelector('.wd-pop');
            const dropdowns = document.querySelectorAll('.ant-select-dropdown');
            const isInDropdown = Array.from(dropdowns).some(d => d.contains(target));
            if (tooltip?.contains(target) || isInDropdown) return;
            if (window.getSelection()?.toString().trim() === '') {
                setMeaningEnKeywords([]);
                setMeaningViKeywords([]);
                setSelectedText('');
            }
        };
        const handleSelectionChange = () => {
            if (isWordPopupFocused()) return;
            const dropdowns = document.querySelectorAll('.ant-select-dropdown');
            const isDropdownOpen = Array.from(dropdowns).some(d => {
                const el = d as HTMLElement;
                return el.style.display !== 'none' && el.style.visibility !== 'hidden';
            });
            if (isDropdownOpen) return;
            if (window.getSelection()?.toString().trim() === '') {
                setMeaningEnKeywords([]);
                setMeaningViKeywords([]);
                setSelectedText('');
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('selectionchange', handleSelectionChange);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('selectionchange', handleSelectionChange);
        };
    }, []);

    const renderTooltip = useCallback((): React.ReactNode => (
      <WordPopup
        text={selectedText}
        position={tooltipPosition}
        enWords={meaningEnKeywords}
        viWords={meaningViKeywords}
        voices={availableVoices}
        voice={selectedVoice}
        onVoiceChange={setSelectedVoice}
        autoRead={autoRead}
        onAutoReadChange={setAutoRead}
        onSpeak={speakText}
      />
    ), [selectedText, selectedVoice, availableVoices, autoRead, meaningEnKeywords, meaningViKeywords, tooltipPosition, speakText]);

    // ============================================================
    // SUBMIT QUIZ
    // ============================================================

    const handleSubmitQuiz = async () => {
        setConfirmLoading(true);
        try {
            setOpenConfirmModal(false);
            setConfirmLoading(false);
            await performSubmit();
        } catch (error) {
            console.error(error);
            setConfirmLoading(false);
            message.error('Có lỗi xảy ra khi nộp bài');
        }
    };

    const performSubmit = async () => {
        try {
            const result = await submitQuiz(userAnswers, questions);

            // Double-check kết quả trên frontend để tránh lỗi so sánh backend
            // Nếu isCorrect từ server sai, tự tính lại dựa vào isCorrect='Y' trong answers
            const corrected = {
                ...result,
                questionResults: result.questionResults.map((qr, i) => {
                    const q = questions[i];
                    if (!q) return qr;
                    const correctAnswer = q.answers.find(a => a.isCorrect === 'Y' || a.isCorrect === 'y');
                    const correctCode = correctAnswer
                        ? (correctAnswer.answerCode ?? correctAnswer.optionCode ?? '').trim()
                        : '';
                    const userAns = (userAnswers[q.questionCode] ?? '').trim();
                    const isUnanswered = !userAns;
                    const isCorrect = !isUnanswered && userAns === correctCode;
                    return {
                        ...qr,
                        correctAnswer: correctCode,
                        correctAnswerText: correctAnswer
                            ? (correctAnswer.answerText ?? correctAnswer.optionText ?? '')
                            : qr.correctAnswerText,
                        isCorrect,
                        isUnanswered,
                    };
                }),
            };
            // Tính lại tổng
            const correct = corrected.questionResults.filter(r => r.isCorrect).length;
            const unanswered = corrected.questionResults.filter(r => r.isUnanswered).length;
            corrected.correctAnswers = correct;
            corrected.unansweredQuestions = unanswered;
            corrected.incorrectAnswers = corrected.totalQuestions - correct - unanswered;

            setQuizResult(corrected);
            setIsChecked(true);
            setOpenConfirmModal(false);
            setConfirmLoading(false);
            setOpenResultModal(true);
        } catch (error) {
            console.error(error);
            setConfirmLoading(false);
            message.error('Có lỗi xảy ra khi tính điểm');
        }
    };

    // ============================================================
    // EXPORT WORD
    // ============================================================

    const exportToWord = async () => {
        if (questions.length === 0) { message.warning('Không có câu hỏi để xuất'); return; }

        // Thu vien tao file Word nang nen chi tai khi can xuat
        const libs = await Promise.all([import('docx'), import('file-saver')]).catch((error) => {
            console.error(error);
            message.error('Không tải được công cụ xuất Word, vui lòng thử lại');
            return null;
        });
        if (!libs) return;
        const [docxLib, fileSaver] = libs;
        // file-saver la goi CommonJS: khi import dong, ham nam o default
        const saveAs = fileSaver.default ?? fileSaver.saveAs;
        const {AlignmentType, Document, HeadingLevel, Packer, PageBreak, Paragraph, Table, TableCell, TableRow, TextRun, WidthType, BorderStyle} = docxLib;

        // ── Hàm tạo border transparent cho table cell ──
        const noBorder = {
            top:    {style: BorderStyle.NONE, size: 0, color: 'FFFFFF'},
            bottom: {style: BorderStyle.NONE, size: 0, color: 'FFFFFF'},
            left:   {style: BorderStyle.NONE, size: 0, color: 'FFFFFF'},
            right:  {style: BorderStyle.NONE, size: 0, color: 'FFFFFF'},
        };

        // ── PHẦN 1: Câu hỏi + đáp án ──
        const questionParagraphs: Paragraph[] = [];

        questions.forEach((q, idx) => {
            const code = (a: QuestionType['answers'][0]) => a.answerCode ?? a.optionCode;
            const textEn = (a: QuestionType['answers'][0]) => a.answerText ?? a.optionText;

            // Tiêu đề câu hỏi
            questionParagraphs.push(
                new Paragraph({
                    children: [
                        new TextRun({text: `Câu ${idx + 1}: `, bold: true, size: 26, color: '1890FF'}),
                        new TextRun({text: q.questionText, size: 26}),
                    ],
                    spacing: {before: 200, after: 80},
                })
            );

            // Nghĩa tiếng Việt câu hỏi (nếu có)
            if (q.questionTextVi) {
                questionParagraphs.push(
                    new Paragraph({
                        children: [new TextRun({text: `   ${q.questionTextVi}`, size: 22, color: '888888', italics: true})],
                        spacing: {after: 80},
                    })
                );
            }

            // Các đáp án
            q.answers.forEach(a => {
                questionParagraphs.push(
                    new Paragraph({
                        children: [
                            new TextRun({text: `   ${code(a)}.  `, bold: true, size: 24, color: '1890FF'}),
                            new TextRun({text: textEn(a), size: 24}),
                            ...(a.answerTextVi
                                ? [new TextRun({text: `  (${a.answerTextVi})`, size: 22, color: '888888', italics: true})]
                                : []),
                        ],
                        spacing: {before: 60, after: 60},
                    })
                );
            });

            questionParagraphs.push(new Paragraph({text: '', spacing: {after: 100}}));
        });

        // ── PHẦN 2: Bảng đáp án — trang riêng ──
        const answersPageParagraphs: Paragraph[] = [
            // Page break để sang trang mới
            new Paragraph({
                children: [new PageBreak()],
            }),
            new Paragraph({
                text: 'ĐÁP ÁN',
                heading: HeadingLevel.HEADING_1,
                alignment: AlignmentType.CENTER,
                spacing: {before: 0, after: 300},
            }),
        ];

        // Tạo bảng đáp án: 5 cột mỗi hàng
        const COLS = 5;
        const rows: TableRow[] = [];

        // Header row
        const headerCells = Array.from({length: COLS}, (_, c) => {
            const start = c * Math.ceil(questions.length / COLS);
            return new TableCell({
                children: [new Paragraph({
                    children: [new TextRun({text: `Câu`, bold: true, size: 22})],
                    alignment: AlignmentType.CENTER,
                })],
                width: {size: 20, type: WidthType.PERCENTAGE},
                shading: {fill: 'D0E8FF'},
            });
        });
        rows.push(new TableRow({children: headerCells}));

        // Số hàng dữ liệu
        const numRows = Math.ceil(questions.length / COLS);
        for (let r = 0; r < numRows; r++) {
            const cells: TableCell[] = [];
            for (let c = 0; c < COLS; c++) {
                const idx = c * numRows + r;
                if (idx < questions.length) {
                    const q = questions[idx];
                    const correctAnswer = q.answers.find(a => a.isCorrect === 'Y');
                    const correctCode = correctAnswer
                        ? (correctAnswer.answerCode ?? correctAnswer.optionCode)
                        : '?';
                    cells.push(new TableCell({
                        children: [new Paragraph({
                            children: [
                                new TextRun({text: `${idx + 1}. `, bold: true, size: 22}),
                                new TextRun({text: correctCode, bold: true, size: 22, color: 'D4380D'}),
                            ],
                            alignment: AlignmentType.CENTER,
                        })],
                        width: {size: 20, type: WidthType.PERCENTAGE},
                    }));
                } else {
                    cells.push(new TableCell({
                        children: [new Paragraph({text: ''})],
                        width: {size: 20, type: WidthType.PERCENTAGE},
                        borders: noBorder,
                    }));
                }
            }
            rows.push(new TableRow({children: cells}));
        }

        answersPageParagraphs.push(
            new Paragraph({
                children: [
                    new TextRun({
                        text: `Tổng số câu: ${questions.length}`,
                        size: 22,
                        color: '555555',
                    }),
                ],
                spacing: {after: 200},
                alignment: AlignmentType.CENTER,
            })
        );

        const doc = new Document({
            sections: [
                {
                    children: [
                        // Tiêu đề
                        new Paragraph({
                            text: 'BÀI KIỂM TRA TRẮC NGHIỆM',
                            heading: HeadingLevel.HEADING_1,
                            alignment: AlignmentType.CENTER,
                            spacing: {after: 400},
                        }),
                        // Câu hỏi
                        ...questionParagraphs,
                        // Trang đáp án
                        ...answersPageParagraphs,
                        new Table({rows, width: {size: 100, type: WidthType.PERCENTAGE}}),
                    ],
                },
            ],
        });

        const blob = await Packer.toBlob(doc);
        saveAs(blob, `bai-kiem-tra-${questions.length}-cau.docx`);
        message.success('Đã xuất file Word thành công!');
    };

    // ============================================================
    // RELOAD QUIZ
    // ============================================================

    const reloadQuiz = async () => {
        stopSpeaking();
        setMeaningEnKeywords([]);
        setMeaningViKeywords([]);
        setSelectedText('');
        setShownVi({});
        setShowAllVi(false);
        setLoading(true);
        setQuestions([]);
        setUserAnswers({});
        setIsChecked(false);
        setQuizResult(null);
        await fetchData(questionLimit, questionOrder);
    };

    // ============================================================
    // RENDER
    // ============================================================

    return (
        <div style={{maxWidth: '2000px', margin: '100px auto 70px', padding: '10px 20px'}}>

            {renderTooltip()}

            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16}}>
                <Typography.Title level={2} style={{margin: 0}}>
                    Lựa chọn đáp án đúng
                </Typography.Title>
                <Button onClick={() => router.back()} icon={<ReloadOutlined/>}>
                    Quay lại
                </Button>
            </div>

            {/* Thanh chọn giọng đọc + số câu */}
            {availableVoices.length > 0 && (
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 16,
                    marginBottom: 24,
                    padding: '10px 16px',
                    background: '#f0f7ff',
                    borderRadius: 8,
                    border: '1px solid #d0e8ff',
                    flexWrap: 'wrap',
                }}>
                    {/* Giọng đọc */}
                    <div style={{display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 200}}>
                        <SoundOutlined style={{color: '#6f4528', fontSize: 16}}/>
                        <span style={{fontSize: 14, color: '#555', whiteSpace: 'nowrap'}}>Giọng đọc:</span>
                        <Select
                            value={selectedVoice}
                            onChange={setSelectedVoice}
                            style={{flex: 1, maxWidth: 360}}
                            size="small"
                            options={availableVoices.map(v => ({
                                value: v.name,
                                label: `${v.name} (${v.lang})`,
                            }))}
                        />
                    </div>

                    {/* Số câu */}
                    <div style={{display: 'flex', alignItems: 'center', gap: 8}}>
                        <span style={{fontSize: 14, color: '#555', whiteSpace: 'nowrap'}}>Số câu:</span>
                        <Select
                            value={questionLimit}
                            onChange={(val) => {
                                setQuestionLimit(val);
                                stopSpeaking();
                                setShownVi({});
                                setShowAllVi(false);
                                setUserAnswers({});
                                setIsChecked(false);
                                setQuizResult({} as QuizResultType);
                                setQuizResult(null);
                                fetchData(val, questionOrder);
                            }}
                            size="small"
                            style={{width: 100}}
                            options={[
                                {value: 0,  label: 'Tất cả'},
                                {value: 5,  label: '5 câu'},
                                {value: 10, label: '10 câu'},
                                {value: 15, label: '15 câu'},
                                {value: 20, label: '20 câu'},
                                {value: 30, label: '30 câu'},
                            ]}
                        />
                    </div>

                    {/* Thứ tự câu hỏi */}
                    <div style={{display: 'flex', alignItems: 'center', gap: 8}}>
                        <span style={{fontSize: 14, color: '#555', whiteSpace: 'nowrap'}}>Thứ tự:</span>
                        <Select
                            value={questionOrder}
                            onChange={(val: 'random' | 'default') => {
                                setQuestionOrder(val);
                                stopSpeaking();
                                setShownVi({});
                                setShowAllVi(false);
                                setUserAnswers({});
                                setIsChecked(false);
                                setQuizResult(null);
                                fetchData(questionLimit, val);
                            }}
                            size="small"
                            style={{width: 110}}
                            options={[
                                {value: 'random',  label: 'Ngẫu nhiên'},
                                {value: 'default', label: 'Mặc định'},
                            ]}
                        />
                    </div>

                    {/* Nút hiện/ẩn toàn bộ tiếng Việt */}
                    <Button
                        size="small"
                        icon={showAllVi ? <EyeInvisibleOutlined/> : <EyeOutlined/>}
                        onClick={toggleAllViHandler}
                        style={{
                            color: showAllVi ? '#389e0d' : '#555',
                            borderColor: showAllVi ? '#52c41a' : '#d9d9d9',
                            background: showAllVi ? '#f6ffed' : 'white',
                            whiteSpace: 'nowrap',
                        }}
                    >
                        {showAllVi ? 'Ẩn tất cả nghĩa' : 'Hiện tất cả nghĩa'}
                    </Button>
                </div>
            )}

            {loading ? (
                <div style={{textAlign: 'center', padding: '50px'}}>
                    <Spin size="large"/>
                </div>
            ) : questions.length === 0 ? (
                <div style={{textAlign: 'center', padding: '100px'}}>
                    <Text style={{fontSize: 50, color: '#999'}}>Không có bài kiểm tra</Text>
                </div>
            ) : (
                <div>
                    {questions.map((question, index) => {
                        const qViKey = question.questionCode;
                        const isQViShown = !!shownVi[qViKey];
                        const hasQVi = !!question.questionTextVi;

                        return (
                            <div
                                key={question.questionCode}
                                style={{
                                    background: 'white',
                                    borderRadius: '12px',
                                    padding: '28px',
                                    marginBottom: '24px',
                                    boxShadow: '0 4px 16px rgba(0,0,0,0.1)',
                                    border: '1px solid #e8e8e8',
                                }}
                            >
                                {/* ── CÂU HỎI ── */}
                                <div style={{marginBottom: 20}}>
                                    <div style={{display: 'flex', alignItems: 'flex-start', marginBottom: 4}}>
                                        <Text strong style={{marginRight: 12, minWidth: '50px', fontSize: '20px', color: '#6f4528'}}>
                                            Câu {index + 1}:
                                        </Text>
                                        <div style={{flex: 1}}>
                                            {/* Tiếng Anh */}
                                            <Text style={{fontSize: '20px', lineHeight: '1.6', userSelect: 'text'}}>
                                                {question.questionText}
                                            </Text>

                                            {/* Nút phát âm toàn câu */}
                                            <Button
                                                type="text"
                                                icon={currentPlayingId === `q-${question.questionCode}` ? <PauseOutlined/> : <PlayCircleOutlined/>}
                                                onClick={() => speakFull(question.questionText, `q-${question.questionCode}`)}
                                                style={{marginLeft: 8, color: '#6f4528'}}
                                            />

                                            {/* Nút xem nghĩa tiếng Việt câu hỏi */}
                                            {hasQVi && (
                                                <Tooltip title={isQViShown ? 'Ẩn nghĩa' : 'Xem nghĩa tiếng Việt'}>
                                                    <Button
                                                        type="text"
                                                        icon={isQViShown ? <EyeInvisibleOutlined/> : <EyeOutlined/>}
                                                        onClick={() => toggleVi(qViKey)}
                                                        style={{marginLeft: 4, color: '#52c41a', fontSize: '14px'}}
                                                        size="small"
                                                    />
                                                </Tooltip>
                                            )}

                                            {/* Tiếng Việt câu hỏi (toggle) */}
                                            {isQViShown && question.questionTextVi && (
                                                <div style={{
                                                    marginTop: 6,
                                                    padding: '6px 12px',
                                                    background: '#f6ffed',
                                                    borderLeft: '3px solid #52c41a',
                                                    borderRadius: '4px',
                                                    fontSize: '18px',
                                                    color: '#389e0d',
                                                    userSelect: 'text',
                                                }}>
                                                    {question.questionTextVi}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* ── ĐÁP ÁN ── */}
                                <div style={{marginLeft: 62}}>
                                    <Radio.Group
                                        value={userAnswers[question.questionCode]}
                                        onChange={(e) => handleAnswerChange(question.questionCode, e.target.value)}
                                        disabled={isChecked}
                                        style={{width: '100%'}}
                                    >
                                        {question.answers.map((answer) => {
                                            const code = getAnswerCode(answer);
                                            const textEn = getAnswerTextEn(answer);
                                            const textVi = answer.answerTextVi;
                                            const aViKey = `${question.questionCode}-${code}`;
                                            const isAViShown = !!shownVi[aViKey];
                                            const hasAVi = !!textVi;

                                            return (
                                                <div
                                                    key={code}
                                                    style={{
                                                        marginBottom: 16,
                                                        padding: '12px 16px',
                                                        borderRadius: '6px',
                                                        border: (() => {
                                                            if (!isChecked || !quizResult) return '1px solid #e8e8e8';
                                                            const qr = quizResult.questionResults[index];
                                                            if (code === qr?.correctAnswer) return '2px solid #52c41a';
                                                            if (code === userAnswers[question.questionCode] && !qr?.isCorrect) return '2px solid #ff4d4f';
                                                            return '1px solid #e8e8e8';
                                                        })(),
                                                        background: (() => {
                                                            if (!isChecked || !quizResult) return 'white';
                                                            const qr = quizResult.questionResults[index];
                                                            if (code === qr?.correctAnswer) return '#f6ffed';
                                                            if (code === userAnswers[question.questionCode] && !qr?.isCorrect) return '#fff1f0';
                                                            return 'white';
                                                        })(),
                                                        transition: 'all 0.3s',
                                                        cursor: isChecked ? 'not-allowed' : 'pointer',
                                                    }}
                                                    onMouseEnter={(e) => {
                                                        if (!isChecked) {
                                                            e.currentTarget.style.borderColor = '#6f4528';
                                                            e.currentTarget.style.backgroundColor = '#f0f7ff';
                                                        }
                                                    }}
                                                    onMouseLeave={(e) => {
                                                        if (!isChecked) {
                                                            e.currentTarget.style.borderColor = '#e8e8e8';
                                                            e.currentTarget.style.backgroundColor = 'white';
                                                        }
                                                    }}
                                                    onClick={() => {
                                                        if (!isChecked) handleAnswerChange(question.questionCode, code);
                                                    }}
                                                >
                                                    {/* Layout: Radio + mã + text EN + buttons — tất cả trên 1 dòng */}
                                                    <div style={{display: 'flex', alignItems: 'center', gap: 6}}>
                                                        {/* Radio chỉ chứa mã đáp án */}
                                                        <Radio value={code} style={{marginRight: 0}}>
                                                            <span style={{fontWeight: 'bold', color: '#6f4528', fontSize: '20px', whiteSpace: 'nowrap'}}>
                                                                {code}.
                                                            </span>
                                                        </Radio>

                                                        {/* Text tiếng Anh — chiếm toàn bộ không gian còn lại */}
                                                        <span style={{fontSize: '20px', userSelect: 'text', flex: 1, lineHeight: '1.5'}}>
                                                            {textEn}
                                                        </span>

                                                        {/* Nút phát âm đáp án */}
                                                        <Button
                                                            type="text"
                                                            icon={currentPlayingId === `a-${question.questionCode}-${code}` ? <PauseOutlined/> : <PlayCircleOutlined/>}
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                speakFull(textEn, `a-${question.questionCode}-${code}`);
                                                            }}
                                                            style={{color: '#52c41a', flexShrink: 0}}
                                                            size="small"
                                                        />

                                                        {/* Nút xem nghĩa tiếng Việt đáp án */}
                                                        {hasAVi && (
                                                            <Tooltip title={isAViShown ? 'Ẩn nghĩa' : 'Xem nghĩa tiếng Việt'}>
                                                                <Button
                                                                    type="text"
                                                                    icon={isAViShown ? <EyeInvisibleOutlined/> : <EyeOutlined/>}
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        toggleVi(aViKey);
                                                                    }}
                                                                    style={{color: '#52c41a', flexShrink: 0}}
                                                                    size="small"
                                                                />
                                                            </Tooltip>
                                                        )}
                                                    </div>

                                                    {/* Nghĩa tiếng Việt đáp án (toggle) — dòng riêng bên dưới */}
                                                    {isAViShown && textVi && (
                                                        <div style={{
                                                            marginTop: 6,
                                                            marginLeft: 52,
                                                            padding: '4px 10px',
                                                            background: '#f6ffed',
                                                            borderLeft: '3px solid #52c41a',
                                                            borderRadius: '4px',
                                                            fontSize: '17px',
                                                            color: '#389e0d',
                                                            userSelect: 'text',
                                                        }}>
                                                            {textVi}
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </Radio.Group>
                                </div>

                                {/* ── KẾT QUẢ SAU KHI KIỂM TRA ── */}
                                {isChecked && quizResult && (
                                    <div style={{
                                        marginLeft: 62,
                                        marginTop: 16,
                                        padding: '12px 16px',
                                        borderRadius: '6px',
                                        background: quizResult.questionResults[index]?.isUnanswered
                                            ? '#fffbe6'
                                            : quizResult.questionResults[index]?.isCorrect
                                                ? '#f6ffed'
                                                : '#fff1f0',
                                        border: `1px solid ${
                                            quizResult.questionResults[index]?.isUnanswered
                                                ? '#ffe58f'
                                                : quizResult.questionResults[index]?.isCorrect
                                                    ? '#b7eb8f'
                                                    : '#ffccc7'
                                        }`,
                                    }}>
                                        {quizResult.questionResults[index]?.isUnanswered ? (
                                            <Text style={{color: '#fa8c16', fontSize: '20px'}}>
                                                ⚠️ Bạn chưa chọn đáp án
                                            </Text>
                                        ) : quizResult.questionResults[index]?.isCorrect ? (
                                            <Text style={{color: '#52c41a', fontSize: '20px', display: 'flex', alignItems: 'center'}}>
                                                <CheckCircleOutlined style={{marginRight: 8}}/> Đúng!
                                            </Text>
                                        ) : (
                                            <Text style={{color: '#ff4d4f', fontSize: '20px', display: 'flex', alignItems: 'center'}}>
                                                <CloseCircleOutlined style={{marginRight: 8}}/> Sai! Đáp án đúng: {quizResult.questionResults[index]?.correctAnswer} — {quizResult.questionResults[index]?.correctAnswerText}
                                            </Text>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Nút nộp bài, làm lại, xuất Word - chỉ hiển thị khi có câu hỏi */}
            {questions.length > 0 && (
                <div style={{display: 'flex', justifyContent: 'center', gap: '16px', marginTop: '32px'}}>
                    <Button
                        type="primary" size="large"
                        onClick={() => setOpenConfirmModal(true)}
                        disabled={isChecked}
                        style={{minWidth: '120px', height: '44px', fontSize: '20px'}}
                    >
                        Nộp bài
                    </Button>
                    <Button
                        size="large" onClick={reloadQuiz} icon={<ReloadOutlined/>}
                        style={{minWidth: '120px', height: '44px', fontSize: '20px'}}
                    >
                        Làm lại
                    </Button>
                    <Button
                        size="large"
                        icon={<FileWordOutlined/>}
                        onClick={exportToWord}
                        disabled={questions.length === 0}
                        style={{minWidth: '120px', height: '44px', fontSize: '20px', color: '#1D6FDE', borderColor: '#1D6FDE'}}
                    >
                        Xuất Word
                    </Button>
                </div>
            )}

            {/* Modal xác nhận nộp bài */}
            <Modal
                title="Xác nhận"
                open={openConfirmModal}
                onOk={handleSubmitQuiz}
                confirmLoading={confirmLoading}
                onCancel={() => setOpenConfirmModal(false)}
                centered
                okText="Đồng ý"
                cancelText="Hủy"
            >
                {(() => {
                    const unanswered = questions.filter(q => !userAnswers[q.questionCode]);
                    if (unanswered.length > 0) {
                        const nums = unanswered.map(q => questions.indexOf(q) + 1).join(', ');
                        return (
                            <div>
                                <p>Bạn chưa chọn đáp án cho câu hỏi số: <strong>{nums}</strong></p>
                                <p>Bạn có chắc chắn muốn nộp bài không?</p>
                            </div>
                        );
                    }
                    return <p>Bạn có chắc chắn muốn nộp bài không?</p>;
                })()}
            </Modal>

            {/* Modal kết quả */}
            <Modal
                title={<div style={{textAlign: 'center', fontSize: 28, fontWeight: 'bold'}}>Kết quả</div>}
                open={openResultModal && isChecked && quizResult !== null}
                onOk={() => setOpenResultModal(false)}
                onCancel={() => setOpenResultModal(false)}
                width={700}
                centered
                footer={
                    <div style={{textAlign: 'center'}}>
                        <Button type="primary" onClick={() => setOpenResultModal(false)}>OK</Button>
                        <Button onClick={() => setOpenResultModal(false)} style={{marginLeft: 10}}>Đóng</Button>
                    </div>
                }
            >
                {quizResult ? (
                    <>
                        <div style={{textAlign: 'center', fontSize: 24}}>
                            {quizResult.correctAnswers === quizResult.totalQuestions
                                ? <CheckCircleOutlined style={{color: 'green', fontSize: 64}}/>
                                : <CloseCircleOutlined style={{color: 'red', fontSize: 64}}/>
                            }
                        </div>
                        <div style={{marginTop: 20, fontSize: 18}}>
                            <Text style={{display: 'block', marginBottom: 10}}><strong>Tổng số câu:</strong> {quizResult.totalQuestions}</Text>
                            <Text style={{display: 'block', marginBottom: 10, color: 'green'}}><strong>Đúng:</strong> {quizResult.correctAnswers}</Text>
                            <Text style={{display: 'block', marginBottom: 10, color: 'red'}}><strong>Sai:</strong> {quizResult.incorrectAnswers}</Text>
                            <Text style={{display: 'block', marginBottom: 10, color: 'orange'}}><strong>Chưa làm:</strong> {quizResult.unansweredQuestions}</Text>
                            <Text style={{display: 'block', marginTop: 10, fontSize: 20, fontWeight: 'bold'}}>
                                Điểm: {quizResult.correctAnswers} / {quizResult.totalQuestions}
                            </Text>
                        </div>
                        <div style={{marginTop: 20, maxHeight: 300, overflowY: 'auto'}}>
                            <Typography.Title level={5}>Chi tiết kết quả:</Typography.Title>
                            {quizResult.questionResults.map((result, idx) => (
                                <div
                                    key={idx}
                                    style={{
                                        padding: 10, marginBottom: 10,
                                        border: '1px solid #d9d9d9', borderRadius: 4,
                                        backgroundColor: result.isCorrect ? '#f6ffed' : result.isUnanswered ? '#fffbe6' : '#fff1f0',
                                    }}
                                >
                                    <Text strong>Câu {result.questionNumber}:</Text>
                                    <div style={{marginLeft: 10}}>
                                        <Text>{result.questionText}</Text>
                                        {result.isUnanswered ? (
                                            <div style={{color: 'orange', marginTop: 5}}>Chưa chọn đáp án</div>
                                        ) : (
                                            <div style={{marginTop: 5}}>
                                                <Text>Bạn chọn: {result.userAnswer}</Text>
                                                {!result.isCorrect && (
                                                    <div style={{color: 'red'}}>
                                                        Đáp án đúng: {result.correctAnswer} — {result.correctAnswerText}
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </>
                ) : (
                    <div style={{textAlign: 'center', padding: 20}}>
                        <Spin size="large"/>
                        <p>Đang tính kết quả...</p>
                    </div>
                )}
            </Modal>
        </div>
    );
};

const MultipleChoicePageWrapper = () => (
    <Suspense fallback={<Spin size="large"/>}>
        <MultipleChoicePage/>
    </Suspense>
);

export default MultipleChoicePageWrapper;
