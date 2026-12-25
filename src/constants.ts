import {
  ExpenseCategory,
  PaymentMode,
  ProductCategory,
  ProductUnit,
  RoutineTask,
  StoreSettings,
} from './types';

export const STORAGE_KEY = 'om_beej_bhandar_app_v2';

export const DEFAULT_SETTINGS: StoreSettings = {
  storeName: 'Om Beej Bhandar',
  subtitle: 'Lohardaga, Jharkhand',
  phone: '',
  upiId: '',
  footerNote: 'धन्यवाद! फिर पधारें।',
};

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'चाय/नाश्ता',
  'पेट्रोल/यात्रा',
  'दुकान खर्च',
  'राशन/खाना',
  'किराया/बिजली',
  'मजदूरी',
  'अन्य',
];

export const PRODUCT_CATEGORIES: ProductCategory[] = [
  'बीज',
  'सब्जी बीज',
  'खाद',
  'कीटनाशक',
  'अन्य',
];

export const PRODUCT_UNITS: ProductUnit[] = [
  'पैकेट',
  'किलो',
  'बैग',
  'बोतल',
  'लीटर',
  'पीस',
];

export const PAYMENT_MODES: { value: PaymentMode; label: string }[] = [
  { value: 'Cash', label: 'नकद (Cash)' },
  { value: 'UPI', label: 'UPI / PhonePe / GPay' },
  { value: 'Bank', label: 'बैंक ट्रांसफर' },
  { value: 'Credit', label: 'उधार (Credit)' },
];

// 3:30 AM – 3:30 AM daily schedule with 15 structured tasks
export const DEFAULT_ROUTINE_TASKS: RoutineTask[] = [
  { id: 'rt-1', name: 'जागना व पानी पीना', startTime: '03:30', endTime: '04:00' },
  { id: 'rt-2', name: 'ध्यान, पूजा व व्यायाम', startTime: '04:00', endTime: '05:00' },
  { id: 'rt-3', name: 'दिन की योजना व स्टॉक सूची बनाना', startTime: '05:00', endTime: '06:00' },
  { id: 'rt-4', name: 'स्नान, नाश्ता व तैयारी', startTime: '06:00', endTime: '07:00' },
  { id: 'rt-5', name: 'दुकान खोलना व साफ-सफाई', startTime: '07:00', endTime: '07:30' },
  { id: 'rt-6', name: 'प्रोडक्ट डिस्प्ले व सुबह की बिक्री', startTime: '07:30', endTime: '10:30' },
  { id: 'rt-7', name: 'उधार वसूली कॉल व WhatsApp रिमाइंडर', startTime: '10:30', endTime: '11:30' },
  { id: 'rt-8', name: 'मुख्य बिक्री व किसान सलाह', startTime: '11:30', endTime: '13:30' },
  { id: 'rt-9', name: 'दोपहर का भोजन व विश्राम', startTime: '13:30', endTime: '14:30' },
  { id: 'rt-10', name: 'स्टॉक मिलान व कम माल की सूची', startTime: '14:30', endTime: '15:30' },
  { id: 'rt-11', name: 'शाम की बिक्री व नए ऑर्डर लिखना', startTime: '15:30', endTime: '19:00' },
  { id: 'rt-12', name: 'दिन का खर्च व गल्ला (कैश) मिलान', startTime: '19:00', endTime: '19:45' },
  { id: 'rt-13', name: 'दुकान बंद करना व घर वापसी', startTime: '19:45', endTime: '20:15' },
  { id: 'rt-14', name: 'परिवार समय व रात्रि भोजन', startTime: '20:15', endTime: '21:30' },
  { id: 'rt-15', name: 'विश्राम व नींद (अगले दिन 3:30 AM तक)', startTime: '21:30', endTime: '03:30' },
];
