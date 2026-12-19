// Jest setup shared by every test file.
// Supabase env so src/data/supabase.ts can be imported in tests (it never connects there).
process.env.EXPO_PUBLIC_SUPABASE_URL ??= 'http://127.0.0.1:55321';
process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ??= 'test-anon-key';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock factories must be synchronous
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
