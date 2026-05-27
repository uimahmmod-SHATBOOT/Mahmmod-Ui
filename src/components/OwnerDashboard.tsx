import React, { useState, useEffect } from 'react';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import { signInWithPopup, signOut, User } from 'firebase/auth';
import { 
  collection, doc, getDocs, getDoc, setDoc, addDoc, updateDoc, deleteDoc, 
  onSnapshot, query, where, orderBy, serverTimestamp 
} from 'firebase/firestore';
import { Store, Product, Order } from '../types';
import QrCodeGenerator from './QrCodeGenerator';
import { 
  Settings, ShoppingBag, ListOrdered, QrCode, LogIn, LogOut, Plus, Edit2, 
  Trash2, Layers, Check, Phone, MapPin, Clock, Sparkles, User as UserIcon, AlertCircle, RefreshCw
} from 'lucide-react';

function getCurrencySymbol(currency?: string) {
  if (currency === 'SYP') return 'ل.س';
  return '$';
}

const VIRTUAL_AVATARS = [
  { id: 'lady1', name: 'ياسمين', url: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=150&h=150&q=80' },
  { id: 'lady2', name: 'سارة', url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&h=150&q=80' },
  { id: 'lady3', name: 'شهد', url: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&h=150&q=80' },
  { id: 'man1', name: 'لبيب', url: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&h=150&q=80' },
  { id: 'man2', name: 'خالد', url: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=150&h=150&q=80' },
  { id: 'robot', name: 'الآلي لبيب', url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=150&h=150&q=80' }
];

export default function OwnerDashboard() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [store, setStore] = useState<Store | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  
  // Tab states: 'settings' | 'products' | 'orders' | 'qr'
  const [activeTab, setActiveTab] = useState<'settings' | 'products' | 'orders' | 'qr'>('settings');

  // Form states
  const [storeForm, setStoreForm] = useState({
    name: '',
    description: '',
    botName: '',
    botPersonality: '',
    whatsappNumber: '',
    workingHours: '',
    location: '',
    currency: 'USD',
    botAvatar: ''
  });

  const [savingStore, setSavingStore] = useState(false);

  // New/Edit product states
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [productForm, setProductForm] = useState({
    name: '',
    price: 0,
    description: '',
    inStock: true,
    offers: '',
    imageUrl: ''
  });

  const [savingProduct, setSavingProduct] = useState(false);

  // Track authentication state changes
  useEffect(() => {
    const unsub = auth.onAuthStateChanged((currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });
    return unsub;
  }, []);

  // Fetch the owner's store, products, and orders once authenticated
  useEffect(() => {
    if (!user) {
      setStore(null);
      setProducts([]);
      setOrders([]);
      return;
    }

    let unsubOrders: () => void = () => {};

    async function loadMerchantData() {
      try {
        setLoadingData(true);
        // Find if user owns a store (where ownerUid == user.uid)
        const storesQuery = query(collection(db, 'stores'), where('ownerUid', '==', user.uid));
        const storesSnap = await getDocs(storesQuery);

        if (!storesSnap.empty) {
          // Take first store owned by user
          const storeDoc = storesSnap.docs[0];
          const storeData = { id: storeDoc.id, ...storeDoc.data() } as Store;
          setStore(storeData);
          
          setStoreForm({
            name: storeData.name || '',
            description: storeData.description || '',
            botName: storeData.botName || '',
            botPersonality: storeData.botPersonality || '',
            whatsappNumber: storeData.whatsappNumber || '',
            workingHours: storeData.workingHours || '',
            location: storeData.location || '',
            currency: storeData.currency || 'USD',
            botAvatar: storeData.botAvatar || ''
          });

          // Fetch products for that store
          const productsPath = `stores/${storeDoc.id}/products`;
          const productsSnap = await getDocs(collection(db, productsPath));
          const productsList = productsSnap.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          })) as Product[];
          setProducts(productsList);

          // Real-time listener for customer orders
          const ordersPath = `stores/${storeDoc.id}/orders`;
          const ordersQuery = query(collection(db, ordersPath), orderBy('createdAt', 'desc'));
          unsubOrders = onSnapshot(ordersQuery, (snapshot) => {
            const ordersList = snapshot.docs.map(doc => ({
              id: doc.id,
              ...doc.data()
            })) as Order[];
            setOrders(ordersList);
          }, (error) => {
            handleFirestoreError(error, OperationType.LIST, ordersPath);
          });
        }
      } catch (error) {
        console.error("Error loading merchant data: ", error);
      } finally {
        setLoadingData(false);
      }
    }

    loadMerchantData();
    return () => unsubOrders();
  }, [user]);

  // Auth operations
  const handleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error("Sign in failed:", err);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      console.error("Sign out failed:", err);
    }
  };

  // Create a brand new store for first-time owner
  const handleCreateStore = async () => {
    if (!user) return;
    try {
      setSavingStore(true);
      const storeRef = collection(db, 'stores');
      const storeId = doc(storeRef).id; // Generate random safe slug
      
      const newStoreData: Omit<Store, 'id'> = {
        name: 'متجر التميز والتقنية الجديد',
        description: 'متجر إلكتروني متميز يوفر أفضل الأجهزة التقنية والهواتف الذكية وحلول الكمبيوتر الشخصية بضمانات معتمدة وأسعار تنافسية.',
        botName: 'لبيب',
        botPersonality: 'مساعد ذكي لبق، سريع، حريص على مساعدة العملاء، يقترح بدائل للمنتجات النافذة، ويعطي أفضل العروض، يرحب بالعميل بود ويسجل معلوماته في النهاية بدقة وسهولة.',
        whatsappNumber: '201000000000',
        whatsappLink: 'https://wa.me/201000000000',
        workingHours: 'من السبت إلى الخميس: 10:00 ص - 10:00 م',
        location: 'المنطقة الحرة، وسط المدينة، الفرع الرئيسي',
        ownerUid: user.uid,
        createdAt: serverTimestamp(),
        currency: 'USD'
      };

      await setDoc(doc(db, 'stores', storeId), newStoreData);

      // Create 3 custom starter products
      const productsPath = `stores/${storeId}/products`;
      const starterProducts = [
        {
          name: 'هاتف ذكي ممتاز Galaxy Pro',
          price: 1200,
          description: 'هاتف ذكي خارق يتميز ببطارية عملاقة 5000 مللي أمبير، كاميرا بدقة 108 ميجابيكسل، ومساحة تخزين مذهلة 256 جيجابايت لتجربة مريحة وسريعة.',
          inStock: true,
          offers: 'الشحن مجاني لمدة خمسة أيام! 🔥',
          createdAt: serverTimestamp()
        },
        {
          name: 'سماعة رأس محيطية ذكية AirBass',
          price: 250,
          description: 'سماعة عازلة للضوضاء تماماً، تعمل لمدة 40 ساعة متواصلة مع تجربة صوت سينمائية وميكروفون فائق النقاء للمكالمات والألعاب.',
          inStock: true,
          offers: 'خصم 15% عند الدفع الفوري',
          createdAt: serverTimestamp()
        },
        {
          name: 'ساعة يد رياضية ذكية FitPulse X',
          price: 400,
          description: 'ساعة لياقة مضادة للماء تقيس نبضات القلب ونسبة الأكسجين ومستوى التوتر والخطوات ونومك بدقة مع شاشة AMOLED فاخرة.',
          inStock: false,
          offers: 'قريباً متوفرة، احجزها مسبقاً!',
          createdAt: serverTimestamp()
        }
      ];

      for (const prod of starterProducts) {
        await addDoc(collection(db, productsPath), prod);
      }

      // Reload
      window.location.reload();
    } catch (error) {
      console.error("Error creating store: ", error);
    } finally {
      setSavingStore(false);
    }
  };

  // Update store configurations
  const handleSaveStoreSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !store) return;

    try {
      setSavingStore(true);
      const storeRef = doc(db, 'stores', store.id);
      const updatedData = {
        ...storeForm,
        whatsappLink: `https://wa.me/${storeForm.whatsappNumber.replace(/[^0-9]/g, '')}`,
        updatedAt: serverTimestamp()
      };

      await updateDoc(storeRef, updatedData);
      setStore({ ...store, ...updatedData } as Store);
      alert('تم حفظ إعدادات البوت والنشاط بنجاح! 🎉');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `stores/${store.id}`);
    } finally {
      setSavingStore(false);
    }
  };

  // Product actions: Add / Edit dialog launcher
  const handleOpenProductModal = (prod: Product | null = null) => {
    if (prod) {
      setEditingProduct(prod);
      setProductForm({
        name: prod.name,
        price: prod.price,
        description: prod.description || '',
        inStock: prod.inStock,
        offers: prod.offers || '',
        imageUrl: prod.imageUrl || ''
      });
    } else {
      setEditingProduct(null);
      setProductForm({
        name: '',
        price: 0,
        description: '',
        inStock: true,
        offers: '',
        imageUrl: ''
      });
    }
    setShowProductModal(true);
  };

  // Save product details to subcollection
  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !store) return;

    try {
      setSavingProduct(true);

      if (editingProduct) {
        // Edit existing product
        const prodRef = doc(db, 'stores', store.id, 'products', editingProduct.id);
        await updateDoc(prodRef, {
          ...productForm,
          price: Number(productForm.price)
        });

        setProducts(prev => prev.map(p => p.id === editingProduct.id ? { ...p, ...productForm, price: Number(productForm.price) } : p));
        alert('تم تعديل المنتج بنجاح! ✏️');
      } else {
        // Add new product
        const newProd = {
          ...productForm,
          price: Number(productForm.price),
          createdAt: serverTimestamp()
        };
        const docRef = await addDoc(collection(db, 'stores', store.id, 'products'), newProd);
        setProducts(prev => [...prev, { id: docRef.id, ...newProd } as Product]);
        alert('تم إضافة المنتج بنجاح! ➕');
      }

      setShowProductModal(false);
    } catch (error: any) {
      console.error("Error saving product: ", error);
      alert('حدث خطأ أثناء حفظ المنتج: ' + (error?.message || error));
      handleFirestoreError(error, editingProduct ? OperationType.UPDATE : OperationType.CREATE, `stores/${store.id}/products`);
    } finally {
      setSavingProduct(false);
    }
  };

  // Delete product from catalog
  const handleDeleteProduct = async (productId: string) => {
    if (!store || !confirm('هل أنت متأكد من رغبتك بحذف هذا المنتج نهائياً من المتجر؟')) return;

    try {
      await deleteDoc(doc(db, 'stores', store.id, 'products', productId));
      setProducts(prev => prev.filter(p => p.id !== productId));
      alert('تم حذف المنتج بنجاح! 🗑️');
    } catch (error: any) {
      console.error("Error deleting product: ", error);
      alert('حدث خطأ أثناء حذف المنتج: ' + (error?.message || error));
      handleFirestoreError(error, OperationType.DELETE, `stores/${store.id}/products/${productId}`);
    }
  };

  // Update customer order reviewed state
  const handleToggleOrderReviewed = async (orderId: string, currentStatus: string) => {
    if (!store) return;
    try {
      const orderRef = doc(db, 'stores', store.id, 'orders', orderId);
      const nextStatus = currentStatus === 'pending' ? 'reviewed' : 'pending';
      await updateDoc(orderRef, { status: nextStatus });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `stores/${store.id}/orders/${orderId}`);
    }
  };

  // Delete order record
  const handleDeleteOrder = async (orderId: string) => {
    if (!store || !confirm('هل أنت متأكد من رغبتك في حذف هذا الطلب من السجلات؟')) return;

    try {
      await deleteDoc(doc(db, 'stores', store.id, 'orders', orderId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `stores/${store.id}/orders/${orderId}`);
    }
  };

  if (authLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-slate-500 font-sans">
        <RefreshCw className="w-8 h-8 text-slate-400 animate-spin" />
        <p className="mt-3 text-xs">جاري تفحص حالة الصلاحيات...</p>
      </div>
    );
  }

  // If user is not logged in, show elegant login page
  if (!user) {
    return (
      <div className="max-w-md mx-auto my-12 p-8 bg-white border border-slate-200 shadow-2xl rounded-2xl text-center font-sans">
        <Sparkles className="w-16 h-16 text-emerald-600 bg-emerald-50 p-3 rounded-full mx-auto mb-5 animate-pulse" />
        
        <h2 className="text-2xl font-bold text-slate-800 leading-tight">بوابة لوحة تحكّم صاحب المتجر</h2>
        <p className="mt-2 text-slate-500 text-sm leading-relaxed">
          قم بتسجيل الدخول الفوري والآمن هنا لتعديل اسم متجرك، وإضافة منتجات الكتالوج، وضبط شخصية المساعد الذكي، ومراقبة طلبات العملاء المباشرة.
        </p>

        <button
          onClick={handleLogin}
          className="mt-6 w-full flex items-center justify-center gap-2 px-5 py-3 bg-slate-900 border border-slate-800 text-white hover:bg-slate-800 rounded-xl font-bold text-sm shadow-md transition cursor-pointer"
        >
          <LogIn className="w-5 h-5" />
          <span>الدخول السريع باستخدام Google</span>
        </button>

        <div className="text-[10px] text-slate-400 mt-6 pt-4 border-t border-slate-100 uppercase tracking-wide">
          استضافة آمنة ومدعومة بنظام Firebase Firestore
        </div>
      </div>
    );
  }

  // If logged in, but has no store under their UID
  if (!store && !loadingData) {
    return (
      <div className="max-w-lg mx-auto my-12 p-8 bg-white border border-slate-200 shadow-2xl rounded-2xl text-center font-sans">
        <ShoppingBag className="w-16 h-16 text-emerald-600 bg-emerald-50 p-3 rounded-full mx-auto mb-5" />
        
        <h2 className="text-xl font-bold text-slate-800">أهلاً بك يا {user.displayName}! 👋</h2>
        <p className="mt-2 text-slate-500 text-sm leading-relaxed">
          لا يملك بريدك الإلكتروني أي متاجر ذكية في النظام حالياً. هل ترغب في تهيئة وإنشاء متجر تجريبي متكامل مع منتجات افتراضية بضغطة زر واحدة لتفحص المزايا؟
        </p>

        <div className="mt-6 p-4 bg-slate-50 border border-slate-100 rounded-xl text-right text-xs text-slate-600 space-y-2 leading-relaxed">
          <p className="font-semibold text-slate-800 flex items-center gap-1">
            <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
            ما ستحصل عليه في متجرك الافتراضي:
          </p>
          <ul className="list-disc list-inside space-y-1 mr-2">
            <li>شات بوت مبيعات ذكي يعمل بـ Gemini AI</li>
            <li>3 منتجات أولية (موبايل، سماعة رأس، ساعة ذكية) في الكتالوج لتجريب البوت فوراً</li>
            <li>مستمع للأوامر يقوم بتوليد وحفظ الفواتير والطلبات بقاعدة البيانات تلقائياً</li>
            <li>ملصق QR Code للمتجر جاهز للتحميل والعرض والمشاركة</li>
          </ul>
        </div>

        <button
          onClick={handleCreateStore}
          disabled={savingStore}
          className="mt-6 w-full flex items-center justify-center gap-2 px-5 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm rounded-xl shadow-md transition disabled:bg-slate-300 cursor-pointer"
        >
          {savingStore ? 'جاري تهيئة المتجر الجديد...' : 'أنشئ متجري الأول بنقرة واحدة 🚀'}
        </button>

        <button 
          onClick={handleLogout}
          className="mt-3 text-xs text-slate-400 hover:text-slate-600 hover:underline flex items-center gap-1 mx-auto cursor-pointer"
        >
          <LogOut className="w-3 h-3" /> تسجيل الخروج
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto my-6 p-4 bg-slate-100 min-h-[85vh] rounded-2xl border border-slate-200 flex flex-col font-sans" style={{ direction: 'rtl' }}>
      {/* HEADER BANNER */}
      <header className="bg-slate-900 text-white rounded-xl p-4 flex flex-col md:flex-row justify-between items-start md:items-center shadow-lg gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold">{store?.name}</h1>
            <span className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-mono text-[10px] uppercase font-bold tracking-wide px-2 py-0.5 rounded-full">
              لوحة التحكم
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
            <UserIcon className="w-3.5 h-3.5" /> البريد الفعال: {user.email} | معرّف المتجر: <code className="bg-slate-800 text-slate-300 px-1 py-0.2 rounded font-mono select-all text-[11px]">{store?.id}</code>
          </p>
        </div>

        <button
          onClick={handleLogout}
          className="px-4 py-2 border border-slate-800 hover:bg-slate-800 bg-slate-800/40 text-slate-300 text-xs rounded-xl flex items-center gap-1 transition cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>تسجيل الخروج</span>
        </button>
      </header>

      {/* DASHBOARD LIVE METRICS BANNER */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 my-4">
        <div className="p-3.5 bg-white rounded-xl border border-slate-200/80 shadow-xs text-right">
          <p className="text-xs text-slate-400">إجمالي المنتجات</p>
          <p className="text-2xl font-bold text-slate-800 mt-1 leading-none">{products.length}</p>
        </div>
        <div className="p-3.5 bg-white rounded-xl border border-slate-200/80 shadow-xs text-right">
          <p className="text-xs text-slate-400">طلبات العملاء الكلية</p>
          <p className="text-2xl font-bold text-slate-800 mt-1 leading-none">{orders.length}</p>
        </div>
        <div className="p-3.5 bg-white rounded-xl border border-slate-200/80 shadow-xs text-right">
          <p className="text-xs text-slate-400">طلبات في الانتظار</p>
          <p className="text-2xl font-bold text-rose-600 mt-1 leading-none">
            {orders.filter(o => o.status === 'pending').length}
          </p>
        </div>
        <div className="p-3.5 bg-white rounded-xl border border-slate-200/80 shadow-xs text-right">
          <p className="text-xs text-slate-400">اسم المساعد التلقائي</p>
          <p className="text-sm font-bold text-emerald-600 mt-2 flex items-center gap-1 leading-none truncate justify-end">
            <Sparkles className="w-4 h-4 shrink-0" />
            {store?.botName}
          </p>
        </div>
      </div>

      {/* NAVIGATION TABS */}
      <div className="flex border-b border-slate-200 mb-4 bg-white rounded-xl p-1 shadow-xs gap-1">
        <button
          onClick={() => setActiveTab('settings')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-3 text-xs font-semibold rounded-lg transition cursor-pointer ${
            activeTab === 'settings' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>إعدادات البوت والنشاط</span>
        </button>

        <button
          onClick={() => setActiveTab('products')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-3 text-xs font-semibold rounded-lg transition cursor-pointer ${
            activeTab === 'products' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <ShoppingBag className="w-4 h-4" />
          <span>إدارة كتالوج المنتجات ({products.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('orders')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-3 text-xs font-semibold rounded-lg transition cursor-pointer ${
            activeTab === 'orders' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <ListOrdered className="w-4 h-4" />
          <span>طلبات العملاء ({orders.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('qr')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-3 text-xs font-semibold rounded-lg transition cursor-pointer ${
            activeTab === 'qr' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <QrCode className="w-4 h-4" />
          <span>رمز الـ QR والمستندات</span>
        </button>
      </div>

      {/* TAB CONTENT: STORE SETTINGS */}
      {activeTab === 'settings' && store && (
        <form onSubmit={handleSaveStoreSettings} className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs space-y-4">
          <h3 className="font-bold text-slate-800 text-sm pb-2 border-b border-slate-100 flex items-center gap-1">
            <Settings className="w-4 h-4 text-emerald-600" />
            تعديل بيانات المحل وهيكل البوت
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">اسم المحل / المتجر الالكتروني</label>
              <input
                type="text"
                required
                value={storeForm.name}
                onChange={(e) => setStoreForm({ ...storeForm, name: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:bg-white outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">اسم المساعد الذكي (Bot Name)</label>
              <input
                type="text"
                required
                value={storeForm.botName}
                onChange={(e) => setStoreForm({ ...storeForm, botName: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:bg-white outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">وصف النشاط والمحل (مهم للبوت لفهم مجاله)</label>
              <textarea
                rows={2}
                value={storeForm.description}
                onChange={(e) => setStoreForm({ ...storeForm, description: e.target.value })}
                placeholder="اكتب وصفاً يلائم البوت، مثلاً: محل ملابس جاهزة يوفر بدل رجالي وقمصان وملابس كاجوال بخصومات رائعة..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:bg-white outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                توجيهات وشخصية البوت (تعديل السلوك الذاتي للحوار)
              </label>
              <textarea
                rows={3}
                value={storeForm.botPersonality}
                onChange={(e) => setStoreForm({ ...storeForm, botPersonality: e.target.value })}
                placeholder="توجيه شخصية البوت، مثال: بائع ودود جداً، يرحب بالعميل، يقترح منتجات مكملة دائماً، ويتحدث بلطف وهدوء مستعملاً إيموجي لطيفة..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:bg-white outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">خدمة واتساب للتواصل المباشر (رقم الجوال مع الكود الدولي)</label>
              <input
                type="text"
                placeholder="مثال: 201012345678"
                value={storeForm.whatsappNumber}
                onChange={(e) => setStoreForm({ ...storeForm, whatsappNumber: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:bg-white outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">أوقات وساعات العمل والدوام بمقرك</label>
              <input
                type="text"
                placeholder="مثال: يومياً من 4 عصراً إلى 11 مساءً"
                value={storeForm.workingHours}
                onChange={(e) => setStoreForm({ ...storeForm, workingHours: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:bg-white outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">موقع المحل الفعلي للزبائن (عنوان أو رابط خرائط قوقل)</label>
              <input
                type="text"
                value={storeForm.location}
                onChange={(e) => setStoreForm({ ...storeForm, location: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:bg-white outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1 text-emerald-700">عملة المتجر المعول بها</label>
              <select
                value={storeForm.currency}
                onChange={(e) => setStoreForm({ ...storeForm, currency: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:bg-white outline-none font-sans font-medium"
              >
                <option value="USD">دولار أمريكي ($)</option>
                <option value="SYP">ليرة سورية (ل.س)</option>
              </select>
            </div>

            <div className="md:col-span-2 border-t border-slate-100 pt-3 mt-1">
              <label className="block text-xs font-bold text-slate-700 mb-2 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600 animate-pulse" />
                مظهر وصورة البوت المصغرة (AI Bot Avatar)
              </label>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                {VIRTUAL_AVATARS.map((avat) => {
                  const isSelected = storeForm.botAvatar === avat.url;
                  return (
                    <div
                      key={avat.id}
                      onClick={() => setStoreForm({ ...storeForm, botAvatar: avat.url })}
                      className={`relative flex flex-col items-center justify-center p-2 rounded-2xl border-2 transition cursor-pointer select-none ${
                        isSelected 
                          ? 'border-emerald-600 bg-emerald-50/40 shadow-xs' 
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <img
                        src={avat.url}
                        alt={avat.name}
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-full object-cover shadow-xs border border-slate-100"
                      />
                      <span className="text-[10px] font-bold text-slate-600 mt-1">{avat.name}</span>
                      {isSelected && (
                        <span className="absolute -top-1 -right-1 bg-emerald-600 text-white rounded-full h-4 w-4 flex items-center justify-center text-[10px] font-bold shadow-xs">
                          ✓
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="pt-4 flex justify-end">
            <button
              type="submit"
              disabled={savingStore}
              className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs rounded-xl shadow-md transition disabled:bg-slate-300 cursor-pointer"
            >
              {savingStore ? 'جاري الحفظ بقاعدة البيانات...' : 'حفظ التغييرات ونشرها فوراً'}
            </button>
          </div>
        </form>
      )}

      {/* TAB CONTENT: PRODUCTS LIST */}
      {activeTab === 'products' && store && (
        <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs space-y-4">
          <div className="flex justify-between items-center pb-2 border-b border-slate-100">
            <h3 className="font-bold text-slate-800 text-sm flex items-center gap-1">
              <ShoppingBag className="w-4 h-4 text-emerald-600" />
              كتالوج المنتجات المعروضة ({products.length})
            </h3>
            <button
              onClick={() => handleOpenProductModal(null)}
              className="flex items-center gap-1 py-1.5 px-3 bg-slate-950 text-white hover:bg-slate-800 rounded-lg text-xs font-semibold transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              إضافة منتج جديد
            </button>
          </div>

          {products.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-xs">
              لا توجد منتجات مسجلة في هذا المتجر حالياً. اضغط على "إضافة منتج جديد" لبدء البيع!
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-400">
                     <th className="py-2.5 font-bold">اسم المنتج</th>
                     <th className="py-2.5 font-bold">السعر</th>
                     <th className="py-2.5 font-bold">الوصف</th>
                     <th className="py-2.5 font-bold text-center">التوفر</th>
                     <th className="py-2.5 font-bold">العروض</th>
                     <th className="py-2.5 font-bold text-left">أدوات التحكم</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {products.map((prod) => (
                    <tr key={prod.id} className="hover:bg-slate-50/50 transition">
                      <td className="py-2.5 font-semibold text-slate-800">
                        <div className="flex items-center gap-2">
                          {prod.imageUrl ? (
                            <img
                              src={prod.imageUrl}
                              alt={prod.name}
                              referrerPolicy="no-referrer"
                              className="w-8 h-8 rounded-lg object-cover shadow-xs border border-slate-100 shrink-0"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-[10px] text-slate-400 font-bold shrink-0">
                              📦
                            </div>
                          )}
                          <span>{prod.name}</span>
                        </div>
                      </td>
                      <td className="py-3 font-mono text-emerald-700 font-bold">{prod.price} {getCurrencySymbol(store?.currency)}</td>
                      <td className="py-3 max-w-[200px] truncate">{prod.description || '-'}</td>
                      <td className="py-3 text-center">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[9px] font-bold ${
                          prod.inStock ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                        }`}>
                          {prod.inStock ? 'متوفر' : 'غير متوفر'}
                        </span>
                      </td>
                      <td className="py-3 truncate max-w-[120px] text-rose-600 font-medium">{prod.offers || '-'}</td>
                      <td className="py-3 text-left">
                        <div className="flex justify-end gap-1">
                          <button
                            onClick={() => handleOpenProductModal(prod)}
                            className="p-1 px-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 rounded transition cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteProduct(prod.id)}
                            className="p-1 px-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB CONTENT: CUSTOMER ORDERS */}
      {activeTab === 'orders' && store && (
        <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs space-y-4">
          <h3 className="font-bold text-slate-800 text-sm pb-2 border-b border-slate-100 flex items-center gap-1">
            <ListOrdered className="w-4 h-4 text-emerald-600" />
            طلبات الشراء والخدمة الموجهة من الشات بوت ({orders.length})
          </h3>

          {orders.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-xs">
              لا توجد طلبات مسجلة في سجل متجرك حتى الآن. بمجرد أن يعطي العميل بياناته للبوت، ستظهر فواتيرهم المباشرة هنا!
            </div>
          ) : (
            <div className="space-y-3">
              {orders.map((ord) => (
                <div 
                  key={ord.id} 
                  className={`p-4 border rounded-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-3 transition ${
                    ord.status === 'reviewed' 
                      ? 'bg-slate-50 border-slate-200/60 opacity-80' 
                      : 'bg-emerald-50/15 border-emerald-100 shadow-2xs'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-800 text-sm">{ord.customerName}</span>
                      <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                        ord.status === 'reviewed' ? 'bg-slate-200 text-slate-600' : 'bg-amber-100 text-amber-800 animate-pulse'
                      }`}>
                        {ord.status === 'reviewed' ? 'تمت المراجعة والاتصال' : 'في الانتظار (طلب جديد) ❗️'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-0.5 text-xs text-slate-600">
                      <div>📞 الجوال: <a href={`tel:${ord.customerPhone}`} className="hover:underline font-mono font-semibold text-slate-800">{ord.customerPhone}</a></div>
                      <div>📍 المدينة: <span className="font-semibold text-slate-800">{ord.customerCity}</span></div>
                      <div>🛍️ المنتج المطلوب: <span className="font-bold text-emerald-700">{ord.productName}</span></div>
                      <div>💰 السعر المقدر: <span className="font-bold text-slate-800 font-mono">{ord.price} {getCurrencySymbol(store?.currency)}</span></div>
                    </div>

                    <div className="text-[10px] text-slate-400">
                      تاريخ وموعد الطلب: {ord.createdAt ? new Date(ord.createdAt.seconds * 1000).toLocaleString('ar-EG') : 'الآن'}
                    </div>
                  </div>

                  <div className="flex gap-1 bg-white p-1 rounded-lg border border-slate-200 shrink-0 select-none">
                    <button
                      onClick={() => handleToggleOrderReviewed(ord.id, ord.status)}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition flex items-center gap-1 cursor-pointer ${
                        ord.status === 'reviewed' 
                          ? 'bg-slate-100 text-slate-600 hover:bg-slate-200' 
                          : 'bg-emerald-600 text-white hover:bg-emerald-500'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{ord.status === 'reviewed' ? 'إعادة للانتظار' : 'تعليم كمقروء'}</span>
                    </button>

                    <button
                      onClick={() => handleDeleteOrder(ord.id)}
                      className="p-1 px-1.5 bg-rose-50 text-rose-600 hover:bg-rose-100 rounded-lg transition cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB CONTENT: QR GENERATOR & INSTRUCTIONS */}
      {activeTab === 'qr' && store && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2 bg-white rounded-xl p-5 border border-slate-200 shadow-xs space-y-3">
            <h3 className="font-bold text-slate-800 text-sm pb-2 border-b border-slate-100 flex items-center gap-1">
              <Sparkles className="w-4 h-4 text-emerald-600" />
              كيفية الربط والتشغيل الفعلي للمحل
            </h3>
            <div className="text-xs text-slate-600 space-y-3 leading-relaxed">
              <p>نظام البوتات متعدد المتاجر مصمم ليعمل بمرونة مطلقة وسهولة متكاملة دون الحاجة لتعليمات معقدة:</p>
              
              <div className="p-3 bg-amber-50 border border-amber-100 rounded-xl flex items-start gap-2">
                <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-amber-800">
                  <p className="font-bold">خطوة التشغيل #1:</p>
                  <p className="mt-0.5">قم بتحميل ملصق الـ QR المرفق من المربع المجاور وقم بطباعته وصقه بمدخل المحل أو الرفوف.</p>
                </div>
              </div>

              <div className="p-3 bg-emerald-50 border border-emerald-100 rounded-xl flex items-start gap-2">
                <Check className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div className="text-emerald-800">
                  <p className="font-bold">خطوة التشغيل #2:</p>
                  <p className="mt-0.5">عندما يقوم العميل بمسح الرمز بكاميرا جواله، سينقله النظام لصفحة المحادثة الخاصة بك فوراً.</p>
                </div>
              </div>

              <div className="p-3 bg-blue-50 border border-blue-100 rounded-xl flex items-start gap-2">
                <Sparkles className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                <div className="text-blue-800">
                  <p className="font-bold">خطوة التشغيل #3:</p>
                  <p className="mt-0.5">يقوم البوت اللبيب بمحاورة العميل، إقناعه بالمنتجات، وتدوين الاسم والجوال وحساب الفاتورة تلقائياً لتظهر تحت تبويب <strong>"طلبات العملاء"</strong> مباشرة.</p>
                </div>
              </div>
            </div>
          </div>

          <div>
            <QrCodeGenerator storeId={store.id} />
          </div>
        </div>
      )}

      {/* PRODUCT ADD/EDIT MODAL SHEET */}
      {showProductModal && (
        <div className="fixed inset-0 bg-slate-900/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-5 max-w-sm w-full border border-slate-100 shadow-2xl font-sans" style={{ direction: 'rtl' }}>
            <h3 className="font-bold text-slate-800 text-sm pb-2 border-b border-slate-100">
              {editingProduct ? `تعديل منتج (${editingProduct.name})` : 'إضافة منتج جديد للكتالوج'}
            </h3>

            <form onSubmit={handleSaveProduct} className="mt-4 space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">اسم السلعة / المنتج</label>
                <input
                  type="text"
                  required
                  value={productForm.name}
                  onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2 py-1.5 text-xs outline-none focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">السعر ({getCurrencySymbol(store?.currency)})</label>
                <input
                  type="number"
                  required
                  value={productForm.price}
                  onChange={(e) => setProductForm({ ...productForm, price: Number(e.target.value) })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2 py-1.5 text-xs outline-none focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">المميزات والخصائص والأوصاف</label>
                <textarea
                  rows={2}
                  value={productForm.description}
                  onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                  placeholder="مثال: شاشة ذكية، سماعة عازلة للضجة، غلاف من السيراميك المضاد للصدمة..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2 py-1.5 text-xs outline-none focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">العروض النشطة الحالية (تخفيضات، توصيل مجاني)</label>
                <input
                  type="text"
                  placeholder="مثال: توصيل مجاناً اليوم فقط!"
                  value={productForm.offers}
                  onChange={(e) => setProductForm({ ...productForm, offers: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2 py-1.5 text-xs outline-none focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">رابط صورة المنتج (URL)</label>
                <input
                  type="url"
                  placeholder="مثال: https://images.unsplash.com/photo-..."
                  value={productForm.imageUrl}
                  onChange={(e) => setProductForm({ ...productForm, imageUrl: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2 py-1.5 text-xs outline-none focus:bg-white text-left font-mono"
                  style={{ direction: 'ltr' }}
                />
                <span className="text-[9px] text-slate-400 block mt-1" style={{ direction: 'rtl' }}>يسهل هذا إقناع المشتري بإبراز صورة السلعة في شاشة المحاكاة والدردشة.</span>
              </div>

              <div className="flex items-center gap-2 select-none">
                <input
                  type="checkbox"
                  id="inStockCheck"
                  checked={productForm.inStock}
                  onChange={(e) => setProductForm({ ...productForm, inStock: e.target.checked })}
                  className="w-4 h-4 text-emerald-600 border-slate-300 rounded focus:ring-emerald-500"
                />
                <label htmlFor="inStockCheck" className="text-[11px] font-bold text-slate-600 cursor-pointer">المنتج متوفر بالمخزون حالياً للبيع</label>
              </div>

              <div className="pt-4 flex gap-2">
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs rounded-xl shadow-xs transition"
                >
                  {savingProduct ? 'جاري الحفظ...' : 'حفظ المنتج'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowProductModal(false)}
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl text-xs font-semibold"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
