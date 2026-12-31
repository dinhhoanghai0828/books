export interface Expense {
  id?: number;
  expenseDate: string; // yyyy-MM-dd
  category: string;
  amount: number;
  comment?: string;
}

// Dieu kien loc dung chung cho tim kiem va tong ket
export interface ExpenseFilter {
  startDate?: string;
  endDate?: string;
  category?: string;
  keyword?: string;
}

// key: ngay (yyyy-MM-dd), thang (yyyy-MM), nam (yyyy) hoac ma loai chi tieu
export interface ExpenseSummary {
  key: string;
  amount: number;
  count: number;
}
