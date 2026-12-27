"use client";
import {createContext,useContext,type ReactNode} from "react";

const ur:Record<string,string>={
  "Add a vehicle first":"پہلے گاڑی شامل کریں",
  "No active packages are available.":"کوئی فعال پیکیج دستیاب نہیں۔",
  "Appointment times are shown in Pakistan time.":"تمام اوقات پاکستانی وقت کے مطابق ہیں۔",
  "No opening on this date. Choose another day.":"اس تاریخ پر وقت دستیاب نہیں۔ کوئی اور دن منتخب کریں۔",
  "Map disabled in local demo. Enter coordinates below.":"مقامی ڈیمو میں نقشہ بند ہے۔ نیچے مقام کے نقاط درج کریں۔",
  "All job cards":"تمام جاب کارڈز",
  "Assignment":"کام کی تقسیم",
  "Workload and availability":"کام اور دستیابی",
  "Edit job":"کام میں ترمیم",
  "Inspection":"معائنہ",
  "All vehicles":"تمام گاڑیاں",
  "Add a vehicle":"گاڑی شامل کریں",
  "Edit vehicle":"گاڑی میں ترمیم",
  "Change appointment":"وقت تبدیل کریں",
  "Create job card":"جاب کارڈ بنائیں",
  "All invoices":"تمام بل",
  "Add worker":"کارکن شامل کریں",
  "Edit worker":"کارکن کی معلومات بدلیں",
  "All products":"تمام مصنوعات",
  "Vehicle compatibility":"گاڑی کے لیے موزونیت",
  "Sign in to shop":"خریداری کے لیے سائن ان کریں",
  "Out of stock":"اسٹاک ختم ہے",
  "Manage categories":"اقسام کا انتظام",
  "Your cart is empty.":"آپ کی کارٹ خالی ہے۔",
  "Browse parts":"پرزے دیکھیں",
  "All orders":"تمام آرڈرز",
  "Add part":"پرزہ شامل کریں",
  "Edit part":"پرزے میں ترمیم",
  "Move stock":"اسٹاک منتقل کریں",
  "Create approved account":"منظور شدہ اکاؤنٹ بنائیں",
  "Manage account":"اکاؤنٹ کا انتظام",
  "Key changes unavailable in the demo.":"ڈیمو میں کلید تبدیل نہیں کی جا سکتی۔",
  "New expense":"نیا خرچ",
  "Edit expense":"خرچ میں ترمیم",
  "Services & packages":"سروسز اور پیکیج",
  "Profit & loss":"نفع اور نقصان",
  "Staff accounts require approval before sign-in.":"عملے کے اکاؤنٹ کے لیے پہلے منظوری ضروری ہے۔",
  "Garage profile":"گیراج کی پروفائل",
  "Set up your garage":"اپنا گیراج بنائیں",
  "Activate your garage profile first":"پہلے گیراج کی پروفائل فعال کریں",
  "Book manually":"خود بکنگ کریں",
  "Past conversations":"پچھلی گفتگو",
  "View my reviews":"میرے جائزے دیکھیں",
  "Write a review":"جائزہ لکھیں",
  "Sentiment results":"جذباتی تجزیے کے نتائج",
  "See services":"سروسز دیکھیں",
  "Repair cancelled":"مرمت منسوخ ہو گئی",
  "Waiting for parts before repair can continue.":"مرمت جاری رکھنے کے لیے پرزوں کا انتظار ہے۔",
  "No records to show.":"کوئی ریکارڈ دستیاب نہیں۔",
  "View all":"سب دیکھیں",
  "Today's attendance":"آج کی حاضری",
  "Operations":"کارروائیاں",
  "Deactivate service":"سروس غیر فعال کریں",
  "Remove package":"پیکیج ہٹائیں",
  "Update worker":"کارکن کی معلومات تبدیل کریں",
  "Remove worker":"کارکن ہٹائیں",
  "Archive product":"مصنوعہ محفوظ فہرست میں منتقل کریں",
  "Edit category":"قسم میں ترمیم",
  "Add category":"قسم شامل کریں",
  "Archive":"محفوظ فہرست میں منتقل کریں",
  "Post movement":"منتقلی درج کریں",
  "Filter insights":"نتائج چھانٹیں",
  "Save private key":"نجی کلید محفوظ کریں",
  "Remove stored key":"محفوظ شدہ کلید ہٹائیں",
  "Release this appointment?":"یہ بکنگ منسوخ کریں؟",
  "Submit the displayed address and coordinates?":"دکھایا گیا پتہ اور نقاط جمع کریں؟",
  "Append a permanent correction visible to the customer? The original record will remain unchanged.":"مستقل تصحیح شامل کریں؟ صارف اسے دیکھ سکے گا۔ اصل ریکارڈ برقرار رہے گا۔",
  "Workshop & parts":"ورکشاپ اور پرزے","Your car.":"آپ کی گاڑی۔","In your hands.":"آپ کے اختیار میں۔",
  "Book a service, follow your repair and find parts that fit your vehicle.":"سروس بک کریں، مرمت کی پیش رفت دیکھیں اور اپنی گاڑی کے لیے موزوں پرزے تلاش کریں۔",
  "Explore services":"سروسز دیکھیں","Ask DAB":"ڈی اے بی سے پوچھیں","Compare packages and service prices.":"پیکیج اور سروس کی قیمتوں کا موازنہ کریں۔",
  "Check service details and booking options.":"سروس کی تفصیل اور بکنگ کے اختیارات دیکھیں۔",
  "Vehicles, appointments and repair updates.":"گاڑیاں، بکنگ اور مرمت کی تازہ معلومات۔",
  "Workshop & support":"ورکشاپ اور رابطہ","Open Google Maps ↗":"گوگل میپس کھولیں ↗","Workshop emergency contact":"ورکشاپ کا ہنگامی رابطہ",
  "Workshop bookings right now":"ورکشاپ کی موجودہ بکنگ","Maintenance corrections":"سروس ریکارڈ کی تصحیح","Maintenance history":"سروس کی تاریخ",
  "Welcome back":"خوش آمدید","Recover access":"اکاؤنٹ بحال کریں","Enter your code":"اپنا کوڈ درج کریں",
  "Sign in":"سائن ان کریں","Sign out":"سائن آؤٹ کریں","Create account":"اکاؤنٹ بنائیں","Register":"رجسٹر کریں","Forgot password?":"پاس ورڈ بھول گئے؟",
  "Already have a code?":"کوڈ پہلے سے موجود ہے؟","Reset password":"پاس ورڈ تبدیل کریں","Request code":"کوڈ حاصل کریں",
  "Account type":"اکاؤنٹ کی قسم","Full name":"پورا نام",Email:"ای میل",Password:"پاس ورڈ",Phone:"فون",Otp:"تصدیقی کوڈ",
  "New password":"نیا پاس ورڈ","Confirm password":"پاس ورڈ دوبارہ درج کریں","Preferred language":"پسندیدہ زبان",
  Guest:"مہمان",Customer:"صارف",Mechanic:"مکینک",Administrator:"منتظم",Owner:"مالک","Store Manager":"اسٹور مینیجر","Store manager":"اسٹور مینیجر",
  Home:"ہوم",Services:"سروسز","Parts store":"پرزوں کی دکان",Profile:"پروفائل",Notifications:"اطلاعات","My garage":"میرا گیراج",
  "Book service":"سروس بک کریں","My bookings":"میری بکنگ",Cart:"کارٹ","My orders":"میرے آرڈرز",Vehicles:"گاڑیاں",Dashboard:"ڈیش بورڈ",
  "Job cards":"جاب کارڈز",Bookings:"بکنگ",Workforce:"عملہ",Inventory:"اسٹاک",Orders:"آرڈرز",Invoices:"بل",Reports:"رپورٹس",Settings:"ترتیبات",
  "Audit log":"آڈٹ ریکارڈ",Accounts:"اکاؤنٹس","My jobs":"میرے کام","Assigned bookings":"تفویض کردہ بکنگ",Attendance:"حاضری",
  Requisitions:"سامان کی درخواستیں",Reviews:"جائزے",Expenses:"اخراجات",Workshop:"ورکشاپ",Business:"کاروبار",Team:"ٹیم",Parts:"پرزے",
  Administration:"انتظامیہ",Reminders:"یاد دہانیاں",Assistant:"معاون",Pickups:"گاڑی کا پک اپ","Stock movements":"اسٹاک کی نقل و حرکت","Repair tracking":"مرمت کی پیش رفت",
  Save:"محفوظ کریں","Save profile":"پروفائل محفوظ کریں","Save address":"پتہ محفوظ کریں","Activate garage":"گیراج فعال کریں","Save vehicle":"گاڑی محفوظ کریں",
  "Save changes":"تبدیلیاں محفوظ کریں","Remove vehicle":"گاڑی ہٹائیں","Find times":"اوقات دیکھیں","Book appointment":"وقت بک کریں",
  "Cancel booking":"بکنگ منسوخ کریں","Confirm booking":"بکنگ کی تصدیق کریں",Reschedule:"وقت تبدیل کریں","Estimate fee":"فیس کا تخمینہ",
  "Request pickup":"پک اپ کی درخواست کریں","Update pickup":"پک اپ تبدیل کریں","Create job":"کام بنائیں","Assign job":"کام تفویض کریں",
  "Update job":"کام تبدیل کریں","Save inspection":"معائنہ محفوظ کریں","Upload photo":"تصویر اپ لوڈ کریں","Change status":"حالت تبدیل کریں",
  "Record workshop payment":"ورکشاپ کی ادائیگی درج کریں","Append correction":"تصحیح درج کریں","Request part":"پرزہ طلب کریں",
  "Cancel request":"درخواست منسوخ کریں","Submit decision":"فیصلہ درج کریں","Create part":"پرزہ شامل کریں","Update part":"پرزہ تبدیل کریں",
  "Save product":"مصنوعات محفوظ کریں","Set cart quantity":"کارٹ میں مقدار درج کریں","Update quantity":"مقدار تبدیل کریں",
  "Place order":"آرڈر دیں","Cancel order":"آرڈر منسوخ کریں",Remove:"ہٹائیں",Delete:"حذف کریں",Confirm:"تصدیق کریں",
  "Mark all read":"سب کو پڑھا ہوا قرار دیں","Mark read":"پڑھا ہوا قرار دیں",Send:"بھیجیں","Reserve appointment":"وقت محفوظ کریں",
  "Resume booking":"بکنگ جاری رکھیں","Post review":"جائزہ شائع کریں","Flag review":"جائزے کی نشان دہی کریں","Add reminder":"یاد دہانی شامل کریں",
  "Delete reminder":"یاد دہانی حذف کریں","Update setting":"ترتیب تبدیل کریں","Add expense":"خرچ درج کریں","Save expense":"خرچ محفوظ کریں",
  "Delete expense":"خرچ حذف کریں","Apply dates":"تاریخیں لاگو کریں","Review request":"درخواست دیکھیں","Save user":"صارف محفوظ کریں","Change role":"کردار بدلیں",
  Filters:"فلٹرز",Filter:"فلٹر",Search:"تلاش",Previous:"پچھلا",Next:"اگلا","Select…":"انتخاب کریں","No records found.":"کوئی ریکارڈ نہیں ملا۔",
  "Saved.":"محفوظ ہو گیا۔",optional:"اختیاری",Status:"حالت",Address:"پتہ",Latitude:"عرض بلد",Longitude:"طول بلد",Date:"تاریخ",
  Vehicle:"گاڑی",Make:"کمپنی",Model:"ماڈل",Year:"سال","Plate no":"نمبر پلیٹ",Mileage:"مائلیج",Price:"قیمت",Quantity:"مقدار",
  Amount:"رقم",Description:"تفصیل",Name:"نام",Category:"زمرہ",Rating:"درجہ بندی",Comment:"تبصرہ",Correction:"تصحیح",Author:"مصنف",
  "Payment method":"ادائیگی کا طریقہ","Shipping address":"ترسیل کا پتہ","Start date":"ابتدائی تاریخ","End date":"آخری تاریخ",
  "Closed job archive":"مکمل کام کا ریکارڈ","Check in":"حاضری لگائیں","Check out":"رخصت درج کریں"
};
Object.assign(ur,{
  "{reserved} of {total} active bays reserved":"{total} میں سے {reserved} بے بک ہیں","Pickup: PKR {rate} per km":"پک اپ: {rate} روپے فی کلومیٹر",
  Navigation:"مینو",Workspace:"ورک اسپیس","Search workspace":"تلاش کریں",Question:"سوال",Retry:"دوبارہ کوشش کریں",OTP:"تصدیقی کوڈ",
  "Your account":"آپ کا اکاؤنٹ","No active bays listed":"فی الحال کوئی بے درج نہیں",
  "9:00 AM to 7:00 PM (Pakistan time)":"صبح 9:00 سے شام 7:00 بجے تک (پاکستانی وقت)",
  "Please sign in to continue.":"جاری رکھنے کے لیے سائن ان کریں۔",
  "Ask about our packages, prices, parts and opening hours.":"ہمارے پیکیج، قیمتوں، پرزوں اور اوقاتِ کار کے بارے میں پوچھیں۔",
  "Ask about our packages, prices, parts and opening hours, or your booking and repair status.":"ہمارے پیکیج، قیمتوں، پرزوں اور اوقاتِ کار یا اپنی بکنگ اور مرمت کی صورتحال کے بارے میں پوچھیں۔",
  "For a fault with your car, please speak to a mechanic.":"گاڑی کی خرابی کے لیے براہِ کرم مکینک سے بات کریں۔",
  "Something went wrong on our side. Please try again in a moment.":"ہماری طرف سے کوئی مسئلہ پیش آیا۔ براہِ کرم تھوڑی دیر بعد دوبارہ کوشش کریں۔",
  "This agent is disabled by the administrator.":"یہ سہولت فی الحال بند ہے۔",
  "Cannot reach the workshop server. Please retry.":"ورکشاپ کے سرور سے رابطہ نہیں ہو سکا۔ دوبارہ کوشش کریں۔",
  "Use at least 8 characters.":"کم از کم 8 حروف استعمال کریں۔","Passwords must match.":"دونوں پاس ورڈ ایک جیسے ہونے چاہئیں۔",
  "Apply filters":"فلٹر لگائیں","Min price":"کم از کم قیمت","Max price":"زیادہ سے زیادہ قیمت","Details & fit":"تفصیل اور موزونیت",
  Packages:"پیکیج","Sign in to book":"بکنگ کے لیے سائن ان کریں","Book package":"پیکیج بک کریں",available:"دستیاب",Page:"صفحہ",unread:"نہ پڑھے گئے"
});
const Language=createContext(false);
export function LanguageProvider({urdu,children}:{urdu:boolean;children:ReactNode}){
  return <Language.Provider value={urdu}>{children}</Language.Provider>;
}
export function useTranslate(){
  const active=useContext(Language);
  return (s:string)=>active && Object.hasOwn(ur,s) ? ur[s] : s;
}
export function Word({children}:{children:string}){
  const tr=useTranslate();
  return <>{tr(children)}</>;
}
export function saveLanguage(urdu:boolean){
  document.cookie="dab_ui="+(urdu?"ur":"en")+"; Path=/; Max-Age=31536000; SameSite=Lax";
  location.reload();
}
export function LanguageButton(){
  const active=useContext(Language);
  return <button className="inline-link" lang={active?"en":"ur"} type="button" onClick={()=>saveLanguage(!active)}>{active?"English":"اردو"}</button>;
}
