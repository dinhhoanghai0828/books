'use client';
import Header from '@/components/common/Header/Header';
import { ConfigProvider } from 'antd';
// TAM TAT DANG NHAP
// import { usePathname } from 'next/navigation';
import './globals.css';

// ============================================================
// ROOT LAYOUT
// Layout chinh cua ung dung, quan ly header va cac trang con
// ============================================================

// Mau chu dao cua cac thanh phan antd (nut, o nhap, phan trang, cong tac...)
const THEME = { token: { colorPrimary: '#6f4528', colorInfo: '#6f4528', colorLink: '#6f4528' } };

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // TAM TAT DANG NHAP: header luon hien
  // const pathname = usePathname();
  // An header tren trang login
  // const showHeader = pathname !== '/login';

  return (
    <html lang="en">
      <body>
        <ConfigProvider theme={THEME}>
          <Header />
          {children}
        </ConfigProvider>
      </body>
    </html>
  );
}
