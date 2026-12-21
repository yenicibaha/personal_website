export type Lang = "en" | "tr";

export interface LocalizedText {
  en: string;
  tr: string;
}

export interface ExperienceItem {
  role: LocalizedText;
  company: string;
  period: LocalizedText;
  active?: boolean;
  type: LocalizedText;
  url?: string;
  highlights: {
    en: string[];
    tr: string[];
  };
  tags: string[];
}

export interface ProjectItem {
  index: string;
  title: string;
  category: "mobile" | "web" | "ai-testing";
  featured?: boolean;
  description: LocalizedText;
  tags: string[];
  link?: string;
  linkLabel?: LocalizedText;
  status?: LocalizedText;
}

export interface SkillGroup {
  title: LocalizedText;
  items: { name: string; core?: boolean }[];
}

export interface CertificateItem {
  title: string;
  year: string;
  detail?: LocalizedText;
}

export const SITE = {
  name: "Baha Yenici",
  displayName: "Baha Yenici",
  domain: "baha.is-a.dev",
  url: "https://baha.is-a.dev",
  email: "yenicibaha@gmail.com",
  phoneDisplay: "+90 (542) 873 72 66",
  whatsappUrl: "https://wa.me/905428737266",
  github: "https://github.com/yenicibaha",
  linkedin: "https://linkedin.com/in/bahayenici",
  cvPdfPath: "/Baha-Yenici-CV.pdf",
  location: {
    en: "Izmir – Famagusta",
    tr: "İzmir – Gazimağusa",
  },
  role: {
    en: "Senior Computer Engineering Student · Full-Stack, Mobile & AI Engineer",
    tr: "Bilgisayar Mühendisliği 4. Sınıf Öğrencisi · Full-Stack, Mobil & AI Geliştirici",
  },
  availability: {
    en: "Open to long-term Software Engineering internships",
    tr: "Uzun dönem Yazılım Mühendisliği stajına açığım",
  },
  summary: {
    en: "Senior Computer Engineering student at Eastern Mediterranean University with over 3 years of hands-on experience across 1 professional role and 6 internships in 3 different technoparks, alongside startup leadership as Co-Founder & Technical Lead of CyprusGO and Zeytin App. Proven track record in full-stack, mobile, and AI engineering — from training an industrial LLM-based AI with Python and LangChain to shipping cross-platform apps, Strapi CMS platforms, and Maestro E2E automation suites.",
    tr: "Doğu Akdeniz Üniversitesi Bilgisayar Mühendisliği 4. sınıf öğrencisi; 3 farklı teknoparkta 1 profesyonel rol ve 6 staj ile 3 yılı aşkın uygulamalı deneyim. CyprusGO ve Zeytin App'te Kurucu Ortak & Teknik Lider olarak görev alıyorum. Python ve LangChain ile endüstriyel LLM tabanlı yapay zeka geliştirme, canlı sınır geçiş trafiği analizli mobil navigasyon, gömülü sistemlerle haberleşen mobil uygulama, Strapi CMS tabanlı dinamik web platformları ve Maestro UI test otomasyonu alanlarında üretim deneyimine sahibim.",
  },
};

export const STATS: { value: string; label: LocalizedText }[] = [
  { value: "3+", label: { en: "Years Hands-On", tr: "Yıl Deneyim" } },
  { value: "2", label: { en: "Startups Co-Founded", tr: "Girişim Kurucu Ortak" } },
  { value: "3", label: { en: "Technoparks", tr: "Teknopark" } },
  { value: "3.05", label: { en: "CGPA · 4th Year", tr: "GNO · 4. Sınıf" } },
];

