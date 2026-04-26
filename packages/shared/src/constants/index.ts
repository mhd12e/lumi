export const SUPPORTED_L1_LANGUAGES = [
  'ar', // Arabic
  'es', // Spanish
  'zh', // Mandarin
  'hi', // Hindi
  'fr', // French
  'ur', // Urdu
  'tl', // Tagalog
] as const;

export type SupportedL1 = typeof SUPPORTED_L1_LANGUAGES[number];

export const MAX_FILE_SIZE_MB = 50;
export const SUPPORTED_FILE_TYPES = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain', 'image/jpeg', 'image/png'] as const;
