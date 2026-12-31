import {
  CarOutlined,
  CoffeeOutlined,
  CompassOutlined,
  EllipsisOutlined,
  GiftOutlined,
  HomeOutlined,
  MedicineBoxOutlined,
  ReadOutlined,
  ShoppingOutlined,
  SmileOutlined,
} from '@ant-design/icons';
import React from 'react';

// Icon theo ma loai chi tieu (ExpenseCategory o backend). Loai chua khai bao dung icon "Khac"
const ICONS: Record<string, React.ReactNode> = {
  AN_UONG: <CoffeeOutlined />,
  DI_LAI: <CarOutlined />,
  DOI_NOI_DOI_NGOAI: <GiftOutlined />,
  NHA_O: <HomeOutlined />,
  MUA_SAM: <ShoppingOutlined />,
  SUC_KHOE: <MedicineBoxOutlined />,
  HOC_TAP: <ReadOutlined />,
  CON_CAI: <SmileOutlined />,
  GIAI_TRI: <CompassOutlined />,
};

export const CategoryName = ({ code, name }: { code: string; name?: string }) => (
  <span className="fn-icon-text">
    {ICONS[code] ?? <EllipsisOutlined />}
    {name ?? code}
  </span>
);
