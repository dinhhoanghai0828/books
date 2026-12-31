'use client';
import ExpenseTab from '@/components/finance/ExpenseTab';
import GoldTab from '@/components/finance/GoldTab';
import SavingTab from '@/components/finance/SavingTab';
import TotalAssets from '@/components/finance/TotalAssets';
import { BankOutlined, GoldOutlined, WalletOutlined } from '@ant-design/icons';
import { Tabs } from 'antd';
import { useState } from 'react';
import '../../styles/chart.css';
import '../../styles/finance.css';

const FinancePage = () => {
  // Tang len moi khi vang hoac so tiet kiem thay doi de tong tai san tai lai
  const [version, setVersion] = useState(0);
  const changed = () => setVersion((value) => value + 1);

  return (
    <main className="gc-page">
      <div className="gc-container">
        <header className="gc-head">
          <div>
            <h1>Quản lý tài chính</h1>
            <p>Chi tiêu, vàng và tiền tiết kiệm đang sở hữu</p>
          </div>
        </header>

        <TotalAssets version={version} />

        <Tabs
          destroyInactiveTabPane
          items={[
            { key: 'expense', label: 'Chi tiêu', icon: <WalletOutlined />, children: <ExpenseTab /> },
            { key: 'gold', label: 'Vàng', icon: <GoldOutlined />, children: <GoldTab onChanged={changed} /> },
            { key: 'saving', label: 'Tiết kiệm', icon: <BankOutlined />, children: <SavingTab onChanged={changed} /> },
          ]}
        />
      </div>
    </main>
  );
};

export default FinancePage;
