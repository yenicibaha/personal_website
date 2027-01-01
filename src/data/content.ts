import type { ImageMetadata } from "astro";
import cyprusgo from "../assets/cyprusgo.png";
import zeytin from "../assets/zeytin.png";
import party from "../assets/party.png";
import birakgez from "../assets/birakgez.png";
import knowmyboo from "../assets/knowmyboo.png";
import ajans from "../assets/ajans.png";
import aerhold from "../assets/aerhold.jpg";
import skyridge from "../assets/skyridge.jpg";
import almostabroad from "../assets/almost-abroad.jpg";
import koltuk from "../assets/babaannenin-koltugu.jpg";
import pinperson from "../assets/pinperson.png";
import fivecubed from "../assets/5x5x5.png";

export type Lang = "en" | "tr";
type Text = Record<Lang, string>;

export const links = {
  email: "yenicibaha@gmail.com",
  github: "https://github.com/yenicibaha",
  linkedin: "https://www.linkedin.com/in/bahayenici",
  cv: { en: "/Baha-Yenici-CV.pdf", tr: "/Baha-Yenici-CV-TR.pdf" } as Text,
};

export const ui = {
  en: {
    title: "Baha Yenici",
    role: "Computer Engineering student, mobile and full-stack developer",
    about: "About Baha Yenici",
    aboutText:
      "Baha Yenici is a Computer Engineering student at Eastern Mediterranean University and a software developer, expecting to graduate in June 2027. Baha builds mobile apps with Flutter, websites with React and Node.js, and AI tools with Python. Baha is also co-founder of the CyprusGO and Zeytin apps.",
    description:
      "I am a fourth-year Computer Engineering student who loves solving problems. I am always open to learning new things, and I build apps with Flutter, React, Node.js and Python.",
    intro:
      "I am a 4th-year Computer Engineering student at Eastern Mediterranean University. I build mobile, web and AI products, and I am co-founder and technical lead of CyprusGO and Zeytin.",
    looking: "I am looking for a long-term software engineering internship. Izmir / Famagusta.",
    cv: "Download CV",
    cvOther: "CV in Turkish",
    projects: "Projects",
    more: "More on GitHub",
    moreText: "Smaller and earlier projects. Each one has a README.",
    allRepos: "All repositories",
    experience: "Experience",
    skills: "Skills",
    education: "Education",
    contact: "Contact",
    contactText: "The quickest way to reach me is email.",
    code: "Code",
    overview: "Overview",
    rewind: "Rewind",
    visits: "visits",
    present: "Present",
    sound: "Sound",
    soundOn: "Sound on",
    soundOff: "Sound off",
  },
  tr: {
    title: "Baha Yenici",
    role: "Bilgisayar mühendisi adayı, mobil ve full-stack geliştirici",
    about: "Baha Yenici kimdir?",
    aboutText:
      "Baha Yenici, Doğu Akdeniz Üniversitesi Bilgisayar Mühendisliği bölümünde okuyan bir bilgisayar mühendisi adayı ve yazılım geliştiricidir. Haziran 2027'de mezun olmayı planlıyor. Flutter ile mobil uygulamalar, React ve Node.js ile web siteleri, Python ile yapay zekâ araçları geliştiriyor. CyprusGO ve Zeytin uygulamalarının kurucu ortağıdır.",
    description:
      "Problemlere çözüm üretmeyi seven bir Bilgisayar Mühendisliği dördüncü sınıf öğrencisiyim. Kendimi her alanda geliştirmeye açık biriyim ve yeni şeyler öğrenmeyi seviyorum.",
    intro:
      "Doğu Akdeniz Üniversitesi'nde 4. sınıf Bilgisayar Mühendisliği öğrencisiyim. Mobil, web ve yapay zekâ ürünleri geliştiriyorum. CyprusGO ve Zeytin'in kurucu ortağı ve teknik lideriyim.",
    looking: "Uzun dönem yazılım mühendisliği stajı arıyorum. İzmir / Gazimağusa.",
    cv: "CV'yi indir",
    cvOther: "İngilizce CV",
    projects: "Projeler",
    more: "GitHub'daki diğer projeler",
    moreText: "Daha küçük ve eski projelerim. Hepsinin bir README dosyası var.",
    allRepos: "Tüm repolar",
    experience: "Deneyim",
    skills: "Beceriler",
    education: "Eğitim",
    contact: "İletişim",
    contactText: "Bana en hızlı e-posta ile ulaşabilirsiniz.",
    code: "Kod",
    overview: "Tanıtım",
    rewind: "Geri sar",
    visits: "ziyaret",
    present: "Günümüz",
    sound: "Ses",
    soundOn: "Ses açık",
    soundOff: "Ses kapalı",
  },
};

