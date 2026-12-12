import type {
  AcousticFeatures,
  TaggingSettings,
  TargetLanguage,
  TrackMetadata,
  WhisperLanguageCode,
} from '../types';

export interface LanguageSpec {
  name: TargetLanguage;
  iso639_2: string;
  iso639_1: string;
  whisperCode: WhisperLanguageCode;
  nativeLabel: string;
  family: string;
}

export const TARGET_LANGUAGES: LanguageSpec[] = [
  { name: 'English', iso639_2: 'eng', iso639_1: 'en', whisperCode: 'en', nativeLabel: 'English', family: 'Germanic' },
  { name: 'Spanish', iso639_2: 'spa', iso639_1: 'es', whisperCode: 'es', nativeLabel: 'Español', family: 'Romance' },
  { name: 'Mexican', iso639_2: 'spa', iso639_1: 'es-MX', whisperCode: 'es', nativeLabel: 'Español (México)', family: 'Regional Mexican' },
  { name: 'Chinese', iso639_2: 'zho', iso639_1: 'zh', whisperCode: 'zh', nativeLabel: '中文', family: 'Sino-Tibetan' },
  { name: 'German', iso639_2: 'deu', iso639_1: 'de', whisperCode: 'de', nativeLabel: 'Deutsch', family: 'Germanic' },
  { name: 'Russian', iso639_2: 'rus', iso639_1: 'ru', whisperCode: 'ru', nativeLabel: 'Русский', family: 'Slavic' },
  { name: 'Korean', iso639_2: 'kor', iso639_1: 'ko', whisperCode: 'ko', nativeLabel: '한국어', family: 'Koreanic' },
  { name: 'French', iso639_2: 'fra', iso639_1: 'fr', whisperCode: 'fr', nativeLabel: 'Français', family: 'Romance' },
  { name: 'Japanese', iso639_2: 'jpn', iso639_1: 'ja', whisperCode: 'ja', nativeLabel: '日本語', family: 'Japonic' },
  { name: 'Portuguese', iso639_2: 'por', iso639_1: 'pt', whisperCode: 'pt', nativeLabel: 'Português', family: 'Romance' },
  { name: 'Turkish', iso639_2: 'tur', iso639_1: 'tr', whisperCode: 'tr', nativeLabel: 'Türkçe', family: 'Turkic' },
  { name: 'Polish', iso639_2: 'pol', iso639_1: 'pl', whisperCode: 'pl', nativeLabel: 'Polski', family: 'Slavic' },
  { name: 'Catalan', iso639_2: 'cat', iso639_1: 'ca', whisperCode: 'ca', nativeLabel: 'Català', family: 'Romance' },
  { name: 'Dutch', iso639_2: 'nld', iso639_1: 'nl', whisperCode: 'nl', nativeLabel: 'Nederlands', family: 'Germanic' },
  { name: 'Arabic', iso639_2: 'ara', iso639_1: 'ar', whisperCode: 'ar', nativeLabel: 'العربية', family: 'Semitic' },
  { name: 'Swedish', iso639_2: 'swe', iso639_1: 'sv', whisperCode: 'sv', nativeLabel: 'Svenska', family: 'Germanic' },
  { name: 'Italian', iso639_2: 'ita', iso639_1: 'it', whisperCode: 'it', nativeLabel: 'Italiano', family: 'Romance' },
  { name: 'Indonesian', iso639_2: 'ind', iso639_1: 'id', whisperCode: 'id', nativeLabel: 'Bahasa Indonesia', family: 'Austronesian' },
  { name: 'Hindi', iso639_2: 'hin', iso639_1: 'hi', whisperCode: 'hi', nativeLabel: 'हिन्दी', family: 'Indo-Aryan' },
  { name: 'Finnish', iso639_2: 'fin', iso639_1: 'fi', whisperCode: 'fi', nativeLabel: 'Suomi', family: 'Uralic' },
  { name: 'Vietnamese', iso639_2: 'vie', iso639_1: 'vi', whisperCode: 'vi', nativeLabel: 'Tiếng Việt', family: 'Austroasiatic' },
  { name: 'Hebrew', iso639_2: 'heb', iso639_1: 'he', whisperCode: 'he', nativeLabel: 'עברית', family: 'Semitic' },
  { name: 'Ukrainian', iso639_2: 'ukr', iso639_1: 'uk', whisperCode: 'uk', nativeLabel: 'Українська', family: 'Slavic' },
  { name: 'Greek', iso639_2: 'ell', iso639_1: 'el', whisperCode: 'el', nativeLabel: 'Ελληνικά', family: 'Hellenic' },
  { name: 'Malay', iso639_2: 'msa', iso639_1: 'ms', whisperCode: 'ms', nativeLabel: 'Bahasa Melayu', family: 'Austronesian' },
  { name: 'Czech', iso639_2: 'ces', iso639_1: 'cs', whisperCode: 'cs', nativeLabel: 'Čeština', family: 'Slavic' },
  { name: 'Romanian', iso639_2: 'ron', iso639_1: 'ro', whisperCode: 'ro', nativeLabel: 'Română', family: 'Romance' },
  { name: 'Danish', iso639_2: 'dan', iso639_1: 'da', whisperCode: 'da', nativeLabel: 'Dansk', family: 'Germanic' },
  { name: 'Hungarian', iso639_2: 'hun', iso639_1: 'hu', whisperCode: 'hu', nativeLabel: 'Magyar', family: 'Uralic' },
  { name: 'Tamil', iso639_2: 'tam', iso639_1: 'ta', whisperCode: 'ta', nativeLabel: 'தமிழ்', family: 'Dravidian' },
  { name: 'Norwegian', iso639_2: 'nor', iso639_1: 'no', whisperCode: 'no', nativeLabel: 'Norsk', family: 'Germanic' },
  { name: 'Thai', iso639_2: 'tha', iso639_1: 'th', whisperCode: 'th', nativeLabel: 'ไทย', family: 'Kra-Dai' },
  { name: 'Urdu', iso639_2: 'urd', iso639_1: 'ur', whisperCode: 'ur', nativeLabel: 'اردو', family: 'Indo-Aryan' },
  { name: 'Croatian', iso639_2: 'hrv', iso639_1: 'hr', whisperCode: 'hr', nativeLabel: 'Hrvatski', family: 'Slavic' },
  { name: 'Bulgarian', iso639_2: 'bul', iso639_1: 'bg', whisperCode: 'bg', nativeLabel: 'Български', family: 'Slavic' },
  { name: 'Lithuanian', iso639_2: 'lit', iso639_1: 'lt', whisperCode: 'lt', nativeLabel: 'Lietuvių', family: 'Baltic' },
  { name: 'Latin', iso639_2: 'lat', iso639_1: 'la', whisperCode: 'la', nativeLabel: 'Latina', family: 'Italic' },
  { name: 'Maori', iso639_2: 'mri', iso639_1: 'mi', whisperCode: 'mi', nativeLabel: 'Māori', family: 'Austronesian' },
  { name: 'Malayalam', iso639_2: 'mal', iso639_1: 'ml', whisperCode: 'ml', nativeLabel: 'മലയാളം', family: 'Dravidian' },
  { name: 'Welsh', iso639_2: 'cym', iso639_1: 'cy', whisperCode: 'cy', nativeLabel: 'Cymraeg', family: 'Celtic' },
  { name: 'Slovak', iso639_2: 'slk', iso639_1: 'sk', whisperCode: 'sk', nativeLabel: 'Slovenčina', family: 'Slavic' },
  { name: 'Telugu', iso639_2: 'tel', iso639_1: 'te', whisperCode: 'te', nativeLabel: 'తెలుగు', family: 'Dravidian' },
  { name: 'Persian', iso639_2: 'fas', iso639_1: 'fa', whisperCode: 'fa', nativeLabel: 'فارسی', family: 'Iranian' },
  { name: 'Latvian', iso639_2: 'lav', iso639_1: 'lv', whisperCode: 'lv', nativeLabel: 'Latviešu', family: 'Baltic' },
  { name: 'Bengali', iso639_2: 'ben', iso639_1: 'bn', whisperCode: 'bn', nativeLabel: 'বাংলা', family: 'Indo-Aryan' },
  { name: 'Serbian', iso639_2: 'srp', iso639_1: 'sr', whisperCode: 'sr', nativeLabel: 'Српски', family: 'Slavic' },
  { name: 'Azerbaijani', iso639_2: 'aze', iso639_1: 'az', whisperCode: 'az', nativeLabel: 'Azərbaycan', family: 'Turkic' },
  { name: 'Slovenian', iso639_2: 'slv', iso639_1: 'sl', whisperCode: 'sl', nativeLabel: 'Slovenščina', family: 'Slavic' },
  { name: 'Kannada', iso639_2: 'kan', iso639_1: 'kn', whisperCode: 'kn', nativeLabel: 'ಕನ್ನಡ', family: 'Dravidian' },
  { name: 'Estonian', iso639_2: 'est', iso639_1: 'et', whisperCode: 'et', nativeLabel: 'Eesti', family: 'Uralic' },
  { name: 'Macedonian', iso639_2: 'mkd', iso639_1: 'mk', whisperCode: 'mk', nativeLabel: 'Македонски', family: 'Slavic' },
  { name: 'Breton', iso639_2: 'bre', iso639_1: 'br', whisperCode: 'br', nativeLabel: 'Brezhoneg', family: 'Celtic' },
  { name: 'Basque', iso639_2: 'eus', iso639_1: 'eu', whisperCode: 'eu', nativeLabel: 'Euskara', family: 'Language Isolate' },
  { name: 'Icelandic', iso639_2: 'isl', iso639_1: 'is', whisperCode: 'is', nativeLabel: 'Íslenska', family: 'Germanic' },
  { name: 'Armenian', iso639_2: 'hye', iso639_1: 'hy', whisperCode: 'hy', nativeLabel: 'Հայերեն', family: 'Armenian' },
  { name: 'Nepali', iso639_2: 'nep', iso639_1: 'ne', whisperCode: 'ne', nativeLabel: 'नेपाली', family: 'Indo-Aryan' },
  { name: 'Mongolian', iso639_2: 'mon', iso639_1: 'mn', whisperCode: 'mn', nativeLabel: 'Монгол', family: 'Mongolic' },
  { name: 'Bosnian', iso639_2: 'bos', iso639_1: 'bs', whisperCode: 'bs', nativeLabel: 'Bosanski', family: 'Slavic' },
  { name: 'Kazakh', iso639_2: 'kaz', iso639_1: 'kk', whisperCode: 'kk', nativeLabel: 'Қазақша', family: 'Turkic' },
  { name: 'Albanian', iso639_2: 'sqi', iso639_1: 'sq', whisperCode: 'sq', nativeLabel: 'Shqip', family: 'Indo-European' },
  { name: 'Swahili', iso639_2: 'swa', iso639_1: 'sw', whisperCode: 'sw', nativeLabel: 'Kiswahili', family: 'Niger-Congo' },
  { name: 'Galician', iso639_2: 'glg', iso639_1: 'gl', whisperCode: 'gl', nativeLabel: 'Galego', family: 'Romance' },
  { name: 'Marathi', iso639_2: 'mar', iso639_1: 'mr', whisperCode: 'mr', nativeLabel: 'मराठी', family: 'Indo-Aryan' },
  { name: 'Punjabi', iso639_2: 'pan', iso639_1: 'pa', whisperCode: 'pa', nativeLabel: 'ਪੰਜਾਬੀ', family: 'Indo-Aryan' },
  { name: 'Sinhala', iso639_2: 'sin', iso639_1: 'si', whisperCode: 'si', nativeLabel: 'සිංහල', family: 'Indo-Aryan' },
  { name: 'Khmer', iso639_2: 'khm', iso639_1: 'km', whisperCode: 'km', nativeLabel: 'ខ្មែរ', family: 'Austroasiatic' },
  { name: 'Shona', iso639_2: 'sna', iso639_1: 'sn', whisperCode: 'sn', nativeLabel: 'ChiShona', family: 'Niger-Congo' },
  { name: 'Yoruba', iso639_2: 'yor', iso639_1: 'yo', whisperCode: 'yo', nativeLabel: 'Yorùbá', family: 'Niger-Congo' },
  { name: 'Somali', iso639_2: 'som', iso639_1: 'so', whisperCode: 'so', nativeLabel: 'Soomaali', family: 'Cushitic' },
  { name: 'Afrikaans', iso639_2: 'afr', iso639_1: 'af', whisperCode: 'af', nativeLabel: 'Afrikaans', family: 'Germanic' },
  { name: 'Occitan', iso639_2: 'oci', iso639_1: 'oc', whisperCode: 'oc', nativeLabel: 'Occitan', family: 'Romance' },
  { name: 'Georgian', iso639_2: 'kat', iso639_1: 'ka', whisperCode: 'ka', nativeLabel: 'ქართული', family: 'Kartvelian' },
  { name: 'Belarusian', iso639_2: 'bel', iso639_1: 'be', whisperCode: 'be', nativeLabel: 'Беларуская', family: 'Slavic' },
  { name: 'Tajik', iso639_2: 'tgk', iso639_1: 'tg', whisperCode: 'tg', nativeLabel: 'Тоҷикӣ', family: 'Iranian' },
  { name: 'Sindhi', iso639_2: 'snd', iso639_1: 'sd', whisperCode: 'sd', nativeLabel: 'سنڌي', family: 'Indo-Aryan' },
  { name: 'Gujarati', iso639_2: 'guj', iso639_1: 'gu', whisperCode: 'gu', nativeLabel: 'ગુજરાતી', family: 'Indo-Aryan' },
  { name: 'Amharic', iso639_2: 'amh', iso639_1: 'am', whisperCode: 'am', nativeLabel: 'አማርኛ', family: 'Semitic' },
  { name: 'Yiddish', iso639_2: 'yid', iso639_1: 'yi', whisperCode: 'yi', nativeLabel: 'ייִדיש', family: 'Germanic' },
  { name: 'Lao', iso639_2: 'lao', iso639_1: 'lo', whisperCode: 'lo', nativeLabel: 'ລາວ', family: 'Kra-Dai' },
  { name: 'Uzbek', iso639_2: 'uzb', iso639_1: 'uz', whisperCode: 'uz', nativeLabel: 'Oʻzbekcha', family: 'Turkic' },
  { name: 'Faroese', iso639_2: 'fao', iso639_1: 'fo', whisperCode: 'fo', nativeLabel: 'Føroyskt', family: 'Germanic' },
  { name: 'Haitian Creole', iso639_2: 'hat', iso639_1: 'ht', whisperCode: 'ht', nativeLabel: 'Kreyòl Ayisyen', family: 'Creole' },
  { name: 'Pashto', iso639_2: 'pus', iso639_1: 'ps', whisperCode: 'ps', nativeLabel: 'پښتو', family: 'Iranian' },
  { name: 'Turkmen', iso639_2: 'tuk', iso639_1: 'tk', whisperCode: 'tk', nativeLabel: 'Türkmençe', family: 'Turkic' },
  { name: 'Nynorsk', iso639_2: 'nno', iso639_1: 'nn', whisperCode: 'nn', nativeLabel: 'Nynorsk', family: 'Germanic' },
  { name: 'Maltese', iso639_2: 'mlt', iso639_1: 'mt', whisperCode: 'mt', nativeLabel: 'Malti', family: 'Semitic' },
  { name: 'Sanskrit', iso639_2: 'san', iso639_1: 'sa', whisperCode: 'sa', nativeLabel: 'संस्कृतम्', family: 'Indo-Aryan' },
  { name: 'Luxembourgish', iso639_2: 'ltz', iso639_1: 'lb', whisperCode: 'lb', nativeLabel: 'Lëtzebuergesch', family: 'Germanic' },
  { name: 'Myanmar', iso639_2: 'mya', iso639_1: 'my', whisperCode: 'my', nativeLabel: 'မြန်မာ', family: 'Sino-Tibetan' },
  { name: 'Tibetan', iso639_2: 'bod', iso639_1: 'bo', whisperCode: 'bo', nativeLabel: 'བོད་ཡིག', family: 'Sino-Tibetan' },
  { name: 'Tagalog', iso639_2: 'tgl', iso639_1: 'tl', whisperCode: 'tl', nativeLabel: 'Tagalog', family: 'Austronesian' },
  { name: 'Malagasy', iso639_2: 'mlg', iso639_1: 'mg', whisperCode: 'mg', nativeLabel: 'Malagasy', family: 'Austronesian' },
  { name: 'Assamese', iso639_2: 'asm', iso639_1: 'as', whisperCode: 'as', nativeLabel: 'অসমীয়া', family: 'Indo-Aryan' },
  { name: 'Tatar', iso639_2: 'tat', iso639_1: 'tt', whisperCode: 'tt', nativeLabel: 'Татарча', family: 'Turkic' },
  { name: 'Hawaiian', iso639_2: 'haw', iso639_1: 'haw', whisperCode: 'haw', nativeLabel: 'ʻŌlelo Hawaiʻi', family: 'Austronesian' },
  { name: 'Lingala', iso639_2: 'lin', iso639_1: 'ln', whisperCode: 'ln', nativeLabel: 'Lingála', family: 'Niger-Congo' },
  { name: 'Hausa', iso639_2: 'hau', iso639_1: 'ha', whisperCode: 'ha', nativeLabel: 'Hausa', family: 'Afroasiatic' },
  { name: 'Bashkir', iso639_2: 'bak', iso639_1: 'ba', whisperCode: 'ba', nativeLabel: 'Башҡортса', family: 'Turkic' },
  { name: 'Javanese', iso639_2: 'jav', iso639_1: 'jw', whisperCode: 'jw', nativeLabel: 'Basa Jawa', family: 'Austronesian' },
  { name: 'Sundanese', iso639_2: 'sun', iso639_1: 'su', whisperCode: 'su', nativeLabel: 'Basa Sunda', family: 'Austronesian' },
];

