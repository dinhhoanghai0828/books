import { GoldPurchaseInput, GoldSummary, Saving } from '@/interfaces/asset';
import { Book } from '@/interfaces/book';
import { Chart } from '@/interfaces/chart';
import { ContentType } from '@/interfaces/content';
import { Expense, ExpenseFilter, ExpenseSummary } from '@/interfaces/expense';
import { PaginationResponse } from '@/interfaces/pagination';
import { QuestionType, QuizResultType } from '@/interfaces/question';
import { Volume } from '@/interfaces/volume';
import { Word, WordItem } from '@/interfaces/word';
import { message } from 'antd';
import apiClient from '@/utils/apiClient';

// ============================================================
// INTERCEPTORS
// ============================================================

// // Gan token JWT vao header Authorization truoc moi request (tru request login)
// apiClient.interceptors.request.use(
    // (config) => {
      // if (config.url !== '/login') {
        // const token = localStorage.getItem('jwt');
        // config.headers.Authorization = `Bearer ${token}`;
      // }
      // return config;
    // },
    // (error) => Promise.reject(error)
// );

// // Xu ly loi phan hoi:
// // - 401: Phien dang nhap het han -> xoa token, chuyen ve /login
// // - 403: Khong co quyen truy cap -> xoa token, chuyen ve /login
// apiClient.interceptors.response.use(
    // (response) => response,
    // async (error) => {
      // const status = error.response?.status;
      // if (status === 403) {
        // localStorage.removeItem('jwt');
        // window.location.href = '/login';
      // } else if (status === 401) {
        // message.error('Session expired. Please log in again.');
        // localStorage.removeItem('jwt');
        // window.location.href = '/login';
      // }
      // return Promise.reject(error);
    // }
// );

// Lay thong bao loi tu response hoac fallback ve message mac dinh
const getErrorMessage = (error: any): string =>
    error.response?.data?.message || error.message || 'Loi khong xac dinh';

// ============================================================
// AUTH
// ============================================================

// // Dang nhap: gui username/password, luu JWT vao localStorage, tra ve token
// export const login = async (username: string, password: string): Promise<string> => {
  // try {
    // const response = await apiClient.post('/login', { username, password });
    // const { jwt } = response.data;
    // localStorage.setItem('jwt', jwt);
    // return jwt;
  // } catch (error: any) {
    // throw new Error(getErrorMessage(error));
  // }
// };

// ============================================================
// CATEGORIES
// ============================================================

