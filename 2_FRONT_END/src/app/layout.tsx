'use client';
import Header from '@/components/common/Header/Header';
import { ConfigProvider, message, notification, unstableSetRender } from 'antd';
import { createRoot, Root } from 'react-dom/client';
// TAM TAT DANG NHAP
// import { usePathname } from 'next/navigation';
import './globals.css';

// ============================================================
// ROOT LAYOUT
// Layout chinh cua ung dung, quan ly header va cac trang con
// ============================================================

// Mau chu dao cua cac thanh phan antd (nut, o nhap, phan trang, cong tac...)
const THEME = { token: { colorPrimary: '#6f4528', colorInfo: '#6f4528', colorLink: '#6f4528' } };

// Next 15 chay React 19, antd 5 can cach ve rieng nay thi message/Modal goi truc tiep moi hien ra
unstableSetRender((node, container) => {
  const target = container as Element & { antdRoot?: Root };
  const root = (target.antdRoot ??= createRoot(target));
  root.render(node);
  return async () => {
    // Doi React ve xong roi moi go
    await new Promise((resolve) => setTimeout(resolve, 0));
    root.unmount();
    delete target.antdRoot;
  };
});

// Header co dinh cao 67px nen thong bao phai nam duoi no moi thay duoc
message.config({ top: 76 });
notification.config({ top: 76 });

// Thong bao goi truc tiep (message.success, Modal.confirm...) duoc ve ben ngoai cay React,
// nen phai boc lai de nhan dung theme (neu khong antd canh bao "dynamic theme")
ConfigProvider.config({
  holderRender: (children) => <ConfigProvider theme={THEME}>{children}</ConfigProvider>,
});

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