export const EXPERIENCE: ExperienceItem[] = [
  {
    role: {
      en: "Co-Founder & Technical Lead",
      tr: "Kurucu Ortak & Teknik Lider",
    },
    company: "Zeytin App",
    period: { en: "11/2026 – Present", tr: "11/2026 – Günümüz" },
    active: true,
    type: { en: "Startup", tr: "Girişim" },
    url: "https://zeytin.app",
    highlights: {
      en: [
        "Leading technical architecture and product engineering for an Izmir-based end-of-day surprise-bag food rescue platform.",
        "Building the cross-platform mobile experience and web presence focused on sustainability and fast local discovery.",
      ],
      tr: [
        "İzmir odaklı gün sonu sürpriz paket ve gıda kurtarma platformu Zeytin'in teknik mimarisini ve ürün mühendisliğini yönetiyorum.",
        "Sürdürülebilirlik ve hızlı yerel keşif odaklı çapraz platform mobil uygulama ile web deneyimini geliştiriyorum.",
      ],
    },
    tags: ["Flutter", "Firebase", "Technical Leadership", "Product"],
  },
  {
    role: {
      en: "Co-Founder & Technical Lead",
      tr: "Kurucu Ortak & Teknik Lider",
    },
    company: "CyprusGO",
    period: { en: "12/2024 – Present", tr: "12/2024 – Günümüz" },
    active: true,
    type: { en: "Startup", tr: "Girişim" },
    url: "https://apps.apple.com/tr/app/cyprusgo/id6755345839",
    highlights: {
      en: [
        "Leading frontend architecture, UX engineering, and technology decisions for a cross-platform mobility and expatriate navigation app.",
        "Built live border-crossing traffic analysis, alternative routing, and cloud/maps integrations; shipped on the Apple App Store and showcased at Teknofest 2025 TRNC & EMU AI Summit.",
      ],
      tr: [
        "Çapraz platform ulaşım ve navigasyon uygulamasında frontend mimarisi, UX mühendisliği ve teknoloji seçimlerine liderlik ediyorum.",
        "Canlı sınır geçiş trafiği analizi, alternatif rota planlama ve harita/bulut entegrasyonlarını geliştirdim; uygulama App Store'da yayınlandı ve Teknofest 2025 KKTC ile EMU AI Summit'te sergilendi.",
      ],
    },
    tags: ["Flutter", "Dart", "Maps API", "Cloud", "Live Routing"],
  },
  {
    role: {
      en: "Software Engineer",
      tr: "Yazılım Mühendisi",
    },
    company: "Nosyon Design Innovation",
    period: { en: "07/2026 – 10/2026", tr: "07/2026 – 10/2026" },
    type: { en: "Full-Time / Role", tr: "Profesyonel Rol" },
    url: "https://nosyon.com.tr",
    highlights: {
      en: [
        "Engineered and trained an industrial LLM-based AI assistant using Python and LangChain tailored to domain workflows.",
        "Delivered production-ready AI and full-stack software integrations in a technopark engineering environment.",
      ],
      tr: [
        "Python ve LangChain kullanarak sektörel iş akışlarına uyarlanmış endüstriyel LLM tabanlı bir yapay zeka sistemi geliştirdim ve eğittim.",
        "Teknopark mühendislik ortamında üretime hazır yapay zeka ve full-stack yazılım entegrasyonları teslim ettim.",
      ],
    },
    tags: ["Python", "LangChain", "LLM", "AI Engineering"],
  },
  {
    role: {
      en: "App Development Intern",
      tr: "Mobil Uygulama Geliştirme Stajyeri",
    },
    company: "NeoOne Technology",
    period: { en: "06/2026 – 09/2026", tr: "06/2026 – 09/2026" },
    type: { en: "Internship", tr: "Staj" },
    url: "https://neoonetech.com",
    highlights: {
      en: [
        "Designed and implemented end-to-end mobile UI test automation suites with Maestro for production sales and distribution workflows.",
        "Reduced manual regression effort by codifying repeatable cross-screen mobile verification flows.",
      ],
      tr: [
        "Üretimdeki mobil satış dağıtım uygulaması için Maestro ile uçtan uca UI test otomasyonu süitleri tasarladım ve uyguladım.",
        "Tekrarlanabilir ekranlar arası doğrulama akışları oluşturarak manuel regresyon test yükünü azalttım.",
      ],
    },
    tags: ["Maestro", "E2E Testing", "Mobile QA", "Automation"],
  },
  {
    role: {
      en: "Full Stack Development Intern",
      tr: "Full Stack Geliştirme Stajyeri",
    },
    company: "Nosyon Design Innovation",
    period: { en: "07/2025 – 09/2025", tr: "07/2025 – 09/2025" },
    type: { en: "Internship", tr: "Staj" },
    url: "https://nosyon.com.tr",
    highlights: {
      en: [
        "Architected a dynamic corporate web platform with Strapi headless CMS, role-based access control, and Cloudinary media pipelines.",
        "Translated Figma designs into responsive React components and managed server configuration, DNS/domain routing, and technical SEO.",
      ],
      tr: [
        "Strapi headless CMS, rol tabanlı erişim kontrolü ve Cloudinary medya altyapısıyla dinamik bir kurumsal web platformu geliştirdim.",
        "Figma tasarımlarını React ile responsive arayüzlere dönüştürdüm; sunucu yapılandırması, DNS/alan adı ve teknik SEO süreçlerini yönettim.",
      ],
    },
    tags: ["React", "Strapi", "Cloudinary", "Node.js", "SEO"],
  },
  {
    role: {
      en: "Full Stack Development Intern",
      tr: "Full Stack Geliştirme Stajyeri",
    },
    company: "Twinleon Software",
    period: { en: "07/2024 – 09/2024", tr: "07/2024 – 09/2024" },
    type: { en: "Internship", tr: "Staj" },
    url: "https://twinleon.com",
    highlights: {
      en: [
        "Built the Africastrong charity web platform with an admin panel powered by Strapi, PostgreSQL, React.js, Swagger, and i18n.",
        "Collaborated remotely under engineering mentorship following documented API and localization workflows.",
      ],
      tr: [
        "Strapi, PostgreSQL, React.js, Swagger ve i18n kullanarak Africastrong hayır kurumu için yönetim panelli web platformu geliştirdim.",
        "Dokümante edilmiş API ve çoklu dil iş akışlarıyla uzaktan mentörlük eşliğinde çalıştım.",
      ],
    },
    tags: ["React", "Strapi", "PostgreSQL", "Swagger", "i18n"],
  },
  {
    role: {
      en: "App Development Intern",
      tr: "Mobil Uygulama Geliştirme Stajyeri",
    },
    company: "Innolife Mechatronics",
    period: { en: "07/2024 – 08/2024", tr: "07/2024 – 08/2024" },
    type: { en: "Internship", tr: "Staj" },
    url: "https://www.innolife.com.tr",
    highlights: {
      en: [
        "Developed OrionLed, a WiFi-connected React Native mobile application communicating directly with embedded aquarium LED hardware.",
        "Collaborated closely with hardware engineers on device control protocols and mobile UX.",
      ],
      tr: [
        "Gömülü akvaryum LED donanımıyla WiFi üzerinden doğrudan haberleşen React Native tabanlı OrionLed mobil uygulamasını geliştirdim.",
        "Cihaz kontrol protokolleri ve mobil kullanıcı deneyimi konusunda donanım ekibiyle yakın çalıştım.",
      ],
    },
    tags: ["React Native", "IoT", "WiFi", "Embedded Systems"],
  },
  {
    role: {
      en: "Web Development Intern",
      tr: "Web Geliştirme Stajyeri",
    },
    company: "NeoOne Technology",
    period: { en: "06/2024 – 07/2024", tr: "06/2024 – 07/2024" },
    type: { en: "Internship", tr: "Staj" },
    url: "https://neoonetech.com",
    highlights: {
      en: [
        "Evaluated and implemented JavaScript pivot table libraries to meet enterprise reporting requirements.",
        "Worked with Git and Bitbucket in an agile team code-review workflow.",
      ],
      tr: [
        "Kurumsal raporlama ihtiyaçlarını karşılayan JavaScript pivot tablo kütüphanelerini araştırıp sisteme entegre ettim.",
        "Git ve Bitbucket ile çevik takım ve kod inceleme süreçlerinde yer aldım.",
      ],
    },
    tags: ["JavaScript", "Pivot Table", "Git", "Bitbucket"],
  },
];