// Lay danh sach tat ca danh muc (dung cho menu header)
export const getCategories = async () => {
  try {
    const response = await apiClient.get('/categories/list');
    return response.data.categories;
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// Lay category theo slug (dung cho routing đa cấp)
export const getCategoryBySlug = async (slug: string) => {
  try {
    const response = await apiClient.get(`/categories/slug/${slug}`);
    return response.data;
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// Lay danh sach children theo parentSlug (dung cho routing đa cấp)
export const getChildrenByParentSlug = async (parentSlug: string) => {
  try {
    const response = await apiClient.get(`/categories/children/${parentSlug}`);
    return response.data;
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// Lay danh sach sach theo category slug (hỗ trợ mọi cấp độ), co phan trang
export const getBooksByCategorySlug = async (
    categorySlug: string,
    page: number,
    size: number
): Promise<PaginationResponse<Book>> => {
  try {
    const response = await apiClient.get(
        `/categories/${categorySlug}?page=${page - 1}&size=${size}`
    );
    return response.data;
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// ============================================================
// VOLUMES
// ============================================================

// Lay danh sach tap theo slug sach, co phan trang
export const getVolumes = async (
    slug: string,
    page: number,
    size: number
): Promise<PaginationResponse<Volume>> => {
  try {
    const response = await apiClient.get(
        `/books/${slug}?page=${page - 1}&size=${size}`
    );
    return response.data;
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// Lay chi tiet mot tap theo slug (ten, audio, startTime, endTime...)
export const getVolumeDetail = async (slug: string): Promise<Volume> => {
  try {
    const response = await apiClient.get(`/volumes/${slug}`);
    return response.data.volume;
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// Cap nhat tap (tieng Anh, tieng Viet, startTime, endTime, isLanguageApproved, isReviewCompleted) theo id
export const updateVolume = async (
  id: string,
  eng: string,
  vi: string,
  startTime: string,
  endTime: string,
  isLanguageApproved: number,
  isReviewCompleted: number
): Promise<void> => {
  try {
    await apiClient.post('/volumes/update', { id, eng, vi, startTime, endTime, isLanguageApproved, isReviewCompleted });
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// Danh dau tap da doc xong theo slug
export const markAsRead = async (slug: string): Promise<void> => {
  try {
    await apiClient.post(`/volumes/mark-as-read/${slug}`);
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// Danh dau tap chua doc theo slug
export const markAsUnread = async (slug: string): Promise<void> => {
  try {
    await apiClient.post(`/volumes/mark-as-unread/${slug}`);
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// Download Word file with volume content
export const downloadVolumeWord = async (slug: string): Promise<void> => {
  try {
    const response = await apiClient.get(`/volumes/download-book-word/${slug}`, {
      responseType: 'blob',
    });
    
    // Create download link
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${slug}.docx`);
    document.body.appendChild(link);
    link.click();
    
    // Cleanup
    link.remove();
    window.URL.revokeObjectURL(url);
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// Download PDF file with volume content
export const downloadVolumePdf = async (slug: string): Promise<void> => {
  try {
    const response = await apiClient.get(`/volumes/download-book-pdf/${slug}`, {
      responseType: 'blob',
    });
    
    // Create download link
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${slug}.pdf`);
    document.body.appendChild(link);
    link.click();
    
    // Cleanup
    link.remove();
    window.URL.revokeObjectURL(url);
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// Download Word file for single volume
export const downloadSingleVolumeWord = async (slug: string): Promise<void> => {
  try {
    const response = await apiClient.get(`/volumes/download-volume-word/${slug}`, {
      responseType: 'blob',
    });
    
    // Create download link
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${slug}.docx`);
    document.body.appendChild(link);
    link.click();
    
    // Cleanup
    link.remove();
    window.URL.revokeObjectURL(url);
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// Download Word file for selected volumes
export const downloadSelectedVolumesWord = async (slug: string, volumeSlugs: string[]): Promise<void> => {
  try {
    const response = await apiClient.post(`/volumes/download-selected-volumes-word/${slug}`, {
      volumeSlugs: volumeSlugs
    }, {
      responseType: 'blob',
    });

    // Create download link
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${slug}-selected.docx`);
    document.body.appendChild(link);
    link.click();

    // Cleanup
    link.remove();
    window.URL.revokeObjectURL(url);
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// Download Word file for selected volumes (English only)
export const downloadSelectedVolumesWordEnglish = async (slug: string, volumeSlugs: string[]): Promise<void> => {
  try {
    const response = await apiClient.post(`/volumes/download-selected-volumes-word-english/${slug}`, {
      volumeSlugs: volumeSlugs
    }, {
      responseType: 'blob',
    });

    // Create download link
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${slug}-english-only.docx`);
    document.body.appendChild(link);
    link.click();

    // Cleanup
    link.remove();
    window.URL.revokeObjectURL(url);
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// ============================================================
// CONTENTS
// ============================================================

// Lay toan bo noi dung (cac cau) cua mot tap theo volumeId
export const getContents = async (
    volumeId: string
): Promise<PaginationResponse<ContentType>> => {
  try {
    const response = await apiClient.get(`/content/${volumeId}`);
    return response.data;
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// Tim kiem noi dung theo tieng Anh hoac tieng Viet, co phan trang
export const getContentSearch = async (
    eng: string | null,
    vi: string | null,
    page: number,
    size: number,
    reviewStatus?: string
): Promise<PaginationResponse<ContentType>> => {
  try {
    const params = new URLSearchParams({
      ...(eng ? { eng } : {}),
      ...(vi ? { vi } : {}),
      page: (page - 1).toString(),
      size: size.toString(),
      ...(reviewStatus && reviewStatus !== 'all' ? { reviewStatus } : {}),
    });
    const response = await apiClient.get(`/content/search?${params}`);
    return response.data;
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// Cap nhat noi dung (tieng Anh, tieng Viet, startTime, endTime) cua mot cau theo id
export const updateContent = async (
    id: string,
    eng: string,
    vi: string,
    startTime: string,
    endTime: string,
): Promise<void> => {
  try {
    await apiClient.put('/content/update', { id, eng, vi, startTime, endTime });
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// Chen mot cau moi ngay sau cau afterId; current la noi dung da sua cua cau hien tai (khi tach cau)
export const insertContentAfter = async (
    afterId: string,
    content: { eng: string; vi: string; startTime: string; endTime: string },
    current: { eng: string; vi: string; startTime: string; endTime: string },
): Promise<void> => {
  try {
    const response = await apiClient.post('/content/insert-after', { afterId, ...content, current });
    // API tra ve 200 ca khi luu that bai nen phai kiem tra code
    if (response.data?.code !== '00') throw new Error('Chưa chèn được câu mới.');
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// ============================================================
// WORDS
// ============================================================

// Lay danh sach tu can highlight tren trang noi dung
export const getHighLightWords = async (
    eng: string | null,
    vi: string | null
): Promise<Word[]> => {
  try {
    const params = new URLSearchParams({
      ...(eng ? { eng } : {}),
      ...(vi ? { vi } : {}),
    });
    const response = await apiClient.get(`/word/highlight?${params}`);
    return response.data;
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// Gui danh sach contents va tra ve cac tu chua co nghia can highlight
export const getMissingWordsFromContents = async (
    contents: ContentType[]
): Promise<Record<string, string[]>> => {
  try {
    const response = await apiClient.post('/content/missing-words', contents);
    return response.data;
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// Lay nghia cua tu/cum tu khi nguoi dung boi chon (dung cho tooltip tra nghia)
export const getMeaningWords = async (
    eng: string | null,
    vi: string | null
): Promise<Word[]> => {
  try {
    const params = new URLSearchParams({
      ...(eng ? { eng } : {}),
      ...(vi ? { vi } : {}),
    });
    const response = await apiClient.get(`/word/meaning?${params}`);
    return response.data;
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// Lay goi y tu khi nguoi dung dang nhap vao o tim kiem (AutoComplete)
export const getSuggestions = async (
    eng: string | null,
    vi: string | null
): Promise<Word[]> => {
  try {
    const response = await apiClient.get(`/word/suggestion?eng=${eng}&vi=${vi}`);
    return response.data || [];
  } catch (error) {
    console.error('Loi khi lay goi y tu:', error);
    return [];
  }
};

// Them tu moi vao tu dien: 1 tu tieng Anh kem theo nhieu nghia tieng Viet
export const insertWord = async (eng: string, viList: string[]): Promise<void> => {
  try {
    await apiClient.post('/word/insert', { eng, viList });
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// Tim kiem tu trong bang WORDS co phan trang
export const getWordSearch = async (
    eng: string | null,
    vi: string | null,
    page: number,
    size: number
): Promise<{ data: WordItem[]; totalElements: number; totalPages: number; size: number; page: number }> => {
  try {
    const params = new URLSearchParams({
      ...(eng ? { eng } : {}),
      ...(vi ? { vi } : {}),
      page: (page - 1).toString(),
      size: size.toString(),
    });
    const response = await apiClient.get(`/word/search?${params}`);
    return response.data;
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// Cap nhat tu trong bang WORDS
export const updateWord = async (id: string, eng: string, vi: string): Promise<void> => {
  try {
    await apiClient.put('/word/update', { id, eng, vi });
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// ============================================================
// CHART
// ============================================================

// Lay du lieu gia vang theo khoang ngay (dung cho bieu do va bang thong ke)
export const getChart = async (
    startDate: string,
    endDate: string,
    worldPriceMin?: string,
    worldPriceMax?: string,
    shopNPurchasePriceMin?: string,
    shopNPurchasePriceMax?: string,
    shopMPurchasePriceMin?: string,
    shopMPurchasePriceMax?: string
): Promise<Chart[]> => {
  try {
    const params = new URLSearchParams({ startDate, endDate });
    if (worldPriceMin) params.append('worldPriceMin', worldPriceMin);
    if (worldPriceMax) params.append('worldPriceMax', worldPriceMax);
    if (shopNPurchasePriceMin) params.append('shopNPurchasePriceMin', shopNPurchasePriceMin);
    if (shopNPurchasePriceMax) params.append('shopNPurchasePriceMax', shopNPurchasePriceMax);
    if (shopMPurchasePriceMin) params.append('shopMPurchasePriceMin', shopMPurchasePriceMin);
    if (shopMPurchasePriceMax) params.append('shopMPurchasePriceMax', shopMPurchasePriceMax);
    const response = await apiClient.get(`/chart/get-chart?${params}`);
    return response.data.charts || [];
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// ============================================================
// TEST
// ============================================================

// Lay danh sach cau hoi kiem tra theo tap va so luong gioi han
export const getTests = async (
    volumeSlug: string,
    limit: string
): Promise<ContentType[]> => {
  try {
    const params = new URLSearchParams({ volumeSlug, limit });
    const response = await apiClient.get(`/test?${params}`);
    return response.data.data || [];
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// ============================================================
// RUN SQL
// ============================================================

// Tong hop bang WORDS, ghi ra file 3_SQL_ENG_WORDS.sql
export const runWordGeneral = async (): Promise<string> => {
  try {
    const response = await apiClient.post('/run-sql/word-general');
    return response.data?.message ?? 'word-general success';
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// Doc CONTENTS tu DB, ghi ra cac file APP_*.sql trong 3_DATABASE
export const runContentsExport = async (): Promise<string> => {
  try {
    const response = await apiClient.post('/run-sql/contents-export');
    return response.data?.message ?? 'contents-export success';
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// Cap nhat du lieu bang VOLUMES vao file 2_SQL_CREATE_DATA.sql
export const runVolumesExport = async (): Promise<string> => {
  try {
    const response = await apiClient.post('/run-sql/volumes-export');
    return response.data?.message ?? 'volumes-export success';
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// Sao luu chi tieu, tiet kiem, vang vao file 3_DATABASE/1_SQL_CREATE_TABLES.sql
export const runFinanceExport = async (): Promise<string> => {
  try {
    const response = await apiClient.post('/run-sql/finance-export');
    return response.data?.message ?? 'finance-export success';
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// ============================================================
// QUESTIONS
// ============================================================

// Lay danh sach cau hoi theo volume slug
export const getQuestionsByVolumeSlug = async (volumeSlug: string): Promise<QuestionType[]> => {
  try {
    const response = await apiClient.get(`/question/volume/${volumeSlug}`);
    return response.data;
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// Lay cau hoi theo ma
export const getQuestionByCode = async (questionCode: string): Promise<QuestionType> => {
  try {
    const response = await apiClient.get(`/question/code/${questionCode}`);
    return response.data;
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// Lay cau hoi kem danh sach cau tra loi theo ma
export const getQuestionWithAnswersByCode = async (questionCode: string): Promise<QuestionType> => {
  try {
    const response = await apiClient.get(`/question/code/${questionCode}/with-answers`);
    return response.data;
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// Lay danh sach cau hoi kem danh sach cau tra loi theo volume slug
export const getQuestionsWithAnswersByVolumeSlug = async (volumeSlug: string): Promise<QuestionType[]> => {
  try {
    const response = await apiClient.get(`/question/volume/${volumeSlug}/with-answers`);
    return response.data;
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// Them cau hoi moi
export const insertQuestion = async (question: QuestionType): Promise<void> => {
  try {
    await apiClient.post('/question/insert', question);
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// Cap nhat cau hoi
export const updateQuestion = async (question: QuestionType): Promise<void> => {
  try {
    await apiClient.put('/question/update', question);
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// Xoa cau hoi theo ma
export const deleteQuestion = async (questionCode: string): Promise<void> => {
  try {
    await apiClient.delete(`/question/delete/${questionCode}`);
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// Nop bai kiem tra
export const submitQuiz = async (userAnswers: Record<string, string>, questions: QuestionType[]): Promise<QuizResultType> => {
  try {
    const response = await apiClient.post('/question/submit-quiz', { userAnswers, questions });
    return response.data;
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// ============================================================
// MATH
// ============================================================

// Lay danh sach math categories (tree structure), co the loc theo fullPath
export const getMathCategories = async (fullPath?: string) => {
  try {
    const url = fullPath ? `/math/categories?fullPath=${encodeURIComponent(fullPath)}` : '/math/categories';
    const response = await apiClient.get(url);
    return response.data.categories;
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// Lay danh sach cau hoi theo math category code
export const getMathQuestionsByCategoryCode = async (categoryCode: string, tongHop = false) => {
  try {
    const url = tongHop
      ? `/math/questions/${categoryCode}?tongHop=true`
      : `/math/questions/${categoryCode}`;
    const response = await apiClient.get(url);
    return response.data;
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// ============================================================
// EXPENSES (Quan ly tai chinh)
// ============================================================

// Bo cac dieu kien de trong truoc khi gui len server
const expenseParams = (filter: ExpenseFilter, extra: Record<string, string>) => {
  const params = new URLSearchParams(extra);
  Object.entries(filter).forEach(([key, value]) => value && params.append(key, value));
  return params;
};

// Danh sach loai chi tieu: ma -> ten hien thi
export const getExpenseCategories = async (): Promise<Record<string, string>> => {
  try {
    const response = await apiClient.get('/expense/categories');
    return response.data;
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// Tim kiem khoan chi theo khoang ngay, loai, tu khoa; co phan trang
export const searchExpenses = async (
    filter: ExpenseFilter,
    page: number,
    size: number
): Promise<PaginationResponse<Expense>> => {
  try {
    const params = expenseParams(filter, { page: (page - 1).toString(), size: size.toString() });
    const response = await apiClient.get(`/expense/search?${params}`);
    return response.data;
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// Tong tien theo ngay, thang, nam hoac loai chi tieu
export const getExpenseSummary = async (
    filter: ExpenseFilter,
    groupBy: 'day' | 'month' | 'year' | 'category'
): Promise<ExpenseSummary[]> => {
  try {
    const response = await apiClient.get(`/expense/summary?${expenseParams(filter, { groupBy })}`);
    return response.data;
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// Them moi (chua co id) hoac sua (da co id)
export const saveExpense = async (expense: Expense): Promise<void> => {
  try {
    if (expense.id) await apiClient.put('/expense/update', expense);
    else await apiClient.post('/expense/insert', expense);
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

export const deleteExpense = async (id: number): Promise<void> => {
  try {
    await apiClient.delete(`/expense/delete/${id}`);
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// ============================================================
// ASSETS (Vang va tien tiet kiem)
// ============================================================

export const getGoldSummary = async (): Promise<GoldSummary> => {
  try {
    const response = await apiClient.get('/gold/summary');
    return response.data;
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// Them moi (chua co id) hoac sua (da co id)
export const saveGoldPurchase = async (purchase: GoldPurchaseInput): Promise<void> => {
  try {
    if (purchase.id) await apiClient.put('/gold/update', purchase);
    else await apiClient.post('/gold/insert', purchase);
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

export const deleteGoldPurchase = async (id: number): Promise<void> => {
  try {
    await apiClient.delete(`/gold/delete/${id}`);
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

export const getSavings = async (): Promise<Saving[]> => {
  try {
    const response = await apiClient.get('/saving/list');
    return response.data;
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

// Them moi (chua co id) hoac sua (da co id)
export const saveSaving = async (saving: Saving): Promise<void> => {
  try {
    if (saving.id) await apiClient.put('/saving/update', saving);
    else await apiClient.post('/saving/insert', saving);
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};

export const deleteSaving = async (id: number): Promise<void> => {
  try {
    await apiClient.delete(`/saving/delete/${id}`);
  } catch (error: any) {
    throw new Error(getErrorMessage(error));
  }
};
