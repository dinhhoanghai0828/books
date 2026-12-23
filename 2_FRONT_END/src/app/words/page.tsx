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
import { useEffect, useState } from 'react';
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

    const fetchWords = async () => {
        NProgress.start();
        setLoading(true);
        try {
            const response = await getWordSearch(
                searchEng || null,
                searchVi  || null,
                currentPage,
                pageSize
            );
            setWords(response.data || []);
            setTotalItems(response.totalElements || 0);
        } catch (error) {
            console.error('Loi khi lay danh sach tu:', error);
        } finally {
            NProgress.done();
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchWords();
    }, [searchEng, searchVi, currentPage, pageSize]);

    const handleSearch = (eng: string, vi: string) => {
        setSearchEng(eng);
        setSearchVi(vi);
        setCurrentPage(1);
    };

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
                    onWordAdded={fetchWords}
                    total={totalItems}
                />
                <WordsContent
                    words={words}
                    loading={loading}
                    onRefresh={fetchWords}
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
