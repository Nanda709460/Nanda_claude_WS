const { loadApp, requireApp } = require('./setup/loadApp');

const THEME_KEY = 'ops-theme';

function themeOnPage(document) {
  return document.documentElement.getAttribute('data-theme');
}

describe('theme toggle (TODO-231)', () => {
  afterEach(() => {
    delete window.matchMedia;
    jest.restoreAllMocks();
  });

  test('AC-4: dark by default when nothing is stored, and the button offers light', async () => {
    const { document } = await loadApp();
    expect(themeOnPage(document)).toBe('dark');
    expect(document.getElementById('theme-toggle').textContent).toBe('Light theme');
  });

  test('AC-4: the OS colour setting is ignored, so a light OS still gets dark', async () => {
    const matchMedia = jest.fn((query) => ({
      matches: query === '(prefers-color-scheme: light)',
      media: query,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {}
    }));
    window.matchMedia = matchMedia;

    const { document } = await loadApp();

    expect(themeOnPage(document)).toBe('dark');
    expect(matchMedia).not.toHaveBeenCalled();
  });

  test('AC-4: an invalid stored value falls back to dark', async () => {
    const { document } = await loadApp({ localStorage: { [THEME_KEY]: 'blue' } });
    expect(themeOnPage(document)).toBe('dark');
    expect(document.getElementById('theme-toggle').textContent).toBe('Light theme');
  });

  test('AC-3: a saved light theme is restored on load', async () => {
    const { document } = await loadApp({ localStorage: { [THEME_KEY]: 'light' } });
    expect(themeOnPage(document)).toBe('light');
    expect(document.getElementById('theme-toggle').textContent).toBe('Dark theme');
  });

  test('AC-1: clicking the toggle switches the theme both ways and the label follows', async () => {
    const { document } = await loadApp();
    const toggle = document.getElementById('theme-toggle');

    toggle.click();
    expect(themeOnPage(document)).toBe('light');
    expect(toggle.textContent).toBe('Dark theme');

    toggle.click();
    expect(themeOnPage(document)).toBe('dark');
    expect(toggle.textContent).toBe('Light theme');
  });

  test('AC-3: a click saves the chosen theme', async () => {
    const { document } = await loadApp();
    document.getElementById('theme-toggle').click();
    expect(localStorage.getItem(THEME_KEY)).toBe('light');
    document.getElementById('theme-toggle').click();
    expect(localStorage.getItem(THEME_KEY)).toBe('dark');
  });

  test('storage that throws does not stop the app: the page is dark and still loads data', async () => {
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage disabled');
    });
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('storage disabled');
    });

    const { document } = await loadApp();

    expect(themeOnPage(document)).toBe('dark');
    expect(document.querySelector('#kpi-on-time .kpi-value').textContent).toBe('93.7%');

    document.getElementById('theme-toggle').click();
    expect(themeOnPage(document)).toBe('light');
  });

  test('normalizeTheme accepts only light and dark, and defaults to dark', () => {
    const { normalizeTheme } = requireApp();
    expect(normalizeTheme('light')).toBe('light');
    expect(normalizeTheme('dark')).toBe('dark');
    expect(normalizeTheme('blue')).toBe('dark');
    expect(normalizeTheme(null)).toBe('dark');
    expect(normalizeTheme(undefined)).toBe('dark');
  });
});