export const LANGUAGE_BY_NAME: Record<string, LanguageSpec> = Object.fromEntries(
  TARGET_LANGUAGES.map((spec) => [spec.name, spec]),
);

export const WHISPER_CODES: WhisperLanguageCode[] = Array.from(
  new Set(TARGET_LANGUAGES.map((spec) => spec.whisperCode)),
);

export const WHISPER_CODE_TO_SPEC: Record<string, LanguageSpec> = Object.fromEntries(
  TARGET_LANGUAGES.filter((s) => s.name !== 'Mexican').map((s) => [s.whisperCode, s]),
);

export function getTlanValue(language: TargetLanguage, settings: TaggingSettings): string {
  if (settings.tlanFormat === 'full_name') {
    return language;
  }
  if (language === 'Mexican') {
    return settings.mexicanTlanMode === 'mex_custom' ? 'mex' : 'spa';
  }
  return LANGUAGE_BY_NAME[language]?.iso639_2 || language.slice(0, 3).toLowerCase();
}

const MEXICAN_LEXICAL_MARKERS = [
  'mexico', 'méxico', 'mexicano', 'mexicana', 'sinaloa', 'jalisco',
  'guadalajara', 'monterrey', 'oaxaca', 'michoacan', 'michoacán', 'chihuahua',
  'sonora', 'tijuana', 'culiacan', 'culiacán', 'mazatlan', 'mazatlán',
  'corrido', 'corridos', 'banda', 'mariachi', 'norteño', 'norteno',
  'ranchera', 'sierreño', 'sierreno', 'tumbado', 'tumbados', 'compa',
  'compita', 'plebe', 'plebes', 'morro', 'morra', 'wey', 'güey', 'guey',
  'chido', 'chida', 'chamba', 'troca', 'rancho', 'ranchito', 'cuate',
  'ándale', 'andale', 'órale', 'orale', 'carnal', 'feria', 'lana',
  'chela', 'tequila', 'mezcal', 'charro', 'aguila', 'águila', 'sierra',
  'chingón', 'chingon', 'no manches', 'qué onda', 'que onda', 'al cien',
  'viejo', 'viejón', 'viejon', 'pariente', 'paisano',
];

