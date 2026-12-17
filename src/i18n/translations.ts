import type {Language} from '../types';

export interface LocaleDictionary {
  langName: string;
  brandTagline: string;
  nav: {
    platform: string;
    dispatcher: string;
    pricing: string;
    faq: string;
    start: string;
    dashboard: string;
    garage: string;
    ai: string;
    compare: string;
    services: string;
    maintenance: string;
    expenses: string;
    parts: string;
    documents: string;
    notifications: string;
    partner: string;
    admin: string;
    signIn: string;
    signOut: string;
    backToSite: string;
  };
  hero: {
    regionNote: string;
    title: string;
    subtitle: string;
    ctaStart: string;
    ctaTryAi: string;
    aiPromptPlaceholder: string;
    aiCoreLabel: string;
    aiCoreHint: string;
    ownerOnlyBadge: string;
  };
  landing: {
    sec1Title: string;
    sec1Desc: string;
    sec2Title: string;
    sec2Desc: string;
    sec3Title: string;
    sec3Desc: string;
    sec4Title: string;
    sec4Desc: string;
    sec5Title: string;
    sec5Desc: string;
    sec6Title: string;
    sec6Desc: string;
    sec7Title: string;
    sec7Desc: string;
    sec8Title: string;
    sec8Desc: string;
    sec9Title: string;
    sec9Desc: string;
    sec10Title: string;
    openModule: string;
    demoPlanNote: string;
  };
  common: {
    demoTag: string;
    liveTag: string;
    notConfigured: string;
    connected: string;
    save: string;
    cancel: string;
    delete: string;
    edit: string;
    add: string;
    search: string;
    primary: string;
    setPrimary: string;
    km: string;
    uah: string;
    ownerApprovalRequired: string;
    safetyDisclaimer: string;
    noFakeBookingNote: string;
    loading: string;
    installApp: string;
    offlineNotice: string;
  };
  auth: {
    title: string;
    subtitle: string;
    loginTab: string;
    registerTab: string;
    resetTab: string;
    email: string;
    password: string;
    fullName: string;
    city: string;
    roleOwner: string;
    rolePartner: string;
    consentLabel: string;
    submitLogin: string;
    submitRegister: string;
    submitReset: string;
    googleAuth: string;
    appleAuth: string;
    oauthNotConfigured: string;
    verifyEmailTitle: string;
    verifyEmailBtn: string;
    continueDemo: string;
  };
  dashboard: {
    welcome: string;
    primaryVehicle: string;
    quickAi: string;
    activeRequests: string;
    repairStatus: string;
    nextMaintenance: string;
    recentExpenses: string;
    aiHistory: string;
    quickActions: string;
    openDispatcher: string;
    openGarage: string;
    openCompare: string;
    openDocuments: string;
  };
  ai: {
    title: string;
    subtitle: string;
    listening: string;
    processing: string;
    responding: string;
    ready: string;
    voiceStart: string;
    voiceStop: string;
    attachFile: string;
    send: string;
    placeholder: string;
    newChat: string;
    historyTitle: string;
    speakToggle: string;
    prompts: string[];
  };
  dispatcher: {
    title: string;
    subtitle: string;
    steps: string[];
    selectVehicle: string;
    describeIssue: string;
    cityLabel: string;
    preferredTime: string;
    attachMedia: string;
    runAnalysis: string;
    approveOutreach: string;
    compareOffers: string;
    confirmBooking: string;
    extraWorkTitle: string;
    approveExtra: string;
    declineExtra: string;
  };
}

