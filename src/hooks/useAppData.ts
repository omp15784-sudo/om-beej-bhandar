import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import {
  DEFAULT_ROUTINE_TASKS,
  DEFAULT_SETTINGS,
  STORAGE_KEY,
} from '../constants';
import { auth, signInWithGooglePopup, signOutGoogle } from '../firebase';
import {
  cloudDeleteExpense,
  cloudDeleteProduct,
  cloudDeleteRoutineTask,
  cloudDeleteShop,
  cloudDeleteTransaction,
  cloudRemoveProductPhoto,
  cloudResetRoutineDefaults,
  cloudSaveExpense,
  cloudSaveProduct,
  cloudSaveRoutineLog,
  cloudSaveRoutineTask,
  cloudSaveSaleAtomic,
  cloudSaveShop,
  cloudUpdateProductStock,
  cloudUpdateSettings,
  ensureCloudProfileInitialized,
  subscribeUserWorkspace,
  uploadLocalDataToCloud,
} from '../lib/firestoreSync';
import {
  AppData,
  Expense,
  PaymentMode,
  Product,
  RoutineTask,
  SaleItem,
  Shop,
  StoreSettings,
  Transaction,
} from '../types';
import {
  downloadFile,
  escapeCSV,
  getTodayISO,
  sortRoutineTasks,
  uid,
} from '../utils';

function createInitialData(): AppData {
  return {
    settings: { ...DEFAULT_SETTINGS },
    shops: [],
    products: [],
    transactions: [],
    expenses: [],
    routineTasks: DEFAULT_ROUTINE_TASKS.map((t) => ({ ...t })),
    routineLogs: {},
    billCounter: 1,
  };
}

function loadAppData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialData();
    const parsed = JSON.parse(raw) as Partial<AppData>;
    return {
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
      shops: Array.isArray(parsed.shops) ? parsed.shops : [],
      products: Array.isArray(parsed.products) ? parsed.products : [],
      transactions: Array.isArray(parsed.transactions)
        ? parsed.transactions
        : [],
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
      routineTasks:
        Array.isArray(parsed.routineTasks) && parsed.routineTasks.length > 0
          ? parsed.routineTasks
          : DEFAULT_ROUTINE_TASKS.map((t) => ({ ...t })),
      routineLogs:
        parsed.routineLogs && typeof parsed.routineLogs === 'object'
          ? parsed.routineLogs
          : {},
      billCounter:
        typeof parsed.billCounter === 'number' && parsed.billCounter > 0
          ? parsed.billCounter
          : 1,
    };
  } catch {
    return createInitialData();
  }
}

export interface ShopSummary extends Shop {
  totalSales: number;
  totalPaid: number;
  balanceDue: number;
  txCount: number;
  lastActivityDate: string;
}

export type CloudSyncState = 'signed_out' | 'syncing' | 'synced' | 'error';

