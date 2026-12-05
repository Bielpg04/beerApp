// Public pages served by GitHub Pages from docs/ (Settings → Pages → main, /docs).
const PAGES = 'https://bielpg04.github.io/beerApp';

export const LEGAL_URLS = {
  privacy: `${PAGES}/legal/privacy.html`,
  terms: `${PAGES}/legal/terms.html`,
} as const;

/** WHO information about alcohol, for the responsible drinking notice. */
export const RESPONSIBLE_URL = 'https://www.who.int/health-topics/alcohol';

/** Beta feedback: a GitHub issue from the beta-feedback template. */
export const FEEDBACK_URL = 'https://github.com/Bielpg04/beerApp/issues/new?template=5-beta-feedback.yml';