const uk: LocaleDictionary = {
  langName: 'Українська',
  brandTagline: 'YOUR CAR. YOUR AI. YOUR CONTROL.',
  nav: {
    platform: 'Платформа',
    dispatcher: 'AI-Диспетчер',
    pricing: 'Тарифи',
    faq: 'Питання',
    start: 'Почати',
    dashboard: 'Огляд',
    garage: 'Мій гараж',
    ai: 'My Car AI',
    compare: 'Порівняння СТО',
    services: 'Пошук СТО',
    maintenance: 'Обслуговування',
    expenses: 'Історія і витрати',
    parts: 'Запчастини',
    documents: 'Документи',
    notifications: 'Сповіщення',
    partner: 'Кабінет СТО',
    admin: 'Адмін-панель',
    signIn: 'Увійти',
    signOut: 'Вийти',
    backToSite: 'На головну',
  },
  hero: {
    regionNote: 'Україна · Підготовка до Європи (DE / EU)',
    title: 'Персональний AI-управляючий вашим автомобілем',
    subtitle:
      'Аналізує симптоми, знаходить перевірені СТО, збирає й порівнює кошториси, контролює ремонт і діє виключно в інтересах автовласника.',
    ctaStart: 'Почати роботу',
    ctaTryAi: 'Спробувати AI',
    aiPromptPlaceholder: 'Наприклад: з’явився стукіт у передній підвісці на нерівностях...',
    aiCoreLabel: 'My Car AI Core',
    aiCoreHint: 'Інтерактивний запуск — запитайте про авто або діагностику',
    ownerOnlyBadge: 'Працює на стороні власника, а не автосервісу',
  },
  landing: {
    sec1Title: 'Ваш персональний AI-менеджер автомобіля',
    sec1Desc: 'Єдиний інтелектуальний контур керування авто: від пробігу, ТО і документів до контролю кожного рахунку на СТО.',
    sec2Title: 'AI Repair Dispatcher — головна функція платформи',
    sec2Desc: 'Опишіть несправність один раз. AI сформує технічний бриф, підбере сервіси, підготує звернення, порівняє умови та запросить ваше підтвердження перед записом.',
    sec3Title: 'Інтелектуальна діагностика та перевірка кошторисів',
    sec3Desc: 'Оцінка симптомів із пріоритетом безпеки, розбір фото, відео й наряд-замовлень без підміни сертифікованої діагностики.',
    sec4Title: 'Розумне обслуговування та графік ТО',
    sec4Desc: 'Чітке розділення заводських інтервалів виробника та орієнтовних рекомендацій AI за реальним пробігом.',
    sec5Title: 'Інтерактивний пошук автосервісів',
    sec5Desc: 'Фільтрація за містом, маркою, спеціалізацією та статусом партнерства. Жодних вигаданих рейтингів.',
    sec6Title: 'Цифровий паспорт автомобіля та гараж',
    sec6Desc: 'Кілька авто в одному акаунті, історія ремонтів, витрати за рік, добір запчастин і захищене сховище документів.',
    sec7Title: 'Як працює My Car AI',
    sec7Desc: 'Прозорий 4-етапний цикл, у якому кожне фінансове або сервісне рішення затверджуєте ви.',
    sec8Title: 'Безпека, приватність і контроль власника',
    sec8Desc: 'Ізоляція даних Row Level Security у Supabase, серверний захист ключів і обов’язкова згода власника на будь-який запис чи додаткові роботи.',
    sec9Title: 'Тарифні плани платформи',
    sec9Desc: 'Прозора архітектура монетизації для автовласників та партнерських автосервісів.',
    sec10Title: 'Часті запитання',
    openModule: 'Відкрити модуль',
    demoPlanNote: 'Демонстраційні тарифи — реальні списання вимкнено до підключення платіжного шлюзу.',
  },
  common: {
    demoTag: 'DEMO',
    liveTag: 'LIVE',
    notConfigured: 'Не підключено',
    connected: 'Підключено',
    save: 'Зберегти',
    cancel: 'Скасувати',
    delete: 'Видалити',
    edit: 'Редагувати',
    add: 'Додати',
    search: 'Пошук',
    primary: 'Основне авто',
    setPrimary: 'Зробити основним',
    km: 'км',
    uah: 'грн',
    ownerApprovalRequired: 'Потрібне підтвердження власника',
    safetyDisclaimer: 'Попередній аналіз AI не замінює професійну технічну діагностику на СТО.',
    noFakeBookingNote: 'Реальні дзвінки та бронювання виконуються лише через підключені інтеграції після вашого підтвердження.',
    loading: 'Обробка...',
    installApp: 'Встановити додаток',
    offlineNotice: 'Офлайн-режим — використовуються локально збережені дані.',
  },
  auth: {
    title: 'Доступ до My Car AI',
    subtitle: 'Персональний кабінет власника, портал партнерських СТО та захищена автентифікація.',
    loginTab: 'Вхід',
    registerTab: 'Реєстрація',
    resetTab: 'Відновлення',
    email: 'Email',
    password: 'Пароль (мін. 8 символів)',
    fullName: 'Ім’я та прізвище',
    city: 'Місто',
    roleOwner: 'Власник авто',
    rolePartner: 'Партнер СТО',
    consentLabel: 'Погоджуюсь на обробку персональних даних та умови контролю рішень власником.',
    submitLogin: 'Увійти в кабінет',
    submitRegister: 'Створити акаунт',
    submitReset: 'Запросити код скидання',
    googleAuth: 'Продовжити з Google',
    appleAuth: 'Продовжити з Apple',
    oauthNotConfigured: 'OAuth-провайдер активується після підключення Supabase Auth (VITE_SUPABASE_URL).',
    verifyEmailTitle: 'Підтвердження Email',
    verifyEmailBtn: 'Підтвердити код',
    continueDemo: 'Увійти в інтерактивний DEMO-кабінет',
  },
  dashboard: {
    welcome: 'Панель керування автомобілем',
    primaryVehicle: 'Основний автомобіль',
    quickAi: 'Швидкий запуск AI Core',
    activeRequests: 'Активні звернення в СТО',
    repairStatus: 'Стан поточних ремонтів',
    nextMaintenance: 'Найближче ТО',
    recentExpenses: 'Останні витрати',
    aiHistory: 'Історія взаємодій AI',
    quickActions: 'Швидкі дії',
    openDispatcher: 'Запустити AI-Диспетчер',
    openGarage: 'Цифровий гараж',
    openCompare: 'Порівняти кошториси',
    openDocuments: 'Сховище документів',
  },
  ai: {
    title: 'My Car AI Core',
    subtitle: 'Інтелектуальний асистент із контекстом вашого автомобіля, пробігу та сервісної історії.',
    listening: 'Слухаю ваш голос...',
    processing: 'Аналізую дані автомобіля...',
    responding: 'Формую рекомендацію...',
    ready: 'Готовий до запиту',
    voiceStart: 'Голосовий ввід',
    voiceStop: 'Зупинити запис',
    attachFile: 'Фото / PDF',
    send: 'Надіслати',
    placeholder: 'Опишіть симптом, запитайте про ТО або надішліть кошторис на перевірку...',
    newChat: 'Нова розмова',
    historyTitle: 'Історія розмов',
    speakToggle: 'Голосові відповіді',
    prompts: [
      'У мене з’явився стукіт у підвісці на малих нерівностях',
      'Перевір, коли потрібно міняти масло та фільтри',
      'Скільки орієнтовно коштує заміна передніх гальмівних дисків і колодок?',
      'Перевір кошторис СТО: що може бути зайвим?',
    ],
  },
  dispatcher: {
    title: 'AI Repair Dispatcher',
    subtitle: 'Повний 7-кроковий цикл: від аналізу симптому до порівняння пропозицій СТО та контролю ремонту.',
    steps: [
      '1. Запит',
      '2. Аналіз AI',
      '3. Підбір СТО',
      '4. Звернення',
      '5. Пропозиції',
      '6. Підтвердження',
      '7. Супровід',
    ],
    selectVehicle: 'Оберіть автомобіль',
    describeIssue: 'Опишіть симптоми або завдання',
    cityLabel: 'Місто / локація',
    preferredTime: 'Зручний час візиту',
    attachMedia: 'Прикріпити фото або відео (імена файлів)',
    runAnalysis: 'Запустити AI-аналіз проблеми',
    approveOutreach: 'Підтвердити підготовку звернень у СТО',
    compareOffers: 'Відкрити повне порівняння пропозицій',
    confirmBooking: 'Підтвердити вибір СТО та запис',
    extraWorkTitle: 'Запит на додаткові роботи під час ремонту',
    approveExtra: 'Погодити додаткові роботи',
    declineExtra: 'Відхилити додаткові витрати',
  },
};

