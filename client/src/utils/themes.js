export const ACCENT_THEMES = [
  {
    id: 'kira-orange',
    name: 'Чёрно-оранжевый',
    desc: 'Фирменный стиль Kira OS',
    swatch: '#FF6B00',
    darkHint: true
  },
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
    desc: 'Циановый неон + космос',
    swatch: '#22D3EE',
    darkHint: true
  },
  {
    id: 'emerald',
    name: 'Изумруд',
    desc: 'Свежий зелёный',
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

export const VISUAL_STYLES = [
  { id: 'carbon', label: 'Kira OS Carbon' },
  { id: 'glass', label: 'Стекло Glass' },
  { id: 'minimal', label: 'Минимализм' }
];

const ACCENT_STORAGE_KEY = 'kira_accent_theme_v2';
const STYLE_STORAGE_KEY = 'kira_visual_style_v1';

export function loadAccentTheme() {
  return localStorage.getItem(ACCENT_STORAGE_KEY) || 'kira-orange';
}

export function applyAccentTheme(themeId) {
  const valid = ACCENT_THEMES.some((t) => t.id === themeId) ? themeId : 'kira-orange';
  document.documentElement.setAttribute('data-accent', valid);
  localStorage.setItem(ACCENT_STORAGE_KEY, valid);
  const meta = document.querySelector('meta[name="theme-color"]');
  const found = ACCENT_THEMES.find((t) => t.id === valid);
  if (meta && found) meta.setAttribute('content', found.swatch);
  return valid;
}

export function loadVisualStyle() {
  return localStorage.getItem(STYLE_STORAGE_KEY) || 'carbon';
}

export function applyVisualStyle(styleId) {
  const valid = VISUAL_STYLES.some((s) => s.id === styleId) ? styleId : 'carbon';
  document.documentElement.setAttribute('data-style', valid);
  localStorage.setItem(STYLE_STORAGE_KEY, valid);
  return valid;
}
