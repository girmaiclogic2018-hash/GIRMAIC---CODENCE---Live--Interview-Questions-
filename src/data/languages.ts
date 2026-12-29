export interface LanguageOption {
  code: string;
  name: string;
  nativeName: string;
  group: 'ethiopian' | 'international';
  greetingHint: string;
  fillerWords: string[];
  rtl?: boolean;
  isCjk?: boolean;
}

export const ETHIOPIAN_LANGUAGES: LanguageOption[] = [
  {
    code: 'am',
    name: 'Amharic',
    nativeName: 'አማርኛ',
    group: 'ethiopian',
    greetingHint: 'ሰላም',
    fillerWords: ['ማለት', 'ያው', 'እንደ', 'እሺ', 'እ...', 'አ...'],
  },
  {
    code: 'om',
    name: 'Afaan Oromo',
    nativeName: 'Afaan Oromoo',
    group: 'ethiopian',
    greetingHint: 'Akkam',
    fillerWords: ['jechuun', 'akkas', 'ee', 'kaa', 'um', 'uh'],
  },
  {
    code: 'so',
    name: 'Somali',
    nativeName: 'Soomaali',
    group: 'ethiopian',
    greetingHint: 'Salaan',
    fillerWords: ['yacni', 'dee', 'haye', 'um', 'uh'],
  },
  {
    code: 'ti',
    name: 'Tigrigna',
    nativeName: 'ትግርኛ',
    group: 'ethiopian',
    greetingHint: 'ሰላም',
    fillerWords: ['ማለት', 'እሞ', 'እሺ', 'ሕራይ'],
  },
  {
    code: 'wal',
    name: 'Wolayta',
    nativeName: 'Wolayttatto (ወላይትኛ)',
    group: 'ethiopian',
    greetingHint: 'Saro',
    fillerWords: ['um', 'uh', 'yaa', 'qassi'],
  },
  {
    code: 'sgw',
    name: 'Gurage',
    nativeName: 'ጉራግኛ (Guragigna)',
    group: 'ethiopian',
    greetingHint: 'ሰላም',
    fillerWords: ['ማለት', 'እ...', 'ያው', 'um'],
  },
  {
    code: 'sid',
    name: 'Sidama',
    nativeName: 'Sidaamu Afoo (ሲዳምኛ)',
    group: 'ethiopian',
    greetingHint: 'Keerunnino',
    fillerWords: ['um', 'uh', 'tini', 'yee'],
  },
  {
    code: 'gmv',
    name: 'Gamo',
    nativeName: 'Gamotstso (ጋሞኛ)',
    group: 'ethiopian',
    greetingHint: 'Saro',
    fillerWords: ['um', 'uh', 'qassi', 'hega'],
  },
  {
    code: 'stv',
    name: 'Silte',
    nativeName: 'ስልጤኛ (Silt’e)',
    group: 'ethiopian',
    greetingHint: 'ሰላም / Assalamu alaikum',
    fillerWords: ['ማለት', 'እ...', 'um', 'uh'],
  },
  {
    code: 'aa',
    name: 'Afar',
    nativeName: 'Qafaraf (አፋርኛ)',
    group: 'ethiopian',
    greetingHint: 'Assalamu alaikum / Maqaanin',
    fillerWords: ['um', 'uh', 'yee', 'kaa'],
  },
];

