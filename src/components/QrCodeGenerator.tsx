import { useState, useEffect } from 'react';
import { Copy, Check, Download, ExternalLink, Edit2, Globe, Lock, HelpCircle, MessageSquare } from 'lucide-react';

interface QrCodeGeneratorProps {
  storeId: string;
}

export default function QrCodeGenerator({ storeId }: QrCodeGeneratorProps) {
  const [copied, setCopied] = useState(false);
  const [serverAppUrl, setServerAppUrl] = useState<string>('');
  const [isEditing, setIsEditing] = useState(false);
  const [selectedPreset, setSelectedPreset] = useState<'pre' | 'dev' | 'custom'>('pre');
  const [customOrigin, setCustomOrigin] = useState<string>('');
  const [finalOrigin, setFinalOrigin] = useState<string>('');

  const PRE_URL = 'https://ais-pre-vicakbt7jrjvrh7d6hckik-422429055646.asia-northeast1.run.app';
  const DEV_URL = 'https://ais-dev-vicakbt7jrjvrh7d6hckik-422429055646.asia-northeast1.run.app';

  // Initialize and load any custom settings
  useEffect(() => {
    // 1. Fetch server config
    fetch('/api/config')
      .then(res => res.json())
      .then(data => {
        if (data && data.appUrl) {
          const cleanUrl = data.appUrl.endsWith('/') ? data.appUrl.slice(0, -1) : data.appUrl;
          setServerAppUrl(cleanUrl);
        }
      })
      .catch(err => console.warn('Could not fetch server config:', err));

    // 2. Load presets from localStorage if available
    const savedPreset = localStorage.getItem('qr_preset_type') as 'pre' | 'dev' | 'custom' | null;
    const savedCustom = localStorage.getItem('qr_custom_origin');

    if (savedPreset) {
      setSelectedPreset(savedPreset);
    }
    if (savedCustom) {
      setCustomOrigin(savedCustom);
    }
  }, []);

  // Recalculate the final origin based on active state/preset
  useEffect(() => {
    let resolved = PRE_URL;

    if (selectedPreset === 'dev') {
      resolved = DEV_URL;
    } else if (selectedPreset === 'custom') {
      resolved = customOrigin || PRE_URL;
    } else {
      // For 'pre'
      resolved = PRE_URL;
    }

    // Sanitize trailing slash
    if (resolved.endsWith('/')) {
      resolved = resolved.slice(0, -1);
    }

    setFinalOrigin(resolved);
  }, [selectedPreset, customOrigin]);

  const storeUrl = `${finalOrigin}/?store=${storeId}`;
  
  // Point to the direct workspace address, avoiding outer ad-clicking/redirect services
  const activeUrl = storeUrl;
  
  // Detect dev preview (restricted workspace URLs) versus public Shared URLs (ais-pre)
  const isDevPreview = finalOrigin.includes('-dev-') || finalOrigin.includes('localhost') || finalOrigin.includes('127.0.0.1');

  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(activeUrl)}`;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(activeUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const saveCustomSettings = (preset: 'pre' | 'dev' | 'custom', customVal: string) => {
    setSelectedPreset(preset);
    localStorage.setItem('qr_preset_type', preset);
    if (preset === 'custom') {
      localStorage.setItem('qr_custom_origin', customVal);
    }
    setIsEditing(false);
  };

  const handleLaunchChatOnCurrentScreen = () => {
    window.location.href = `/?store=${storeId}`;
  };

  return (
    <div className="flex flex-col items-center p-5 bg-slate-50 rounded-2xl border border-slate-200 shadow-xs max-w-sm mx-auto text-right" style={{ direction: 'rtl' }}>
      
      {/* ⚡️ CORE DIRECT-PLAY BUTTON */}
      <button
        onClick={handleLaunchChatOnCurrentScreen}
        className="w-full flex flex-col items-center justify-center gap-1 p-3.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl hover:shadow-lg transition-all duration-200 cursor-pointer text-center group relative overflow-hidden mb-2"
      >
        <div className="flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-white animate-bounce shrink-0" />
          <span className="font-bold text-xs tracking-wide font-sans">تخطي الجوال وافتح الشات بوت هنا فوراً</span>
        </div>
        <span className="text-[10px] text-emerald-100 font-sans font-medium">سيعمل البوت والمنتجات فوراً بنسبة 100% أمامك</span>
      </button>

      <div className="w-full border-b border-dashed border-slate-200 my-2 text-center relative h-1.5 mb-3.5">
        <span className="bg-slate-50 px-2.5 text-[9.5px] text-slate-400 font-sans relative top-[-6px]">طرق فحص بديلة للهواتف</span>
      </div>

      {/* QR Display Frame */}
      <div className="p-3 bg-white rounded-2xl shadow-sm border border-slate-100 mb-4 relative">
        <img 
          src={qrCodeUrl} 
          alt={`Store QR Code #${storeId}`} 
          className="w-44 h-44 bg-white opacity-100"
          referrerPolicy="no-referrer"
        />
      </div>

      <h3 className="font-sans font-bold text-slate-800 text-xs flex items-center gap-1.5 justify-center">
        <span>رمز استجابة المتجر (QR Code)</span>
      </h3>
      <p className="mt-1 text-[11px] text-slate-500 text-center leading-relaxed font-sans pb-2 border-b border-dashed border-slate-200 w-full mb-3">
        امسح الباركود بكاميرا الجوال لتجربة الشات بوت على هاتف محمول موازٍ.
      </p>

      {/* Actual Web Link being written in QR */}
      <div className="w-full bg-slate-100 rounded-xl p-2.5 mb-4 border border-slate-200 text-right flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <button 
            onClick={() => setIsEditing(!isEditing)}
            className="text-xs text-emerald-600 hover:text-emerald-700 font-sans font-semibold flex items-center gap-1 cursor-pointer"
          >
            <Edit2 className="w-3 h-3" />
            <span>تخصيص الرابط وجعله مخصصاً</span>
          </button>
          <span className="text-[10px] text-slate-400 font-sans font-medium">الرابط المرمّز بالباركود:</span>
        </div>
        
        <div className="font-mono text-[10px] text-slate-700 bg-white p-2 rounded border border-slate-150 truncate block text-left whitespace-nowrap overflow-x-auto" style={{ direction: 'ltr' }}>
          {activeUrl}
        </div>
      </div>

      {/* Dynamic Editing Panel */}
      {isEditing && (
        <div className="w-full bg-white border border-slate-200 rounded-xl p-3.5 mb-4 shadow-sm text-right space-y-3">
          <h4 className="font-sans font-semibold text-xs text-slate-800 border-b border-slate-100 pb-1.5">
            تخصيص رابط الباركود لتخطي قيود الحساب للمطور:
          </h4>

          {/* Preset Buttons */}
          <div className="space-y-2">
            {/* PRESET 1: PRE-RELEASE PUBLIC PORTAL */}
            <button
              onClick={() => saveCustomSettings('pre', '')}
              className={`w-full p-2.5 rounded-lg border text-right transition flex items-center gap-2 cursor-pointer ${
                selectedPreset === 'pre' 
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900' 
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Globe className="w-4 h-4 text-emerald-600 shrink-0" />
              <div className="flex-1">
                <p className="text-xs font-semibold font-sans">رابط المشاركة العام (موصى به للجوال)</p>
                <p className="text-[9.5px] text-slate-500 font-sans mt-0.5 leading-tight">يعمل مع أي جوال فوراً بدون قيود تسجيل الدخول (يتطلب النقر على Share أولاً).</p>
              </div>
            </button>

            {/* PRESET 2: DEV ACCESS */}
            <button
              onClick={() => saveCustomSettings('dev', '')}
              className={`w-full p-2.5 rounded-lg border text-right transition flex items-center gap-2 cursor-pointer ${
                selectedPreset === 'dev' 
                  ? 'bg-amber-50 border-amber-300 text-amber-900' 
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Lock className="w-4 h-4 text-amber-600 shrink-0" />
              <div className="flex-1">
                <p className="text-xs font-semibold font-sans flex items-center gap-1.5">
                  رابط التطوير الخاص (Dev Module)
                </p>
                <p className="text-[9.5px] text-slate-500 font-sans mt-0.5 leading-tight">للـ local / sandbox. سيتطلب تسجيل الدخول بحساب الجيميل الخاص بك على جوالك.</p>
              </div>
            </button>

            {/* PRESET 3: CUSTOM IP/PORT/DOMAIN */}
            <div className={`p-2.5 rounded-lg border ${selectedPreset === 'custom' ? 'bg-indigo-50 border-indigo-200' : 'bg-slate-50 border-slate-150'}`}>
              <button
                onClick={() => setSelectedPreset('custom')}
                className="w-full text-right transition flex items-center gap-2 font-sans text-xs font-semibold text-slate-800 cursor-pointer mb-2"
              >
                <Edit2 className="w-3.5 h-3.5 text-indigo-600" />
                <span>رابط يدوي مخصص (Custom Domain / Tunnel)</span>
              </button>

              {selectedPreset === 'custom' && (
                <div className="flex gap-2">
                  <button
                    onClick={() => saveCustomSettings('custom', customOrigin)}
                    className="px-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[11px] font-sans font-medium"
                  >
                    حفظ
                  </button>
                  <input
                    type="text"
                    placeholder="https://mycustomurl.com"
                    value={customOrigin}
                    onChange={(e) => setCustomOrigin(e.target.value)}
                    className="flex-1 bg-white border border-slate-350 rounded-lg p-1 text-xs font-mono text-left focus:outline-indigo-500"
                    style={{ direction: 'ltr' }}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Explanation alert regarding 404 / 403 Google Sandboxing behavior */}
      <div className="w-full p-3.5 bg-sky-50 border border-sky-100 rounded-xl text-slate-700 space-y-2 mb-4">
        <p className="text-[11px] text-sky-900 leading-relaxed font-sans font-bold flex items-center gap-1.5">
          <HelpCircle className="w-3.5 h-3.5 text-sky-700" />
          <span>توضيح هام لأخـطاء الباركود بالهاتف (404 أو 403):</span>
        </p>
        <p className="text-[10px] text-slate-600 leading-relaxed font-sans mt-1">
          <strong>إذا ظهر لك خطأ (Page not found / 404):</strong> هذا يعني أن خادم Google السحابي المجاني للرابط العام لم يتم تنشيطه بعد. لتفعيله فوراً، انقر فوق زر <strong>Share / مشاركة</strong> في أعلى يمين واجهة AI Studio لتنشيط الرابط بالكامل.
        </p>
        <p className="text-[10px] text-slate-600 leading-relaxed font-sans">
          <strong>إذا ظهر لك خطأ (No access / 403):</strong> هذا لأنك مسحت رابط التطوير الخاص (Dev)، وهو مغلق وسري مخصص للتعديل والمشاهدة فقط، ولا يمكن للهواتف فتحه بصورة مباشرة إلا بعد تسجيل دخول المطور.
        </p>
      </div>

      {/* Action Buttons */}
      <div className="flex w-full gap-2 justify-center">
        <button
          onClick={handleCopyLink}
          className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-white border border-slate-200 text-slate-700 hover:text-slate-900 rounded-xl text-xs hover:bg-slate-100 transition font-sans font-medium cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'تم النسخ!' : 'نسخ الرابط'}</span>
        </button>

        <a
          href={qrCodeUrl}
          target="_blank"
          rel="noreferrer"
          className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-sans font-medium hover:shadow-xs transition cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>تنزيل الرمز</span>
        </a>
      </div>

      <div className="mt-3 w-full text-center">
        <a 
          href={activeUrl} 
          target="_blank" 
          rel="noreferrer" 
          className="text-[10px] text-emerald-600 hover:underline inline-flex items-center gap-1 font-mono"
        >
          {activeUrl.length > 35 ? activeUrl.slice(0, 35) + '...' : activeUrl}
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>

    </div>
  );
}