const ru: LocaleDictionary = {
  langName: 'Русский',
  brandTagline: 'YOUR CAR. YOUR AI. YOUR CONTROL.',
  nav: {
    platform: 'Платформа',
    dispatcher: 'AI-Диспетчер',
    pricing: 'Тарифы',
    faq: 'Вопросы',
    start: 'Начать',
    dashboard: 'Обзор',
    garage: 'Мой гараж',
    ai: 'My Car AI',
    compare: 'Сравнение СТО',
    services: 'Поиск СТО',
    maintenance: 'Обслуживание',
    expenses: 'История и расходы',
    parts: 'Запчасти',
    documents: 'Документы',
    notifications: 'Уведомления',
    partner: 'Кабинет СТО',
    admin: 'Админ-панель',
    signIn: 'Войти',
    signOut: 'Выйти',
    backToSite: 'На главную',
  },
  hero: {
    regionNote: 'Украина · Масштабирование на Германию и Европу',
    title: 'Персональный AI-управляющий вашим автомобилем',
    subtitle:
      'Анализирует симптомы, находит подходящие СТО, собирает и сравнивает сметы, контролирует ход ремонта и действует исключительно в интересах владельца.',
    ctaStart: 'Начать',
    ctaTryAi: 'Попробовать AI',
    aiPromptPlaceholder: 'Например: появился стук в передней подвеске на кочках...',
    aiCoreLabel: 'My Car AI Core',
    aiCoreHint: 'Интерактивный запуск — спросите про авто, смету или ТО',
    ownerOnlyBadge: 'Представляет интересы владельца, а не автосервиса',
  },
  landing: {
    sec1Title: 'Ваш персональный AI-управляющий автомобилем',
    sec1Desc: 'Единый интеллектуальный контур владения авто: пробег, обслуживание, документы, расходы и контроль каждого счёта СТО.',
    sec2Title: 'AI Repair Dispatcher — ключевая функция платформы',
    sec2Desc: 'Опишите неисправность один раз. AI структурирует задачу, подберёт сервисы, подготовит обращения, сравнит предложения и запросит ваше разрешение на запись.',
    sec3Title: 'Интеллектуальная диагностика и проверка смет',
    sec3Desc: 'Оценка симптомов с приоритетом безопасности, разбор фото, видео и смет без подмены подтверждённого диагноза мастера.',
    sec4Title: 'Умное обслуживание и график ТО',
    sec4Desc: 'Точное разделение заводских регламентов производителя и приблизительных рекомендаций AI с учётом пробега.',
    sec5Title: 'Интерактивный поиск автосервисов',
    sec5Desc: 'Фильтрация по городу, марке автомобиля, специализации и статусу партнёрства без вымышленных рейтингов.',
    sec6Title: 'Цифровой паспорт автомобиля и гараж',
    sec6Desc: 'Несколько автомобилей в одном профиле, история ремонтов, аналитика расходов, подбор запчастей и хранилище документов.',
    sec7Title: 'Как работает My Car AI',
    sec7Desc: 'Прозрачный процесс из 4 этапов, где каждое действие и расход подтверждает владелец.',
    sec8Title: 'Безопасность, приватность и контроль владельца',
    sec8Desc: 'Изоляция данных Row Level Security в Supabase, серверная защита ключей и обязательное согласие перед записью или допработами.',
    sec9Title: 'Тарифные планы',
    sec9Desc: 'Прозрачная модель подписки для автовладельцев и партнёрских автосервисов.',
    sec10Title: 'Частые вопросы',
    openModule: 'Открыть модуль',
    demoPlanNote: 'Демонстрационные тарифы — реальные списания отключены до настройки платёжного провайдера.',
  },
  common: {
    demoTag: 'DEMO',
    liveTag: 'LIVE',
    notConfigured: 'Не подключено',
    connected: 'Подключено',
    save: 'Сохранить',
    cancel: 'Отмена',
    delete: 'Удалить',
    edit: 'Изменить',
    add: 'Добавить',
    search: 'Поиск',
    primary: 'Основной автомобиль',
    setPrimary: 'Сделать основным',
    km: 'км',
    uah: 'грн',
    ownerApprovalRequired: 'Требуется подтверждение владельца',
    safetyDisclaimer: 'Предварительный анализ AI не является профессионально подтверждённым диагнозом.',
    noFakeBookingNote: 'Реальные звонки и бронирования выполняются только через подключённые интеграции после вашего подтверждения.',
    loading: 'Обработка...',
    installApp: 'Установить приложение',
    offlineNotice: 'Офлайн-режим — используются локально сохранённые данные.',
  },
  auth: {
    title: 'Доступ к My Car AI',
    subtitle: 'Личный кабинет автовладельца, портал партнёрских СТО и защищённая авторизация.',
    loginTab: 'Вход',
    registerTab: 'Регистрация',
    resetTab: 'Сброс пароля',
    email: 'Email',
    password: 'Пароль (мин. 8 символов)',
    fullName: 'Имя и фамилия',
    city: 'Город',
    roleOwner: 'Владелец авто',
    rolePartner: 'Партнёр СТО',
    consentLabel: 'Соглашаюсь на обработку персональных данных и правила подтверждения действий владельцем.',
    submitLogin: 'Войти в кабинет',
    submitRegister: 'Создать аккаунт',
    submitReset: 'Запросить код сброса',
    googleAuth: 'Продолжить с Google',
    appleAuth: 'Продолжить с Apple',
    oauthNotConfigured: 'OAuth-провайдер активируется после подключения Supabase Auth (VITE_SUPABASE_URL).',
    verifyEmailTitle: 'Подтверждение Email',
    verifyEmailBtn: 'Подтвердить код',
    continueDemo: 'Открыть интерактивный DEMO-кабинет',
  },
  dashboard: {
    welcome: 'Панель управления автомобилем',
    primaryVehicle: 'Главный автомобиль',
    quickAi: 'Быстрый запуск AI Core',
    activeRequests: 'Активные обращения в СТО',
    repairStatus: 'Состояние текущих ремонтов',
    nextMaintenance: 'Ближайшее обслуживание',
    recentExpenses: 'Последние расходы',
    aiHistory: 'История взаимодействий AI',
    quickActions: 'Быстрые действия',
    openDispatcher: 'Запустить AI-Диспетчер',
    openGarage: 'Цифровой гараж',
    openCompare: 'Сравнить предложения',
    openDocuments: 'Хранилище документов',
  },
  ai: {
    title: 'My Car AI Core',
    subtitle: 'Интеллектуальный ассистент с контекстом вашего автомобиля, пробега и истории обслуживания.',
    listening: 'Слушаю ваш голос...',
    processing: 'Анализирую данные автомобиля...',
    responding: 'Формирую ответ...',
    ready: 'Готов к запросу',
    voiceStart: 'Голосовой ввод',
    voiceStop: 'Остановить',
    attachFile: 'Фото / PDF',
    send: 'Отправить',
    placeholder: 'Опишите симптом, спросите про ТО или прикрепите смету на проверку...',
    newChat: 'Новый диалог',
    historyTitle: 'История разговоров',
    speakToggle: 'Голосовые ответы',
    prompts: [
      'У меня появился стук в подвеске на неровностях',
      'Проверь, когда менять масло и фильтры',
      'Узнай ориентировочную стоимость замены тормозов',
      'Проверь смету СТО, которую мне прислали',
    ],
  },
  dispatcher: {
    title: 'AI Repair Dispatcher',
    subtitle: 'Полный 7-шаговый сценарий: от анализа неисправности до сравнения предложений СТО и контроля ремонта.',
    steps: [
      '1. Заявка',
      '2. Анализ AI',
      '3. Подбор СТО',
      '4. Обращения',
      '5. Предложения',
      '6. Подтверждение',
      '7. Сопровождение',
    ],
    selectVehicle: 'Выберите автомобиль',
    describeIssue: 'Опишите неисправность',
    cityLabel: 'Город / местоположение',
    preferredTime: 'Удобное время визита',
    attachMedia: 'Прикрепить фото или видео',
    runAnalysis: 'Запустить AI-анализ проблемы',
    approveOutreach: 'Подтвердить подготовку обращений в СТО',
    compareOffers: 'Открыть полное сравнение предложений',
    confirmBooking: 'Подтвердить выбор СТО и запись',
    extraWorkTitle: 'Запрос на дополнительные работы в ходе ремонта',
    approveExtra: 'Подтвердить допработы',
    declineExtra: 'Отклонить дополнительные расходы',
  },
};

