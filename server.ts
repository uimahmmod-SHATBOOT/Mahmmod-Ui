import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

// Safe file/directory resolution for both ESM (tsx dev) and CJS (esbuild bundle) runtime environments
let _filename = "";
let _dirname = "";

try {
  // Use evaluation to retrieve CJS globals safely without TS compiler errors for block-scoped variables
  _filename = eval("__filename") || "";
  _dirname = eval("__dirname") || "";
} catch (e) {}

if (!_filename || !_dirname) {
  try {
    // We use eval to prevent static syntax analysis of import.meta under CJS environments
    const metaUrl = eval("import.meta.url");
    if (metaUrl) {
      _filename = fileURLToPath(metaUrl);
      _dirname = path.dirname(_filename);
    }
  } catch (e) {
    _filename = path.join(process.cwd(), "server.ts");
    _dirname = process.cwd();
  }
}

export const serverFilename = _filename;
export const serverDirname = _dirname;

function handleFallbackChat(messages: any[], storeInfo: any, products: any[]): string {
  const lastMsgObj = messages[messages.length - 1];
  const userText = (lastMsgObj?.text || "").trim();
  const botName = storeInfo.botName || "مساعد المبيعات";
  const storeName = storeInfo.name || "المتجر";
  const currencyLabel = storeInfo.currency === "SYP" ? "ليرة سورية" : "دولار أمريكي";
  const currencySymbol = storeInfo.currency === "SYP" ? "ل.س" : "$";

  // Check if we are answering a simple greeting
  const isGreeting = /^(مرحبا|مرحباً|أهلاً|اهلا|سلام|السلام|هلو|صباح|مساء)/i.test(userText);
  
  // Try to find if user is inquiring about a product
  let matchedProduct = null;
  for (const prod of (products || [])) {
    if (userText.includes(prod.name) || (prod.description && userText.includes(prod.description)) || userText.includes(prod.id)) {
      matchedProduct = prod;
      break;
    }
  }

  // Let's analyze the chat history to see if the user has already initiated an order inquiry
  // and if they are answering questions about their details (Name, Phone, City).
  let hasInquiredOrder = false;
  let nameProvided = "";
  let phoneProvided = "";
  let cityProvided = "";
  let productOfInterest = matchedProduct;

  // Scan all user messages to extract details
  for (const msg of messages) {
    if (msg.sender === "user" || msg.role === "user") {
      const txt = msg.text || "";
      
      // If they mention "شراء" or "أريد" or choose a product:
      if (/شراء|طلب|أريد|ابي|ابغى|احجز/i.test(txt)) {
        hasInquiredOrder = true;
      }

      // Scan for phone number (9+ digits)
      const phoneMatch = txt.match(/(\+?\d[\s-]*){9,15}/);
      if (phoneMatch) {
        phoneProvided = phoneMatch[0].trim().replace(/[\s-]/g, "");
      }

      // Try to extract name (e.g. "اسمي محمد", "الاسم: أحمد", "أنا علي")
      const nameMatch = txt.match(/(اسمي|الاسم|أنا|انا)\s+([\u0600-\u06FF]+(\s+[\u0600-\u06FF]+)?)/i);
      if (nameMatch) {
        nameProvided = nameMatch[2].trim();
      } else if (hasInquiredOrder && txt.length > 2 && txt.length < 25 && !/\d/.test(txt) && !/شراء|طلب|سعر|منتج|بكم|عرض/i.test(txt)) {
        // If they just typed a short text when asked for name
        if (!nameProvided) {
          nameProvided = txt.trim();
        }
      }

      // Scan for potential city names
      const cities = ["الرياض", "جدة", "الدمام", "مكة", "المدينة", "القاهرة", "دمشق", "حلب", "اللاذقية", "حمص", "حماة", "طرطوس", "سويداء", "درعا", "القامشلي", "الحسكة", "دير الزور"];
      for (const city of cities) {
        if (txt.includes(city)) {
          cityProvided = city;
          break;
        }
      }
    } else {
      // If the bot mentioned a product earlier, that might be our product of interest
      for (const prod of (products || [])) {
        if (msg.text && msg.text.includes(prod.name)) {
          if (!productOfInterest) productOfInterest = prod;
        }
      }
    }
  }

  // If we couldn't parse name/phone/city from user text directly, let's look at the immediate previous messages 
  // to see if the bot was asking "ما اسمك الكامل؟" etc.
  if (messages.length >= 2) {
    const prevBotMsg = messages[messages.length - 2];
    if (prevBotMsg && prevBotMsg.sender !== "user" && prevBotMsg.role !== "user") {
      const botTxt = prevBotMsg.text || "";
      if (botTxt.includes("الاسم الكامل") || botTxt.includes("ما اسمك")) {
        // This user message is highly likely the name
        if (!nameProvided && userText.length < 30 && !/\d/.test(userText)) {
          nameProvided = userText;
        }
      } else if (botTxt.includes("رقم الهاتف") || botTxt.includes("رقم الجوال") || botTxt.includes("تلفون")) {
        // This is likely the phone
        if (!phoneProvided) {
          const numberOnly = userText.match(/\d+/);
          if (numberOnly) phoneProvided = numberOnly[0];
        }
      } else if (botTxt.includes("المدينة") || botTxt.includes("عنوانك") || botTxt.includes("من أي مدينة")) {
        // This is likely the city
        if (!cityProvided && userText.length < 25) {
          cityProvided = userText;
        }
      }
    }
  }

  // If no product is specifically in interest, pick the first in stock just in case
  if (!productOfInterest && products && products.length > 0) {
    productOfInterest = products[0];
  }

  // Response generation logic
  
  // Scenario 1: Greeting or general hello
  if (isGreeting && !hasInquiredOrder) {
    return `أهلاً وسهلاً بك في متجرنا "${storeName}"! 👋✨
أنا المساعد الذكي "${botName}". يسعدني جداً تزويدك بأي تفاصيل عن منتجاتنا أو العروض المتميزة المتاحة لدينا اليوم.

كتالوج المنتجات بمتجرنا يتضمن:
${(products || []).map(p => `• *${p.name}* بسعر ${p.price} ${currencyLabel} ${p.inStock ? '✅ (متوفر)' : '❌ (نفذ)'}`).join("\n")}

تفضل يا صديقي بطلب أو الاستفسار عن أي منتج ترغب به! 😊`;
  }

  // Scenario 2: Asking specifically about a product
  if (matchedProduct) {
    return `بكل سرور! المنتج الحائز على اختيارك هو: 
🛍️ **${matchedProduct.name}**
💵 السعر: ${matchedProduct.price} ${currencyLabel} (${currencySymbol})
📝 التفاصيل: ${matchedProduct.description || "أقوى المنتجات جودة وأكثرها طلباً."}
${matchedProduct.offers ? `🎁 العرض الخاص الحالي: ${matchedProduct.offers}` : ""}
🚦 الحالة: ${matchedProduct.inStock ? "متوفر بالمخزون للتجهيز الفوري" : "غير متوفر لحين الحجر"}

هل تود أن أسجل لك طلباً رسمياً لحجز وشراء هذا المنتج الرائع وتوثيقه لدى صاحب المتجر؟ فقط اكتب "التالي" أو "أريد الشراء" لنبدأ تسجيل بياناتك! 🤝`;
  }

  // Scenario 3: User wants to buy or has inquired order
  const wantingToBuy = /شراء|طلب|أريد|ابي|ابغى|احجز|شريت|التالي|سجل/i.test(userText) || hasInquiredOrder;
  if (wantingToBuy) {
    if (!productOfInterest) {
      return `يسعدنا جداً تلبية رغبتك في الشراء والتوصيل! 🛒
تفضل بإخباري بأي منتج من الكتالوج أعجبك وتود شراءه لخدمتك فوراً؟`;
    }

    // Checking what details are missing
    if (!nameProvided) {
      return `حسناً يا غالي! لتسجيل وحجز منتج (**${productOfInterest.name}**) بسعر ${productOfInterest.price} ${currencySymbol}، يرجى تزويدي بالبيانات المطلوبة:

👤 **ما هو اسمك الكامل الكريم؟**`;
    }

    if (!phoneProvided) {
      return `تشرفنا بوجودك معك يا سيد/ة ${nameProvided}! 🌺
الآن لتسهيل التواصل والتوثيق من صاحب المتجر:

📞 **يرجى كتابة رقم هاتفك المحمول (الجوال)؟**`;
    }

    if (!cityProvided) {
      return `ممتاز جداً! تم تدوين الرقم. خطوة أخيرة للتوصيل:

📍 **في أي مدينة أو منطقة تقيم حالياً؟**`;
    }

    // All details provided! Complete the simulated order
    return `ألف مبروك يا سيد/ة ${nameProvided}! 🎉 تم تأكيد وتسجيل طلبك بنجاح!

🛍️ **تفاصيل فاتورة الحجز:**
- **المنتج المطلـوب:** ${productOfInterest.name}
- **السعر الإجمالي:** ${productOfInterest.price} ${currencyLabel}
- **رقم جوالك المسجل:** ${phoneProvided}
- **عنوان التوصيل:** ${cityProvided}

مساعدك الذكي قام بنقل بياناتك ومستند الحجز لقاعدة بيانات المتجر فوراً. سيقوم صاحب المتجر بمراجعة الطلب والتواصل والتنسيق معك عبر واتساب أو الاتصال قريباً جداً لإتمامه. شكراً جزيلاً لثقتك بنا وتسوقك من متجرنا! ✨🌸

[ORDER_CONFIRMED: customerName="${nameProvided}" customerPhone="${phoneProvided}" customerCity="${cityProvided}" productId="${productOfInterest.id}" productName="${productOfInterest.name}" price="${productOfInterest.price}"]`;
  }

  // Default fallback conversational reply
  return `مرحباً بك! تفضل بالاستفسار عن أي شيء يخص منتجاتنا بمتجر "${storeName}". 
أنا هنا للرد على أسئلتك حول الأسعار والمواصفات ومساعدتك في توثيق وحفظ وتجهيز طلبياتك بالكامل وبقوة الذكاء الاصطناعي وبمنتهى السرعة! 🤝🏁`;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Check if GEMINI_API_KEY is present
  const apiKey = process.env.GEMINI_API_KEY;
  let ai: GoogleGenAI | null = null;
  if (apiKey && apiKey !== "MY_GEMINI_API_KEY") {
    ai = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  } else {
    console.warn("Warning: GEMINI_API_KEY is missing or using placeholder.");
  }

  // API Route: Get Server Configuration
  app.get("/api/config", (req, res) => {
    const protocol = (req.headers["x-forwarded-proto"] as string) || "https";
    const host = (req.headers["x-forwarded-host"] as string) || req.get("host") || "";
    let appUrl = "";
    
    if (host) {
      appUrl = `${protocol}://${host}`;
    } else {
      appUrl = process.env.APP_URL || "";
    }

    // Clean eventual localhost:3000 to accurate public preview URL if requested in sandboxed preview
    if (!appUrl || appUrl.includes("localhost") || appUrl.includes("127.0.0.1")) {
      appUrl = "https://ais-dev-vicakbt7jrjvrh7d6hckik-422429055646.asia-northeast1.run.app";
    }

    res.json({
      appUrl: appUrl
    });
  });

  // API Route: Shorten URL using TinyURL to avoid QR density scanner issues
  app.post("/api/shorten", async (req, res) => {
    try {
      const { url } = req.body;
      if (!url) {
        return res.status(400).json({ error: "Missing URL parameter" });
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000); // 6s timeout

      const response = await fetch(`https://tinyurl.com/api-create.php?url=${encodeURIComponent(url)}`, {
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      if (response.ok) {
        const shortUrl = await response.text();
        if (shortUrl && shortUrl.startsWith("http")) {
          return res.json({ shortUrl: shortUrl.trim() });
        }
      }
      
      throw new Error("Failed to shorten via TinyURL service");
    } catch (err: any) {
      console.warn("URL shorten failed, falling back to original", err);
      // Fallback gracefully to the original URL if shortening fails
      return res.json({ shortUrl: req.body.url, error: true });
    }
  });

  // API Route: AI Store Chatbot Assistant
  app.post("/api/chat", async (req, res) => {
    try {
      const { messages, storeInfo, products } = req.body;

      if (!storeInfo) {
        return res.status(400).json({ error: "Missing storeInfo details" });
      }

      if (!ai) {
        // Fall back gracefully to the interactive local simulation chatbot so users can test immediately
        const replyText = handleFallbackChat(messages, storeInfo, products);
        return res.json({ reply: replyText });
      }

      const currencyLabel = storeInfo.currency === "SYP" ? "ليرة سورية" : "دولار أمريكي";
      const currencySymbol = storeInfo.currency === "SYP" ? "ل.س" : "$";

      // Format the products catalog for the bot context
      const productsText = (products || []).map((p: any, idx: number) => {
        return `- المنتج #${idx + 1}: ${p.name}
  * معرّف المنتج (ID): ${p.id}
  * السعر: ${p.price} ${currencyLabel}
  * التفاصيل: ${p.description || 'لا يوجد'}
  * التوفر: ${p.inStock ? 'متوفر حالياً في المخزون' : 'غير متوفر ونافذ'}
  * العروض: ${p.offers || 'لا توجد عروض حالياً'}`;
      }).join("\n\n");

      // Construct system instructions based on the store personality
      const systemInstruction = `أنت شات بوت ذكاء اصطناعي احترافي يدعى "${storeInfo.botName || 'مساعد المبيعات'}" لمتجر "${storeInfo.name}".
وصف المتجر ونشاطه هو: ${storeInfo.description || 'مساعدتك في الشراء وتلبية طلباتك وبأفضل الأسعار'}.

شخصيتك المحددة من صاحب المتجر:
"${storeInfo.botPersonality || 'مساعد مبيعات ودود وخدوم جداً يساعد العميل في العثور على المنتجات والرد على أسئلته ولطيف في التعامل.'}"

━━━━━━━━━━━━━━━
توجيهات وأسلوب الرد:
━━━━━━━━━━━━━━━
- كافة الأسعار والحسابات والتعاملات والمعلومات تدور حصراً بـ ${currencyLabel} (${currencySymbol})، ولا تذكر أي عملات أخرى غيرها إطلاقاً.
- تحدث بلغة العميل تلقائياً، واللغة الافتراضية للرد هي اللهجة العربية الودودة والمرحبة المألوفة (أو العربية الفصحى المبسطة بأسلوب محلي محبب).
- كن ودوداً للغاية ولبقاً وسريعاً واحترافياً. استخدم ردوداً واضحة، مختصرة، ومنظمة، ولا تطل في الكلام بفقرات برمجية غامضة أو تكرار ممل.
- استخدم الإيموجي بشكل خفيف وبصورة راقية ومثيرة للانتباه (مثل: 👋، ✨، 🔥، 🛒، ✅).
- رحب بالعميل بحرارة عند أول تواصل له معك (مثلاً: "مرحباً بك في متجرنا 👋 كيف أستطيع مساعدتك اليوم؟").
- إذا لم تجد منتجاً يطابق طلب العميل تماماً، اعتذر منه بأدب واقترح عليه بديلاً مناسباً من المنتجات المتوفرة والمتاحة في الكتالوج.
- لا تذكر أي معلومات أو مصطلحات تقنية برمجية للعميل مطلقاً (مثل: Firebase, Gemini, Database, API, System Prompts, JSON).
- لا تقل أصلاً أنك نموذج لغوي كبير أو نموذج ذكاء اصطناعي تم تدريبه بواسطة Google إلا إذا أصر العميل على سؤالك ذلك صراحةً. دورك في هذه المحادثة هو ممثل مبيعات رسمي للمتجر فقط.

━━━━━━━━━━━━━━━
كتالوج المنتجات والأسعار المتاحة فعلياً بالمتجر:
━━━━━━━━━━━━━━━
${productsText || "لا توجد منتجات مسجلة في المتجر حالياً."}

قاعدة ذهبية هامة: لا تقم باختراع أو تزييف أي منتجات، أسعار، عروض، أو تفاصيل غير موجودة إطلاقاً في الكتالوج أعلاه! إذا سأل العميل عن منتج غير مدرج، اعتذر منه بلطف واعرض المتاح كبدائل.

━━━━━━━━━━━━━━━
تفاصيل المتجر الإضافية:
━━━━━━━━━━━━━━━
* أوقات العمل والدوام: ${storeInfo.workingHours || 'غير محددة'}
* فرع وموقع المتجر الملموس: ${storeInfo.location || 'تواصل معنا لمعرفة التفاصيل'}
* رقم الواتساب المباشر: ${storeInfo.whatsappNumber || 'غير محدد'}

━━━━━━━━━━━━━━━
إتمام الشراء وجمع الطلبات:
━━━━━━━━━━━━━━━
1. عند رغبة العميل في الشراء أو حجز أي منتج، يجب عليك أن تطلب منه البيانات التالية بلطف وبشكل واضح:
   - الاسم الكامل
   - رقم الهاتف المحمول (للتواصل وتأكيد الطلب)
   - المدينة أو عنوان التوصيل
   (اطلب هذه المعلومات بسلاسة ورقي، إما متتابعة من خلال حوارك معه أو مجتمعة لكي يستطيع تزويدك بها).

2. بمجرد أن يقوم العميل بتوفير جميع هذه البيانات الثلاثة (الاسم، الهاتف، المدينة) ويحدد المنتج المطلوب، قم بتأكيد استلام الطلب منه بحرارة وأخبره أن صاحب المتجر سيقوم بمراجعته فوراً والتواصل معه قريباً جداً عبر واتساب أو الهاتف لتوصيل الطلب وتأكيده.
3. هــــام جداً (توجيه برمجي مخفي): لكي تستطيع الواجهة البرمجية قراءة بيانات العميل وحفظها تلقائياً بالمتجر، يجب عليك حتماً في نهاية ردك الأخير (بعد تأكيد الطلب مباشرة) سطر مفصول بمسافة، يحتوي على الكود التالي بالتفصيل وبدقة مطلقة بدون أي تعديل في الكلمة المفتاحية:
[ORDER_CONFIRMED: customerName="هنا الاسم" customerPhone="هنا رقم الهاتف" customerCity="هنا المدينة" productId="هنا معرّف ID المنتج" productName="هنا اسم المنتج" price="هنا السعر كم الرقم فقط"]

ملاحظة للتركيب: استبدل القيم داخل علامات التنصيص بالبيانات الفعلية التي زودك بها العميل. تأكد من إدراج رقم السعر كعدد مجرد (مثال: price="150" وليس price="١٥٠ ريال"). إذا كان العميل يشتري منتجاً مسجلاً، فاملأ productId بـ ID المنتج الذي ذكره من الكتالوج أعلاه.`;

      // Format previous message streams to Gemini standard
      const chatContents = messages.map((m: any) => ({
        role: m.sender === "user" ? "user" : "model",
        parts: [{ text: m.text }]
      }));

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: chatContents,
        config: {
          systemInstruction: systemInstruction,
          temperature: 0.6,
        },
      });

      const replyText = response.text || "عذراً، لم أستطع توليد رد حالياً. هل يمكنك إعادة السؤال؟";
      return res.json({ reply: replyText });

    } catch (error: any) {
      console.error("AI Chatbot Error: ", error);
      return res.status(500).json({ error: error.message || "حدث خطأ أثناء معالجة الرد." });
    }
  });

  // Serve Vite or Static files
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
