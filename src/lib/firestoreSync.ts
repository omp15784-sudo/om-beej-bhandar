import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { DEFAULT_ROUTINE_TASKS, DEFAULT_SETTINGS } from '../constants';
import { OperationType, db, handleFirestoreError } from '../firebase';
import {
  AppData,
  Expense,
  Product,
  RoutineLogs,
  RoutineTask,
  SaleItem,
  Shop,
  StoreSettings,
  Transaction,
} from '../types';

function clampStr(value: string | undefined, max: number): string {
  return String(value ?? '').trim().slice(0, max);
}

function clampNum(value: number, min: number, max: number): number {
  const safe = Number.isFinite(value) ? value : min;
  return Math.max(min, Math.min(max, safe));
}

function sanitizeItems(items: SaleItem[]): Record<string, unknown>[] {
  return items.slice(0, 50).map((it) => {
    const clean: Record<string, unknown> = {
      id: clampStr(it.id, 128),
      name: clampStr(it.name, 120) || 'आइटम',
      qty: clampNum(it.qty, 0, 1000000),
      unit: it.unit,
      rate: clampNum(it.rate, 0, 10000000),
      total: clampNum(Math.round(it.total), 0, 100000000),
    };
    if (it.productId && /^[a-zA-Z0-9_\-]+$/.test(it.productId)) {
      clean.productId = it.productId.slice(0, 128);
    }
    return clean;
  });
}

