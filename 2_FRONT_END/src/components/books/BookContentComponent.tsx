import { Book } from '@/interfaces/book';
import { Card, Col, Empty, Row } from 'antd';
import { Content } from 'antd/es/layout/layout';
import Image from 'next/image';
import Link from 'next/link';
import CardSkeleton from '@/components/common/CardSkeleton/CardSkeleton';
import { usePathname } from 'next/navigation';

interface BookContentComponentProps {
  books: Book[];
  loading: boolean;
}

// Hien thi danh sach sach duoi dang luoi card, moi card la 1 link den trang danh sach tap
const BookContentComponent = ({ books, loading }: BookContentComponentProps) => {
  const pathname = usePathname();
  const basePath = pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;

  return (
    <Content className="bookClass">
      {books && books.length > 0 ? (
        <Row gutter={[16, 16]} className="bookRowClass">
          {books.map((item) => (
            <Col key={item.id} xs={12} sm={12} md={8} lg={6} xl={4}>
              <Link href={`${basePath}/${item.slug}`} passHref>
                <Card
                  cover={
                    <div style={{
                      position: 'relative',
                      width: '100%',
                      aspectRatio: '2 / 3',
                      overflow: 'hidden',
                      background: '#f0f0f0',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                      {item.img && (
                        // next/image tu thu nho, doi sang WebP va chi tai khi cuon toi
                        <Image
                          alt={item.eng}
                          src={`/images/${item.img}`}
                          fill
                          sizes="(max-width: 768px) 50vw, (max-width: 992px) 33vw, (max-width: 1200px) 25vw, 16vw"
                          style={{ objectFit: 'contain' }}
                        />
                      )}
                    </div>
                  }
                  hoverable
                  style={{ borderRadius: 12, overflow: 'hidden' }}
                >
                  <Card.Meta title={item.vi} description={item.author} />
                </Card>
              </Link>
            </Col>
          ))}
        </Row>
      ) : loading ? (
        <CardSkeleton className="book-skeleton" cardClassName="book-skeleton-card" />
      ) : (
        <Empty description="Khong co du lieu" className="emptyClass" />
      )}
    </Content>
  );
};

export default BookContentComponent;