export const PROJECTS: ProjectItem[] = [
  {
    index: "01",
    title: "CyprusGO",
    category: "mobile",
    featured: true,
    description: {
      en: "Cross-platform mobility & expatriate navigation app unifying transport across Cyprus with live border-crossing traffic analysis and alternative routing. Teknofest 2025 TRNC contestant.",
      tr: "Kıbrıs'taki ulaşım hizmetlerini tek platformda birleştiren; canlı sınır geçiş trafiği analizi ve alternatif rota sunan çapraz platform mobil uygulama. Teknofest 2025 KKTC yarışmacısı.",
    },
    tags: ["Flutter", "Dart", "Maps API", "Cloud Services"],
    link: "https://apps.apple.com/tr/app/cyprusgo/id6755345839",
    linkLabel: { en: "App Store", tr: "App Store" },
    status: { en: "Live on iOS", tr: "App Store'da" },
  },
  {
    index: "02",
    title: "Zeytin App",
    category: "mobile",
    featured: true,
    description: {
      en: "Izmir-based surprise-bag food rescue platform connecting bakeries, cafes, and restaurants with users at up to 70% off while reducing food waste and CO₂ emissions.",
      tr: "İzmir'deki fırın, kafe ve restoranların gün sonu lezzetlerini %70'e varan indirimle kullanıcılarla buluşturan; gıda israfını ve CO₂ salımını azaltan mobil platform.",
    },
    tags: ["Flutter", "Firebase", "Web", "Sustainability"],
    link: "https://zeytin.app",
    linkLabel: { en: "Visit Site", tr: "Siteye Git" },
    status: { en: "Active Startup", tr: "Aktif Girişim" },
  },
  {
    index: "03",
    title: "Industrial LLM AI System",
    category: "ai-testing",
    description: {
      en: "Domain-adapted industrial LLM-based AI assistant engineered and trained with Python and LangChain during my Software Engineer role at Nosyon Design Innovation.",
      tr: "Nosyon Design Innovation'daki Yazılım Mühendisi rolümde Python ve LangChain ile geliştirilip eğitilen, sektörel iş akışlarına uyarlanmış endüstriyel LLM yapay zeka sistemi.",
    },
    tags: ["Python", "LangChain", "LLM", "RAG"],
    link: "https://nosyon.com.tr",
    linkLabel: { en: "Company", tr: "Şirket" },
  },
  {
    index: "04",
    title: "Maestro E2E Test Suite",
    category: "ai-testing",
    description: {
      en: "Automated mobile UI regression and end-to-end test suite built with Maestro for NeoOne's field sales and distribution application.",
      tr: "NeoOne'un mobil satış dağıtım uygulaması için Maestro ile oluşturulan otomatik UI regresyon ve uçtan uca test süiti.",
    },
    tags: ["Maestro", "UI Automation", "E2E", "Mobile QA"],
    link: "https://neoonetech.com",
    linkLabel: { en: "Company", tr: "Şirket" },
  },
  {
    index: "05",
    title: "Nosyon Website",
    category: "web",
    description: {
      en: "Custom corporate web platform where 99% of content is dynamically editable via Strapi headless CMS, Cloudinary media optimization, and React.",
      tr: "İçeriğinin %99'u yönetim panelinden dinamik olarak düzenlenebilen; Strapi headless CMS, Cloudinary ve React ile geliştirilen kurumsal web platformu.",
    },
    tags: ["React", "Strapi", "Cloudinary", "Node.js", "SEO"],
    link: "https://nosyon.com.tr",
    linkLabel: { en: "Live Site", tr: "Canlı Site" },
  },
  {
    index: "06",
    title: "Africastrong Website",
    category: "web",
    description: {
      en: "Full-stack charity web platform featuring an admin panel, REST documentation, and multi-language support built with React, Strapi, PostgreSQL, Swagger, and i18n.",
      tr: "React, Strapi, PostgreSQL, Swagger ve i18n kullanılarak geliştirilen yönetim panelli ve çoklu dil destekli hayır kurumu web platformu.",
    },
    tags: ["React", "Strapi", "PostgreSQL", "Swagger", "i18n"],
    link: "https://www.youtube.com/watch?v=0_m2Br2pboU",
    linkLabel: { en: "Demo Video", tr: "Demo Video" },
  },
  {
    index: "07",
    title: "OrionLed",
    category: "mobile",
    description: {
      en: "WiFi-connected React Native hybrid mobile application communicating directly with embedded aquarium LED lighting hardware.",
      tr: "Gömülü akvaryum LED donanımlarıyla WiFi üzerinden doğrudan haberleşen, React Native ile geliştirilmiş hibrit mobil uygulama.",
    },
    tags: ["React Native", "IoT", "WiFi", "Embedded"],
    link: "https://apps.apple.com/tr/app/orionled/id6670503904",
    linkLabel: { en: "App Store", tr: "App Store" },
  },
  {
    index: "08",
    title: "QuizMaker",
    category: "web",
    description: {
      en: "Web application that automatically turns lecture notes into interactive quizzes to accelerate study and exam preparation.",
      tr: "Ders notlarınızdan otomatik olarak etkileşimli quizler üreten, sınav hazırlığını hızlandıran web uygulaması.",
    },
    tags: ["React", "Axios", "Web App"],
    link: "https://github.com/yenicibaha/quizmaker",
    linkLabel: { en: "GitHub", tr: "GitHub" },
  },
  {
    index: "09",
    title: "Twitter Clone",
    category: "web",
    description: {
      en: "Full-stack social media clone implementing authentication, posts, and user interactions with React, Node.js, Express.js, bcrypt, and MongoDB.",
      tr: "React, Node.js, Express.js, bcrypt, cookie-parser ve MongoDB ile geliştirilmiş kimlik doğrulama ve etkileşim özellikli sosyal medya klonu.",
    },
    tags: ["React", "Node.js", "Express.js", "MongoDB"],
    link: "https://github.com/yenicibaha/twitter_clone",
    linkLabel: { en: "GitHub", tr: "GitHub" },
  },
  {
    index: "10",
    title: "Todo App",
    category: "web",
    description: {
      en: "Lightweight task management application built with React and modern JavaScript for adding, organizing, and tracking daily tasks.",
      tr: "Günlük görevlerin eklenip düzenlenebildiği, React ve modern JavaScript ile geliştirilmiş görev yönetim uygulaması.",
    },
    tags: ["React", "JavaScript", "Web App"],
    link: "https://github.com/yenicibaha/todo_app",
    linkLabel: { en: "GitHub", tr: "GitHub" },
  },
];

