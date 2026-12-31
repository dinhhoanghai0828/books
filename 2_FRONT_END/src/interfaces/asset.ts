export interface GoldHolding {
  type: string;
  quantity: number; // so cay
  capital: number;
  sellPrice: number | null; // gia tiem mua lai 1 cay
  value: number | null;
}

export interface GoldPurchase {
  id: number;
  type: string;
  purchaseDate: string;
  quantity: number;
  price: number;
  capital: number;
  owner?: string | null; // Vo / Chong, null la chua phan loai
  comment?: string;
}

// Du lieu gui len khi them / sua 1 lan mua
export type GoldPurchaseInput = Pick<GoldPurchase, 'type' | 'purchaseDate' | 'quantity' | 'price' | 'owner' | 'comment'> & { id?: number };

export interface GoldSummary {
  priceDate?: string;
  holdings: GoldHolding[];
  purchases: GoldPurchase[];
}

export interface Saving {
  id?: number;
  name: string;
  amount: number;
  depositDate: string; // yyyy-MM-dd
  interestRate?: number | null; // %/nam
  termMonths?: number | null;
  closedDate?: string | null; // null la dang gui
  owner?: string | null; // Vo / Chong, null la chua phan loai
  comment?: string;
}