export function useAppData() {
  const [data, setData] = useState<AppData>(loadAppData);
  const dataRef = useRef<AppData>(data);
  dataRef.current = data;
  const [cloudPhotos, setCloudPhotos] = useState<Record<string, string>>({});

  // Keep a snapshot of local-only records so user can migrate them after signing in
  const [localDraftBeforeAuth, setLocalDraftBeforeAuth] = useState<AppData | null>(null);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [syncState, setSyncState] = useState<CloudSyncState>('signed_out');
  const [syncError, setSyncError] = useState<string | null>(null);

  const activeUid = authReady && user?.emailVerified ? user.uid : null;

  // Persist mirror copy locally for offline resilience
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // ignore quota errors
    }
  }, [data]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
      if (!u) {
        setSyncState('signed_out');
        setSyncError(null);
      }
    });
    return unsub;
  }, []);

  // Connect live Firestore workspace when authenticated & verified
  useEffect(() => {
    if (!activeUid) return;

    let cancelled = false;
    let unsubCloud: (() => void) | null = null;
    setSyncState('syncing');
    setSyncError(null);

    // Save pre-sign-in local data if it contains records
    const snapLocal = dataRef.current;
    const hasLocalRecords =
      snapLocal.shops.length > 0 ||
      snapLocal.products.length > 0 ||
      snapLocal.transactions.length > 0 ||
      snapLocal.expenses.length > 0;
    if (hasLocalRecords) {
      setLocalDraftBeforeAuth(snapLocal);
    }

    (async () => {
      try {
        await ensureCloudProfileInitialized(activeUid, snapLocal);
        if (cancelled) return;
        unsubCloud = subscribeUserWorkspace(
          activeUid,
          (patch) => {
            if (cancelled) return;
            if (patch.productPhotos) {
              setCloudPhotos(patch.productPhotos);
            }
            setData((prev) => ({
              ...prev,
              ...(patch.settings ? { settings: patch.settings } : {}),
              ...(typeof patch.billCounter === 'number'
                ? { billCounter: patch.billCounter }
                : {}),
              ...(patch.shops ? { shops: patch.shops } : {}),
              ...(patch.products ? { products: patch.products } : {}),
              ...(patch.transactions ? { transactions: patch.transactions } : {}),
              ...(patch.expenses ? { expenses: patch.expenses } : {}),
              ...(patch.routineTasks ? { routineTasks: patch.routineTasks } : {}),
              ...(patch.routineLogs ? { routineLogs: patch.routineLogs } : {}),
            }));
            setSyncState('synced');
          },
          (err) => {
            setSyncState('error');
            setSyncError(err instanceof Error ? err.message : String(err));
          }
        );
      } catch (err) {
        if (!cancelled) {
          setSyncState('error');
          setSyncError(err instanceof Error ? err.message : String(err));
        }
      }
    })();

    return () => {
      cancelled = true;
      if (unsubCloud) unsubCloud();
    };
  }, [activeUid]);

  const signInCloud = useCallback(async () => {
    try {
      await signInWithGooglePopup();
      return { ok: true as const };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return { ok: false as const, error: msg };
    }
  }, []);

  const signOutCloud = useCallback(async () => {
    await signOutGoogle();
    setLocalDraftBeforeAuth(null);
    setCloudPhotos({});
    setSyncState('signed_out');
  }, []);

  const migrateLocalToCloud = useCallback(async () => {
    if (!activeUid) return { ok: false as const, count: 0 };
    const source = localDraftBeforeAuth ?? dataRef.current;
    const count = await uploadLocalDataToCloud(activeUid, source);
    setLocalDraftBeforeAuth(null);
    return { ok: true as const, count };
  }, [activeUid, localDraftBeforeAuth]);

  const pendingLocalCount = useMemo(() => {
    if (!localDraftBeforeAuth) return 0;
    return (
      localDraftBeforeAuth.shops.length +
      localDraftBeforeAuth.products.length +
      localDraftBeforeAuth.transactions.length +
      localDraftBeforeAuth.expenses.length
    );
  }, [localDraftBeforeAuth]);

  // Derived shop ledger balances (single source of truth)
  const shopSummaries = useMemo<ShopSummary[]>(() => {
    const stats = new Map<
      string,
      {
        totalSales: number;
        totalPaid: number;
        dueFromSales: number;
        payments: number;
        txCount: number;
        lastDate: string;
      }
    >();

    for (const tx of data.transactions) {
      const prev = stats.get(tx.shopId) ?? {
        totalSales: 0,
        totalPaid: 0,
        dueFromSales: 0,
        payments: 0,
        txCount: 0,
        lastDate: '',
      };
      if (tx.type === 'sale') {
        prev.totalSales += tx.grandTotal;
        prev.totalPaid += tx.paidAmount;
        prev.dueFromSales += tx.grandTotal - tx.paidAmount;
      } else {
        prev.totalPaid += tx.paidAmount;
        prev.payments += tx.paidAmount;
      }
      prev.txCount += 1;
      if (!prev.lastDate || tx.date > prev.lastDate) {
        prev.lastDate = tx.date;
      }
      stats.set(tx.shopId, prev);
    }

    return data.shops
      .map((shop) => {
        const s = stats.get(shop.id);
        const balanceDue =
          (shop.openingDue || 0) + (s ? s.dueFromSales - s.payments : 0);
        return {
          ...shop,
          totalSales: s?.totalSales ?? 0,
          totalPaid: s?.totalPaid ?? 0,
          balanceDue: Math.round(balanceDue),
          txCount: s?.txCount ?? 0,
          lastActivityDate: s?.lastDate ?? shop.createdAt.slice(0, 10),
        };
      })
      .sort(
        (a, b) =>
          b.balanceDue - a.balanceDue || a.name.localeCompare(b.name, 'hi')
      );
  }, [data.shops, data.transactions]);

  const sortedRoutineTasks = useMemo(
    () => sortRoutineTasks(data.routineTasks),
    [data.routineTasks]
  );

  // Merge cloud photo thumbnails onto product list when signed in
  const productsWithPhotos = useMemo<Product[]>(() => {
    if (!activeUid) return data.products;
    return data.products.map((p) => {
      const cloudUrl = cloudPhotos[p.id];
      if (cloudUrl) return { ...p, photoData: cloudUrl };
      return p.photoData ? { ...p, photoData: undefined } : p;
    });
  }, [activeUid, data.products, cloudPhotos]);

  const updateSettings = useCallback(
    (settings: StoreSettings) => {
      setData((prev) => ({ ...prev, settings }));
      if (activeUid) {
        void cloudUpdateSettings(activeUid, settings);
      }
    },
    [activeUid]
  );

  // ---- Sales & Payments ----
  const addSale = useCallback(
    (payload: {
      existingShopId?: string;
      shopName: string;
      phone: string;
      village: string;
      date: string;
      items: SaleItem[];
      discount: number;
      paidAmount: number;
      payMode: PaymentMode;
      note: string;
    }): Transaction => {
      const prev = dataRef.current;
      const subtotal = payload.items.reduce((sum, item) => sum + item.total, 0);
      const discount = Math.max(0, Math.min(payload.discount, subtotal));
      const grandTotal = Math.max(0, subtotal - discount);
      const paidAmount = Math.max(0, Math.min(payload.paidAmount, grandTotal));
      const dueAmount = Math.max(0, grandTotal - paidAmount);
      const cleanName = payload.shopName.trim();

      let shopId = payload.existingShopId || '';
      let isNewShop = false;
      let targetShop: Shop;

      if (shopId) {
        const existing = prev.shops.find((s) => s.id === shopId);
        targetShop = {
          id: shopId,
          name: cleanName || existing?.name || cleanName,
          phone: payload.phone.trim() || existing?.phone || '',
          village: payload.village.trim() || existing?.village || '',
          openingDue: existing?.openingDue ?? 0,
          createdAt: existing?.createdAt ?? new Date().toISOString(),
        };
      } else {
        const match = prev.shops.find(
          (s) =>
            s.name.toLowerCase() === cleanName.toLowerCase() &&
            (payload.village.trim()
              ? s.village.toLowerCase() === payload.village.trim().toLowerCase()
              : true)
        );
        if (match) {
          shopId = match.id;
          targetShop = {
            ...match,
            phone: payload.phone.trim() || match.phone,
            village: payload.village.trim() || match.village,
          };
        } else {
          isNewShop = true;
          shopId = uid('shop');
          targetShop = {
            id: shopId,
            name: cleanName,
            phone: payload.phone.trim(),
            village: payload.village.trim(),
            openingDue: 0,
            createdAt: new Date().toISOString(),
          };
        }
      }

      const stockUpdates: { productId: string; nextStock: number }[] = [];
      const nextProducts = prev.products.map((p) => {
        const soldQty = payload.items
          .filter((item) => item.productId === p.id)
          .reduce((acc, item) => acc + item.qty, 0);
        if (soldQty <= 0) return p;
        const nextStock = Math.max(0, p.stock - soldQty);
        stockUpdates.push({ productId: p.id, nextStock });
        return { ...p, stock: nextStock };
      });

      const billNo = `OB-${String(prev.billCounter).padStart(4, '0')}`;
      const createdTx: Transaction = {
        id: uid('tx'),
        billNo,
        type: 'sale',
        date: payload.date || getTodayISO(),
        createdAt: new Date().toISOString(),
        shopId: targetShop.id,
        shopName: targetShop.name,
        phone: targetShop.phone,
        village: targetShop.village,
        items: payload.items,
        subtotal,
        discount,
        grandTotal,
        paidAmount,
        dueAmount,
        payMode: payload.payMode,
        note: payload.note.trim(),
      };

      setData((cur) => ({
        ...cur,
        shops: isNewShop
          ? [targetShop, ...cur.shops]
          : cur.shops.map((s) => (s.id === targetShop.id ? targetShop : s)),
        products: nextProducts,
        transactions: [createdTx, ...cur.transactions],
        billCounter: cur.billCounter + 1,
      }));

      if (activeUid) {
        void cloudSaveSaleAtomic(activeUid, {
          tx: createdTx,
          shop: targetShop,
          isNewShop,
          stockUpdates,
        });
      }

      return createdTx;
    },
    [activeUid]
  );

  const addPayment = useCallback(
    (payload: {
      shopId: string;
      amount: number;
      date: string;
      payMode: PaymentMode;
      note: string;
    }): Transaction | null => {
      const amt = Math.round(payload.amount);
      if (amt <= 0) return null;
      const prev = dataRef.current;
      const shop = prev.shops.find((s) => s.id === payload.shopId);
      if (!shop) return null;

      const billNo = `RCP-${String(prev.billCounter).padStart(4, '0')}`;
      const createdTx: Transaction = {
        id: uid('tx'),
        billNo,
        type: 'payment',
        date: payload.date || getTodayISO(),
        createdAt: new Date().toISOString(),
        shopId: shop.id,
        shopName: shop.name,
        phone: shop.phone,
        village: shop.village,
        items: [],
        subtotal: 0,
        discount: 0,
        grandTotal: 0,
        paidAmount: amt,
        dueAmount: 0,
        payMode: payload.payMode,
        note: payload.note.trim() || 'बकाया वसूली',
      };

      setData((cur) => ({
        ...cur,
        transactions: [createdTx, ...cur.transactions],
        billCounter: cur.billCounter + 1,
      }));

      if (activeUid) {
        void cloudSaveSaleAtomic(activeUid, {
          tx: createdTx,
          shop,
          isNewShop: false,
          stockUpdates: [],
        });
      }

      return createdTx;
    },
    [activeUid]
  );

  const deleteTransaction = useCallback(
    (txId: string) => {
      const prev = dataRef.current;
      const target = prev.transactions.find((t) => t.id === txId);
      if (!target) return;

      const stockRestores: { productId: string; nextStock: number }[] = [];
      let nextProducts = prev.products;
      if (target.type === 'sale' && target.items.length > 0) {
        nextProducts = prev.products.map((p) => {
          const restoreQty = target.items
            .filter((item) => item.productId === p.id)
            .reduce((acc, item) => acc + item.qty, 0);
          if (restoreQty <= 0) return p;
          const nextStock = p.stock + restoreQty;
          stockRestores.push({ productId: p.id, nextStock });
          return { ...p, stock: nextStock };
        });
      }

      setData((cur) => ({
        ...cur,
        products: nextProducts,
        transactions: cur.transactions.filter((t) => t.id !== txId),
      }));

      if (activeUid) {
        void cloudDeleteTransaction(activeUid, txId, stockRestores);
      }
    },
    [activeUid]
  );

  // ---- Shops ----
  const saveShop = useCallback(
    (payload: {
      id?: string;
      name: string;
      phone: string;
      village: string;
      openingDue: number;
    }) => {
      const isNew = !payload.id;
      const existing = payload.id
        ? dataRef.current.shops.find((s) => s.id === payload.id)
        : undefined;
      const shop: Shop = {
        id: payload.id || uid('shop'),
        name: payload.name.trim(),
        phone: payload.phone.trim(),
        village: payload.village.trim(),
        openingDue: Math.max(0, payload.openingDue || 0),
        createdAt: existing?.createdAt ?? new Date().toISOString(),
      };

      setData((prev) =>
        isNew
          ? { ...prev, shops: [shop, ...prev.shops] }
          : {
              ...prev,
              shops: prev.shops.map((s) => (s.id === shop.id ? shop : s)),
              transactions: prev.transactions.map((t) =>
                t.shopId === shop.id
                  ? {
                      ...t,
                      shopName: shop.name,
                      phone: shop.phone,
                      village: shop.village,
                    }
                  : t
              ),
            }
      );

      if (activeUid) {
        void cloudSaveShop(activeUid, shop, isNew);
      }
    },
    [activeUid]
  );

  const deleteShop = useCallback(
    (shopId: string) => {
      setData((prev) => ({
        ...prev,
        shops: prev.shops.filter((s) => s.id !== shopId),
        transactions: prev.transactions.filter((t) => t.shopId !== shopId),
      }));
      if (activeUid) {
        void cloudDeleteShop(activeUid, shopId);
      }
    },
    [activeUid]
  );

  // ---- Expenses ----
  const saveExpense = useCallback(
    (payload: Omit<Expense, 'id' | 'createdAt'> & { id?: string }) => {
      const isNew = !payload.id;
      const existing = payload.id
        ? dataRef.current.expenses.find((e) => e.id === payload.id)
        : undefined;
      const expense: Expense = {
        id: payload.id || uid('exp'),
        date: payload.date || getTodayISO(),
        createdAt: existing?.createdAt ?? new Date().toISOString(),
        amount: payload.amount,
        category: payload.category,
        note: payload.note.trim(),
      };

      setData((prev) => ({
        ...prev,
        expenses: isNew
          ? [expense, ...prev.expenses]
          : prev.expenses.map((e) => (e.id === expense.id ? expense : e)),
      }));

      if (activeUid) {
        void cloudSaveExpense(activeUid, expense, isNew);
      }
    },
    [activeUid]
  );

  const deleteExpense = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        expenses: prev.expenses.filter((e) => e.id !== id),
      }));
      if (activeUid) {
        void cloudDeleteExpense(activeUid, id);
      }
    },
    [activeUid]
  );

  // ---- Products ----
  const saveProduct = useCallback(
    (payload: Omit<Product, 'id'> & { id?: string }) => {
      const isNew = !payload.id;
      const existing = payload.id
        ? productsWithPhotos.find((p) => p.id === payload.id)
        : undefined;
      const id = payload.id || uid('prd');
      const nextPhoto = payload.photoData || undefined;
      const prevPhoto = existing?.photoData || undefined;
      const photoAction: 'keep' | 'set' | 'remove' =
        nextPhoto && nextPhoto !== prevPhoto
          ? 'set'
          : !nextPhoto && prevPhoto
            ? 'remove'
            : 'keep';

      const product: Product = {
        ...payload,
        id,
        name: payload.name.trim(),
        ...(nextPhoto ? { photoData: nextPhoto } : {}),
      };

      setData((prev) => ({
        ...prev,
        products: isNew
          ? [product, ...prev.products]
          : prev.products.map((p) => (p.id === product.id ? product : p)),
      }));

      if (activeUid) {
        if (photoAction === 'set' && nextPhoto) {
          setCloudPhotos((prev) => ({ ...prev, [id]: nextPhoto }));
        } else if (photoAction === 'remove') {
          setCloudPhotos((prev) => {
            const copy = { ...prev };
            delete copy[id];
            return copy;
          });
        }
        void cloudSaveProduct(activeUid, product, isNew, photoAction);
      }
    },
    [activeUid, productsWithPhotos]
  );

  const removeProductPhoto = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        products: prev.products.map((p) =>
          p.id === id ? { ...p, photoData: undefined } : p
        ),
      }));
      if (activeUid) {
        setCloudPhotos((prev) => {
          const copy = { ...prev };
          delete copy[id];
          return copy;
        });
        void cloudRemoveProductPhoto(activeUid, id);
      }
    },
    [activeUid]
  );

  const adjustProductStock = useCallback(
    (id: string, delta: number) => {
      const target = dataRef.current.products.find((p) => p.id === id);
      if (!target) return;
      const nextStock = Math.max(0, target.stock + delta);
      setData((prev) => ({
        ...prev,
        products: prev.products.map((p) =>
          p.id === id ? { ...p, stock: nextStock } : p
        ),
      }));
      if (activeUid) {
        void cloudUpdateProductStock(activeUid, id, nextStock);
      }
    },
    [activeUid]
  );

  const deleteProduct = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        products: prev.products.filter((p) => p.id !== id),
      }));
      if (activeUid) {
        setCloudPhotos((prev) => {
          const copy = { ...prev };
          delete copy[id];
          return copy;
        });
        void cloudDeleteProduct(activeUid, id);
      }
    },
    [activeUid]
  );

  // ---- Routine ----
  const toggleRoutineTask = useCallback(
    (dateStr: string, taskId: string) => {
      const current = dataRef.current.routineLogs[dateStr] ?? [];
      const exists = current.includes(taskId);
      const next = exists
        ? current.filter((id) => id !== taskId)
        : [...current, taskId];
      setData((prev) => ({
        ...prev,
        routineLogs: { ...prev.routineLogs, [dateStr]: next },
      }));
      if (activeUid) {
        void cloudSaveRoutineLog(activeUid, dateStr, next);
      }
    },
    [activeUid]
  );

  const saveRoutineTask = useCallback(
    (payload: {
      id?: string;
      name: string;
      startTime: string;
      endTime: string;
    }) => {
      const isNew = !payload.id;
      const task: RoutineTask = {
        id: payload.id || uid('rt'),
        name: payload.name.trim(),
        startTime: payload.startTime,
        endTime: payload.endTime,
      };
      setData((prev) => ({
        ...prev,
        routineTasks: isNew
          ? [...prev.routineTasks, task]
          : prev.routineTasks.map((t) => (t.id === task.id ? task : t)),
      }));
      if (activeUid) {
        void cloudSaveRoutineTask(activeUid, task, isNew);
      }
    },
    [activeUid]
  );

  const deleteRoutineTask = useCallback(
    (taskId: string) => {
      setData((prev) => ({
        ...prev,
        routineTasks: prev.routineTasks.filter((t) => t.id !== taskId),
      }));
      if (activeUid) {
        void cloudDeleteRoutineTask(activeUid, taskId);
      }
    },
    [activeUid]
  );

  const resetRoutineDefaults = useCallback(() => {
    const existingIds = dataRef.current.routineTasks.map((t) => t.id);
    setData((prev) => ({
      ...prev,
      routineTasks: DEFAULT_ROUTINE_TASKS.map((t) => ({ ...t })),
    }));
    if (activeUid) {
      void cloudResetRoutineDefaults(activeUid, existingIds);
    }
  }, [activeUid]);

  // ---- Backup & Export ----
  const exportBackupJSON = useCallback(() => {
    const filename = `om-beej-backup-${getTodayISO()}.json`;
    downloadFile(JSON.stringify(data, null, 2), filename, 'application/json');
  }, [data]);

  const importBackupJSON = useCallback(
    (rawText: string): boolean => {
      try {
        const parsed = JSON.parse(rawText) as Partial<AppData>;
        if (
          typeof parsed !== 'object' ||
          parsed === null ||
          (!Array.isArray(parsed.transactions) &&
            !Array.isArray(parsed.expenses) &&
            !Array.isArray(parsed.shops))
        ) {
          return false;
        }
        const next: AppData = {
          settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
          shops: Array.isArray(parsed.shops) ? parsed.shops : [],
          products: Array.isArray(parsed.products) ? parsed.products : [],
          transactions: Array.isArray(parsed.transactions)
            ? parsed.transactions
            : [],
          expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
          routineTasks:
            Array.isArray(parsed.routineTasks) && parsed.routineTasks.length > 0
              ? parsed.routineTasks
              : DEFAULT_ROUTINE_TASKS.map((t) => ({ ...t })),
          routineLogs:
            parsed.routineLogs && typeof parsed.routineLogs === 'object'
              ? parsed.routineLogs
              : {},
          billCounter:
            typeof parsed.billCounter === 'number' && parsed.billCounter > 0
              ? parsed.billCounter
              : 1,
        };
        setData(next);
        if (activeUid) {
          void uploadLocalDataToCloud(activeUid, next);
        }
        return true;
      } catch {
        return false;
      }
    },
    [activeUid]
  );

  const exportTransactionsCSV = useCallback(() => {
    const headers = [
      'BillNo',
      'Type',
      'Date',
      'ShopName',
      'Phone',
      'Village',
      'Subtotal',
      'Discount',
      'GrandTotal',
      'PaidAmount',
      'DueAmount',
      'PayMode',
      'Note',
    ];
    const rows = data.transactions.map((t) =>
      [
        t.billNo,
        t.type,
        t.date,
        t.shopName,
        t.phone,
        t.village,
        t.subtotal,
        t.discount,
        t.grandTotal,
        t.paidAmount,
        t.dueAmount,
        t.payMode,
        t.note,
      ]
        .map(escapeCSV)
        .join(',')
    );
    downloadFile(
      '\uFEFF' + [headers.join(','), ...rows].join('\n'),
      `om-beej-sales-${getTodayISO()}.csv`,
      'text/csv;charset=utf-8'
    );
  }, [data.transactions]);

  const exportExpensesCSV = useCallback(() => {
    const headers = ['Date', 'Category', 'Amount', 'Note'];
    const rows = data.expenses.map((e) =>
      [e.date, e.category, e.amount, e.note].map(escapeCSV).join(',')
    );
    downloadFile(
      '\uFEFF' + [headers.join(','), ...rows].join('\n'),
      `om-beej-expenses-${getTodayISO()}.csv`,
      'text/csv;charset=utf-8'
    );
  }, [data.expenses]);

  const resetAllData = useCallback(() => {
    setData(createInitialData());
    setLocalDraftBeforeAuth(null);
  }, []);

  return {
    data,
    productsWithPhotos,
    shopSummaries,
    sortedRoutineTasks,
    authReady,
    user,
    syncState,
    syncError,
    pendingLocalCount,
    signInCloud,
    signOutCloud,
    migrateLocalToCloud,
    updateSettings,
    addSale,
    addPayment,
    deleteTransaction,
    saveShop,
    deleteShop,
    saveExpense,
    deleteExpense,
    saveProduct,
    removeProductPhoto,
    adjustProductStock,
    deleteProduct,
    toggleRoutineTask,
    saveRoutineTask,
    deleteRoutineTask,
    resetRoutineDefaults,
    exportBackupJSON,
    importBackupJSON,
    exportTransactionsCSV,
    exportExpensesCSV,
    resetAllData,
  };
}