interface Project {
  name: string;
  text: Text;
  tech: string;
  image: ImageMetadata;
  alt: Text;
  live?: { url: string; label: Text };
  /** Further addresses of the same product. */
  sites?: string[];
  code?: string;
  /** The repository only presents the project; its source is private. */
  overview?: boolean;
  /** Public address returning { visits: number }. Shown as a live count. */
  visits?: string;
}

const site: Text = { en: "Website", tr: "Site" };
const demo: Text = { en: "Live demo", tr: "Canlı demo" };
const store: Text = { en: "Download", tr: "İndir" };
// Short addresses that pick the right store for the phone.
const cyprusgoUrl = "https://cypgo.app/download";
const zeytinUrl = "https://zeytin.app/indir";

export const projects: Project[] = [
  {
    name: "CyprusGO",
    text: {
      en: "City buses, intercity routes, campus shuttles and taxis in Cyprus in one app. Maps and timetables work offline. I lead the technical side as co-founder.",
      tr: "Kıbrıs'taki belediye otobüsleri, şehirler arası hatlar, kampüs servisleri ve taksiler tek uygulamada. Harita ve saatler çevrimdışı çalışıyor. Kurucu ortak olarak teknik tarafı yönetiyorum.",
    },
    tech: "Flutter, Dart, OpenStreetMap",
    image: cyprusgo,
    alt: { en: "CyprusGO poster with the app home screen", tr: "Uygulamanın ana ekranıyla CyprusGO afişi" },
    live: { url: cyprusgoUrl, label: store },
  },
  {
    name: "Zeytin",
    text: {
      en: "An app that sells end-of-day food from shops in Izmir as discounted surprise bags. Live on the App Store.",
      tr: "İzmir'deki dükkânların gün sonu ürünlerini indirimli sürpriz paketlerle sunan uygulama. App Store'da yayında.",
    },
    tech: "Flutter, Firebase, TypeScript",
    image: zeytin,
    alt: { en: "Zeytin poster with a list of discounted food", tr: "İndirimli yemek listesiyle Zeytin afişi" },
    live: { url: zeytinUrl, label: store },
    sites: ["https://zeytin.app", "https://israfet.me"],
    code: "https://github.com/yenicibaha/zeytin-app",
    overview: true,
  },
  {
    name: "23.59 PARTY",
    text: {
      en: "A New Year's Eve party in the browser with 15 real-time multiplayer 3D games. The server and the browser share the same physics code.",
      tr: "Tarayıcıda çalışan, 15 gerçek zamanlı çok oyunculu 3D oyun içeren yılbaşı partisi. Sunucu ve tarayıcı aynı fizik kodunu kullanıyor.",
    },
    tech: "Node.js, WebSocket, SQLite, three.js",
    image: party,
    alt: { en: "23.59 PARTY poster with the New Year countdown and a globe", tr: "Yılbaşı geri sayımı ve dünya küresiyle 23.59 PARTY afişi" },
    live: { url: "https://2359.party", label: site },
    code: "https://github.com/yenicibaha/2359.party",
    visits: "https://2359.party/visits.json",
  },
  {
    name: "5x5x5",
    text: {
      en: "A first-person psychological horror puzzle in the browser: every door leads back into the same room, and each time something is wrong. Needs a keyboard and mouse or a gamepad.",
      tr: "Tarayıcıda oynanan birinci şahıs psikolojik gerilim bulmacası: her kapı aynı odaya açılıyor ve her seferinde bir şey yanlış. Klavye ve fare ya da oyun kolu gerekiyor.",
    },
    tech: "TypeScript, three.js, Web Audio",
    image: fivecubed,
    alt: { en: "5x5x5 poster with a room whose wall opens onto endless rooms", tr: "Bir duvarı sonsuz odalara açılan odayla 5x5x5 afişi" },
    live: { url: "https://baha.is-a.dev/5x5x5/", label: { en: "Play", tr: "Oyna" } },
  },
  {
    name: "Grandma's Couch",
    text: {
      en: "A short 3D digging game in the browser: grandma's ring is lost in the couch, and the deeper you dig, the further back in time you go. All models, sounds and music are generated in code. Needs a keyboard and mouse; in Turkish.",
      tr: "Tarayıcıda oynanan kısa bir 3D kazı oyunu: babaannenin yüzüğü koltuğun içinde kayboluyor, derine indikçe geçmişe gidiyorsun. Bütün modeller, sesler ve müzik kodla üretiliyor. Klavye ve fare gerekiyor.",
    },
    tech: "TypeScript, three.js, Vite",
    image: koltuk,
    alt: { en: "Grandma's Couch main menu with grandma's green floral couch", tr: "Babaannenin yeşil çiçekli koltuğuyla Grandma's Couch ana menüsü" },
    live: { url: "https://baha.is-a.dev/grandmascouch/", label: { en: "Play", tr: "Oyna" } },
    code: "https://github.com/yenicibaha/grandmas-couch",
  },
  {
    name: "BırakGez",
    text: {
      en: "A luggage storage marketplace: a map-based web app, a Flutter app and the server behind both. Built as a portfolio project with demo shops.",
      tr: "Bavul emanet pazaryeri: harita tabanlı web uygulaması, Flutter uygulaması ve ikisinin sunucusu. Demo dükkânlarla hazırlanmış bir portfolyo projesi.",
    },
    tech: "Flutter, Node.js, SQLite, MapLibre",
    image: birakgez,
    alt: { en: "BırakGez poster with a map of partner shops", tr: "Dükkân haritasıyla BırakGez afişi" },
    live: { url: "https://baha.is-a.dev/birakgez/", label: demo },
    code: "https://github.com/yenicibaha/birakgez",
  },
  {
    name: "Know My BOO!",
    text: {
      en: "A quiz for two phones in 12 languages. Live rooms are end-to-end encrypted, and the chat report runs entirely on the device.",
      tr: "İki telefonla oynanan, 12 dilli bir test. Canlı odalar uçtan uca şifreli, sohbet raporu tamamen cihazda çalışıyor.",
    },
    tech: "JavaScript, Web Crypto, Node.js, Docker",
    image: knowmyboo,
    alt: { en: "Know My BOO! poster with the quiz and the chat report", tr: "Test ve sohbet raporuyla Know My BOO! afişi" },
    live: { url: "https://knowmyboo.com", label: site },
    code: "https://github.com/yenicibaha/knowmyboo",
  },
  {
    name: "AJANS",
    text: {
      en: "A tool that coordinates several AI agents on one codebase, with a task queue, model routing, a QA gate and a live dashboard.",
      tr: "Birden fazla yapay zekâ ajanını tek bir kod tabanında yöneten araç: görev kuyruğu, model yönlendirme, kalite kontrolü ve canlı panel.",
    },
    tech: "Python, Node.js",
    image: ajans,
    alt: { en: "AJANS poster with the live office dashboard", tr: "Canlı ofis paneliyle AJANS afişi" },
    code: "https://github.com/yenicibaha/ajans",
  },
  {
    name: "Aerhold",
    text: {
      en: "An online base defence game on floating islands, for up to 8 players: 45 characters, 180 signature abilities, towers and summoned soldiers. In development.",
      tr: "Uçan adalarda geçen, en çok 8 kişilik internetten üs savunma oyunu: 45 karakter, 180 imza yeteneği, kuleler ve çağrılan askerler. Geliştirme aşamasında.",
    },
    tech: "Unity 6, C#",
    image: aerhold,
    alt: { en: "Aerhold poster: a ruined cathedral on a floating island", tr: "Aerhold afişi: uçan adada yıkık bir katedral" },
    code: "https://github.com/yenicibaha/aerhold",
    overview: true,
  },
  {
    name: "SkyRidge",
    text: {
      en: "A physics-based party game on floating islands, made by a team of two. I work on the character controller, the active ragdoll and combat. In development.",
      tr: "Uçan adalarda geçen, iki kişilik bir ekiple geliştirdiğimiz fizik tabanlı parti oyunu. Karakter kontrolü, aktif ragdoll ve dövüş sistemi üzerinde çalışıyorum. Geliştirme aşamasında.",
    },
    tech: "Unity 6, C#",
    image: skyridge,
    alt: { en: "SkyRidge poster: a slap sends a character flying", tr: "SkyRidge afişi: tokat yiyen bir karakter havada" },
    code: "https://github.com/yenicibaha/skyridge",
    overview: true,
  },
  {
    name: "Almost Abroad",
    text: {
      en: "A co-op road trip game for 1 to 4 players. The host runs the game, and every trip is generated from a new seed. In development.",
      tr: "1-4 kişilik, birlikte oynanan bir yolculuk oyunu. Oyunu kuran oyuncunun bilgisayarı yönetiyor, her yolculuk yeniden üretiliyor. Geliştirme aşamasında.",
    },
    tech: "Godot, GDScript",
    image: almostabroad,
    alt: { en: "Almost Abroad poster: an orange car stopped by goats", tr: "Almost Abroad afişi: keçilerin durdurduğu turuncu araba" },
    code: "https://github.com/yenicibaha/almost-abroad",
    overview: true,
  },
  {
    name: "Pin Person",
    text: {
      en: "A map guessing game: see a famous face and pin where they were born. Play alone or in real-time duels, on the web and mobile.",
      tr: "Harita tahmin oyunu: ünlü bir yüz görüp doğduğu yeri haritada işaretliyorsun. Tek başına ya da gerçek zamanlı düelloda, webde ve mobilde.",
    },
    tech: "React, Flutter, Node.js, Socket.IO",
    image: pinperson,
    alt: { en: "Pin Person poster with the game's home page", tr: "Oyunun ana sayfasıyla Pin Person afişi" },
    live: { url: "https://pinperson.com", label: site },
    code: "https://github.com/yenicibaha/pinperson-app",
  },
];

