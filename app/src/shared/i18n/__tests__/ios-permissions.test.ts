// app.json and the iOS locale files live at the app root, outside the @/ alias.
const app = require('../../../../app.json');
const locales: Record<string, string>[] = [
  require('../../../../locales/permissions/ca.json'),
  require('../../../../locales/permissions/es.json'),
  require('../../../../locales/permissions/en.json'),
];

const KEYS = [
  'NSCameraUsageDescription',
  'NSPhotoLibraryUsageDescription',
  'NSLocationWhenInUseUsageDescription',
].sort();

it('translates the iOS permission texts to ca, es and en', () => {
  expect(app.expo.locales).toEqual({
    ca: './locales/permissions/ca.json',
    es: './locales/permissions/es.json',
    en: './locales/permissions/en.json',
  });
  for (const texts of locales) {
    expect(Object.keys(texts).sort()).toEqual(KEYS);
    for (const text of Object.values(texts)) expect(text).toMatch(/BeerApp/);
  }
});

it('lets iOS use those translations', () => {
  expect(app.expo.ios.infoPlist.CFBundleAllowMixedLocalizations).toBe(true);
});