export const SKILL_GROUPS: SkillGroup[] = [
  {
    title: { en: "Core Languages", tr: "Ana Diller" },
    items: [
      { name: "JavaScript", core: true },
      { name: "TypeScript", core: true },
      { name: "Dart", core: true },
      { name: "Python", core: true },
      { name: "SQL", core: true },
      { name: "Java" },
      { name: "C" },
    ],
  },
  {
    title: { en: "Frontend & Mobile", tr: "Frontend & Mobil" },
    items: [
      { name: "Flutter", core: true },
      { name: "React", core: true },
      { name: "React Native", core: true },
      { name: "Astro" },
      { name: "Tailwind CSS" },
      { name: "HTML / CSS" },
    ],
  },
  {
    title: { en: "Backend & Data", tr: "Backend & Veri" },
    items: [
      { name: "Node.js", core: true },
      { name: "Express.js" },
      { name: "Strapi CMS" },
      { name: "PostgreSQL" },
      { name: "MongoDB" },
      { name: "Redis" },
      { name: "Firebase" },
      { name: "Socket.IO / WebSocket" },
      { name: "Swagger / i18n" },
    ],
  },
  {
    title: { en: "AI, Testing & Cloud", tr: "AI, Test & Bulut" },
    items: [
      { name: "LangChain", core: true },
      { name: "LLM Engineering", core: true },
      { name: "Maestro E2E", core: true },
      { name: "Cloudflare" },
      { name: "DigitalOcean" },
      { name: "Cloudinary" },
      { name: "Git / Bitbucket" },
    ],
  },
];

