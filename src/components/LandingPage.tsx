import React, {useState} from 'react';
import {
  ArrowRight,
  ChevronDown,
  Lock,
  Mic,
  Send,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {ASSETS} from '../data/demoData';
import type {Language} from '../types';
import {AICoreOrb} from './AICoreOrb';
import {BrandMark} from './BrandMark';
import {PWAInstallButton} from './PWAControls';

const LANGUAGES: Array<{code: Language; label: string}> = [
  {code: 'uk', label: 'UA'},
  {code: 'ru', label: 'RU'},
  {code: 'de', label: 'DE'},
  {code: 'en', label: 'EN'},
];

export const LandingPage: React.FC = () => {
  const {language, setLanguage, t, setView, setPendingAiPrompt, user, vehicles} = useApp();
  const [heroInput, setHeroInput] = useState('');
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [selectedCity, setSelectedCity] = useState('Київ');

  const handleLaunchAi = (promptText?: string) => {
    const q = (promptText ?? heroInput).trim();
    if (q) setPendingAiPrompt(q);
    setView('ai');
  };

  const dispatcherPreviewSteps = [
    {
      num: '01',
      title: t.dispatcher.steps[0],
      detail:
        language === 'en'
          ? 'Select your vehicle, describe symptoms or attach photos/video, set your city and preferred time.'
          : language === 'de'
            ? 'Fahrzeug wählen, Symptome beschreiben, Fotos anhängen, Stadt und Wunschtermin festlegen.'
            : language === 'ru'
              ? 'Выбираете автомобиль, описываете симптомы, прикрепляете фото или видео, город и удобное время.'
              : 'Обираєте автомобіль, описуєте симптоми, додаєте фото чи відео, місто та зручний час.',
    },
    {
      num: '02',
      title: t.dispatcher.steps[1],
      detail:
        language === 'en'
          ? 'Gemini AI asks targeted follow-up questions, prioritizes safety alerts, and creates a structured technical brief.'
          : language === 'de'
            ? 'Gemini KI stellt gezielte Rückfragen, prüft Sicherheitsrisiken und erstellt ein technisches Briefing.'
            : language === 'ru'
              ? 'Gemini AI задаёт уточняющие вопросы, проверяет риски безопасности и формирует структурированный бриф.'
              : 'Gemini AI ставить уточнювальні запитання, перевіряє ризики безпеки та формує технічний бриф.',
    },
    {
      num: '03',
      title: t.dispatcher.steps[2],
      detail:
        language === 'en'
          ? 'Matches workshops by brand specialization, city, and partnership status without invented ratings.'
          : language === 'de'
            ? 'Findet Werkstätten nach Marke, Stadt und Partnerstatus ohne erfundene Bewertungen.'
            : language === 'ru'
              ? 'Подбирает автосервисы по специализации, марке и городу без вымышленных рейтингов.'
              : 'Підбирає СТО за спеціалізацією, маркою та містом без вигаданих рейтингів.',
    },
    {
      num: '04',
      title: t.dispatcher.steps[3],
      detail:
        language === 'en'
          ? 'Prepares inquiries for connected channels (Partner Portal, Viber, Telegram, telephony) or manual confirmation.'
          : language === 'de'
            ? 'Bereitet Anfragen für verbundene Kanäle (Partnerportal, Messenger, Telefonie) oder manuelle Freigabe vor.'
            : language === 'ru'
              ? 'Подготавливает обращения через подключённые каналы или альтернативный ручной канал связи.'
              : 'Готує звернення через підключені канали або альтернативний ручний канал зв’язку.',
    },
    {
      num: '05',
      title: t.dispatcher.steps[4],
      detail:
        language === 'en'
          ? 'Structures diagnostics fee, repair estimate, parts, timeline, warranty, and source timestamp side by side.'
          : language === 'de'
            ? 'Vergleicht Diagnosekosten, Reparaturpreis, Teile, Dauer, Garantie und Quelle nebeneinander.'
            : language === 'ru'
              ? 'Собирает сравнительную таблицу: диагностика, работы, запчасти, сроки, гарантия и источник.'
              : 'Формує порівняльну таблицю: діагностика, роботи, запчастини, строки, гарантія та джерело.',
    },
    {
      num: '06',
      title: t.dispatcher.steps[5],
      detail:
        language === 'en'
          ? 'AI highlights value, warranty, and speed differences — you choose the workshop and authorize booking.'
          : language === 'de'
            ? 'KI erklärt Preis-, Garantie- und Zeitunterschiede — Sie allein entscheiden und genehmigen den Termin.'
            : language === 'ru'
              ? 'AI объясняет отличия и риски, но выбор СТО и подтверждение записи всегда остаются за вами.'
              : 'AI пояснює відмінності та ризики, але вибір СТО і підтвердження запису завжди за вами.',
    },
    {
      num: '07',
      title: t.dispatcher.steps[6],
      detail:
        language === 'en'
          ? 'Tracks repair progress, photos, invoices, and requires separate owner approval for any extra costs.'
          : language === 'de'
            ? 'Verfolgt Reparaturfortschritt, Fotos, Rechnungen und verlangt Ihre Freigabe für jede Zusatzarbeit.'
            : language === 'ru'
              ? 'Контролирует этапы ремонта, фото и счета. Любые допработы требуют вашего отдельного подтверждения.'
              : 'Контролює етапи ремонту, фото й рахунки. Будь-які допроботи потребують окремого погодження.',
    },
  ];

  const faqItems =
    language === 'en'
      ? [
          {
            q: 'Does My Car AI take commissions from repair shops?',
            a: 'No. My Car AI is designed to represent the vehicle owner exclusively. Quote comparisons show transparent breakdowns, warranty differences, and source channels so you remain in full control.',
          },
          {
            q: 'Can AI book a repair or approve extra expenses without asking me?',
            a: 'Never. Explicit owner confirmation is enforced before booking an appointment, authorizing additional repair scope, ordering parts, or sending binding commitments.',
          },
          {
            q: 'Which integrations are live right now vs. demo scenarios?',
            a: 'Gemini AI runs live through our secure server layer when GEMINI_API_KEY is configured. Telephony, Viber, Telegram, WhatsApp, Maps, and Supabase activate once their server environment keys are added; unconfigured integrations always show their real status honestly.',
          },
          {
            q: 'Which countries and languages are supported?',
            a: 'Launch market is all of Ukraine (Kyiv, Lviv, Odesa, Dnipro, Kharkiv) with architectural expansion to Germany and Europe. Ukrainian, Russian, German, and English are supported out of the box.',
          },
        ]
      : language === 'de'
        ? [
            {
              q: 'Handelt My Car AI im Interesse der Werkstätten?',
              a: 'Nein. My Car AI vertritt ausschließlich die Interessen des Fahrzeughalters. Jeder Angebotsvergleich zeigt Kosten, Garantie und offene Rückfragen transparent auf.',
            },
            {
              q: 'Darf die KI selbstständig Termine buchen oder Zusatzkosten freigeben?',
              a: 'Niemals. Vor jeder Terminbuchung, Zusatzarbeit oder Teilebestellung ist eine ausdrückliche Freigabe durch den Eigentümer erforderlich.',
            },
            {
              q: 'Welche Integrationen sind live und welche im Demo-Modus?',
              a: 'Gemini KI läuft über unseren geschützten Server-Layer. Telefonie, Messenger, Maps und Supabase zeigen ihren ehrlichen Verbindungsstatus an; Demo-Szenarien sind klar als DEMO gekennzeichnet.',
            },
            {
              q: 'Welche Märkte und Sprachen werden unterstützt?',
              a: 'Startmarkt ist die gesamte Ukraine mit Vorbereitung auf Deutschland und Europa. Ukrainisch, Russisch, Deutsch und Englisch sind sofort verfügbar.',
            },
          ]
        : language === 'ru'
          ? [
              {
                q: 'Чьи интересы представляет My Car AI — мои или автосервиса?',
                a: 'Исключительно интересы владельца автомобиля. Платформа проверяет сметы, выявляет расхождения в условиях и гарантии и никогда не выбирает СТО вместо вас.',
              },
              {
                q: 'Может ли AI записать авто на ремонт или подтвердить допработы без моего согласия?',
                a: 'Нет. Перед записью, заказом запчастей, подтверждением расходов или согласованием дополнительных работ система всегда требует явное разрешение владельца.',
              },
              {
                q: 'Какие интеграции работают сейчас, а какие помечены как DEMO?',
                a: 'Gemini AI работает через защищённый серверный слой. Телефония, мессенджеры, карты, платежи и Supabase отображают свой реальный статус подключения — система никогда не имитирует фиктивные звонки или бронирования.',
              },
              {
                q: 'Как подключить нашу базу Supabase?',
                a: 'В проекте уже подготовлен клиент Supabase и полная схема PostgreSQL с политиками Row Level Security (supabase/schema.sql). Достаточно указать VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY.',
              },
            ]
          : [
              {
                q: 'Чиї інтереси представляє My Car AI — мої чи автосервісу?',
                a: 'Виключно інтереси автовласника. Платформа перевіряє кошториси, показує різницю в гарантії та умовах і ніколи не ухвалює рішення замість вас.',
              },
              {
                q: 'Чи може AI записати авто або погодити додаткові роботи без мого дозволу?',
                a: 'Ні. Перед записом на СТО, замовленням запчастин, підтвердженням витрат чи допробіт система завжди вимагає явне підтвердження власника.',
              },
              {
                q: 'Які інтеграції активні зараз, а які працюють у DEMO-сценарії?',
                a: 'Gemini AI працює через захищений серверний шар. Телефонія, месенджери, карти, платежі та Supabase чесно відображають свій статус підключення — платформа не вигадує дзвінки чи фіктивні бронювання.',
              },
              {
                q: 'Як підключити Supabase для бази, авторизації та файлів?',
                a: 'У проєкті вже закладено клієнт Supabase та готову схему PostgreSQL з Row Level Security (supabase/schema.sql). Достатньо додати змінні VITE_SUPABASE_URL і VITE_SUPABASE_ANON_KEY.',
              },
            ];

  const primaryCar = vehicles[0];

  return (
    <div className="min-h-screen bg-[#04060A] text-slate-100">
      {/* STRICT 3-ZONE TOP BAR CONTRACT */}
      <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#04060A]/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <BrandMark onClick={() => window.scrollTo({top: 0, behavior: 'smooth'})} />

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
            <a
              href="#platform"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {t.nav.platform}
            </a>
            <a
              href="#dispatcher"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {t.nav.dispatcher}
            </a>
            <a
              href="#pricing"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {t.nav.pricing}
            </a>
            <a
              href="#faq"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {t.nav.faq}
            </a>
          </nav>

          <button
            type="button"
            onClick={() => setView(user ? 'dashboard' : 'auth')}
            className="liquid-btn-primary px-5 py-2 rounded-xl text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
          >
            {user ? t.nav.dashboard : t.nav.start}
          </button>
        </div>
      </header>

      {/* CINEMATIC HERO SECTION */}
      <section className="relative overflow-hidden border-b border-white/[0.07]">
        {/* Background Automotive Photography with Measured Scrim */}
        <div className="absolute inset-0">
          <img
            src={ASSETS.heroCoupe}
            alt="Luxury dark titanium grand tourer inside architectural pavilion"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center opacity-55 scale-[1.01]"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#04060A] via-[#04060A]/82 to-[#04060A]/45" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#04060A] via-transparent to-[#04060A]/45" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 pt-8 pb-20 lg:pt-12 lg:pb-28">
          {/* Clean utility row: Region trust line + Language switcher */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-10 border-b border-white/[0.08]">
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
              <span className="font-mono tracking-wider text-sky-300">{t.brandTagline}</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-slate-400">{t.hero.regionNote}</span>
            </div>

            <div
              className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/[0.09] backdrop-blur-md"
              role="group"
              aria-label="Language"
            >
              {LANGUAGES.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => setLanguage(l.code)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    language === l.code
                      ? 'bg-white/15 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>

          {/* Main 2-Column Hero Split */}
          <div className="mt-12 lg:mt-16 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 space-y-7">
              <p className="text-sm font-medium text-sky-300/95 tracking-wide">
                {t.hero.ownerOnlyBadge}
              </p>

              <h1
                className="font-display font-semibold tracking-tight text-white leading-[1.08]"
                style={{fontSize: 'clamp(2.25rem, 4.2vw, 3.85rem)'}}
              >
                {t.hero.title}
              </h1>

              <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl">
                {t.hero.subtitle}
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => setView('dashboard')}
                  className="liquid-btn-primary inline-flex items-center gap-2.5 px-7 py-3.5 rounded-2xl text-sm font-semibold cursor-pointer min-h-[48px] whitespace-nowrap"
                >
                  <span>{t.hero.ctaStart}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => handleLaunchAi()}
                  className="liquid-btn-glass inline-flex items-center gap-2.5 px-7 py-3.5 rounded-2xl text-sm font-medium cursor-pointer min-h-[48px] whitespace-nowrap"
                >
                  <span>{t.hero.ctaTryAi}</span>
                </button>
              </div>
            </div>

            {/* Interactive Liquid Glass AI Core Card */}
            <div className="lg:col-span-5">
              <div className="liquid-glass rounded-3xl p-6 sm:p-8 space-y-6">
                <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
                  <span className="text-sm font-semibold text-white">{t.hero.aiCoreLabel}</span>
                  <span className="text-xs font-mono text-slate-400">Gemini Core</span>
                </div>

                <div className="py-2">
                  <AICoreOrb state="idle" size="md" label={t.hero.aiCoreHint} />
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleLaunchAi();
                  }}
                  className="flex items-center gap-2 rounded-2xl bg-[#060910]/80 border border-white/10 p-1.5 focus-within:border-sky-400/50 transition-colors"
                >
                  <input
                    type="text"
                    value={heroInput}
                    onChange={(e) => setHeroInput(e.target.value)}
                    placeholder={t.hero.aiPromptPlaceholder}
                    className="flex-1 bg-transparent px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none min-w-0"
                  />
                  <button
                    type="button"
                    onClick={() => handleLaunchAi()}
                    className="p-2.5 rounded-xl text-slate-400 hover:text-sky-300 hover:bg-white/5 transition-colors cursor-pointer"
                    aria-label={t.ai.voiceStart}
                  >
                    <Mic className="w-4 h-4" />
                  </button>
                  <button
                    type="submit"
                    className="liquid-btn-primary p-2.5 rounded-xl cursor-pointer"
                    aria-label={t.ai.send}
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>

                <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-400 pt-1">
                  {t.ai.prompts.slice(0, 2).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => handleLaunchAi(p)}
                      className="text-left hover:text-sky-300 transition-colors underline decoration-white/15 underline-offset-4 cursor-pointer"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 1: YOUR PERSONAL AI CAR MANAGER */}
      <section id="platform" className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-28">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-between space-y-8">
            <div className="space-y-4">
              <p className="text-xs font-mono tracking-wider text-sky-400">01 · {t.nav.platform}</p>
              <h2 className="text-3xl sm:text-4xl font-display font-semibold tracking-tight text-white">
                {t.landing.sec1Title}
              </h2>
              <p className="text-slate-300 leading-relaxed">{t.landing.sec1Desc}</p>
            </div>

            <div className="divide-y divide-white/[0.08] border-t border-b border-white/[0.08]">
              {[
                {
                  title: t.nav.ai,
                  desc:
                    language === 'en'
                      ? 'Context-aware assistant knowing your vehicle specs, mileage, and service history.'
                      : language === 'de'
                        ? 'Kontextbewusster Assistent mit Zugriff auf Fahrzeugdaten, Kilometerstand und Historie.'
                        : language === 'ru'
                          ? 'Помнит параметры вашего автомобиля, пробег, ремонты и документы.'
                          : 'Враховує параметри авто, реальний пробіг, історію обслуговування та документи.',
                },
                {
                  title: t.nav.compare,
                  desc:
                    language === 'en'
                      ? 'Side-by-side estimate verification highlighting hidden costs and warranty terms.'
                      : language === 'de'
                        ? 'Transparenter Kostenvoranschlagsvergleich inklusive Garantiekonditionen.'
                        : language === 'ru'
                          ? 'Проверка смет и прозрачное сравнение гарантий, запчастей и сроков.'
                          : 'Перевірка кошторисів і прозоре порівняння гарантій, запчастин та термінів.',
                },
                {
                  title: t.nav.documents,
                  desc:
                    language === 'en'
                      ? 'Encrypted vault for insurance, invoices, warranties, and registration files.'
                      : language === 'de'
                        ? 'Privater Tresor für Versicherung, Rechnungen, Garantien und Fahrzeugpapiere.'
                        : language === 'ru'
                          ? 'Хранилище полисов, чеков, счетов и гарантий с напоминанием сроков.'
                          : 'Захищене сховище полісів, чеків, рахунків і гарантій із контролем строків.',
                },
              ].map((item) => (
                <div key={item.title} className="py-4">
                  <h3 className="text-sm font-semibold text-white">{item.title}</h3>
                  <p className="mt-1 text-sm text-slate-400">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="relative h-full min-h-[340px] rounded-3xl overflow-hidden border border-white/10">
              <img
                src={ASSETS.cockpitInterior}
                alt="Digital luxury automotive cockpit interior"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#04060A] via-[#04060A]/25 to-transparent" />
              <div className="absolute bottom-6 left-6 right-6 liquid-glass rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-mono text-sky-300">{t.brandTagline}</p>
                  <p className="mt-1 text-sm text-slate-200">
                    {t.common.safetyDisclaimer}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setView('dashboard')}
                  className="liquid-btn-glass px-4 py-2.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.landing.openModule}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: AI REPAIR DISPATCHER */}
      <section
        id="dispatcher"
        className="border-y border-white/[0.07] bg-[#070A10] py-20 lg:py-28"
      >
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-12">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-4">
              <p className="text-xs font-mono tracking-wider text-sky-400">
                02 · {t.nav.dispatcher}
              </p>
              <h2 className="text-3xl sm:text-4xl font-display font-semibold tracking-tight text-white">
                {t.landing.sec2Title}
              </h2>
              <p className="text-slate-300 leading-relaxed">{t.landing.sec2Desc}</p>
            </div>
            <button
              type="button"
              onClick={() => setView('dispatcher')}
              className="liquid-btn-primary inline-flex items-center gap-2 px-6 py-3 rounded-2xl text-sm font-medium self-start lg:self-auto whitespace-nowrap cursor-pointer"
            >
              <span>{t.dashboard.openDispatcher}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Interactive 7-step Selector */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
            {dispatcherPreviewSteps.map((st, idx) => (
              <button
                key={st.num}
                type="button"
                onClick={() => setActiveStepIdx(idx)}
                className={`p-3.5 rounded-2xl text-left transition-all cursor-pointer border ${
                  activeStepIdx === idx
                    ? 'liquid-glass border-sky-400/45 text-white'
                    : 'bg-white/[0.02] border-white/[0.06] text-slate-400 hover:text-slate-200 hover:border-white/15'
                }`}
              >
                <div className="text-xs font-mono text-sky-400">{st.num}</div>
                <div className="mt-1.5 text-xs font-medium leading-snug">{st.title}</div>
              </button>
            ))}
          </div>

          {/* Active Step Detail Stage */}
          <div className="liquid-glass rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-3xl">
              <div className="text-xs font-mono text-sky-300">
                {dispatcherPreviewSteps[activeStepIdx].num} · {dispatcherPreviewSteps[activeStepIdx].title}
              </div>
              <p className="text-base sm:text-lg text-slate-100 leading-relaxed">
                {dispatcherPreviewSteps[activeStepIdx].detail}
              </p>
              <p className="text-xs text-slate-400 pt-1">{t.common.noFakeBookingNote}</p>
            </div>
            <button
              type="button"
              onClick={() => setView('compare')}
              className="liquid-btn-glass px-5 py-3 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.dashboard.openCompare}
            </button>
          </div>
        </div>
      </section>

      {/* SECTIONS 3 & 4: DIAGNOSTICS + SMART MAINTENANCE (Asymmetric Bento) */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-28">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* 3. Intelligent Car Diagnostics */}
          <div className="lg:col-span-7 surface-obsidian rounded-3xl p-7 sm:p-9 flex flex-col justify-between space-y-8">
            <div className="space-y-4">
              <p className="text-xs font-mono tracking-wider text-sky-400">03 · Diagnostics</p>
              <h2 className="text-2xl sm:text-3xl font-display font-semibold text-white">
                {t.landing.sec3Title}
              </h2>
              <p className="text-slate-300 leading-relaxed">{t.landing.sec3Desc}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 border-t border-white/[0.08] pt-6">
              <div>
                <div className="text-xs font-mono text-sky-300">01</div>
                <div className="mt-2 text-sm font-semibold text-white">Safety First</div>
                <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                  {language === 'en'
                    ? 'Brakes, steering, overheating, or leaks trigger immediate road-safety instructions.'
                    : language === 'de'
                      ? 'Bei Brems-, Lenk- oder Hitzeproblemen folgen sofort konkrete Sicherheitswarnungen.'
                      : language === 'ru'
                        ? 'При опасных симптомах система сначала даёт рекомендации по безопасности движения.'
                        : 'При небезпечних симптомах система спершу надає інструкції з безпеки руху.'}
                </p>
              </div>
              <div>
                <div className="text-xs font-mono text-sky-300">02</div>
                <div className="mt-2 text-sm font-semibold text-white">Multimodal Input</div>
                <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                  {language === 'en'
                    ? 'Attach dashboard warning photos, invoice PDFs, or voice descriptions.'
                    : language === 'de'
                      ? 'Fotos von Warnleuchten, Rechnungen als PDF oder Spracheingabe analysieren.'
                      : language === 'ru'
                        ? 'Анализ текста, голоса, фотографий и PDF-смет автосервисов.'
                        : 'Аналіз тексту, голосу, фотографій та PDF-кошторисів автосервісів.'}
                </p>
              </div>
              <div>
                <div className="text-xs font-mono text-sky-300">03</div>
                <div className="mt-2 text-sm font-semibold text-white">Honest Scope</div>
                <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                  {t.common.safetyDisclaimer}
                </p>
              </div>
            </div>

            <div>
              <button
                type="button"
                onClick={() => setView('ai')}
                className="liquid-btn-glass px-5 py-2.5 rounded-xl text-xs font-medium cursor-pointer"
              >
                {t.hero.ctaTryAi}
              </button>
            </div>
          </div>

          {/* 4. Smart Maintenance */}
          <div className="lg:col-span-5 surface-graphite rounded-3xl p-7 sm:p-9 flex flex-col justify-between space-y-8">
            <div className="space-y-4">
              <p className="text-xs font-mono tracking-wider text-sky-400">04 · {t.nav.maintenance}</p>
              <h2 className="text-2xl sm:text-3xl font-display font-semibold text-white">
                {t.landing.sec4Title}
              </h2>
              <p className="text-slate-300 leading-relaxed">{t.landing.sec4Desc}</p>
            </div>

            <div className="space-y-4 border-t border-white/[0.08] pt-6 text-sm">
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-white font-medium">Service A · Oil & Filter</span>
                <span className="font-mono text-xs text-sky-300 tabular-nums">60 000 km · OEM</span>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-white font-medium">Brake Discs & Fluid</span>
                <span className="font-mono text-xs text-amber-300 tabular-nums">AI Estimate</span>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-white font-medium">9G-TRONIC Transmission</span>
                <span className="font-mono text-xs text-slate-400 tabular-nums">65 000 km · AI</span>
              </div>
            </div>

            <div>
              <button
                type="button"
                onClick={() => setView('maintenance')}
                className="liquid-btn-glass px-5 py-2.5 rounded-xl text-xs font-medium cursor-pointer"
              >
                {t.landing.openModule}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* SECTIONS 5 & 6: SERVICE FINDER + DIGITAL GARAGE PASSPORT */}
      <section className="border-y border-white/[0.07] bg-[#070A10] py-20 lg:py-28">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-20">
          {/* 5. Service Finder */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-5">
              <p className="text-xs font-mono tracking-wider text-sky-400">05 · {t.nav.services}</p>
              <h2 className="text-3xl font-display font-semibold text-white">
                {t.landing.sec5Title}
              </h2>
              <p className="text-slate-300 leading-relaxed">{t.landing.sec5Desc}</p>

              <div className="flex flex-wrap gap-2 pt-2">
                {['Київ', 'Львів', 'Одеса', 'Дніпро'].map((city) => (
                  <button
                    key={city}
                    type="button"
                    onClick={() => setSelectedCity(city)}
                    className={`px-4 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                      selectedCity === city
                        ? 'bg-white/15 text-white border border-sky-400/40'
                        : 'bg-white/[0.03] text-slate-400 border border-white/[0.07] hover:text-white'
                    }`}
                  >
                    {city}
                  </button>
                ))}
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setView('services')}
                  className="liquid-btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-medium cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>{t.nav.services} ({selectedCity})</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="surface-obsidian rounded-3xl p-6 space-y-4">
                <div className="flex items-center justify-between text-xs text-slate-400 border-b border-white/[0.07] pb-3">
                  <span>{selectedCity} · Ukraine Network Preview</span>
                  <span className="font-mono text-amber-300">{t.common.demoTag}</span>
                </div>
                <div className="space-y-3 text-sm">
                  <div className="flex items-center justify-between py-2 border-b border-white/[0.06]">
                    <div>
                      <div className="font-medium text-white">DEMO — StarTech Automotive Hub</div>
                      <div className="text-xs text-slate-400">Mercedes-Benz · BMW · Audi · Verified Partner</div>
                    </div>
                    <span className="text-xs font-mono text-sky-300">Portal</span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-white/[0.06]">
                    <div>
                      <div className="font-medium text-white">DEMO — EuroDrive Precision Service</div>
                      <div className="text-xs text-slate-400">Suspension · Brakes · Hybrids · Verified Partner</div>
                    </div>
                    <span className="text-xs font-mono text-sky-300">Viber / Portal</span>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <div>
                      <div className="font-medium text-white">DEMO — Apex German Motors</div>
                      <div className="text-xs text-slate-400">Engine · Gearbox · Manual Outreach Fallback</div>
                    </div>
                    <span className="text-xs font-mono text-slate-400">Manual</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 6. Vehicle Management / Digital Passport */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 order-2 lg:order-1">
              <div className="rounded-3xl overflow-hidden border border-white/10 bg-[#090C12]">
                <div className="relative h-60 sm:h-72">
                  <img
                    src={ASSETS.garageSedan}
                    alt="Executive black sedan digital passport preview"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#090C12] via-transparent to-transparent" />
                </div>
                {primaryCar && (
                  <div className="p-6 space-y-4">
                    <div className="flex items-baseline justify-between gap-4">
                      <div>
                        <div className="text-xs font-mono text-sky-300">
                          Digital Vehicle Passport · {t.common.demoTag}
                        </div>
                        <h3 className="mt-1 text-xl font-display font-semibold text-white">
                          {primaryCar.make} {primaryCar.model} ({primaryCar.year})
                        </h3>
                      </div>
                      <span className="font-mono text-sm text-slate-200 tabular-nums">
                        {primaryCar.mileageKm.toLocaleString('uk-UA')} {t.common.km}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-4 border-t border-white/[0.08] pt-4 text-xs">
                      <div>
                        <div className="text-slate-500">Engine</div>
                        <div className="mt-1 text-slate-200 font-mono">{primaryCar.engineVolume} · {primaryCar.powerHp} hp</div>
                      </div>
                      <div>
                        <div className="text-slate-500">Gearbox</div>
                        <div className="mt-1 text-slate-200">{primaryCar.transmission}</div>
                      </div>
                      <div>
                        <div className="text-slate-500">Fuel</div>
                        <div className="mt-1 text-slate-200">{primaryCar.fuelType}</div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-6 order-1 lg:order-2 space-y-5">
              <p className="text-xs font-mono tracking-wider text-sky-400">06 · {t.nav.garage}</p>
              <h2 className="text-3xl font-display font-semibold text-white">
                {t.landing.sec6Title}
              </h2>
              <p className="text-slate-300 leading-relaxed">{t.landing.sec6Desc}</p>
              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setView('garage')}
                  className="liquid-btn-glass px-5 py-2.5 rounded-xl text-xs font-medium cursor-pointer"
                >
                  {t.nav.garage}
                </button>
                <button
                  type="button"
                  onClick={() => setView('expenses')}
                  className="liquid-btn-glass px-5 py-2.5 rounded-xl text-xs font-medium cursor-pointer"
                >
                  {t.nav.expenses}
                </button>
                <button
                  type="button"
                  onClick={() => setView('parts')}
                  className="liquid-btn-glass px-5 py-2.5 rounded-xl text-xs font-medium cursor-pointer"
                >
                  {t.nav.parts}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 7: HOW IT WORKS */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-24">
        <div className="max-w-2xl space-y-3">
          <p className="text-xs font-mono tracking-wider text-sky-400">07 · Workflow</p>
          <h2 className="text-3xl font-display font-semibold text-white">{t.landing.sec7Title}</h2>
          <p className="text-slate-300">{t.landing.sec7Desc}</p>
        </div>

        <div className="mt-12 grid grid-cols-1 md:grid-cols-4 gap-8 border-t border-white/[0.08] pt-8">
          {[
            {
              n: '01.',
              t: language === 'en' ? 'Add Vehicle Passport' : language === 'de' ? 'Fahrzeugpass anlegen' : language === 'ru' ? 'Создайте паспорт авто' : 'Створіть паспорт авто',
              d: language === 'en' ? 'Enter make, engine, mileage, and optional VIN.' : language === 'de' ? 'Marke, Motor, Kilometerstand und optionale FIN.' : language === 'ru' ? 'Укажите марку, двигатель, пробег и при желании VIN.' : 'Вкажіть марку, двигун, пробіг та за бажанням VIN.',
            },
            {
              n: '02.',
              t: language === 'en' ? 'Describe Symptom' : language === 'de' ? 'Symptom melden' : language === 'ru' ? 'Опишите задачу AI' : 'Опишіть задачу AI',
              d: language === 'en' ? 'Use text, voice, photos, or upload an estimate.' : language === 'de' ? 'Text, Sprache, Fotos oder Kostenvoranschlag teilen.' : language === 'ru' ? 'Голосом, текстом или загрузите фото и смету.' : 'Голосом, текстом або додайте фото чи кошторис.',
            },
            {
              n: '03.',
              t: language === 'en' ? 'Compare Real Offers' : language === 'de' ? 'Angebote vergleichen' : language === 'ru' ? 'Сравните предложения' : 'Порівняйте пропозиції',
              d: language === 'en' ? 'Review cost breakdown, warranty, and timeline.' : language === 'de' ? 'Kosten, Garantie und Termine transparent prüfen.' : language === 'ru' ? 'Анализ цен, запчастей, сроков и гарантии.' : 'Аналіз цін, запчастин, строків та гарантії.',
            },
            {
              n: '04.',
              t: language === 'en' ? 'Approve & Control' : language === 'de' ? 'Freigeben & steuern' : language === 'ru' ? 'Подтверждайте и контролируйте' : 'Погоджуйте і контролюйте',
              d: language === 'en' ? 'Authorize booking and any extra repair scope yourself.' : language === 'de' ? 'Nur Sie genehmigen Buchung und Zusatzarbeiten.' : language === 'ru' ? 'Ни одна запись и допработа не пройдёт без вас.' : 'Жоден запис чи допробота не пройде без вас.',
            },
          ].map((step) => (
            <div key={step.n} className="space-y-2.5">
              <div className="font-mono text-sm text-sky-400">{step.n}</div>
              <h3 className="text-base font-semibold text-white">{step.t}</h3>
              <p className="text-sm text-slate-400 leading-relaxed">{step.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 8: SECURITY & PRIVACY */}
      <section className="border-y border-white/[0.07] bg-[#070A10] py-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-4">
            <p className="text-xs font-mono tracking-wider text-sky-400">08 · Security & Control</p>
            <h2 className="text-3xl font-display font-semibold text-white">{t.landing.sec8Title}</h2>
            <p className="text-slate-300 leading-relaxed">{t.landing.sec8Desc}</p>
          </div>
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="surface-obsidian rounded-2xl p-5 space-y-2">
              <ShieldCheck className="w-5 h-5 text-sky-400" />
              <h3 className="text-sm font-semibold text-white">Supabase RLS & Data Isolation</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Strict per-owner row isolation for vehicles, documents, and quotes. Ready-to-apply PostgreSQL RLS schema included.
              </p>
            </div>
            <div className="surface-obsidian rounded-2xl p-5 space-y-2">
              <Lock className="w-5 h-5 text-sky-400" />
              <h3 className="text-sm font-semibold text-white">Mandatory Owner Consent</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                AI requires explicit approval before bookings, parts orders, extra expenses, or outbound messages. Voice agents disclose automation.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 9: SUBSCRIPTION PLANS */}
      <section id="pricing" className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-28 space-y-12">
        <div className="max-w-2xl space-y-3">
          <p className="text-xs font-mono tracking-wider text-sky-400">09 · {t.nav.pricing}</p>
          <h2 className="text-3xl font-display font-semibold text-white">{t.landing.sec9Title}</h2>
          <p className="text-slate-300">{t.landing.sec9Desc}</p>
          <p className="text-xs font-mono text-amber-300/90">{t.landing.demoPlanNote}</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {[
            {
              name: 'Free',
              audience: language === 'en' ? 'For individual owners' : language === 'de' ? 'Für Einzelfahrer' : language === 'ru' ? 'Для личного авто' : 'Для власника авто',
              price: '0 ₴',
              period: '/ міс. (DEMO)',
              highlight: false,
              features: [
                '1 Digital Vehicle Passport',
                'Standard AI Assistant & Safety Triage',
                'Maintenance & Document Reminders',
                'Service Finder Access',
              ],
              action: () => setView('auth'),
            },
            {
              name: 'Premium',
              audience: language === 'en' ? 'Full AI Repair Dispatcher' : language === 'de' ? 'Voller AI-Dispatcher' : language === 'ru' ? 'Полный AI-Диспетчер' : 'Повний AI-Диспетчер',
              price: '390 ₴',
              period: '/ міс. (DEMO)',
              highlight: true,
              features: [
                'Unlimited Vehicles in Garage',
                'Full 7-Step AI Repair Dispatcher',
                'AI Quote Comparison & Estimate Audit',
                'Repair History, Expense Analytics & Vault',
              ],
              action: () => setView('dispatcher'),
            },
            {
              name: 'Business',
              audience: language === 'en' ? 'For verified partner garages' : language === 'de' ? 'Für Partnerwerkstätten' : language === 'ru' ? 'Для партнёрских СТО' : 'Для партнерських СТО',
              price: '2 400 ₴',
              period: '/ міс. (DEMO)',
              highlight: false,
              features: [
                'Garage Partner Portal & Verification',
                'Structured Incoming Owner Briefs',
                'Estimate Builder & Repair Stage Updates',
                'Client Approval Logs & Analytics',
              ],
              action: () => setView('partner'),
            },
          ].map((plan) => (
            <div
              key={plan.name}
              className={`rounded-3xl p-7 flex flex-col justify-between space-y-8 ${
                plan.highlight ? 'liquid-glass border-sky-400/40' : 'surface-obsidian'
              }`}
            >
              <div className="space-y-5">
                <div>
                  <div className="text-xs font-mono text-sky-300">{plan.audience}</div>
                  <h3 className="mt-1 text-2xl font-display font-semibold text-white">{plan.name}</h3>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-display font-semibold text-white tabular-nums">
                    {plan.price}
                  </span>
                  <span className="text-xs text-slate-400">{plan.period}</span>
                </div>
                <ul className="space-y-3 border-t border-white/[0.08] pt-5 text-sm text-slate-300">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5">
                      <span className="text-sky-400 mt-0.5">—</span>
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={plan.action}
                className={`w-full py-3 rounded-xl text-sm font-medium cursor-pointer ${
                  plan.highlight ? 'liquid-btn-primary' : 'liquid-btn-glass'
                }`}
              >
                {t.nav.start}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 10: FAQ */}
      <section id="faq" className="border-t border-white/[0.07] bg-[#070A10] py-20">
        <div className="max-w-4xl mx-auto px-5 sm:px-8 space-y-8">
          <div className="space-y-2">
            <p className="text-xs font-mono tracking-wider text-sky-400">10 · {t.nav.faq}</p>
            <h2 className="text-3xl font-display font-semibold text-white">{t.landing.sec10Title}</h2>
          </div>

          <div className="divide-y divide-white/[0.08] border-y border-white/[0.08]">
            {faqItems.map((item, idx) => (
              <div key={item.q} className="py-5">
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                >
                  <span className="text-base font-medium text-white">{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                      openFaq === idx ? 'rotate-180 text-sky-300' : ''
                    }`}
                  />
                </button>
                {openFaq === idx && (
                  <p className="mt-3 text-sm text-slate-300 leading-relaxed pr-8">{item.a}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 11: QUIET ARCHITECTURAL FOOTER */}
      <footer className="border-t border-white/[0.08] bg-[#04060A] py-12">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div className="space-y-2">
            <BrandMark onClick={() => window.scrollTo({top: 0, behavior: 'smooth'})} size="sm" />
            <p className="text-xs font-mono text-slate-500">{t.brandTagline}</p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-400">
            <button type="button" onClick={() => setView('dashboard')} className="hover:text-white cursor-pointer">
              {t.nav.dashboard}
            </button>
            <button type="button" onClick={() => setView('dispatcher')} className="hover:text-white cursor-pointer">
              {t.nav.dispatcher}
            </button>
            <button type="button" onClick={() => setView('partner')} className="hover:text-white cursor-pointer">
              {t.nav.partner}
            </button>
            <button type="button" onClick={() => setView('admin')} className="hover:text-white cursor-pointer">
              {t.nav.admin}
            </button>
            <PWAInstallButton label={t.common.installApp} compact />
          </div>
        </div>
      </footer>
    </div>
  );
};