/** Public repositories without their own card above, newest year first. */
export const repos: { name: string; year: number; url: string; tech: string; text: Text; demo?: string }[] = [
  {
    name: "App-artment Portfolio", year: 2027, demo: "/app-artment/", url: "https://github.com/yenicibaha/app-artment-portfolio", tech: "Astro, three.js",
    text: { en: "An open source portfolio template for any profession. Everything you made gets a flat in one of nine buildings.", tr: "Her meslek için açık kaynak portfolyo şablonu. Yaptığın her iş, dokuz binadan birinde bir daireye yerleşiyor." },
  },
  {
    name: "roadfolio", year: 2027, demo: "/roadfolio/", url: "https://github.com/yenicibaha/roadfolio", tech: "Astro, three.js",
    text: { en: "An open source 3D portfolio template for any profession. You edit one file and drive through your own work.", tr: "Her meslek için açık kaynak 3D portfolyo şablonu. Tek dosyayı düzenliyor, kendi işlerinin arasından araba sürüyorsun." },
  },
  {
    name: "BırakGez E2E Tests", year: 2026, url: "https://github.com/yenicibaha/birakgez-maestro", tech: "Maestro",
    text: { en: "End-to-end test flows for the BırakGez Flutter app.", tr: "BırakGez Flutter uygulaması için uçtan uca test senaryoları." },
  },
  {
    name: "Drift Meet", year: 2026, url: "https://github.com/yenicibaha/drift-meet", tech: "Luau, Rojo",
    text: { en: "Multiplayer night drift and racing game for Roblox with custom drift physics.", tr: "Roblox için, kendi drift fiziği olan çok oyunculu gece drift ve yarış oyunu." },
  },
  {
    name: "Nosyon Website", year: 2025, url: "https://github.com/yenicibaha/nosyon-website", tech: "React, Strapi",
    text: { en: "Company website I built for a design studio in Izmir in 2025.", tr: "İzmir'deki bir tasarım stüdyosu için 2025'te yaptığım şirket sitesi." },
  },
  {
    name: "CyprusGO Discord Bot", year: 2025, url: "https://github.com/yenicibaha/cyprus_go_dc_bot", tech: "Python, discord.py",
    text: { en: "Counts app store visits from a channel and posts hourly summaries.", tr: "Mağaza yönlendirmelerini sayıp her saat özet paylaşan bot." },
  },
  {
    name: "Twitter Clone", year: 2024, url: "https://github.com/yenicibaha/twitter-clone", tech: "React, Express, MongoDB",
    text: { en: "Full-stack social feed, built with a teammate to learn the stack.", tr: "Bir arkadaşımla öğrenmek için yaptığımız full-stack sosyal akış." },
  },
  {
    name: "QuizMaker", year: 2024, url: "https://github.com/yenicibaha/quiz-maker", tech: "React, OpenAI API",
    text: { en: "Turns Word lecture notes into quiz questions.", tr: "Word ders notlarını test sorularına çevirir." },
  },
  {
    name: "Todo App", year: 2024, url: "https://github.com/yenicibaha/todo_app", tech: "React, Express, SQLite",
    text: { en: "Full-stack to-do list with a REST API.", tr: "REST API'li full-stack yapılacaklar listesi." },
  },
  {
    name: "Registration Form", year: 2024, url: "https://github.com/yenicibaha/registration-task", tech: "React, React Router",
    text: { en: "Sign-up form with image preview and a welcome page.", tr: "Resim önizlemeli kayıt formu ve karşılama sayfası." },
  },
];

