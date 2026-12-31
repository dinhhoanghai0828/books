import { Skeleton } from 'antd';
import './CardSkeleton.css';

// Khung cho trong luc cho du lieu, thay cho chu "Khong co du lieu" nhay len
const CardSkeleton = ({ className, cardClassName, count = 6 }: {
  className?: string;
  cardClassName: string;
  count?: number;
}) => (
  <div className={className} aria-busy="true" aria-label="Đang tải">
    {Array.from({ length: count }, (_, i) => (
      <div key={i} className={`${cardClassName} is-skeleton`}>
        <Skeleton active title={{ width: '60%' }} paragraph={{ rows: 1 }} />
      </div>
    ))}
  </div>
);

export default CardSkeleton;
