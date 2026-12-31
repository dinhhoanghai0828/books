'use client';
import PaginationComponent from '@/components/pagination/PaginationComponent';
import WordsSearch from '@/components/words/WordsSearch';
import WordsContent from '@/components/words/WordsContent';
import { WordItem } from '@/interfaces/word';
import { getWordSearch } from '@/utils/apiService';
import { useHasMounted } from '@/utils/customHook';
import { App } from 'antd';
import NProgress from 'nprogress';
import 'nprogress/nprogress.css';
import { useCallback, useEffect, useRef, useState } from 'react';
import '../../styles/global.css';
import '../../styles/words.css';


const WordsPage = () => {
    const hasMounted = useHasMounted();

    const [searchEng, setSearchEng]   = useState('');
    const [searchVi, setSearchVi]     = useState('');
    const [words, setWords]           = useState<WordItem[]>([]);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize]     = useState(50);
    const [totalItems, setTotalItems] = useState(0);
    const [loading, setLoading]       = useState(true);

    // Chi nhan ket qua cua lan goi moi nhat
    const latestRequest = useRef(0);

    const fetchWords = async () => {
        const requestId = ++latestRequest.current;
        NProgress.start();
        setLoading(true);
        try {
            const response = await getWordSearch(
                searchEng || null,
                searchVi  || null,
                currentPage,
                pageSize
            );
            if (requestId !== latestRequest.current) return;
            setWords(response.data || []);
            setTotalItems(response.totalElements || 0);
        } catch (error) {
            console.error('Loi khi lay danh sach tu:', error);
        } finally {
            NProgress.done();
            if (requestId === latestRequest.current) setLoading(false);
        }
    };

    useEffect(() => {
        fetchWords();
    }, [searchEng, searchVi, currentPage, pageSize]);

    // Giu nguyen tham chieu ham de memo cua o tim kiem va danh sach co tac dung
    const fetchRef = useRef(fetchWords);
    fetchRef.current = fetchWords;
    const refresh = useCallback(() => { fetchRef.current(); }, []);

    const handleSearch = useCallback((eng: string, vi: string) => {
        setSearchEng(eng);
        setSearchVi(vi);
        setCurrentPage(1);
    }, []);

    const handlePageChange = (page: number, size: number) => {
        setCurrentPage(page);
        setPageSize(size);
    };

    if (!hasMounted) return null;

    return (
        <App>
            <main className="words-page">
                <WordsSearch
                    onSearch={handleSearch}
                    onWordAdded={refresh}
                    total={totalItems}
                />
                <WordsContent
                    words={words}
                    loading={loading}
                    onRefresh={refresh}
                    searchEng={searchEng}
                    searchVi={searchVi}
                />
                <PaginationComponent
                    currentPage={currentPage}
                    pageSize={pageSize}
                    total={totalItems}
                    onPageChange={handlePageChange}
                />
            </main>
        </App>
    );
};

export default WordsPage;
