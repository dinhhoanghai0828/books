'use client';
import ExpenseTab from '@/components/finance/ExpenseTab';
import GoldTab from '@/components/finance/GoldTab';
import SavingTab from '@/components/finance/SavingTab';
import TotalAssets from '@/components/finance/TotalAssets';
import { runFinanceExport } from '@/utils/apiService';
import { BankOutlined, ExportOutlined, GoldOutlined, WalletOutlined } from '@ant-design/icons';
import { Button, ConfigProvider, message } from 'antd';
import viVN from 'antd/locale/vi_VN';
import 'dayjs/locale/vi';
import { useState } from 'react';
import '../../styles/chart.css';
import '../../styles/finance.css';

const FinancePage = () => {
  // Tang len moi khi vang hoac so tiet kiem thay doi de tong tai san tai lai
  const [version, setVersion] = useState(0);
  const changed = () => setVersion((value) => value + 1);
  const [exporting, setExporting] = useState(false);

  const exportSql = async () => {
    setExporting(true);
    try {
      message.success(await runFinanceExport());
    } catch (error: any) {
      message.error(error.message);
    } finally {
      setExporting(false);
    }
  };

  return (
    <ConfigProvider locale={viVN}>
      <main className="gc-page">
        <div className="gc-container">
          <header className="gc-head">
            <div>
              <h1>Quản lý tài chính</h1>
              <p>Chi tiêu, vàng và tiền tiết kiệm đang sở hữu</p>
            </div>
            <Button type="primary" icon={<ExportOutlined />} loading={exporting} onClick={exportSql}>
              Export SQL
            </Button>
          </header>

          <TotalAssets
            version={version}
            tabs={[
              { key: 'expense', label: 'Chi tiêu', icon: <WalletOutlined />, children: <ExpenseTab /> },
              { key: 'gold', label: 'Vàng', icon: <GoldOutlined />, children: <GoldTab onChanged={changed} /> },
              { key: 'saving', label: 'Tiết kiệm', icon: <BankOutlined />, children: <SavingTab onChanged={changed} /> },
            ]}
          />
        </div>
      </main>
    </ConfigProvider>
  );
};

export default FinancePage;