const MEXICAN_GENRE_HINTS = [
  'regional mexican', 'mexican', 'mariachi', 'banda', 'norteno', 'norteño',
  'corrido', 'ranchera', 'sierreno', 'sierreño', 'grupero', 'tejano', 'duranguense',
];

const SPANISH_NON_MEXICAN_MARKERS = [
  'vosotros', 'tío', 'tía', 'vale', 'madrid', 'barcelona', 'sevilla',
  'andalucía', 'flamenco', 'españa', 'espana', 'joder', 'ostia', 'hostia',
  'curro', 'guay', 'coche', 'móvil', 'piso', 'zumo', 'gilipollas',
];

export function disambiguateSpanishVsMexican(
  spanishProb: number,
  transcript: string,
  metadata: TrackMetadata,
  fileName: string,
  acoustic: AcousticFeatures,
): { spanishShare: number; mexicanShare: number; reason: string } {
  const haystack = `${transcript} ${metadata.title} ${metadata.artist} ${metadata.album} ${(metadata.genre ?? []).join(' ')} ${fileName}`.toLowerCase();

  let mexScore = 0;
  let espScore = 0;
  const reasons: string[] = [];

  const mexHits: string[] = [];
  for (const marker of MEXICAN_LEXICAL_MARKERS) {
    if (haystack.includes(marker)) {
      mexScore += 0.24;
      if (mexHits.length < 3) mexHits.push(marker);
    }
  }
  if (mexHits.length > 0) {
    reasons.push(`lexical/regional markers (${mexHits.join(', ')})`);
  }

  for (const genreHint of MEXICAN_GENRE_HINTS) {
    if ((metadata.genre ?? []).some((g) => g.toLowerCase().includes(genreHint))) {
      mexScore += 0.45;
      reasons.push(`genre cue (${genreHint})`);
      break;
    }
  }

  const espHits: string[] = [];
  for (const marker of SPANISH_NON_MEXICAN_MARKERS) {
    if (haystack.includes(marker)) {
      espScore += 0.25;
      if (espHits.length < 3) espHits.push(marker);
    }
  }
  if (espHits.length > 0) {
    reasons.push(`Peninsular/general Spanish markers (${espHits.join(', ')})`);
  }

  if (
    acoustic.lowMidEnergyRatio > 0.38 &&
    acoustic.spectralCentroidHz > 650 &&
    acoustic.spectralCentroidHz < 1850
  ) {
    mexScore += 0.14;
    if (reasons.length === 0) {
      reasons.push('brass/accordion low-mid harmonic profile');
    }
  } else {
    espScore += 0.12;
  }

  const total = mexScore + espScore;
  const mexRatio = total > 0 ? Math.min(0.92, Math.max(0.08, mexScore / total)) : 0.25;

  return {
    spanishShare: spanishProb * (1 - mexRatio),
    mexicanShare: spanishProb * mexRatio,
    reason:
      reasons.length > 0
        ? reasons.join('; ')
        : 'Defaulted to general Spanish (no Mexican regional markers detected)',
  };
}