function toISO(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export interface CloudSnapshotPatch {
  settings?: StoreSettings;
  billCounter?: number;
  shops?: Shop[];
  products?: Product[];
  productPhotos?: Record<string, string>;
  transactions?: Transaction[];
  expenses?: Expense[];
  routineTasks?: RoutineTask[];
  routineLogs?: RoutineLogs;
}

export function subscribeUserWorkspace(
  uid: string,
  onPatch: (patch: CloudSnapshotPatch) => void,
  onError: (err: unknown) => void
): () => void {
  const unsubs: (() => void)[] = [];

  // 1. Store profile
  const profilePath = `users/${uid}/profile/store`;
  unsubs.push(
    onSnapshot(
      doc(db, 'users', uid, 'profile', 'store'),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        onPatch({
          settings: {
            storeName: String(d.storeName ?? DEFAULT_SETTINGS.storeName),
            subtitle: String(d.subtitle ?? DEFAULT_SETTINGS.subtitle),
            phone: String(d.phone ?? ''),
            upiId: String(d.upiId ?? ''),
            footerNote: String(d.footerNote ?? DEFAULT_SETTINGS.footerNote),
          },
          billCounter:
            typeof d.billCounter === 'number' && d.billCounter >= 1
              ? d.billCounter
              : 1,
        });
      },
      (err) => {
        onError(err);
        handleFirestoreError(err, OperationType.GET, profilePath);
      }
    )
  );

  // 2. Shops
  const shopsPath = `users/${uid}/shops`;
  unsubs.push(
    onSnapshot(
      query(
        collection(db, 'users', uid, 'shops'),
        where('ownerId', '==', uid),
        limit(500)
      ),
      (snap) => {
        const shops: Shop[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            name: String(d.name ?? ''),
            phone: String(d.phone ?? ''),
            village: String(d.village ?? ''),
            openingDue: Number(d.openingDue ?? 0),
            createdAt: toISO(d.createdAt),
          };
        });
        onPatch({ shops });
      },
      (err) => {
        onError(err);
        handleFirestoreError(err, OperationType.LIST, shopsPath);
      }
    )
  );

  // 3. Products
  const productsPath = `users/${uid}/products`;
  unsubs.push(
    onSnapshot(
      query(
        collection(db, 'users', uid, 'products'),
        where('ownerId', '==', uid),
        limit(500)
      ),
      (snap) => {
        const products: Product[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            name: String(d.name ?? ''),
            category: d.category as Product['category'],
            unit: d.unit as Product['unit'],
            rate: Number(d.rate ?? 0),
            stock: Number(d.stock ?? 0),
            lowStockAt: Number(d.lowStockAt ?? 5),
          };
        });
        onPatch({ products });
      },
      (err) => {
        onError(err);
        handleFirestoreError(err, OperationType.LIST, productsPath);
      }
    )
  );

  // 4. Transactions (most recent 300)
  const txPath = `users/${uid}/transactions`;
  unsubs.push(
    onSnapshot(
      query(
        collection(db, 'users', uid, 'transactions'),
        where('ownerId', '==', uid),
        orderBy('createdAt', 'desc'),
        limit(300)
      ),
      (snap) => {
        const transactions: Transaction[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            billNo: String(d.billNo ?? ''),
            type: d.type === 'payment' ? 'payment' : 'sale',
            date: String(d.date ?? ''),
            createdAt: toISO(d.createdAt),
            shopId: String(d.shopId ?? ''),
            shopName: String(d.shopName ?? ''),
            phone: String(d.phone ?? ''),
            village: String(d.village ?? ''),
            items: Array.isArray(d.items) ? (d.items as SaleItem[]) : [],
            subtotal: Number(d.subtotal ?? 0),
            discount: Number(d.discount ?? 0),
            grandTotal: Number(d.grandTotal ?? 0),
            paidAmount: Number(d.paidAmount ?? 0),
            dueAmount: Number(d.dueAmount ?? 0),
            payMode: d.payMode as Transaction['payMode'],
            note: String(d.note ?? ''),
          };
        });
        onPatch({ transactions });
      },
      (err) => {
        onError(err);
        handleFirestoreError(err, OperationType.LIST, txPath);
      }
    )
  );

  // 5. Expenses (most recent 300)
  const expPath = `users/${uid}/expenses`;
  unsubs.push(
    onSnapshot(
      query(
        collection(db, 'users', uid, 'expenses'),
        where('ownerId', '==', uid),
        orderBy('date', 'desc'),
        limit(300)
      ),
      (snap) => {
        const expenses: Expense[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            date: String(d.date ?? ''),
            createdAt: toISO(d.createdAt),
            amount: Number(d.amount ?? 0),
            category: d.category as Expense['category'],
            note: String(d.note ?? ''),
          };
        });
        onPatch({ expenses });
      },
      (err) => {
        onError(err);
        handleFirestoreError(err, OperationType.LIST, expPath);
      }
    )
  );

  // 6. Routine Tasks
  const rtPath = `users/${uid}/routineTasks`;
  unsubs.push(
    onSnapshot(
      query(
        collection(db, 'users', uid, 'routineTasks'),
        where('ownerId', '==', uid),
        limit(100)
      ),
      (snap) => {
        const routineTasks: RoutineTask[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            name: String(d.name ?? ''),
            startTime: String(d.startTime ?? '06:00'),
            endTime: String(d.endTime ?? '06:30'),
          };
        });
        if (routineTasks.length > 0) {
          onPatch({ routineTasks });
        }
      },
      (err) => {
        onError(err);
        handleFirestoreError(err, OperationType.LIST, rtPath);
      }
    )
  );

  // 7. Routine Logs (latest 90 days)
  const rlPath = `users/${uid}/routineLogs`;
  unsubs.push(
    onSnapshot(
      query(
        collection(db, 'users', uid, 'routineLogs'),
        where('ownerId', '==', uid),
        orderBy('date', 'desc'),
        limit(90)
      ),
      (snap) => {
        const routineLogs: RoutineLogs = {};
        snap.docs.forEach((docSnap) => {
          const d = docSnap.data();
          if (Array.isArray(d.completedIds)) {
            routineLogs[docSnap.id] = d.completedIds.filter(
              (x): x is string => typeof x === 'string'
            );
          }
        });
        onPatch({ routineLogs });
      },
      (err) => {
        onError(err);
        handleFirestoreError(err, OperationType.LIST, rlPath);
      }
    )
  );

  // 8. Product Photos (optional thumbnails, kept separate from product metadata)
  const ppPath = `users/${uid}/productPhotos`;
  unsubs.push(
    onSnapshot(
      query(
        collection(db, 'users', uid, 'productPhotos'),
        where('ownerId', '==', uid),
        limit(300)
      ),
      (snap) => {
        const productPhotos: Record<string, string> = {};
        snap.docs.forEach((docSnap) => {
          const d = docSnap.data();
          if (typeof d.dataUrl === 'string' && d.dataUrl.startsWith('data:image/')) {
            productPhotos[docSnap.id] = d.dataUrl;
          }
        });
        onPatch({ productPhotos });
      },
      (err) => {
        onError(err);
        handleFirestoreError(err, OperationType.LIST, ppPath);
      }
    )
  );

  return () => {
    unsubs.forEach((u) => u());
  };
}

