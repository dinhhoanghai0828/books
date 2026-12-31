'use client';
import HomeContent from "../components/home/HomeContent";
import HomeSearch from "../components/home/HomeSearch";
import Pagination from '@/components/common/Pagination/Pagination';
import { ContentType } from '@/interfaces/content';
import { getContentSearch, getHighLightWords } from '@/utils/apiService';
import { useHasMounted } from '@/hooks/useHasMounted';
import { App, Layout } from 'antd';
import { Content } from 'antd/es/layout/layout';
import NProgress from 'nprogress';
import 'nprogress/nprogress.css';
import { useCallback, useEffect, useState } from 'react';
import '../styles/global.css';
import '../styles/home.css';
import { lessonFont } from '@/utils/fonts';

// ============================================================
// HOME PAGE
// Trang chu cua ung dung voi cac chuc nang:
// - Tim kiem cau noi theo tieng Anh/Viet
// - Hien thi danh sach noi dung voi phat audio
// - Phan trang
// ============================================================

const HomePage = () => {
  const hasMounted = useHasMounted();

  const [searchValueEn, setSearchValueEn] = useState('');
  const [searchValueVi, setSearchValueVi] = useState('');
  const [reviewStatus, setReviewStatus] = useState('all');
  const [contents, setContents] = useState<ContentType[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [totalItems, setTotalItems] = useState(0);
  const [selectedSpeed, setSelectedSpeed] = useState(1);
  const [highlightedEnKeywords, setHighlightedEnKeywords] = useState<string[]>([]);
  const [highlightedViKeywords, setHighlightedViKeywords] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  // Tang len de tai lai du tu khoa khong doi
  const [reload, setReload] = useState(0);

  // Goi lai API moi khi tu khoa, trang, kich thuoc trang thay doi hoac bam Tim.
  // Ket qua cua lan goi cu bi bo qua de khong de len ket qua moi.
  useEffect(() => {
    let stale = false;
    setLoading(true);
    NProgress.start();

    const contentsRequest = getContentSearch(searchValueEn, searchValueVi, currentPage, pageSize, reviewStatus)
      .then((response) => {
        if (stale) return;
        setContents(response.data || []);
        setTotalItems(response.totalElements || 0);
      })
      .catch((error) => console.error('Loi khi lay noi dung:', error));

    // Lay danh sach tu can highlight tuong ung voi ket qua tim kiem
    const highlightRequest = getHighLightWords(searchValueEn, searchValueVi)
      .then((response) => {
        if (stale) return;
        const words = Array.isArray(response) ? response : [];
        setHighlightedEnKeywords(words.map((item) => item.eng));
        setHighlightedViKeywords(words.map((item) => item.vi));
      })
      .catch((error) => console.error('Loi khi lay tu highlight:', error));

    Promise.all([contentsRequest, highlightRequest]).finally(() => {
      NProgress.done();
      if (!stale) setLoading(false);
    });

    return () => {
      stale = true;
    };
  }, [searchValueEn, searchValueVi, currentPage, pageSize, reviewStatus, reload]);

  // Refresh content after adding new word
  const handleWordAdded = useCallback(() => setReload((n) => n + 1), []);

  // Cap nhat tu khoa tim kiem va reset ve trang dau
  const handleSearch = useCallback((searchEn: string, searchVi: string, searchReviewStatus?: string) => {
    setSearchValueEn(searchEn.trim());
    setSearchValueVi(searchVi.trim());
    if (searchReviewStatus) {
      setReviewStatus(searchReviewStatus);
    }
    setCurrentPage(1);
    // Tim lai ngay ca khi tu khoa khong doi
    setReload((n) => n + 1);
  }, []);

  // Cap nhat trang va kich thuoc trang khi nguoi dung thay doi phan trang
  const handlePageChange = (page: number, size: number) => {
    setCurrentPage(page);
    setPageSize(size);
  };

  // Chuyen gia tri toc do tu dang "100%" sang he so so thuc (vi du: "100%" -> 1.0)
  const handleSelectChange = useCallback((value: string) => {
    const speed = parseFloat(value.replace('%', '')) / 100;
    setSelectedSpeed(speed);
  }, []);

  if (!hasMounted) return null;

  return (
    <App>
      <Layout style={{ minHeight: '100vh' }}>
        <Content className={`hm-page ${lessonFont.className}`}>
          <HomeSearch
            onSearch={handleSearch}
            onSelectChange={handleSelectChange}
            onWordAdded={handleWordAdded}
            total={totalItems}
          />
          <HomeContent
            contents={contents}
            loading={loading}
            playbackSpeed={selectedSpeed}
            searchValueEn={searchValueEn}
            searchValueVi={searchValueVi}
            highlightedEnKeywords={highlightedEnKeywords}
            highlightedViKeywords={highlightedViKeywords}
          />
          <Pagination
            currentPage={currentPage}
            pageSize={pageSize}
            total={totalItems}
            onPageChange={handlePageChange}
          />
        </Content>
      </Layout>
    </App>
  );
};

export default HomePage;
