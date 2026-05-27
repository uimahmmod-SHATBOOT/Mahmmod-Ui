import { useState, useEffect, useRef } from 'react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { doc, getDoc, collection, getDocs, addDoc, serverTimestamp } from 'firebase/firestore';
import { Store, Product, ChatMessage } from '../types';
import { Send, ShoppingBag, Clock, MapPin, Sparkles, Phone, CheckCircle, X, MessageSquare, ChevronDown, Info, Home } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

function getCurrencySymbol(currency?: string) {
  if (currency === 'SYP') return 'ل.س';
  return '$';
}

interface CustomerChatViewProps {
  storeId: string;
  onBackToLanding?: () => void;
}

export default function CustomerChatView({ storeId, onBackToLanding }: CustomerChatViewProps) {
  const [store, setStore] = useState<Store | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showProductsTab, setShowProductsTab] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<any | null>(null);
  const [showStoreInfo, setShowStoreInfo] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Fetch Store and Products info
  useEffect(() => {
    async function loadStoreData() {
      try {
        setLoading(true);

        // Immediate mock load for demo stores to guarantee super-fast simulation setup with zero latency
        if (storeId === 'tech-demo' || storeId === 'cafe-demo') {
          let storeData: Store | null = null;
          let productsList: Product[] = [];

          if (storeId === 'tech-demo') {
            storeData = {
              id: 'tech-demo',
              name: 'ألفا للتقنية والهواتف الذكية',
              description: 'معرض تقني لبيع الهواتف الذكية، الحواسيب المحمولة، وإكسسوارات الجوال المتميزة بأسعار منافسة وجودة فريدة.',
              botName: 'لبيب التقني',
              botPersonality: 'خبير تقني يساعد العميل على موازنة الخصائص التقنية، يقارن بين الهواتف ويقترح سماعات مكملة. يطلب الجوال والاسم والمدينة لإرسال الفواتير للمراجعة.',
              whatsappNumber: '966500000000',
              whatsappLink: 'https://wa.me/966500000000',
              workingHours: 'يومياً من 4:00 عصراً إلى 11:30 مساءً',
              location: 'الرياض، حي الصحافة، شارع العليا العام',
              ownerUid: 'system-demo-owner',
              createdAt: null
            };
            productsList = [
              { id: 't1', name: 'هابتك سماعة MaxBass Pro', price: 340, description: 'سماعة عازلة ومقاومة للعرق تعمل ببطارية خارقة تصل إلى 45 ساعة صوت محيطي مجسم.', inStock: true, offers: 'تخفيض 10% اليوم فقط!', createdAt: null },
              { id: 't2', name: 'هاتف ذكي Smart 14 Ultra', price: 3200, description: 'أحدث هواتف الجيل بذاكرة عشوائية 16 جيجا وشاشة فائقة الدقة بضمان مجاني عامين.', inStock: true, offers: 'توصيل مجاني لداخل مدن المملكة 🚚', createdAt: null },
              { id: 't3', name: 'ساعة لياقة ذكية AlphaBand', price: 180, description: 'ساعة رياضية خفيفة الوزن تقيس النوم والنبضات والسعرات والتوتر وشاشة لمس جذابة.', inStock: false, offers: 'متوفرة للحجز عبر الشات!', createdAt: null }
            ];
          } else if (storeId === 'cafe-demo') {
            storeData = {
              id: 'cafe-demo',
              name: 'مقهى مزاج العربية الهادئ',
              description: 'مقهى يعتني بنكهات القهوة المختصة، المشروبات الباردة والساخنة، والحلويات الشرقية والغربية المجهزة يومياً بكل حب.',
              botName: 'ياسمين',
              botPersonality: 'مضيفة رقيقة ومرحبة جداً تعشق البن المطحون الطازج. تدعوا العميل لتذوق حلويات الشوكولا والقهوة المقطرة، وتأخذ الاسم ورقم الجوال لتجهيز الطلب قبل وصول العميل للمقهى ليتسلمه ساخناً.',
              whatsappNumber: '201011111111',
              whatsappLink: 'https://wa.me/201011111111',
              workingHours: 'من السبت إلى الخميس: 7:00 صباحاً - 12:00 منتصف الليل',
              location: 'القاهرة، مصر الجديدة، بجانب حديقة الميريلاند',
              ownerUid: 'system-demo-owner',
              createdAt: null
            };
            productsList = [
              { id: 'c1', name: 'كورتادو بالزعفران المختص', price: 18, description: 'إسبريسو غني ممزوج ببراعة مع حليب مكثف دافئ وخيوط الزعفران الإيراني الفاخر.', inStock: true, offers: 'اشترِ كوباً واحصل على الثاني بنصف السعر!', createdAt: null },
              { id: 'c2', name: 'كعكة اللافندر بالعسل الطبيعي', price: 28, description: 'كعكة إسفنجية خفيفة مغمورة بمزيج اللافندر الطبيعي والعسل الجبلي الصافي.', inStock: true, offers: 'طازجة ومصنوعة اليوم 🍰', createdAt: null },
              { id: 'c3', name: 'كولد برو من بن إثيوبي مقطر', price: 22, description: 'مشروب قهوة مركزة باردة مخمرة ببطء لمدة 18 ساعة لنكهة فاكهية خالية من المرارة.', inStock: true, offers: 'مثالية لأجواء الصيف المنعشة! ❄️', createdAt: null }
            ];
          }

          if (storeData) {
            setStore(storeData);
            setProducts(productsList);
            const bName = storeData.botName || 'مسؤول خدمة المبيعات';
            setMessages([
              {
                id: 'welcome',
                sender: 'bot',
                text: `مرحباً بك في "${storeData.name}"! يسعدني جداً تواصلك معنا اليوم. 🌸
معك "${bName}" من فريق خدمة العملاء والمبيعات. تفضل بالاستفسار عن أي من منتجاتنا أو تفاصيل العروض المتاحة، وسأقوم بمساعدتك بكل سرور وتأكيد تسجيل طلبك فوراً.

ما هو المنتج أو الطلب الذي يمكنني مساعدتك به اليوم؟`,
                timestamp: new Date()
              }
            ]);
            setLoading(false);
            return;
          }
        }

        // Load Store Document
        const storeRef = doc(db, 'stores', storeId);
        const storeSnap = await getDoc(storeRef);
        
        if (!storeSnap.exists()) {
          console.error("Store not found");
          setLoading(false);
          return;
        }

        const storeData = { id: storeSnap.id, ...storeSnap.data() } as Store;
        setStore(storeData);

        // Load Products Subcollection
        const productsPath = `stores/${storeId}/products`;
        const productsSnap = await getDocs(collection(db, productsPath));
        const productsList = productsSnap.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        })) as Product[];
        
        setProducts(productsList);

        // Welcome Greeting message from the representative
        const botName = storeData.botName || 'مسؤول خدمة المبيعات';
        setMessages([
          {
            id: 'welcome',
            sender: 'bot',
            text: `مرحباً بك في "${storeData.name}"! يسعدني جداً تواصلك معنا اليوم. 🌸
معك "${botName}" من فريق خدمة العملاء والمبيعات. تفضل بالاستفسار عن أي من منتجاتنا أو تفاصيل العروض المتاحة، وسأقوم بمساعدتك بكل سرور وتأكيد تسجيل طلبك فوراً.

ما هو المنتج أو الطلب الذي يمكنني مساعدتك به اليوم؟`,
            timestamp: new Date()
          }
        ]);

      } catch (error) {
        console.warn("Error loading store from Firestore, checking offline fallback...", error);
        
        let storeData: Store | null = null;
        let productsList: Product[] = [];

        if (storeId === 'tech-demo') {
          storeData = {
            id: 'tech-demo',
            name: 'ألفا للتقنية والهواتف الذكية',
            description: 'معرض تقني لبيع الهواتف الذكية، الحواسيب المحمولة، وإكسسوارات الجوال المتميزة بأسعار منافسة وجودة فريدة.',
            botName: 'لبيب التقني',
            botPersonality: 'خبير تقني يساعد العميل على موازنة الخصائص التقنية، يقارن بين الهواتف ويقترح سماعات مكملة. يطلب الجوال والاسم والمدينة لإرسال الفواتير للمراجعة.',
            whatsappNumber: '966500000000',
            whatsappLink: 'https://wa.me/966500000000',
            workingHours: 'يومياً من 4:00 عصراً إلى 11:30 مساءً',
            location: 'الرياض، حي الصحافة، شارع العليا العام',
            ownerUid: 'system-demo-owner',
            createdAt: null
          };
          productsList = [
            { id: 't1', name: 'هابتك سماعة MaxBass Pro', price: 340, description: 'سماعة عازلة ومقاومة للعرق تعمل ببطارية خارقة تصل إلى 45 ساعة صوت محيطي مجسم.', inStock: true, offers: 'تخفيض 10% اليوم فقط!', createdAt: null },
            { id: 't2', name: 'هاتف ذكي Smart 14 Ultra', price: 3200, description: 'أحدث هواتف الجيل بذاكرة عشوائية 16 جيجا وشاشة فائقة الدقة بضمان مجاني عامين.', inStock: true, offers: 'توصيل مجاني لداخل مدن المملكة 🚚', createdAt: null },
            { id: 't3', name: 'ساعة لياقة ذكية AlphaBand', price: 180, description: 'ساعة رياضية خفيفة الوزن تقيس النوم والنبضات والسعرات والتوتر وشاشة لمس جذابة.', inStock: false, offers: 'متوفرة للحجز عبر الشات!', createdAt: null }
          ];
        } else if (storeId === 'cafe-demo') {
          storeData = {
            id: 'cafe-demo',
            name: 'مقهى مزاج العربية الهادئ',
            description: 'مقهى يعتني بنكهات القهوة المختصة، المشروبات الباردة والساخنة، والحلويات الشرقية والغربية المجهزة يومياً بكل حب.',
            botName: 'ياسمين',
            botPersonality: 'مضيفة رقيقة ومرحبة جداً تعشق البن المطحون الطازج. تدعوا العميل لتذوق حلويات الشوكولا والقهوة المقطرة، وتأخذ الاسم ورقم الجوال لتجهيز الطلب قبل وصول العميل للمقهى ليتسلمه ساخناً.',
            whatsappNumber: '201011111111',
            whatsappLink: 'https://wa.me/201011111111',
            workingHours: 'من السبت إلى الخميس: 7:00 صباحاً - 12:00 منتصف الليل',
            location: 'القاهرة، مصر الجديدة، بجانب حديقة الميريلاند',
            ownerUid: 'system-demo-owner',
            createdAt: null
          };
          productsList = [
            { id: 'c1', name: 'كورتادو بالزعفران المختص', price: 18, description: 'إسبريسو غني ممزوج ببراعة مع حليب مكثف دافئ وخيوط الزعفران الإيراني الفاخر.', inStock: true, offers: 'اشترِ كوباً واحصل على الثاني بنصف السعر!', createdAt: null },
            { id: 'c2', name: 'كعكة اللافندر بالعسل الطبيعي', price: 28, description: 'كعكة إسفنجية خفيفة مغمورة بمزيج اللافندر الطبيعي والعسل الجبلي الصافي.', inStock: true, offers: 'طازجة ومصنوعة اليوم 🍰', createdAt: null },
            { id: 'c3', name: 'كولد برو من بن إثيوبي مقطر', price: 22, description: 'مشروب قهوة مركزة باردة مخمرة ببطء لمدة 18 ساعة لنكهة فاكهية خالية من المرارة.', inStock: true, offers: 'مثالية لأجواء الصيف المنعشة! ❄️', createdAt: null }
          ];
        }

        if (storeData) {
          setStore(storeData);
          setProducts(productsList);
          
          const botName = storeData.botName || 'مسؤول خدمة المبيعات';
          setMessages([
            {
              id: 'welcome',
              sender: 'bot',
              text: `مرحباً بك في "${storeData.name}"! يسعدني جداً تواصلك معنا اليوم. 🌸
معك "${botName}" من فريق خدمة العملاء والمبيعات. تفضل بالاستفسار عن أي من منتجاتنا أو تفاصيل العروض المتاحة، وسأقوم بمساعدتك بكل سرور وتأكيد تسجيل طلبك فوراً.

ما هو المنتج أو الطلب الذي يمكنني مساعدتك به اليوم؟`,
              timestamp: new Date()
            }
          ]);
        } else {
          console.error("Failed to fetch store data and no offline fallback available", error);
        }
      } finally {
        setLoading(false);
      }
    }

    loadStoreData();
  }, [storeId]);

  // Scroll to bottom whenever messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const handleSendMessage = async (text: string) => {
    if (!text.trim() || !store) return;

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      sender: 'user',
      text: text,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputText('');
    setIsTyping(true);

    try {
      // Collect messages history for the prompt context
      const chatHistory = [...messages, userMessage].map(m => ({
        sender: m.sender,
        text: m.text
      }));

      // Call our API endpoint to invoke Google Gemini AI
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: chatHistory,
          storeInfo: store,
          products: products
        })
      });

      if (!response.ok) {
        throw new Error('فشل في جلب رد الذكاء الاصطناعي');
      }

      const data = await response.json();
      let botReply: string = data.reply;

      // Check if the reply contains the ORDER_CONFIRMED tag
      const orderTagRegex = /\[ORDER_CONFIRMED:\s*customerName="([^"]*)"\s*customerPhone="([^"]*)"\s*customerCity="([^"]*)"\s*productId="([^"]*)"\s*productName="([^"]*)"\s*price="([^"]*)"\]/;
      const match = botReply.match(orderTagRegex);

      if (match) {
        // Clean out the [ORDER_CONFIRMED: ...] tag from the chat response
        botReply = botReply.replace(orderTagRegex, '').trim();

        const [_, customerName, customerPhone, customerCity, prId, prName, prPrice] = match;

        // Perform real Firestore insert of order
        const ordersPath = `stores/${storeId}/orders`;
        const orderData = {
          customerName,
          customerPhone,
          customerCity,
          productId: prId || 'generic',
          productName: prName || 'منتج مستفسر عنه',
          price: parseFloat(prPrice) || 0,
          status: 'pending',
          createdAt: serverTimestamp()
        };

        try {
          const docRef = await addDoc(collection(db, ordersPath), orderData);
          setPlacedOrder({
            id: docRef.id,
            ...orderData
          });
        } catch (e) {
          handleFirestoreError(e, OperationType.CREATE, ordersPath);
        }
      }

      setMessages(prev => [...prev, {
        id: Date.now().toString() + '-bot',
        sender: 'bot',
        text: botReply,
        timestamp: new Date()
      }]);

    } catch (err: any) {
      console.error(err);
      setMessages(prev => [...prev, {
        id: Date.now().toString() + '-err',
        sender: 'bot',
        text: 'عذراً يا صديقي، واجهت مشكلة مؤقتة في الاتصال بنظام الذكاء الاصطناعي. هل يمكنك تكرار رسالتك قريباً؟ 🌐',
        timestamp: new Date()
      }]);
    } finally {
      setIsTyping(false);
    }
  };

  const selectProductToInquire = (product: Product) => {
    handleSendMessage(`أريد تفاصيل منتج "${product.name}" وأرغب في شرائه.`);
    setShowProductsTab(false);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[80vh] text-slate-600">
        <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
        <p className="mt-4 font-sans text-sm animate-pulse">جاري جلب إعدادات المتجر ومنتجات البوت التلقائي...</p>
      </div>
    );
  }

  if (!store) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[80vh] text-slate-600 p-6 text-center max-w-md mx-auto">
        <X className="w-16 h-16 text-rose-500 bg-rose-50 p-3 rounded-full mb-4" />
        <h2 className="text-xl font-bold font-sans text-slate-800">خطأ: المتجر غير موجود</h2>
        <p className="mt-2 text-sm text-slate-500">الرابط أو رمز الـ QR الذي تستخدمه لا يطابق أي متجر نشط في النظام حالياً.</p>
        <button 
          onClick={onBackToLanding}
          className="mt-6 px-6 py-2 bg-slate-800 text-white rounded-xl text-sm font-sans hover:bg-slate-700 transition"
        >
          العودة للرئيسة
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[90vh] max-w-2xl mx-auto bg-slate-50 border border-slate-200 rounded-2xl overflow-hidden shadow-2xl relative">
      {/* HEADER */}
      <header className="bg-gradient-to-r from-indigo-700 via-indigo-800 to-slate-950 text-white px-4 py-3 flex items-center justify-between shadow-md border-b border-indigo-500/10 relative z-30 font-sans" style={{ direction: 'rtl' }}>
        {/* Right side: Action Icons (Home, Info) */}
        <div className="flex items-center gap-2 justify-start w-1/4">
          {onBackToLanding && (
            <button 
              onClick={onBackToLanding}
              className="p-2 bg-white/10 text-indigo-150 rounded-xl hover:text-white hover:bg-white/20 transition-all cursor-pointer flex items-center justify-center shadow-xs"
              title="الرئيسية"
            >
              <Home className="w-4.5 h-4.5" />
            </button>
          )}

          <button 
            onClick={() => setShowStoreInfo(!showStoreInfo)}
            className={`p-2 rounded-xl transition-all flex items-center justify-center cursor-pointer shadow-xs ${
              showStoreInfo 
                ? 'bg-amber-400 text-slate-950 scale-105' 
                : 'bg-white/10 text-indigo-150 hover:text-white hover:bg-white/20'
            }`}
            title="تفاصيل وجدول المتجر"
          >
            <Info className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Center: Beautifully styled Store Name */}
        <div className="flex flex-col items-center justify-center text-center flex-1 px-2">
          <h1 className="font-ruqaa font-bold text-2xl tracking-normal text-white flex items-center gap-1.5 justify-center leading-[1.6] py-1">
            <span className="text-amber-300 drop-shadow-md">{store.name}</span>
          </h1>
          <div className="mt-1 flex items-center gap-1.5 justify-center">
            <span className="inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0"></span>
            <span className="text-[10px] text-indigo-200 tracking-wide font-medium font-sans">نشط لخدمتك</span>
          </div>
        </div>

        {/* Left side: Products Symbol with dynamic count badge */}
        <div className="flex items-center justify-end w-1/4">
          <button 
            onClick={() => setShowProductsTab(!showProductsTab)}
            className={`relative p-2.5 rounded-xl transition-all flex items-center justify-center cursor-pointer shadow-md border ${
              showProductsTab
                ? 'bg-amber-400 text-slate-950 border-amber-300 scale-105'
                : 'bg-indigo-600 hover:bg-indigo-500 text-white border-indigo-500/20 hover:scale-[1.02]'
            }`}
            title={`عرض المنتجات (${products.length})`}
          >
            <ShoppingBag className="w-4.5 h-4.5" />
            {products.length > 0 && (
              <span className="absolute -top-1.5 -right-1.5 bg-rose-500 text-white font-sans text-[9px] font-bold px-1.5 py-0.5 rounded-full min-w-[17px] text-center shadow-md animate-bounce">
                {products.length}
              </span>
            )}
          </button>
        </div>



        {/* FLOATING STORE INFO DETAILS (IMPROVED TOP HEADER DROPDOWN) */}
        <AnimatePresence>
          {showStoreInfo && (
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.95 }}
              className="absolute top-16 left-4 right-4 bg-white/95 backdrop-blur-md rounded-2xl p-4 shadow-2xl z-50 border border-indigo-100 space-y-3 font-sans text-right text-slate-800"
              style={{ direction: 'rtl' }}
            >
              <div className="flex items-center justify-between border-b border-indigo-50 pb-2 mb-1">
                <h4 className="font-ruqaa font-bold text-xl text-indigo-900 leading-relaxed py-1 tracking-normal">تفاصيل المتجر ورقم التواصل</h4>
                <button
                  onClick={() => setShowStoreInfo(false)}
                  className="text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-slate-100 transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              
              {store.workingHours && (
                <div className="flex items-center gap-3 text-xs text-right">
                  <div className="w-8 h-8 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600 shrink-0">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-400 font-medium">أوقات العمل اليومية</span>
                    <span className="font-semibold text-slate-700">{store.workingHours}</span>
                  </div>
                </div>
              )}

              {store.location && (
                <div className="flex items-center gap-3 text-xs text-right">
                  <div className="w-8 h-8 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600 shrink-0">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-400 font-medium font-sans">موقع المعرض</span>
                    <span className="font-semibold text-slate-700">{store.location}</span>
                  </div>
                </div>
              )}

              {store.whatsappNumber && (
                <a 
                  href={store.whatsappLink || `https://wa.me/${store.whatsappNumber}`} 
                  target="_blank" 
                  rel="noreferrer"
                  className="flex items-center gap-3 text-xs text-indigo-700 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100/85 p-2 rounded-xl transition font-medium text-right"
                >
                  <div className="w-8 h-8 rounded-xl bg-emerald-500 flex items-center justify-center text-white shrink-0">
                    <Phone className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="block text-[10px] text-emerald-600 font-medium font-sans">تواصل سريع ومباشر</span>
                    <span className="font-bold underline font-sans">واتساب: {store.whatsappNumber}</span>
                  </div>
                </a>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* MESSAGES SCREEN */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 font-sans relative bg-slate-50/50">
        <div className="pt-4 space-y-4">
          {messages.map((msg) => {
            const isUser = msg.sender === 'user';
            return (
              <motion.div
                key={msg.id}
                initial={!isUser ? { opacity: 0, scale: 0.95, y: 8, x: -4 } : { opacity: 0, y: 10 }}
                animate={!isUser 
                  ? { 
                      opacity: 1, 
                      scale: [0.95, 1.02, 1], 
                      y: 0, 
                      x: 0,
                      rotate: [0, -0.5, 0.5, 0] // Playful subtle vibration micro-animation on entrance
                    } 
                  : { opacity: 1, y: 0 }
                }
                transition={{ 
                  type: 'spring', 
                  stiffness: 300, 
                  damping: 18,
                  duration: 0.4
                }}
                className={`flex items-start gap-2.5 max-w-[88%] ${isUser ? 'mr-auto flex-row-reverse' : 'ml-auto flex-row'}`}
              >
                {/* Micro Avatar Container */}
                {!isUser ? (
                  store.botAvatar ? (
                    <div className="w-8 h-8 rounded-full border border-white shrink-0 relative shadow-md">
                      <img
                        src={store.botAvatar}
                        alt={store.botName || 'Bot'}
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-full object-cover"
                      />
                      <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 border-2 border-slate-50 rounded-full" title="نشط الآن"></span>
                    </div>
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-indigo-600 to-indigo-800 text-white flex flex-col items-center justify-center font-bold text-xs shadow-md border border-white shrink-0 relative">
                      <span className="text-[11px]">{store.botName ? store.botName.charAt(0) : '👤'}</span>
                      <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 border-2 border-slate-50 rounded-full" title="نشط الآن"></span>
                    </div>
                  )
                ) : (
                  <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-slate-400 to-slate-500 text-white flex items-center justify-center font-semibold text-xs shadow-xs border border-white shrink-0">
                    أنت
                  </div>
                )}

                {/* Message Content & Human Role Labels */}
                <div className="flex flex-col min-w-0">
                  {!isUser ? (
                    <span className="text-[10px] text-indigo-700 font-bold mb-1 mr-1 block text-right">
                      {store.botName || 'ممثل المبيعات'}
                    </span>
                  ) : (
                    <span className="text-[10px] text-slate-400 font-semibold mb-1 ml-1 block text-left">
                      العميل
                    </span>
                  )}

                  <div
                    className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-xs ${
                      isUser
                        ? 'bg-indigo-600 text-white rounded-br-none'
                        : 'bg-white text-slate-800 border border-slate-200/80 rounded-bl-none'
                    }`}
                    style={{ direction: 'rtl', whiteSpace: 'pre-line' }}
                  >
                    {msg.text}
                    <div className="text-[9px] mt-1 text-left opacity-60">
                      {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}

          {isTyping && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex items-start gap-2.5 mr-auto max-w-[85%] flex-row"
            >
              {/* Typing Representative Avatar */}
              {store.botAvatar ? (
                <div className="w-8 h-8 rounded-full border border-white shrink-0 relative shadow-md animate-pulse">
                  <img
                    src={store.botAvatar}
                    alt={store.botName || 'Bot'}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full object-cover"
                  />
                </div>
              ) : (
                <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-indigo-600 to-indigo-800 text-white flex items-center justify-center font-bold text-xs shadow-md border border-white shrink-0 relative animate-pulse">
                  <span>{store.botName ? store.botName.charAt(0) : '👤'}</span>
                </div>
              )}
              
              <div className="flex flex-col">
                <span className="text-[10px] text-indigo-700 font-bold mb-1 mr-1 block text-right">
                  {store.botName || 'ممثل المبيعات'}
                </span>
                
                <div className="bg-white text-slate-500 border border-slate-200/80 rounded-2xl rounded-bl-none px-4 py-3 shadow-xs font-sans">
                  <div className="flex items-center space-x-1.5 space-x-reverse" style={{ direction: 'rtl' }}>
                    <span className="text-xs text-slate-400 font-sans ml-1 text-right">جاري صياغة الرد وتأكيد الحجز لك...</span>
                    <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                    <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                    <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* PRODUCTS SLIDE OVER */}
      <AnimatePresence>
        {showProductsTab && (
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 20 }}
            className="absolute inset-x-0 bottom-0 top-1/4 bg-white border-t border-slate-200 shadow-2xl rounded-t-3xl flex flex-col z-20"
          >
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between shrink-0">
              <h3 className="font-ruqaa font-bold text-xl text-slate-850 flex items-center gap-1.5 leading-relaxed py-1 tracking-normal">
                <ShoppingBag className="w-5 h-5 text-indigo-600" />
                كتالوج المنتجات المعروضة ({products.length})
              </h3>
              <button 
                onClick={() => setShowProductsTab(false)}
                className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-full transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {products.length === 0 ? (
                <div className="text-center py-12 text-slate-400 text-sm">
                  لا توجد منتجات مسجلة في هذا المتجر حالياً.
                </div>
              ) : (
                products.map((product) => (
                  <div 
                    key={product.id} 
                    className="p-3 border border-slate-100 rounded-xl hover:border-indigo-250 bg-slate-50/50 hover:bg-indigo-50/10 transition flex items-start gap-3"
                  >
                    {product.imageUrl && (
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        referrerPolicy="no-referrer"
                        className="w-16 h-16 rounded-xl object-cover shrink-0 border border-slate-100 shadow-sm"
                      />
                    )}
                    <div className="flex-1 min-w-0" style={{ direction: 'rtl' }}>
                      <div className="flex items-baseline justify-between gap-2">
                        <h4 className="font-bold text-slate-800 truncate text-sm">{product.name}</h4>
                        <span className="font-mono text-xs text-indigo-700 font-bold shrink-0">{product.price} {getCurrencySymbol(store?.currency)}</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1 line-clamp-2">{product.description || 'لا يوجد وصف تفصيلي.'}</p>
                      
                      {product.offers && (
                        <div className="mt-1.5 inline-block bg-rose-50 text-rose-600 text-[10px] font-semibold px-2 py-0.5 rounded-md">
                          🔥 عرض: {product.offers}
                        </div>
                      )}

                      <div className="mt-2.5 flex items-center justify-between">
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                          product.inStock 
                            ? 'bg-indigo-100 text-indigo-700' 
                            : 'bg-slate-200 text-slate-600'
                        }`}>
                          {product.inStock ? 'متوفر بالمخزون' : 'غير متوفر حالياً'}
                        </span>

                        <button
                          onClick={() => selectProductToInquire(product)}
                          disabled={!product.inStock}
                          className="px-3 py-1 bg-indigo-600 hover:bg-indigo-500 text-white disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg text-xs leading-none transition cursor-pointer"
                        >
                          استفسار وشراء
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* SUGGESTED ACTIONS QUICK TRIGGERS */}
      {messages.length === 1 && products.length > 0 && (
        <div className="px-4 py-2 bg-slate-100 flex gap-2 overflow-x-auto" style={{ direction: 'rtl' }}>
          <span className="text-slate-400 text-xs shrink-0 self-center">استفسار سريع:</span>
          {products.slice(0, 3).map((prod) => (
            <button
              key={prod.id}
              onClick={() => handleSendMessage(`أخبرني عن مواصفات وسعر منتج "${prod.name}" وهل متوفر عروض عليه؟`)}
              className="px-3 py-1 bg-white hover:bg-indigo-50 border border-slate-200 rounded-full text-xs text-slate-700 hover:text-indigo-700 transition shrink-0 shadow-2xs whitespace-nowrap cursor-pointer"
            >
              {prod.name} 🛍️
            </button>
          ))}
        </div>
      )}

      {/* CHAT INPUT FORM */}
      <form 
        onSubmit={(e) => {
          e.preventDefault();
          handleSendMessage(inputText);
        }}
        className="bg-white border-t border-slate-200 p-3 flex gap-2 items-center"
      >
        <button
          type="submit"
          disabled={!inputText.trim()}
          className="w-10 h-10 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-200 disabled:text-slate-400 text-white rounded-xl flex items-center justify-center transition shrink-0 cursor-pointer shadow-sm"
        >
          <Send className="w-5 h-5 -rotate-135" />
        </button>

        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder={`اكتب رسالتك لـ ${store.botName || 'مساعد المبيعات'} هنا...`}
          className="flex-1 bg-slate-100 border-none outline-none font-sans text-sm rounded-xl px-4 py-2.5 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 transition"
          style={{ direction: 'rtl' }}
        />
      </form>

      {/* SUCCESS ORDER PLACED MODAL */}
      <AnimatePresence>
        {placedOrder && (
          <div className="absolute inset-0 bg-slate-900/45 flex items-center justify-center z-30 p-4">
            <motion.div 
               initial={{ scale: 0.9, opacity: 0 }}
               animate={{ scale: 1, opacity: 1 }}
               exit={{ scale: 0.9, opacity: 0 }}
               className="bg-white rounded-2xl shadow-2xl p-6 text-center max-w-sm w-full font-sans border border-indigo-100"
               style={{ direction: 'rtl' }}
            >
              <CheckCircle className="w-16 h-16 text-indigo-500 mx-auto bg-indigo-50 p-2 rounded-full mb-4 animate-bounce" />
              <h3 className="font-ruqaa text-2xl font-bold text-slate-800">تم تسجيل طلبك بنجاح! 🎉</h3>
              <p className="text-xs text-slate-500 mt-2">لقد قام المساعد وتسجيل البيانات والمنتج لتأكيد الحجز ومراجعة صاحب المتجر.</p>
              
              <div className="bg-slate-50 rounded-xl p-3 text-right text-xs text-slate-700 space-y-1.5 my-4 border border-slate-100">
                <div><strong>الاسم:</strong> {placedOrder.customerName}</div>
                <div><strong>الجوال:</strong> {placedOrder.customerPhone}</div>
                <div><strong>المدينة:</strong> {placedOrder.customerCity}</div>
                <div><strong>المنتج:</strong> {placedOrder.productName}</div>
                <div><strong>السعر المقدر:</strong> {placedOrder.price} {getCurrencySymbol(store?.currency)}</div>
                <div className="text-[10px] text-slate-400 mt-1">معرّف المرجع: #{placedOrder.id.slice(-6).toUpperCase()}</div>
              </div>

              <div className="flex gap-2">
                <a 
                  href={store.whatsappLink || `https://wa.me/${store.whatsappNumber}?text=مرحباً، قمت للتو بطلب شراء منتج (${placedOrder.productName}) عبر البوت الذكي وهاتفي هو ${placedOrder.customerPhone}.`}
                  target="_blank" 
                  rel="noreferrer"
                  className="flex-1 py-2 px-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1 transition"
                >
                  <MessageSquare className="w-4 h-4" />
                  متابعة واتساب
                </a>
                <button 
                  onClick={() => setPlacedOrder(null)}
                  className="py-2 px-4 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl text-xs font-semibold transition cursor-pointer"
                >
                  إغلاق
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