const de: LocaleDictionary = {
  langName: 'Deutsch',
  brandTagline: 'YOUR CAR. YOUR AI. YOUR CONTROL.',
  nav: {
    platform: 'Plattform',
    dispatcher: 'AI-Dispatcher',
    pricing: 'Tarife',
    faq: 'FAQ',
    start: 'Starten',
    dashboard: 'Übersicht',
    garage: 'Meine Garage',
    ai: 'My Car AI',
    compare: 'Angebotsvergleich',
    services: 'Werkstattfinder',
    maintenance: 'Wartung',
    expenses: 'Historie & Kosten',
    parts: 'Ersatzteile',
    documents: 'Dokumente',
    notifications: 'Mitteilungen',
    partner: 'Werkstatt-Portal',
    admin: 'Admin-Konsole',
    signIn: 'Anmelden',
    signOut: 'Abmelden',
    backToSite: 'Startseite',
  },
  hero: {
    regionNote: 'Ukraine · Expansion nach Deutschland & Europa',
    title: 'Ihr persönlicher KI-Manager für Ihr Fahrzeug',
    subtitle:
      'Analysiert Symptome, findet passende Werkstätten, vergleicht Kostenvoranschläge und handelt ausschließlich im Interesse des Fahrzeughalters.',
    ctaStart: 'Starten',
    ctaTryAi: 'KI testen',
    aiPromptPlaceholder: 'Beispiel: Klopfgeräusch an der Vorderachse bei Unebenheiten...',
    aiCoreLabel: 'My Car AI Core',
    aiCoreHint: 'Direktstart — fragen Sie zu Symptomen, Wartung oder Kostenvoranschlag',
    ownerOnlyBadge: 'Handelt ausschließlich im Interesse des Fahrzeughalters',
  },
  landing: {
    sec1Title: 'Ihr persönlicher KI-Fahrzeugmanager',
    sec1Desc: 'Eine zentrale Steuerungsplattform für Wartung, Dokumente, Ausgaben und transparente Werkstattkontrolle.',
    sec2Title: 'AI Repair Dispatcher — die Kernfunktion',
    sec2Desc: 'Beschreiben Sie das Problem einmal. Die KI erstellt ein technisches Briefing, findet Werkstätten, vergleicht Angebote und holt Ihre Freigabe ein.',
    sec3Title: 'Intelligente Voranalyse & Kostenvoranschlagsprüfung',
    sec3Desc: 'Sicherheitsorientierte Symptomanalyse und Prüfung von Rechnungen, ohne eine Fachdiagnose vor Ort zu ersetzen.',
    sec4Title: 'Smart Maintenance & Serviceplan',
    sec4Desc: 'Klare Trennung zwischen Herstellervorgaben und orientierenden KI-Empfehlungen nach Kilometerstand.',
    sec5Title: 'Interaktiver Werkstattfinder',
    sec5Desc: 'Suche nach Stadt, Marke, Spezialisierung und Partnerstatus. Keine erfundenen Bewertungen.',
    sec6Title: 'Digitaler Fahrzeugpass & Garage',
    sec6Desc: 'Mehrere Fahrzeuge verwalten, Reparaturhistorie, Jahreskosten, Teilekatalog und sicherer Dokumententresor.',
    sec7Title: 'So funktioniert My Car AI',
    sec7Desc: 'Ein transparenter 4-Schritte-Prozess mit voller Freigabekontrolle durch den Eigentümer.',
    sec8Title: 'Sicherheit, Datenschutz & Eigentümerkontrolle',
    sec8Desc: 'Row Level Security in Supabase, serverseitiger API-Schutz und ausdrückliche Zustimmung vor jeder Buchung oder Zusatzarbeit.',
    sec9Title: 'Abonnement-Pläne',
    sec9Desc: 'Klare Tarifstruktur für Fahrzeughalter und Partnerwerkstätten.',
    sec10Title: 'Häufig gestellte Fragen',
    openModule: 'Modul öffnen',
    demoPlanNote: 'Demonstrations-Tarife — reale Abrechnungen bleiben deaktiviert, bis ein Zahlungsanbieter verbunden ist.',
  },
  common: {
    demoTag: 'DEMO',
    liveTag: 'LIVE',
    notConfigured: 'Nicht verbunden',
    connected: 'Verbunden',
    save: 'Speichern',
    cancel: 'Abbrechen',
    delete: 'Löschen',
    edit: 'Bearbeiten',
    add: 'Hinzufügen',
    search: 'Suchen',
    primary: 'Hauptfahrzeug',
    setPrimary: 'Als Hauptfahrzeug festlegen',
    km: 'km',
    uah: 'UAH',
    ownerApprovalRequired: 'Freigabe des Eigentümers erforderlich',
    safetyDisclaimer: 'Eine vorläufige KI-Einschätzung ersetzt keine zertifizierte Werkstattdiagnose.',
    noFakeBookingNote: 'Echte Anrufe und Buchungen erfolgen nur über verbundene Integrationen nach Ihrer Freigabe.',
    loading: 'Verarbeitung...',
    installApp: 'App installieren',
    offlineNotice: 'Offline-Modus — lokal zwischengespeicherte Daten werden angezeigt.',
  },
  auth: {
    title: 'Zugang zu My Car AI',
    subtitle: 'Eigentümer-Dashboard, Werkstatt-Partnerportal und geschützte Authentifizierung.',
    loginTab: 'Anmelden',
    registerTab: 'Registrieren',
    resetTab: 'Passwort zurücksetzen',
    email: 'E-Mail',
    password: 'Passwort (mind. 8 Zeichen)',
    fullName: 'Vor- und Nachname',
    city: 'Stadt',
    roleOwner: 'Fahrzeughalter',
    rolePartner: 'Werkstatt-Partner',
    consentLabel: 'Ich stimme der Datenverarbeitung und den Freigaberegeln für Fahrzeughalter zu.',
    submitLogin: 'Anmelden',
    submitRegister: 'Konto erstellen',
    submitReset: 'Code anfordern',
    googleAuth: 'Mit Google fortfahren',
    appleAuth: 'Mit Apple fortfahren',
    oauthNotConfigured: 'OAuth wird nach Verbindung von Supabase Auth (VITE_SUPABASE_URL) aktiviert.',
    verifyEmailTitle: 'E-Mail bestätigen',
    verifyEmailBtn: 'Code bestätigen',
    continueDemo: 'Interaktives DEMO-Dashboard öffnen',
  },
  dashboard: {
    welcome: 'Fahrzeug-Kontrollzentrum',
    primaryVehicle: 'Hauptfahrzeug',
    quickAi: 'AI Core Schnellstart',
    activeRequests: 'Aktive Werkstattanfragen',
    repairStatus: 'Aktueller Reparaturstatus',
    nextMaintenance: 'Nächste Wartung',
    recentExpenses: 'Letzte Ausgaben',
    aiHistory: 'KI-Verlauf',
    quickActions: 'Schnellaktionen',
    openDispatcher: 'AI-Dispatcher starten',
    openGarage: 'Digitale Garage',
    openCompare: 'Angebote vergleichen',
    openDocuments: 'Dokumententresor',
  },
  ai: {
    title: 'My Car AI Core',
    subtitle: 'Ihr persönlicher KI-Assistent mit Fahrzeugkontext, Kilometerstand und Wartungshistorie.',
    listening: 'Höre zu...',
    processing: 'Analysiere Fahrzeugdaten...',
    responding: 'Erstelle Antwort...',
    ready: 'Bereit für Ihre Anfrage',
    voiceStart: 'Spracheingabe',
    voiceStop: 'Stoppen',
    attachFile: 'Foto / PDF',
    send: 'Senden',
    placeholder: 'Symptom beschreiben, Wartung prüfen oder Kostenvoranschlag hochladen...',
    newChat: 'Neuer Dialog',
    historyTitle: 'Gesprächsverlauf',
    speakToggle: 'Sprachausgabe',
    prompts: [
      'Ich höre ein Klopfen im Fahrwerk bei Bodenwellen',
      'Prüfe, wann der nächste Ölwechsel fällig ist',
      'Wie hoch sind die ungefähren Kosten für den Bremsenwechsel?',
      'Prüfe diesen Werkstatt-Kostenvoranschlag auf unnötige Posten',
    ],
  },
  dispatcher: {
    title: 'AI Repair Dispatcher',
    subtitle: 'Kompletter 7-Schritte-Workflow von der Problemanalyse bis zum Angebotsvergleich und Reparaturtracking.',
    steps: [
      '1. Auftrag',
      '2. KI-Analyse',
      '3. Werkstätten',
      '4. Kontakt',
      '5. Angebote',
      '6. Freigabe',
      '7. Begleitung',
    ],
    selectVehicle: 'Fahrzeug auswählen',
    describeIssue: 'Symptom oder Auftrag beschreiben',
    cityLabel: 'Stadt / Standort',
    preferredTime: 'Bevorzugter Termin',
    attachMedia: 'Fotos oder Videos anhängen',
    runAnalysis: 'KI-Problemanalyse starten',
    approveOutreach: 'Anfragen an Werkstätten freigeben',
    compareOffers: 'Vollständigen Vergleich öffnen',
    confirmBooking: 'Werkstattwahl & Termin bestätigen',
    extraWorkTitle: 'Freigabeanfrage für Zusatzarbeiten',
    approveExtra: 'Zusatzarbeiten genehmigen',
    declineExtra: 'Zusatzkosten ablehnen',
  },
};

