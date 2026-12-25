export type TabId =
  | 'dashboard'
  | 'routine'
  | 'sale'
  | 'expenses'
  | 'shops'
  | 'products'
  | 'settings';

export type PaymentMode = 'Cash' | 'UPI' | 'Bank' | 'Credit';

export type ExpenseCategory =
  | 'चाय/नाश्ता'
  | 'पेट्रोल/यात्रा'
  | 'दुकान खर्च'
  | 'राशन/खाना'
  | 'किराया/बिजली'
  | 'मजदूरी'
  | 'अन्य';

export type ProductCategory =
  | 'बीज'
  | 'सब्जी बीज'
  | 'खाद'
  | 'कीटनाशक'
  | 'अन्य';

export type ProductUnit = 'पैकेट' | 'किलो' | 'बैग' | 'बोतल' | 'लीटर' | 'पीस';

export interface StoreSettings {
  storeName: string;
  subtitle: string;
  phone: string;
  upiId: string;
  footerNote: string;
}

export interface Shop {
  id: string;
  name: string;
  phone: string;
  village: string;
  openingDue: number;
  createdAt: string;
}

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  unit: ProductUnit;
  rate: number;
  stock: number;
  lowStockAt: number;
  photoData?: string;
}

export interface SaleItem {
  id: string;
  productId?: string;
  name: string;
  qty: number;
  unit: ProductUnit;
  rate: number;
  total: number;
}

export interface Transaction {
  id: string;
  billNo: string;
  type: 'sale' | 'payment';
  date: string; // YYYY-MM-DD
  createdAt: string; // ISO string
  shopId: string;
  shopName: string;
  phone: string;
  village: string;
  items: SaleItem[];
  subtotal: number;
  discount: number;
  grandTotal: number;
  paidAmount: number;
  dueAmount: number;
  payMode: PaymentMode;
  note: string;
}

export interface Expense {
  id: string;
  date: string; // YYYY-MM-DD
  createdAt: string;
  amount: number;
  category: ExpenseCategory;
  note: string;
}

export interface RoutineTask {
  id: string;
  name: string;
  startTime: string; // HH:MM (24-hr)
  endTime: string; // HH:MM (24-hr)
}

export type RoutineLogs = Record<string, string[]>; // date YYYY-MM-DD -> array of completed task ids

export interface AppData {
  settings: StoreSettings;
  shops: Shop[];
  products: Product[];
  transactions: Transaction[];
  expenses: Expense[];
  routineTasks: RoutineTask[];
  routineLogs: RoutineLogs;
  billCounter: number;
}

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'error' | 'info';
}