export const EDUCATION = {
  school: {
    en: "Eastern Mediterranean University",
    tr: "Doğu Akdeniz Üniversitesi",
  },
  degree: {
    en: "Bachelor's Degree, Computer Engineering",
    tr: "Bilgisayar Mühendisliği Lisans Programı",
  },
  period: {
    en: "Sep 2023 – Jun 2027",
    tr: "Eyl 2023 – Haz 2027",
  },
  grade: {
    en: "4th Year (Senior)",
    tr: "4. Sınıf",
  },
  cgpa: "3.05",
  honors: {
    en: "2× High Honour Student · 1× Honour Student",
    tr: "2× Yüksek Şeref · 1× Şeref Öğrencisi",
  },
};

export const CERTIFICATES: CertificateItem[] = [
  {
    title: "ODTU Cybersecurity Summit",
    year: "2025",
    detail: { en: "Cybersecurity & Defense Conference", tr: "Siber Güvenlik Konferansı" },
  },
  {
    title: "EMU AI Summit — CyprusGO Booth",
    year: "2025",
    detail: { en: "Startup Exhibition & Live Demo", tr: "Girişim Standı & Canlı Sunum" },
  },
  {
    title: "EMU AI Summit",
    year: "2024",
    detail: { en: "Artificial Intelligence Conference", tr: "Yapay Zeka Konferansı" },
  },
  {
    title: "ODTU AI Summit",
    year: "2023",
    detail: { en: "Artificial Intelligence Conference", tr: "Yapay Zeka Konferansı" },
  },
  {
    title: "MEB Robot Competition Contestant",
    year: "2019",
    detail: { en: "National Robotics Competition", tr: "Ulusal Robot Yarışması" },
  },
  {
    title: "IZTECH RoboLeague Contestant",
    year: "2019",
    detail: { en: "Robotics League Competition", tr: "Robot Ligi Yarışması" },
  },
];