const en: LocaleDictionary = {
  langName: 'English',
  brandTagline: 'YOUR CAR. YOUR AI. YOUR CONTROL.',
  nav: {
    platform: 'Platform',
    dispatcher: 'AI Dispatcher',
    pricing: 'Pricing',
    faq: 'FAQ',
    start: 'Start',
    dashboard: 'Dashboard',
    garage: 'My Garage',
    ai: 'My Car AI',
    compare: 'Compare Quotes',
    services: 'Service Finder',
    maintenance: 'Maintenance',
    expenses: 'History & Expenses',
    parts: 'Parts Finder',
    documents: 'Documents',
    notifications: 'Notifications',
    partner: 'Partner Portal',
    admin: 'Admin Console',
    signIn: 'Sign In',
    signOut: 'Sign Out',
    backToSite: 'Landing Page',
  },
  hero: {
    regionNote: 'Ukraine Launch · Built for Germany & Europe',
    title: 'Your Personal AI Car Manager & Repair Dispatcher',
    subtitle:
      'Analyzes symptoms, finds qualified service centers, collects and compares estimates, tracks repairs, and acts exclusively in the vehicle owner’s interest.',
    ctaStart: 'Start',
    ctaTryAi: 'Try AI',
    aiPromptPlaceholder: 'Example: knocking sound from front suspension over bumps...',
    aiCoreLabel: 'My Car AI Core',
    aiCoreHint: 'Interactive preview — ask about diagnostics, service, or estimates',
    ownerOnlyBadge: 'Represents the vehicle owner — never the repair shop',
  },
  landing: {
    sec1Title: 'Your Personal AI Car Manager',
    sec1Desc: 'One intelligent cockpit for vehicle records, maintenance schedules, service oversight, and total ownership cost.',
    sec2Title: 'AI Repair Dispatcher — The Core Advantage',
    sec2Desc: 'Describe an issue once. AI builds a structured technical brief, matches workshops, prepares outreach, compares offers, and waits for your explicit booking approval.',
    sec3Title: 'Intelligent Diagnostics & Estimate Review',
    sec3Desc: 'Safety-first symptom triage and invoice inspection without ever presenting preliminary insights as a certified diagnosis.',
    sec4Title: 'Smart Maintenance Schedules',
    sec4Desc: 'Clear separation between factory OEM schedules and approximate AI estimates based on mileage and powertrain.',
    sec5Title: 'Interactive Service Finder',
    sec5Desc: 'Filter by city, vehicle brand, specialization, and partnership verification. Zero fabricated ratings.',
    sec6Title: 'Digital Vehicle Passport & Garage',
    sec6Desc: 'Manage multiple vehicles, complete repair logs, annual expense analytics, parts lookup, and private document storage.',
    sec7Title: 'How My Car AI Works',
    sec7Desc: 'A transparent 4-step workflow where every booking and extra charge requires owner approval.',
    sec8Title: 'Security, Privacy & Owner Control',
    sec8Desc: 'Supabase Row Level Security isolation, server-side API protection, and mandatory consent before bookings or additional repairs.',
    sec9Title: 'Subscription Plans',
    sec9Desc: 'Clear pricing architecture for car owners and verified garage partners.',
    sec10Title: 'Frequently Asked Questions',
    openModule: 'Open Module',
    demoPlanNote: 'Demonstration plans — live billing remains disabled until a payment provider is configured.',
  },
  common: {
    demoTag: 'DEMO',
    liveTag: 'LIVE',
    notConfigured: 'Not configured',
    connected: 'Connected',
    save: 'Save',
    cancel: 'Cancel',
    delete: 'Delete',
    edit: 'Edit',
    add: 'Add',
    search: 'Search',
    primary: 'Primary Vehicle',
    setPrimary: 'Set Primary',
    km: 'km',
    uah: 'UAH',
    ownerApprovalRequired: 'Owner approval required',
    safetyDisclaimer: 'Preliminary AI analysis is not a certified mechanical diagnosis.',
    noFakeBookingNote: 'Live calls and bookings occur only through connected integrations after your explicit confirmation.',
    loading: 'Processing...',
    installApp: 'Install App',
    offlineNotice: 'Offline mode — showing locally cached data.',
  },
  auth: {
    title: 'Access My Car AI',
    subtitle: 'Owner dashboard, garage partner portal, and protected authentication.',
    loginTab: 'Sign In',
    registerTab: 'Register',
    resetTab: 'Reset Password',
    email: 'Email',
    password: 'Password (min. 8 characters)',
    fullName: 'Full Name',
    city: 'City',
    roleOwner: 'Car Owner',
    rolePartner: 'Garage Partner',
    consentLabel: 'I consent to data processing and owner-controlled authorization rules.',
    submitLogin: 'Sign In',
    submitRegister: 'Create Account',
    submitReset: 'Request Reset Code',
    googleAuth: 'Continue with Google',
    appleAuth: 'Continue with Apple',
    oauthNotConfigured: 'OAuth activates once Supabase Auth (VITE_SUPABASE_URL) is configured.',
    verifyEmailTitle: 'Email Verification',
    verifyEmailBtn: 'Verify Code',
    continueDemo: 'Open Interactive DEMO Dashboard',
  },
  dashboard: {
    welcome: 'Vehicle Command Dashboard',
    primaryVehicle: 'Primary Vehicle',
    quickAi: 'Quick Launch AI Core',
    activeRequests: 'Active Service Requests',
    repairStatus: 'Current Repair Status',
    nextMaintenance: 'Upcoming Maintenance',
    recentExpenses: 'Recent Expenses',
    aiHistory: 'AI Interaction History',
    quickActions: 'Quick Actions',
    openDispatcher: 'Launch AI Dispatcher',
    openGarage: 'Digital Garage',
    openCompare: 'Compare Quotes',
    openDocuments: 'Document Vault',
  },
  ai: {
    title: 'My Car AI Core',
    subtitle: 'Next-generation assistant aware of your vehicle, mileage, and service history.',
    listening: 'Listening...',
    processing: 'Analyzing vehicle context...',
    responding: 'Composing guidance...',
    ready: 'Ready for your request',
    voiceStart: 'Voice Input',
    voiceStop: 'Stop Listening',
    attachFile: 'Photo / PDF',
    send: 'Send',
    placeholder: 'Describe a symptom, check maintenance, or paste a repair estimate...',
    newChat: 'New Session',
    historyTitle: 'Conversation History',
    speakToggle: 'Voice Replies',
    prompts: [
      'I hear a knocking sound in the front suspension over bumps',
      'Check when my next oil and filter service is due',
      'What should front brake disc and pad replacement cost?',
      'Review this service center estimate for questionable items',
    ],
  },
  dispatcher: {
    title: 'AI Repair Dispatcher',
    subtitle: 'Complete 7-step flow from symptom analysis to side-by-side quote comparison and repair oversight.',
    steps: [
      '1. Intake',
      '2. AI Analysis',
      '3. Matching',
      '4. Outreach',
      '5. Quotes',
      '6. Approval',
      '7. Tracking',
    ],
    selectVehicle: 'Select Vehicle',
    describeIssue: 'Describe symptoms or repair task',
    cityLabel: 'City / Location',
    preferredTime: 'Preferred Appointment Window',
    attachMedia: 'Attach photos or video references',
    runAnalysis: 'Run AI Problem Analysis',
    approveOutreach: 'Approve Service Outreach Preparation',
    compareOffers: 'Open Full Quote Comparison',
    confirmBooking: 'Confirm Garage Selection & Booking',
    extraWorkTitle: 'Additional Repair Scope Request',
    approveExtra: 'Approve Additional Work',
    declineExtra: 'Decline Extra Charges',
  },
};

export const translations: Record<Language, LocaleDictionary> = {
  uk,
  ru,
  de,
  en,
};