export function getScriptBoosts(transcript: string): Partial<Record<TargetLanguage, number>> {
  const boosts: Partial<Record<TargetLanguage, number>> = {};
  if (!transcript) return boosts;

  const tamilCount = (transcript.match(/[\u0B80-\u0BFF]/g) || []).length;
  const teluguCount = (transcript.match(/[\u0C00-\u0C7F]/g) || []).length;
  const kannadaCount = (transcript.match(/[\u0C80-\u0CFF]/g) || []).length;
  const malayalamCount = (transcript.match(/[\u0D00-\u0D7F]/g) || []).length;
  const devanagariCount = (transcript.match(/[\u0900-\u097F]/g) || []).length;
  const hangulCount = (transcript.match(/[\uAC00-\uD7AF]/g) || []).length;
  const kanaCount = (transcript.match(/[\u3040-\u30FF]/g) || []).length;
  const cjkCount = (transcript.match(/[\u4E00-\u9FFF]/g) || []).length;
  const arabicCount = (transcript.match(/[\u0600-\u06FF]/g) || []).length;
  const cyrillicCount = (transcript.match(/[\u0400-\u04FF]/g) || []).length;

  if (tamilCount >= 3) boosts.Tamil = 0.25;
  if (teluguCount >= 3) boosts.Telugu = 0.25;
  if (kannadaCount >= 3) boosts.Kannada = 0.25;
  if (malayalamCount >= 3) boosts.Malayalam = 0.25;
  if (hangulCount >= 3) boosts.Korean = 0.25;
  if (kanaCount >= 3) boosts.Japanese = 0.25;
  else if (cjkCount >= 3) boosts.Chinese = 0.18;
  if (arabicCount >= 4) boosts.Arabic = 0.12;
  if (cyrillicCount >= 4) boosts.Russian = 0.10;

  if (devanagariCount >= 3) {
    const marathiSpecific = (transcript.match(/[\u0933\u0931]/g) || []).length;
    const marathiWords = /(आहे|नाही|माझ्या|तुझ्या|तुला|मला|झालं|येथे|कसं|काय)/u.test(transcript);
    if (marathiSpecific > 0 || marathiWords) {
      boosts.Marathi = 0.28;
    } else {
      boosts.Hindi = 0.14;
    }
  }

  return boosts;
}

const MMS_ISO3_TO_WHISPER: Record<string, WhisperLanguageCode> = {
  ...Object.fromEntries(
    TARGET_LANGUAGES.filter((s) => s.name !== 'Mexican').map((s) => [s.iso639_2, s.whisperCode]),
  ),
  cmn: 'zh',
  yue: 'zh',
  zlm: 'ms',
  swh: 'sw',
  nob: 'no',
  npi: 'ne',
  jav: 'jw',
  lvs: 'lv',
  arb: 'ar',
  pes: 'fa',
  als: 'sq',
  azj: 'az',
  uzn: 'uz',
  ekk: 'et',
};

export function mapMmsLabelToWhisperCode(label: string): WhisperLanguageCode | null {
  const clean = label.trim().toLowerCase();
  return MMS_ISO3_TO_WHISPER[clean] ?? null;
}

