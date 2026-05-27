import { useState, useEffect } from 'react';
import { db } from './firebase';
import { doc, getDoc, setDoc, collection, serverTimestamp } from 'firebase/firestore';
import CustomerChatView from './components/CustomerChatView';
import OwnerDashboard from './components/OwnerDashboard';
import QrCodeGenerator from './components/QrCodeGenerator';
import { Sparkles, QrCode, ShoppingBag, Settings, Layers, MessageSquare, BookOpen, Clock, HelpCircle, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const [currentStoreId, setCurrentStoreId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'demos' | 'dashboard'>('demos');
  const [seeding, setSeeding] = useState(false);
  const [qrModalStoreId, setQrModalStoreId] = useState<string | null>(null);

  // Read ?store=... query param from URL on startup
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const store = params.get('store');
    if (store) {
      setCurrentStoreId(store);
    }
  }, []);

  // Soft Seeding function to populate demo stores if they don't exist
  useEffect(() => {
    async function seedDemos() {
      try {
        setSeeding(true);
        const techDemoRef = doc(db, 'stores', 'tech-demo');
        const techSnap = await getDoc(techDemoRef);

        // If tech-demo doesn't exist, we seed both demo stores
        if (!techSnap.exists()) {
          console.log("Seeding demo stores to Firestore...");
          
          // 1. Tech Demo Store
          await setDoc(techDemoRef, {
            name: 'ألفا للتقنية والهواتف الذكية',
            description: 'معرض تقني لبيع الهواتف الذكية، الحواسيب المحمولة، وإكسسوارات الجوال المتميزة بأسعار منافسة وجودة فريدة.',
            botName: 'لبيب التقني',
            botPersonality: 'خبير تقني يساعد العميل على موازنة الخصائص التقنية، يقارن بين الهواتف ويقترح سماعات مكملة. يطلب الجوال والاسم والمدينة لإرسال الفواتير للمراجعة.',
            whatsappNumber: '966500000000',
            whatsappLink: 'https://wa.me/966500000000',
            workingHours: 'يومياً من 4:00 عصراً إلى 11:30 مساءً',
            location: 'الرياض، حي الصحافة، شارع العليا العام',
            ownerUid: 'system-demo-owner',
            createdAt: serverTimestamp()
          });

          // Tech Products
          const techProducts = [
            { id: 't1', name: 'هابتك سماعة MaxBass Pro', price: 340, description: 'سماعة عازلة ومقاومة للعرق تعمل ببطارية خارقة تصل إلى 45 ساعة صوت محيطي مجسم.', inStock: true, offers: 'تخفيض 10% اليوم فقط!' },
            { id: 't2', name: 'هاتف ذكي Smart 14 Ultra', price: 3200, description: 'أحدث هواتف الجيل بذاكرة عشوائية 16 جيجا وشاشة فائقة الدقة بضمان مجاني عامين.', inStock: true, offers: 'توصيل مجاني لداخل مدن المملكة 🚚' },
            { id: 't3', name: 'ساعة لياقة ذكية AlphaBand', price: 180, description: 'ساعة رياضية خفيفة الوزن تقيس النوم والنبضات والسعرات والتوتر وشاشة لمس جذابة.', inStock: false, offers: 'متوفرة للحجز عبر الشات!' }
          ];

          for (const prod of techProducts) {
            await setDoc(doc(db, 'stores', 'tech-demo', 'products', prod.id), {
              name: prod.name,
              price: prod.price,
              description: prod.description,
              inStock: prod.inStock,
              offers: prod.offers,
              createdAt: serverTimestamp()
            });
          }

          // 2. Cafe Demo Store
          const cafeDemoRef = doc(db, 'stores', 'cafe-demo');
          await setDoc(cafeDemoRef, {
            name: 'مقهى مزاج العربية الهادئ',
            description: 'مقهى يعتني بنكهات القهوة المختصة، المشروبات الباردة والساخنة، والحلويات الشرقية والغربية المجهزة يومياً بكل حب.',
            botName: 'ياسمين',
            botPersonality: 'مضيفة رقيقة ومرحبة جداً تعشق البن المطحون الطازج. تدعوا العميل لتذوق حلويات الشوكولا والقهوة المقطرة، وتأخذ الاسم ورقم الجوال لتجهيز الطلب قبل وصول العميل للمقهى ليتسلمه ساخناً.',
            whatsappNumber: '201011111111',
            whatsappLink: 'https://wa.me/201011111111',
            workingHours: 'من السبت إلى الخميس: 7:00 صباحاً - 12:00 منتصف الليل',
            location: 'القاهرة، مصر الجديدة، بجانب حديقة الميريلاند',
            ownerUid: 'system-demo-owner',
            createdAt: serverTimestamp()
          });

          // Cafe Products
          const cafeProducts = [
            { id: 'c1', name: 'كورتادو بالزعفران المختص', price: 18, description: 'إسبريسو غني ممزوج ببراعة مع حليب مكثف دافئ وخيوط الزعفران الإيراني الفاخر.', inStock: true, offers: 'اشترِ كوباً واحصل على الثاني بنصف السعر!' },
            { id: 'c2', name: 'كعكة اللافندر بالعسل الطبيعي', price: 28, description: 'كعكة إسفنجية خفيفة مغمورة بمزيج اللافندر الطبيعي والعسل الجبلي الصافي.', inStock: true, offers: 'طازجة ومصنوعة اليوم 🍰' },
            { id: 'c3', name: 'كولد برو من بن إثيوبي مقطر', price: 22, description: 'مشروب قهوة مركزة باردة مخمرة ببطء لمدة 18 ساعة لنكهة فاكهية خالية من المرارة.', inStock: true, offers: 'مثالية لأجواء الصيف المنعشة! ❄️' }
          ];

          for (const prod of cafeProducts) {
            await setDoc(doc(db, 'stores', 'cafe-demo', 'products', prod.id), {
              name: prod.name,
              price: prod.price,
              description: prod.description,
              inStock: prod.inStock,
              offers: prod.offers,
              createdAt: serverTimestamp()
            });
          }

          console.log("Demo stores seeded successfully!");
        }
      } catch (error) {
        console.warn("Soft Seeding bypassed (using local demo fallback data if connection is slow/offline): ", error);
      } finally {
        setSeeding(false);
      }
    }

    seedDemos();
  }, []);

  // Update query params without fully reloading the page for a smooth transition
  const handleSelectStore = (storeId: string) => {
    const url = new URL(window.location.href);
    if (storeId) {
      url.searchParams.set('store', storeId);
    } else {
      url.searchParams.delete('store');
    }
    window.history.pushState({}, '', url);
    setCurrentStoreId(storeId);
  };

  // If a store has been accessed via QR scan or switcher, render the Chatbot directly
  if (currentStoreId) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-3 animate-fade-in">
        <div className="w-full max-w-2xl">
          <CustomerChatView 
            storeId={currentStoreId} 
            onBackToLanding={() => handleSelectStore('')} 
          />
        </div>
      </div>
    );
  }

  // PLATFORM HOME LANDING PAGE
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between" style={{ direction: 'rtl' }}>
      {/* TOP HEADER PLATFORM NAVIGATION */}
      <nav className="bg-slate-900 border-b border-slate-800 text-white sticky top-0 z-50 px-4 py-3 shadow-md">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-indigo-600 rounded-xl flex items-center justify-center text-white font-bold text-lg shadow-sm">
              <QrCode className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <span className="font-ruqaa font-bold text-xl tracking-wide text-white block">متاجر QR الذكية</span>
            </div>
          </div>

          <div className="flex items-center bg-slate-800/80 rounded-lg p-1 text-xs font-semibold gap-1 shrink-0">
            <button
              onClick={() => setActiveTab('demos')}
              className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 transition cursor-pointer ${
                activeTab === 'demos' ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>محاكاة وفحص QR</span>
            </button>

            <button
              onClick={() => setActiveTab('dashboard')}
              className={`p-2 rounded-md flex items-center justify-center transition cursor-pointer ${
                activeTab === 'dashboard' ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
              title="دخول التاجر (اللوحة)"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>
      </nav>

      {/* CORE BODY HERO GRID */}
      <main className="max-w-5xl w-full mx-auto p-4 py-8 flex-1">
        {/* PLATFORM SLOGAN BANNER */}
        <div className="text-center mb-10 max-w-3xl mx-auto space-y-4">
          <span className="bg-emerald-50 text-emerald-700 px-3.5 py-1.5 rounded-full font-bold text-xs inline-flex items-center gap-1.5 shadow-sm border border-emerald-100/60">
            <Sparkles className="w-3.5 h-3.5 text-emerald-500 animate-pulse" />
            بدون أي خبرة برمجية للتاجر
          </span>
          <h2 className="text-3xl sm:text-4xl font-ruqaa font-bold text-slate-800 leading-[1.8] tracking-normal py-2 px-1">
            تفاعل ذكي، مبيعات فورية، وتلقٍّ تلقائي لطلبات زبائنك عبر الـ QR ومساعدك الذكي المبرمج
          </h2>
          
          <div className="max-w-2xl mx-auto space-y-3 font-sans mt-3">
            <p className="text-base sm:text-lg text-slate-700 leading-relaxed font-bold">
              نظام غني وعالي التخصيص لتجهيز شات بوت مبيعات مخصص لكل متجر بشكل مستقل تماماً.
            </p>
            <div className="text-xs sm:text-sm text-slate-500 leading-relaxed max-w-lg mx-auto bg-slate-50 border border-slate-200/50 rounded-2xl p-3.5 shadow-sm flex items-start gap-2 text-right">
              <span className="flex h-2 w-2 rounded-full bg-emerald-500 mt-1.5 shrink-0 animate-ping"></span>
              <span>
                عند مسح العميل لرمز الاستجابة السريعة (<strong className="text-slate-700">QR</strong>)، يستجلب النظام بيانات المتجر والأسعار والكتالوج فورياً، ليتولى الرد ومتابعة المبيعات التلقائية وتوثيق الطلب بالكامل.
              </span>
            </div>
          </div>
        </div>

        {/* TAB TARGET: LIVE TEST STORES GRAPHICS */}
        {activeTab === 'demos' && (
          <div className="space-y-6">
            <div className="bg-gradient-to-r from-emerald-600/5 to-teal-500/5 border border-slate-200/80 rounded-2xl p-6 text-center space-y-4">
              <h3 className="font-ruqaa font-bold text-slate-800 text-xl flex items-center justify-center gap-1.5">
                <Layers className="w-4.5 h-4.5 text-emerald-600" />
                محاكيات المتاجر الجاهزة للاختبار (Demo Sandbox)
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                اختر متجراً من النماذج المسبقة المُهيأة في قاعدة البيانات لتجربة كيف تتولد المحادثات الفورية وتجيب على الأسئلة وتوثّق بيانات البيع تلقائياً:
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-2xl mx-auto mt-4">
                {/* Demo Store #1 CARD */}
                <div 
                  onClick={() => handleSelectStore('tech-demo')}
                  className="p-5 bg-white border border-slate-200 rounded-2xl hover:border-emerald-500 hover:shadow-lg transition text-right cursor-pointer flex flex-col justify-between group"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="p-2 bg-slate-100 rounded-xl text-emerald-600 text-sm font-bold">📱 تقنيات</span>
                      <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                        <button 
                          onClick={() => setQrModalStoreId('tech-demo')}
                          className="flex items-center gap-1 px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-600 border border-indigo-100 text-indigo-700 hover:text-white rounded-xl text-xs font-bold transition duration-200 active:scale-95 cursor-pointer shadow-sm hover:shadow-md font-sans"
                          title="مسح سريع للـ QR"
                        >
                          <QrCode className="w-3.5 h-3.5 animate-pulse" />
                          <span>مسح QR</span>
                        </button>
                        <span className="text-[10px] bg-emerald-100 text-emerald-700 font-bold px-2.5 py-1 rounded-full">نشط</span>
                      </div>
                    </div>
                    <h4 className="font-bold text-slate-800 text-sm mt-1">ألفا للتقنية والهواتف الذكية</h4>
                    <p className="text-xs text-slate-500 line-clamp-2">متجر متخصص في التكنولوجيا، الحواسب، الهواتف الذكية والإكسسوارات الفاخرة.</p>
                  </div>

                  <div className="pt-4 border-t border-slate-100 mt-4 flex justify-between items-center">
                    <span className="text-[11px] text-slate-400 font-medium">مساعد البوت: لبيب</span>
                    <span className="text-xs text-emerald-600 font-bold group-hover:underline flex items-center gap-0.5">
                      فحص ومحاكاة الشات ←
                    </span>
                  </div>
                </div>

                {/* Demo Store #2 CARD */}
                <div 
                  onClick={() => handleSelectStore('cafe-demo')}
                  className="p-5 bg-white border border-slate-200 rounded-2xl hover:border-emerald-500 hover:shadow-lg transition text-right cursor-pointer flex flex-col justify-between group"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="p-2 bg-slate-100 rounded-xl text-rose-600 text-sm font-bold">☕️ مقهى</span>
                      <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                        <button 
                          onClick={() => setQrModalStoreId('cafe-demo')}
                          className="flex items-center gap-1 px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-600 border border-indigo-100 text-indigo-700 hover:text-white rounded-xl text-xs font-bold transition duration-200 active:scale-95 cursor-pointer shadow-sm hover:shadow-md font-sans"
                          title="مسح سريع للـ QR"
                        >
                          <QrCode className="w-3.5 h-3.5 animate-pulse" />
                          <span>مسح QR</span>
                        </button>
                        <span className="text-[10px] bg-emerald-100 text-emerald-700 font-bold px-2.5 py-1 rounded-full">نشط</span>
                      </div>
                    </div>
                    <h4 className="font-bold text-slate-800 text-sm mt-1">مقهى مزاج العربية الهادئ</h4>
                    <p className="text-xs text-slate-500 line-clamp-2">مقهى للقهوة المختصة المقطرة والحلويات الفاخرة المصنوعة يدوياً وبطريقة طازجة.</p>
                  </div>

                  <div className="pt-4 border-t border-slate-100 mt-4 flex justify-between items-center">
                    <span className="text-[11px] text-slate-400 font-medium">مساعد البوت: ياسمين</span>
                    <span className="text-xs text-emerald-600 font-bold group-hover:underline flex items-center gap-0.5">
                      فحص ومحاكاة الشات ←
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-slate-700">
              <div className="p-4 bg-white border border-slate-200/80 rounded-xl space-y-2">
                <span className="text-xl">🔍</span>
                <h4 className="font-bold text-slate-850 text-sm">1. امسح الرمز أو افتح الرابط</h4>
                <p className="text-xs text-slate-500 leading-relaxed">لكل محل رمز QR خاص به يوجه إلى رابطه الفريد. يستعلم المتصفح عن المعرّف فورياً من Firebase.</p>
              </div>

              <div className="p-4 bg-white border border-slate-200/80 rounded-xl space-y-2">
                <span className="text-xl">💬</span>
                <h4 className="font-bold text-slate-850 text-sm">2. حاور واحجز بذكاء</h4>
                <p className="text-xs text-slate-500 leading-relaxed">يتولى نموذج Gemini AI دور وكيل المبيعات اللبق، يشرح عروض المنتجات، ويفاوض الأسعار بكل مرونة.</p>
              </div>

              <div className="p-4 bg-white border border-slate-200/80 rounded-xl space-y-2">
                <span className="text-xl">📑</span>
                <h4 className="font-bold text-slate-850 text-sm">3. رصد فوري للطلبيات</h4>
                <p className="text-xs text-slate-500 leading-relaxed">فور تزويد العميل لاسمه وهاتفه ومكانه، يقرأ النظام الرمز السري ويقيد الفاتورة باللوحة فورياً.</p>
              </div>
            </div>
          </div>
        )}

        {/* TAB TARGET: MERCHANT DASHBOARD CONTROLLER */}
        {activeTab === 'dashboard' && (
          <div className="animate-fade-in">
            <OwnerDashboard />
          </div>
        )}


      </main>

      {/* interactive QR modal popup */}
      <AnimatePresence>
        {qrModalStoreId && (
          <div className="fixed inset-0 z-55 flex items-center justify-center p-4">
            {/* Backdrop with elegant blur */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setQrModalStoreId(null)}
              className="absolute inset-0 bg-slate-950/65 backdrop-blur-xs cursor-pointer"
            ></motion.div>

            {/* Modal Box */}
            <motion.div
              initial={{ scale: 0.95, y: 15, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.95, y: 15, opacity: 0 }}
              transition={{ type: "spring", duration: 0.35 }}
              className="bg-white rounded-3xl p-6 max-w-sm w-full border border-slate-100 shadow-2xl relative z-10 text-center space-y-4"
              style={{ direction: 'rtl' }}
            >
              {/* Close Button */}
              <button
                onClick={() => setQrModalStoreId(null)}
                className="absolute top-4 left-4 text-slate-400 hover:text-slate-600 transition cursor-pointer p-1.5 rounded-full hover:bg-slate-100 z-20"
                title="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="text-center pt-2">
                <h4 className="font-ruqaa font-bold text-2xl text-slate-800 leading-tight">
                  {qrModalStoreId === 'tech-demo' 
                    ? 'الرمز السريع لمتجر ألفا' 
                    : 'الرمز السريع لمقهى مزاج'}
                </h4>
                <p className="text-[11px] text-slate-400 font-sans mt-1">
                  امسح الرمز بكاميرا الجوال، أو انسخ الرابط للبدء فوراً!
                </p>
              </div>

              {/* QR Code Generator */}
              <div className="pt-1.5 grayscale-0">
                <QrCodeGenerator storeId={qrModalStoreId} />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