interface Job {
  company: string;
  url: string;
  role: Text;
  from: string;
  to?: string;
  text: Text;
}

const intern = { app: { en: "App Development Intern", tr: "Mobil Geliştirme Stajyeri" }, full: { en: "Full Stack Development Intern", tr: "Full Stack Geliştirme Stajyeri" } };
const lead: Text = { en: "Co-Founder, Technical Lead", tr: "Kurucu Ortak, Teknik Lider" };

export const jobs: Job[] = [
  {
    company: "Zeytin", url: zeytinUrl, role: lead, from: "11/2026",
    text: {
      en: "I lead the product and the technical work: scope, priorities and releases. I build the Flutter app and the Firebase backend with reservations, QR pickup and security rules.",
      tr: "Ürün kapsamını, öncelikleri ve yayın sürecini yönetiyorum. Flutter uygulamasını ve Firebase altyapısını geliştiriyorum: rezervasyon, QR ile teslim ve güvenlik kuralları.",
    },
  },
  {
    company: "CyprusGO", url: cyprusgoUrl, role: lead, from: "12/2024",
    text: {
      en: "I lead the technical work: architecture, roadmap, task distribution, testing and operations planning. I built the Flutter app and took it to the App Store.",
      tr: "Teknik liderliği üstleniyorum: mimari, yol haritası, görev dağılımı, test ve operasyon planı. Flutter uygulamasını geliştirip App Store'da yayınladım.",
    },
  },
  {
    company: "Nosyon Design Innovation", url: "https://www.nosyon.com.tr", role: { en: "Software Engineer", tr: "Yazılım Mühendisi" }, from: "07/2026", to: "10/2026",
    text: {
      en: "Took part in the development of Nosyon AI, an LLM-based platform that turns industrial design input into technical briefs, with Python, FastAPI, LangChain, LangGraph and PostgreSQL.",
      tr: "Endüstriyel tasarım girdilerini teknik brief'e dönüştüren LLM tabanlı Nosyon AI'ın geliştirilme sürecinde Python, FastAPI, LangChain, LangGraph ve PostgreSQL ile görev aldım.",
    },
  },
  {
    company: "NeoOne Technology", url: "https://neoonetech.com", role: intern.app, from: "06/2026", to: "09/2026",
    text: {
      en: "Built a web and mobile app that manages real-time supermarket campaigns, the frontend of the travel app SılaYolu, and a Maestro end-to-end test suite with 30+ scenarios.",
      tr: "Marketlerde anlık kampanya süreçlerini yöneten web ve mobil uygulamayı, seyahat uygulaması SılaYolu'nun frontend'ini ve 30'dan fazla senaryolu Maestro test süitini geliştirdim.",
    },
  },
  {
    company: "Nosyon Design Innovation", url: "https://www.nosyon.com.tr", role: intern.full, from: "07/2025", to: "09/2025",
    text: {
      en: "Built the company website with React and Strapi CMS, and managed its server, DNS and SEO.",
      tr: "Şirketin web sitesini React ve Strapi CMS ile geliştirdim; sunucu, DNS ve SEO işlerini yönettim.",
    },
  },
  {
    company: "Twinleon Software", url: "https://www.twinleon.com/tr", role: intern.full, from: "07/2024", to: "09/2024",
    text: {
      en: "Built a charity website and its admin panel with React, Strapi and PostgreSQL.",
      tr: "Bir hayır kurumunun web sitesini ve yönetim panelini React, Strapi ve PostgreSQL ile geliştirdim.",
    },
  },
  {
    company: "Innolife Mechatronics", url: "https://apps.apple.com/tr/app/orionled/id6670503904", role: intern.app, from: "07/2024", to: "08/2024",
    text: {
      en: "Contributed to OrionLed, a React Native app that controls aquarium lighting over Wi-Fi.",
      tr: "Akvaryum aydınlatmasını Wi-Fi üzerinden yöneten React Native uygulaması OrionLed'in geliştirilmesine katkı sağladım.",
    },
  },
  {
    company: "NeoOne Technology", url: "https://neoonetech.com", role: { en: "Web Development Intern", tr: "Web Geliştirme Stajyeri" }, from: "06/2024", to: "07/2024",
    text: {
      en: "Compared JavaScript pivot table libraries and integrated the chosen one into a reporting product.",
      tr: "JavaScript pivot tablo kütüphanelerini karşılaştırdım ve seçileni raporlama ürününe entegre ettim.",
    },
  },
];

export const skills: [Text, string][] = [
  [{ en: "Languages", tr: "Diller" }, "JavaScript, TypeScript, Dart, Python, SQL"],
  [{ en: "Mobile and web", tr: "Mobil ve web" }, "Flutter, React Native, React, Node.js, Express.js, FastAPI, Strapi"],
  [{ en: "Data and cloud", tr: "Veri ve bulut" }, "PostgreSQL, MongoDB, SQLite, Firebase, Docker, Cloudflare"],
  [{ en: "AI and testing", tr: "Yapay zekâ ve test" }, "LangChain, LangGraph, Maestro, GitHub Actions"],
];

export const education = {
  school: { en: "Eastern Mediterranean University", tr: "Doğu Akdeniz Üniversitesi" } as Text,
  text: { en: "B.Sc. Computer Engineering, CGPA 3.05/4.00", tr: "Bilgisayar Mühendisliği Lisans, GNO 3,05/4,00" } as Text,
  dates: "09/2023 – 06/2027",
};
