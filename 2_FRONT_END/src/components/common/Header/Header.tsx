'use client';
import { useHasMounted } from '@/hooks/useHasMounted';
import {
  BookOutlined,
  CheckCircleOutlined,
  CommentOutlined,
  HomeOutlined,
  LineChartOutlined,
  LogoutOutlined,
  ReadOutlined,
} from '@ant-design/icons';
import { Button, Menu, message } from 'antd';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import React, { useState, useEffect } from 'react';
import { getCategories } from '@/utils/apiService';
import { lessonFont } from '@/utils/fonts';
import '@/styles/header.css';

// ============================================================
// TYPES
// ============================================================

interface MenuItem {
  label: string;
  key: string;
  icon?: React.ReactNode;
  href?: string;
  children?: MenuItem[];
}

interface CategoryDTO {
  uuid: string;
  slug: string;
  eng: string;
  vi: string;
  parentSlug: string | null;
  number: number;
  children?: CategoryDTO[];
}

// ============================================================
// MENU CONFIG
// ============================================================

// Cau hinh cac muc menu chinh va menu con cua header
const STATIC_MENU_ITEMS: MenuItem[] = [
  {
    label: 'Trang chủ',
    key: 'home',
    icon: <HomeOutlined />,
    href: '/',
  },
  {
    label: 'Từ mới',
    key: 'words',
    icon: <BookOutlined />,
    href: '/words',
  },
  {
    label: 'Test',
    key: 'test',
    icon: <CheckCircleOutlined />,
    children: [
      { label: '1. Ghép câu', key: 'ghep-cau', href: '/matchsentences' },
      { label: '2. Sắp xếp câu', key: 'sap-xep-cau', href: '/test' },
      { label: '3. Điền từ còn thiếu', key: 'dien-tu', href: '/fillblanks' },
      { label: '4. Nghe viết toàn bộ câu', key: 'nghe-viet', href: '/dictation' },
      { label: '5. Dịch thuật', key: 'dich-thuat', href: '/translation' },
      { label: '6. Lựa chọn đáp án đúng', key: 'lua-chon-dap-an', href: '/multiple-choice' },
    ],
  },
];

// Muc nay luon nam cuoi, sau cac danh muc lay tu API
const FINANCE_MENU_ITEM: MenuItem = {
  label: 'Tài Chính',
  key: 'taichinh',
  icon: <LineChartOutlined />,
  children: [
    { label: 'Biểu đồ', key: 'bieudo', href: '/chart' },
    { label: 'Quản lý tài chính', key: 'quan-ly-tai-chinh', href: '/finance' },
  ],
};

// Ham chuyen doi CategoryDTO sang MenuItem
const buildCategoryMenuItems = (categories: CategoryDTO[]): MenuItem[] => {
  if (!categories || !Array.isArray(categories)) return [];
  return categories.map(category => {
    const menuItem: MenuItem = {
      label: category.vi,
      key: category.slug,
      icon: <ReadOutlined />,
      href: `/${category.slug}`,
    };

    if (category.children && category.children.length > 0) {
      menuItem.children = buildCategoryMenuItems(category.children);
      // Xóa href nếu có children để hiển thị dropdown
      delete menuItem.href;
    }

    return menuItem;
  });
};

// ============================================================
// COMPONENT
// ============================================================

const HeaderComponent = () => {
  const router = useRouter();
  const hasMounted = useHasMounted();
  const pathname = usePathname();
  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [loading, setLoading] = useState(true);

  // Fetch categories from API
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const data = await getCategories();
        setCategories(data ?? []);
      } catch (error) {
        console.error('Loi khi lay danh sach categories:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchCategories();
  }, []);

  // // Xoa JWT va chuyen nguoi dung ve trang dang nhap
  // const handleLogout = () => {
    // localStorage.removeItem('jwt');
    // message.success('Bạn đã đăng xuất thành công.');
    // router.push('/login');
  // };


  // Chuyen doi cau hinh menu thanh format cua Ant Design Menu,
  // cac muc co href duoc boc trong Link, cac muc co children xu ly de quy
  const buildMenuItems = (items: MenuItem[]): any[] =>
      items.map((item) => {
        if (item.children) {
          return {
            ...item,
            label: item.label,
            children: buildMenuItems(item.children),
            popupClassName: `header-popup ${lessonFont.className}`,
          };
        }
        return {
          ...item,
          label: item.href ? <Link href={item.href}>{item.label}</Link> : item.label,
        };
      });

  // Combine static menu items with dynamic category menu items
  const menuItems = [
    ...STATIC_MENU_ITEMS,
    ...(loading ? [] : buildCategoryMenuItems(categories)),
    FINANCE_MENU_ITEM,
  ];

  // To sang muc menu theo duong dan hien tai (ke ca muc con)
  const findActiveKey = (items: MenuItem[]): string | undefined => {
    for (const item of items) {
      const child = item.children && findActiveKey(item.children);
      if (child) return child;
      if (item.href && (item.href === '/' ? pathname === '/' : pathname === item.href || pathname.startsWith(`${item.href}/`))) {
        return item.key;
      }
    }
    return undefined;
  };
  const activeKey = findActiveKey(menuItems);

  if (!hasMounted) return null;

  return (
      <div className={`headerClass app-header ${lessonFont.className}`}>
        <Link href="/" className="app-logo" aria-label="Trang chủ">
          <ReadOutlined />
        </Link>
        <Menu
            className="app-menu"
            selectedKeys={activeKey ? [activeKey] : []}
            mode="horizontal"
            items={buildMenuItems(menuItems)}
        />
        {/* TAM TAT DANG NHAP: nut Dang xuat
        <Button icon={<LogoutOutlined />} onClick={handleLogout} className="app-logout" aria-label="Đăng xuất">
          <span className="app-logout-text">Đăng xuất</span>
        </Button>
        */}
      </div>
  );
};

export default HeaderComponent;