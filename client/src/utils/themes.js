export const ACCENT_THEMES = [
  {
    id: 'classic',
    name: 'Классика Яндекс',
    desc: 'Тёплый жёлтый акцент',
    swatch: '#FFDB4D',
    darkHint: false
  },
  {
    id: 'cyberpunk',
    name: 'Киберпанк Неон',
    desc: 'Циановый неон + тёмный космос',
    swatch: '#22D3EE',
    darkHint: true
  },
  {
    id: 'emerald',
    name: 'Изумруд',
    desc: 'Свежий зелёный минимализм',
    swatch: '#34D399',
    darkHint: false
  },
  {
    id: 'amethyst',
    name: 'Аметист',
    desc: 'Фиолетовый неон',
    swatch: '#C084FC',
    darkHint: true
  }
];

const ACCENT_STORAGE_KEY = 'kira_accent_theme';

export function loadAccentTheme() {
  return localStorage.getItem(ACCENT_STORAGE_KEY) || 'classic';
}

export function applyAccentTheme(themeId) {
  const valid = ACCENT_THEMES.some((t) => t.id === themeId) ? themeId : 'classic';
  document.documentElement.setAttribute('data-accent', valid);
  localStorage.setItem(ACCENT_STORAGE_KEY, valid);
  const meta = document.querySelector('meta[name="theme-color"]');
  const found = ACCENT_THEMES.find((t) => t.id === valid);
  if (meta && found) meta.setAttribute('content', found.swatch);
  return valid;
}
