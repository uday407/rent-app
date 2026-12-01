import React, { createContext, useContext, useState } from 'react';

export const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'te', label: 'తెలుగు' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'kn', label: 'ಕನ್ನಡ' },
  { code: 'ta', label: 'தமிழ்' },
];

const TRANSLATIONS = {
  en: {
    brand: 'Roommate Match',
    tagline: 'AI-Powered Verified Stays',
    signIn: 'Sign In',
    register: 'Register',
    logout: 'Logout',
    profile: 'Profile',
    heroTitle: 'Find Verified Shared Flats & Individual Beds',
    heroSubtitle: 'Field-verified properties • 3D Room previews • Google Maps location • Direct PhonePe/Razorpay • Smart Roommate Match',
    aiSearchPlaceholder: "Ask AI: e.g. 'East facing furnished room in Hyderabad under 9500'",
    aiSearchBtn: 'AI Smart Search',
    viewPassport: 'View Passport & Map',
    openPassport: 'Open Passport, Beds & Map',
    compare: 'Compare',
    compared: 'In Compare',
    compareNow: 'Compare Selected',
    browseProperties: 'Browse Properties',
    createAccount: 'Create Account',
    loginSubtitle: 'Verified Shared Living & Rental Property Platform',
    tabSearch: 'Find Rooms & Beds',
    tabRoommates: 'Roommate Match & Chat',
    tabBookings: 'My Bookings & Audits',
    tabRent: 'Leases, Rent & Notice',
    tabTickets: 'Maintenance',
    tabVisits: 'Visits & Disputes',
  },
  te: {
    brand: 'రూమ్‌మేట్ మ్యాచ్',
    tagline: 'AI ధృవీకరించిన గదులు & ఫ్లాట్లు',
    signIn: 'సైన్ ఇన్',
    register: 'రిజిస్టర్',
    logout: 'లాగ్ అవుట్',
    profile: 'ప్రొఫైల్',
    heroTitle: 'ధృవీకరించిన షేర్డ్ ఫ్లాట్లు & సింగిల్ బెడ్స్ కనుగొనండి',
    heroSubtitle: 'ఫీల్డ్ వెరిఫైడ్ ఇళ్లు • 3D రూమ్ వ్యూ • గూగుల్ మ్యాప్స్ • Direct PhonePe/Razorpay • స్మార్ట్ రూమ్‌మేట్ మ్యాచ్',
    aiSearchPlaceholder: "AI ను అడగండి: ఉదా. 'East facing room Hyderabad under 9500'",
    aiSearchBtn: 'AI స్మార్ట్ సెర్చ్',
    viewPassport: 'ఫోటోలు & మ్యాప్ చూడండి',
    openPassport: 'ఫోటోలు, బెడ్స్ & మ్యాప్ చూడండి',
    compare: 'పోల్చండి',
    compared: 'పోలికలో ఉంది',
    compareNow: 'ఎంచుకున్నవి పోల్చండి',
    browseProperties: 'ఇళ్లు చూడండి',
    createAccount: 'ఖాతా తెరవండి',
    loginSubtitle: 'సురక్షిత షేర్డ్ లివింగ్ & అద్దె ప్లాట్‌ఫారమ్',
    tabSearch: 'గదులు & బెడ్స్ వెతకండి',
    tabRoommates: 'రూమ్‌మేట్ మ్యాచ్ & చాట్',
    tabBookings: 'నా బుకింగ్స్ & ఆడిట్',
    tabRent: 'లీజ్, రెంట్ & నోటీసు',
    tabTickets: 'మెయింటెనెన్స్',
    tabVisits: 'విజిట్స్ & డిస్ప్యూట్స్',
  },
  hi: {
    brand: 'रूममेट मैच',
    tagline: 'AI सत्यापित कमरे और फ्लैट्स',
    signIn: 'साइन इन',
    register: 'रजिस्टर',
    logout: 'लॉग आउट',
    profile: 'प्रोफ़ाइल',
    heroTitle: 'सत्यापित शेयर्ड फ्लैट्स और सिंगल बेड्स खोजें',
    heroSubtitle: 'फ़ील्ड वेरिफाइड घर • 3D व्यू • गूगल मैप्स • Direct PhonePe/Razorpay • स्मार्ट रूममेट मैच',
    aiSearchPlaceholder: "AI से पूछें: जैसे 'East facing furnished room under 9500'",
    aiSearchBtn: 'AI स्मार्ट सर्च',
    viewPassport: 'फ़ोटो और मैप देखें',
    openPassport: 'फ़ोटो, बेड्स और मैप देखें',
    compare: 'तुलना करें',
    compared: 'तुलना में',
    compareNow: 'चयनित की तुलना करें',
    browseProperties: 'प्रॉपर्टी देखें',
    createAccount: 'अकाउंट बनाएं',
    loginSubtitle: 'सत्यापित शेयर्ड लिविंग और रेंटल प्लेटफ़ॉर्म',
    tabSearch: 'कमरे और बेड्स खोजें',
    tabRoommates: 'रूममेट मैच और चैट',
    tabBookings: 'मेरी बुकिंग और ऑडिट',
    tabRent: 'लीज़, किराया और नोटिस',
    tabTickets: 'मेंटेनेंस',
    tabVisits: 'विज़िट और विवाद',
  },
  kn: {
    brand: 'ರೂಮ್‌ಮೇಟ್ ಮ್ಯಾಚ್',
    tagline: 'AI ಪರಿಶೀಲಿಸಿದ ಮನೆಗಳು',
    signIn: 'ಸೈನ್ ಇನ್',
    register: 'ನೋಂದಣಿ',
    logout: 'ಲಾಗ್ ಔಟ್',
    profile: 'ಪ್ರೊಫೈಲ್',
    heroTitle: 'ಪರಿಶೀಲಿಸಿದ ಶೇರ್ಡ್ ಫ್ಲಾಟ್‌ಗಳು ಮತ್ತು ಬೆಡ್‌ಗಳನ್ನು ಹುಡುಕಿ',
    heroSubtitle: 'ಫೀಲ್ಡ್ ವೆರಿಫೈಡ್ • 3D ವೀಕ್ಷಣೆ • ಗೂಗಲ್ ಮ್ಯಾಪ್ಸ್ • PhonePe/Razorpay • ಸ್ಮಾರ್ಟ್ ರೂಮ್‌ಮೇಟ್ ಮ್ಯಾಚ್',
    aiSearchPlaceholder: "AI ಕೇಳಿ: ಉದಾ. 'East facing furnished room under 9500'",
    aiSearchBtn: 'AI ಸ್ಮಾರ್ಟ್ ಸರ್ಚ್',
    viewPassport: 'ವಿವರ ಮತ್ತು ಮ್ಯಾಪ್ ನೋಡಿ',
    openPassport: 'ಫೋಟೋ, ಬೆಡ್ ಮತ್ತು ಮ್ಯಾಪ್ ನೋಡಿ',
    compare: 'ಹೋಲಿಸಿ',
    compared: 'ಹೋಲಿಕೆಯಲ್ಲಿದೆ',
    compareNow: 'ಆಯ್ಕೆ ಮಾಡಿದ್ದನ್ನು ಹೋಲಿಸಿ',
    browseProperties: 'ಮನೆಗಳನ್ನು ನೋಡಿ',
    createAccount: 'ಖಾತೆ ರಚಿಸಿ',
    loginSubtitle: 'ಸುರಕ್ಷಿತ ಬಾಡಿಗೆ ಮತ್ತು ರೂಮ್‌ಮೇಟ್ ವೇದಿಕೆ',
    tabSearch: 'ಕೊಠಡಿ ಮತ್ತು ಬೆಡ್ ಹುಡುಕಿ',
    tabRoommates: 'ರೂಮ್‌ಮೇಟ್ ಮ್ಯಾಚ್',
    tabBookings: 'ನನ್ನ ಬುಕಿಂಗ್‌ಗಳು',
    tabRent: 'ಬಾಡಿಗೆ ಮತ್ತು ನೋಟೀಸ್',
    tabTickets: 'ನಿರ್ವಹಣೆ',
    tabVisits: 'ಭೇಟಿಗಳು',
  },
  ta: {
    brand: 'ரூம்மேட் மேட்ச்',
    tagline: 'AI சரிபார்க்கப்பட்ட வீடுகள்',
    signIn: 'உள்நுழை',
    register: 'பதிவு செய்',
    logout: 'வெளியேறு',
    profile: 'சுயவிவரம்',
    heroTitle: 'சரிபார்க்கப்பட்ட அறைகள் & படுக்கைகளைக் கண்டறியுங்கள்',
    heroSubtitle: 'சரிபார்க்கப்பட்ட வீடுகள் • 3D காட்சி • கூகுள் மேப்ஸ் • PhonePe/Razorpay',
    aiSearchPlaceholder: "AI-யிடம் கேளுங்கள்: 'East facing room under 9500'",
    aiSearchBtn: 'AI ஸ்மார்ட் தேடல்',
    viewPassport: 'விவரம் & மேப் பார்',
    openPassport: 'புகைப்படம் & மேப் பார்',
    compare: 'ஒப்பிடு',
    compared: 'ஒப்பீட்டில்',
    compareNow: 'தேர்ந்தெடுத்ததை ஒப்பிடு',
    browseProperties: 'வீடுகளை பார்',
    createAccount: 'கணக்கு உருவாக்கு',
    loginSubtitle: 'நம்பகமான வாடகை & ரூம்மேட் தளம்',
    tabSearch: 'அறைகள் தேடு',
    tabRoommates: 'ரூம்மேட் மேட்ச்',
    tabBookings: 'என் முன்பதிவுகள்',
    tabRent: 'வாடகை & நோட்டீஸ்',
    tabTickets: 'பராமரிப்பு',
    tabVisits: 'பார்வைகள்',
  },
};

const LanguageContext = createContext(null);

export const LanguageProvider = ({ children }) => {
  const [lang, setLangState] = useState(() => localStorage.getItem('appLanguage') || 'en');

  const setLang = (code) => {
    setLangState(code);
    localStorage.setItem('appLanguage', code);
  };

  const t = (key) => (TRANSLATIONS[lang] && TRANSLATIONS[lang][key]) || TRANSLATIONS.en[key] || key;

  return (
    <LanguageContext.Provider value={{ lang, setLang, t, LANGUAGES }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    return {
      lang: 'en',
      setLang: () => {},
      t: (k) => TRANSLATIONS.en[k] || k,
      LANGUAGES,
    };
  }
  return ctx;
};