export const INTERNATIONAL_LANGUAGES: LanguageOption[] = [
  {
    code: 'en',
    name: 'English',
    nativeName: 'English',
    group: 'international',
    greetingHint: 'Hello',
    fillerWords: ['you know', 'kind of', 'sort of', 'i mean', 'so yeah', 'basically', 'actually', 'literally', 'like', 'um', 'uh', 'er'],
  },
  {
    code: 'zh',
    name: 'Mandarin Chinese',
    nativeName: '中文',
    group: 'international',
    greetingHint: '你好',
    fillerWords: ['那个', '就是', '然后', '嗯', '啊'],
    isCjk: true,
  },
  {
    code: 'hi',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    group: 'international',
    greetingHint: 'नमस्ते',
    fillerWords: ['मतलब', 'अरे', 'यार', 'तो', 'उम्म'],
  },
  {
    code: 'es',
    name: 'Spanish',
    nativeName: 'Español',
    group: 'international',
    greetingHint: 'Hola',
    fillerWords: ['o sea', 'digamos', 'este', 'bueno', 'pues', 'eh'],
  },
  {
    code: 'ar',
    name: 'Arabic',
    nativeName: 'العربية',
    group: 'international',
    greetingHint: 'مرحباً',
    fillerWords: ['يعني', 'آه', 'طيب', 'بصراحة', 'أمم'],
    rtl: true,
  },
  {
    code: 'fr',
    name: 'French',
    nativeName: 'Français',
    group: 'international',
    greetingHint: 'Bonjour',
    fillerWords: ['du coup', 'en fait', 'euh', 'ben', 'genre'],
  },
  {
    code: 'bn',
    name: 'Bengali',
    nativeName: 'বাংলা',
    group: 'international',
    greetingHint: 'নমস্কার / আসসালামু আলাইকুম',
    fillerWords: ['মানে', 'আসলে', 'ইয়ে', 'উম'],
  },
  {
    code: 'pt',
    name: 'Portuguese',
    nativeName: 'Português',
    group: 'international',
    greetingHint: 'Olá',
    fillerWords: ['tipo assim', 'né', 'tipo', 'então', 'éh'],
  },
  {
    code: 'ru',
    name: 'Russian',
    nativeName: 'Русский',
    group: 'international',
    greetingHint: 'Здравствуйте',
    fillerWords: ['как бы', 'ну', 'типа', 'короче', 'ээ'],
  },
  {
    code: 'ur',
    name: 'Urdu',
    nativeName: 'اردو',
    group: 'international',
    greetingHint: 'السلام علیکم',
    fillerWords: ['مطلب', 'یعنی', 'تو', 'امم'],
    rtl: true,
  },
  {
    code: 'id',
    name: 'Indonesian',
    nativeName: 'Bahasa Indonesia',
    group: 'international',
    greetingHint: 'Halo',
    fillerWords: ['maksudnya', 'kayak', 'gitu', 'ee', 'nah'],
  },
  {
    code: 'sw',
    name: 'Swahili',
    nativeName: 'Kiswahili',
    group: 'international',
    greetingHint: 'Habari',
    fillerWords: ['yaani', 'kama', 'sasa', 'ehe'],
  },
  {
    code: 'de',
    name: 'German',
    nativeName: 'Deutsch',
    group: 'international',
    greetingHint: 'Hallo',
    fillerWords: ['sozusagen', 'eigentlich', 'ähm', 'äh', 'halt'],
  },
  {
    code: 'ja',
    name: 'Japanese',
    nativeName: '日本語',
    group: 'international',
    greetingHint: 'こんにちは',
    fillerWords: ['ええと', 'えっと', 'あの', 'なんか', 'まあ'],
    isCjk: true,
  },
  {
    code: 'tr',
    name: 'Turkish',
    nativeName: 'Türkçe',
    group: 'international',
    greetingHint: 'Merhaba',
    fillerWords: ['yani', 'işte', 'şey', 'hani', 'ee'],
  },
  {
    code: 'ko',
    name: 'Korean',
    nativeName: '한국어',
    group: 'international',
    greetingHint: '안녕하세요',
    fillerWords: ['그러니까', '그냥', '음', '어', '뭐'],
  },
];

export const ALL_LANGUAGES: LanguageOption[] = [
  ...ETHIOPIAN_LANGUAGES,
  ...INTERNATIONAL_LANGUAGES,
];

export function getLanguageByCode(code?: string): LanguageOption {
  return ALL_LANGUAGES.find((l) => l.code === code) || INTERNATIONAL_LANGUAGES[0];
}