export async function ensureCloudProfileInitialized(
  uid: string,
  localData: AppData
): Promise<boolean> {
  const ref = doc(db, 'users', uid, 'profile', 'store');
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) return false; // already initialized in cloud

    const batch = writeBatch(db);
    batch.set(ref, {
      ownerId: uid,
      storeName: clampStr(localData.settings.storeName, 80) || 'Om Beej Bhandar',
      subtitle: clampStr(localData.settings.subtitle, 120),
      phone: clampStr(localData.settings.phone, 20),
      upiId: clampStr(localData.settings.upiId, 80),
      footerNote: clampStr(localData.settings.footerNote, 160),
      billCounter: Math.max(1, Math.round(localData.billCounter || 1)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Seed user's routine tasks into cloud on first sign-in
    const tasks =
      localData.routineTasks.length > 0
        ? localData.routineTasks.slice(0, 100)
        : DEFAULT_ROUTINE_TASKS;
    for (const t of tasks) {
      batch.set(doc(db, 'users', uid, 'routineTasks', t.id), {
        ownerId: uid,
        name: clampStr(t.name, 160),
        startTime: t.startTime,
        endTime: t.endTime,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/profile/store`);
  }
}

export async function uploadLocalDataToCloud(
  uid: string,
  localData: AppData
): Promise<number> {
  // Chunked atomic batches so shops exist before transactions (`existsAfter`)
  const ops: ((b: ReturnType<typeof writeBatch>) => void)[] = [];

  // Shops first
  for (const s of localData.shops) {
    const shopRef = doc(db, 'users', uid, 'shops', s.id);
    ops.push((b) =>
      b.set(shopRef, {
        ownerId: uid,
        name: clampStr(s.name, 120) || 'ग्राहक',
        phone: clampStr(s.phone, 20),
        village: clampStr(s.village, 120),
        openingDue: clampNum(s.openingDue, 0, 100000000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  }

  // Products
  for (const p of localData.products) {
    const prdRef = doc(db, 'users', uid, 'products', p.id);
    ops.push((b) =>
      b.set(prdRef, {
        ownerId: uid,
        name: clampStr(p.name, 120) || 'प्रोडक्ट',
        category: p.category,
        unit: p.unit,
        rate: clampNum(p.rate, 0, 10000000),
        stock: clampNum(p.stock, 0, 10000000),
        lowStockAt: clampNum(p.lowStockAt, 0, 10000000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    if (
      p.photoData &&
      p.photoData.length <= 85000 &&
      /^data:image\/(jpeg|png|webp);base64,/.test(p.photoData)
    ) {
      const photoRef = doc(db, 'users', uid, 'productPhotos', p.id);
      ops.push((b) =>
        b.set(photoRef, {
          ownerId: uid,
          productId: p.id,
          dataUrl: p.photoData,
          updatedAt: serverTimestamp(),
        })
      );
    }
  }

  // Expenses
  for (const e of localData.expenses) {
    if (e.amount <= 0) continue;
    const expRef = doc(db, 'users', uid, 'expenses', e.id);
    ops.push((b) =>
      b.set(expRef, {
        ownerId: uid,
        date: e.date,
        amount: clampNum(e.amount, 1, 100000000),
        category: e.category,
        note: clampStr(e.note, 300),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  }

  // Routine Logs
  for (const [dateStr, ids] of Object.entries(localData.routineLogs)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) continue;
    const logRef = doc(db, 'users', uid, 'routineLogs', dateStr);
    ops.push((b) =>
      b.set(logRef, {
        ownerId: uid,
        date: dateStr,
        completedIds: ids.slice(0, 100),
        updatedAt: serverTimestamp(),
      })
    );
  }

  // Commit non-transaction batches first (size <= 400 each)
  for (let i = 0; i < ops.length; i += 400) {
    const batch = writeBatch(db);
    ops.slice(i, i + 400).forEach((fn) => fn(batch));
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
    }
  }

  // Upload transactions after shops exist in cloud
  const txList = localData.transactions.filter((t) =>
    localData.shops.some((s) => s.id === t.shopId)
  );
  for (let i = 0; i < txList.length; i += 400) {
    const batch = writeBatch(db);
    txList.slice(i, i + 400).forEach((tx) => {
      batch.set(doc(db, 'users', uid, 'transactions', tx.id), {
        ownerId: uid,
        billNo: clampStr(tx.billNo, 40),
        type: tx.type,
        date: tx.date,
        shopId: tx.shopId,
        shopName: clampStr(tx.shopName, 120) || 'ग्राहक',
        phone: clampStr(tx.phone, 20),
        village: clampStr(tx.village, 120),
        items: sanitizeItems(tx.items),
        subtotal: clampNum(tx.subtotal, 0, 100000000),
        discount: clampNum(tx.discount, 0, 100000000),
        grandTotal: clampNum(tx.grandTotal, 0, 100000000),
        paidAmount: clampNum(tx.paidAmount, 0, 100000000),
        dueAmount: clampNum(tx.dueAmount, 0, 100000000),
        payMode: tx.payMode,
        note: clampStr(tx.note, 300),
        createdAt: serverTimestamp(),
      });
    });
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.WRITE,
        `users/${uid}/transactions`
      );
    }
  }

  // Sync store profile billCounter
  const profRef = doc(db, 'users', uid, 'profile', 'store');
  try {
    const snap = await getDoc(profRef);
    const nextCounter = Math.max(
      localData.billCounter || 1,
      snap.exists() ? Number(snap.data().billCounter || 1) : 1
    );
    if (snap.exists()) {
      await updateDoc(profRef, {
        storeName: clampStr(localData.settings.storeName, 80) || 'Om Beej Bhandar',
        subtitle: clampStr(localData.settings.subtitle, 120),
        phone: clampStr(localData.settings.phone, 20),
        upiId: clampStr(localData.settings.upiId, 80),
        footerNote: clampStr(localData.settings.footerNote, 160),
        billCounter: nextCounter,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(profRef, {
        ownerId: uid,
        storeName: clampStr(localData.settings.storeName, 80) || 'Om Beej Bhandar',
        subtitle: clampStr(localData.settings.subtitle, 120),
        phone: clampStr(localData.settings.phone, 20),
        upiId: clampStr(localData.settings.upiId, 80),
        footerNote: clampStr(localData.settings.footerNote, 160),
        billCounter: nextCounter,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/profile/store`);
  }

  return (
    localData.shops.length +
    localData.products.length +
    localData.expenses.length +
    txList.length
  );
}

export async function cloudUpdateSettings(
  uid: string,
  settings: StoreSettings
) {
  const path = `users/${uid}/profile/store`;
  try {
    await updateDoc(doc(db, 'users', uid, 'profile', 'store'), {
      storeName: clampStr(settings.storeName, 80) || 'Om Beej Bhandar',
      subtitle: clampStr(settings.subtitle, 120),
      phone: clampStr(settings.phone, 20),
      upiId: clampStr(settings.upiId, 80),
      footerNote: clampStr(settings.footerNote, 160),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function cloudSaveShop(
  uid: string,
  shop: Shop,
  isNew: boolean
) {
  const path = `users/${uid}/shops/${shop.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'users', uid, 'shops', shop.id), {
        ownerId: uid,
        name: clampStr(shop.name, 120),
        phone: clampStr(shop.phone, 20),
        village: clampStr(shop.village, 120),
        openingDue: clampNum(shop.openingDue, 0, 100000000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'users', uid, 'shops', shop.id), {
        name: clampStr(shop.name, 120),
        phone: clampStr(shop.phone, 20),
        village: clampStr(shop.village, 120),
        openingDue: clampNum(shop.openingDue, 0, 100000000),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(
      err,
      isNew ? OperationType.CREATE : OperationType.UPDATE,
      path
    );
  }
}

export async function cloudDeleteShop(uid: string, shopId: string) {
  const path = `users/${uid}/shops/${shopId}`;
  try {
    const q = query(
      collection(db, 'users', uid, 'transactions'),
      where('ownerId', '==', uid),
      where('shopId', '==', shopId),
      limit(400)
    );
    const snap = await getDocs(q);
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'users', uid, 'shops', shopId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function cloudSaveProduct(
  uid: string,
  product: Product,
  isNew: boolean,
  photoAction: 'keep' | 'set' | 'remove' = 'keep'
) {
  const path = `users/${uid}/products/${product.id}`;
  try {
    const batch = writeBatch(db);
    const prdRef = doc(db, 'users', uid, 'products', product.id);
    if (isNew) {
      batch.set(prdRef, {
        ownerId: uid,
        name: clampStr(product.name, 120),
        category: product.category,
        unit: product.unit,
        rate: clampNum(product.rate, 0, 10000000),
        stock: clampNum(product.stock, 0, 10000000),
        lowStockAt: clampNum(product.lowStockAt, 0, 10000000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(prdRef, {
        name: clampStr(product.name, 120),
        category: product.category,
        unit: product.unit,
        rate: clampNum(product.rate, 0, 10000000),
        stock: clampNum(product.stock, 0, 10000000),
        lowStockAt: clampNum(product.lowStockAt, 0, 10000000),
        updatedAt: serverTimestamp(),
      });
    }

    const photoRef = doc(db, 'users', uid, 'productPhotos', product.id);
    if (
      photoAction === 'set' &&
      product.photoData &&
      product.photoData.length <= 85000 &&
      /^data:image\/(jpeg|png|webp);base64,/.test(product.photoData)
    ) {
      batch.set(photoRef, {
        ownerId: uid,
        productId: product.id,
        dataUrl: product.photoData,
        updatedAt: serverTimestamp(),
      });
    } else if (photoAction === 'remove') {
      batch.delete(photoRef);
    }

    await batch.commit();
  } catch (err) {
    handleFirestoreError(
      err,
      isNew ? OperationType.CREATE : OperationType.UPDATE,
      path
    );
  }
}

export async function cloudRemoveProductPhoto(uid: string, productId: string) {
  const path = `users/${uid}/productPhotos/${productId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'productPhotos', productId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function cloudUpdateProductStock(
  uid: string,
  productId: string,
  nextStock: number
) {
  const path = `users/${uid}/products/${productId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'products', productId), {
      stock: clampNum(nextStock, 0, 10000000),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function cloudDeleteProduct(uid: string, productId: string) {
  const path = `users/${uid}/products/${productId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'products', productId));
    batch.delete(doc(db, 'users', uid, 'productPhotos', productId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function cloudSaveSaleAtomic(
  uid: string,
  payload: {
    tx: Transaction;
    shop: Shop;
    isNewShop: boolean;
    stockUpdates: { productId: string; nextStock: number }[];
  }
) {
  const path = `users/${uid}/transactions/${payload.tx.id}`;
  try {
    const batch = writeBatch(db);
    const shopRef = doc(db, 'users', uid, 'shops', payload.shop.id);
    if (payload.isNewShop) {
      batch.set(shopRef, {
        ownerId: uid,
        name: clampStr(payload.shop.name, 120),
        phone: clampStr(payload.shop.phone, 20),
        village: clampStr(payload.shop.village, 120),
        openingDue: clampNum(payload.shop.openingDue, 0, 100000000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(shopRef, {
        name: clampStr(payload.shop.name, 120),
        phone: clampStr(payload.shop.phone, 20),
        village: clampStr(payload.shop.village, 120),
        updatedAt: serverTimestamp(),
      });
    }

    for (const su of payload.stockUpdates) {
      batch.update(doc(db, 'users', uid, 'products', su.productId), {
        stock: clampNum(su.nextStock, 0, 10000000),
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, 'users', uid, 'transactions', payload.tx.id), {
      ownerId: uid,
      billNo: clampStr(payload.tx.billNo, 40),
      type: payload.tx.type,
      date: payload.tx.date,
      shopId: payload.tx.shopId,
      shopName: clampStr(payload.tx.shopName, 120),
      phone: clampStr(payload.tx.phone, 20),
      village: clampStr(payload.tx.village, 120),
      items: sanitizeItems(payload.tx.items),
      subtotal: clampNum(payload.tx.subtotal, 0, 100000000),
      discount: clampNum(payload.tx.discount, 0, 100000000),
      grandTotal: clampNum(payload.tx.grandTotal, 0, 100000000),
      paidAmount: clampNum(payload.tx.paidAmount, 0, 100000000),
      dueAmount: clampNum(payload.tx.dueAmount, 0, 100000000),
      payMode: payload.tx.payMode,
      note: clampStr(payload.tx.note, 300),
      createdAt: serverTimestamp(),
    });

    batch.update(doc(db, 'users', uid, 'profile', 'store'), {
      billCounter: increment(1),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function cloudDeleteTransaction(
  uid: string,
  txId: string,
  stockRestores: { productId: string; nextStock: number }[]
) {
  const path = `users/${uid}/transactions/${txId}`;
  try {
    const batch = writeBatch(db);
    for (const sr of stockRestores) {
      batch.update(doc(db, 'users', uid, 'products', sr.productId), {
        stock: clampNum(sr.nextStock, 0, 10000000),
        updatedAt: serverTimestamp(),
      });
    }
    batch.delete(doc(db, 'users', uid, 'transactions', txId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function cloudSaveExpense(
  uid: string,
  expense: Expense,
  isNew: boolean
) {
  const path = `users/${uid}/expenses/${expense.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'users', uid, 'expenses', expense.id), {
        ownerId: uid,
        date: expense.date,
        amount: clampNum(expense.amount, 1, 100000000),
        category: expense.category,
        note: clampStr(expense.note, 300),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'users', uid, 'expenses', expense.id), {
        date: expense.date,
        amount: clampNum(expense.amount, 1, 100000000),
        category: expense.category,
        note: clampStr(expense.note, 300),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(
      err,
      isNew ? OperationType.CREATE : OperationType.UPDATE,
      path
    );
  }
}

export async function cloudDeleteExpense(uid: string, expenseId: string) {
  const path = `users/${uid}/expenses/${expenseId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'expenses', expenseId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function cloudSaveRoutineTask(
  uid: string,
  task: RoutineTask,
  isNew: boolean
) {
  const path = `users/${uid}/routineTasks/${task.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'users', uid, 'routineTasks', task.id), {
        ownerId: uid,
        name: clampStr(task.name, 160),
        startTime: task.startTime,
        endTime: task.endTime,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'users', uid, 'routineTasks', task.id), {
        name: clampStr(task.name, 160),
        startTime: task.startTime,
        endTime: task.endTime,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(
      err,
      isNew ? OperationType.CREATE : OperationType.UPDATE,
      path
    );
  }
}

export async function cloudDeleteRoutineTask(uid: string, taskId: string) {
  const path = `users/${uid}/routineTasks/${taskId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'routineTasks', taskId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function cloudResetRoutineDefaults(
  uid: string,
  existingIds: string[]
) {
  const path = `users/${uid}/routineTasks`;
  try {
    const batch = writeBatch(db);
    existingIds.forEach((id) =>
      batch.delete(doc(db, 'users', uid, 'routineTasks', id))
    );
    DEFAULT_ROUTINE_TASKS.forEach((t) =>
      batch.set(doc(db, 'users', uid, 'routineTasks', t.id), {
        ownerId: uid,
        name: clampStr(t.name, 160),
        startTime: t.startTime,
        endTime: t.endTime,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function cloudSaveRoutineLog(
  uid: string,
  dateStr: string,
  completedIds: string[]
) {
  const path = `users/${uid}/routineLogs/${dateStr}`;
  const cleanIds = completedIds.filter((id) => id.length <= 128).slice(0, 100);
  try {
    const ref = doc(db, 'users', uid, 'routineLogs', dateStr);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        completedIds: cleanIds,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        date: dateStr,
        completedIds: cleanIds,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}
