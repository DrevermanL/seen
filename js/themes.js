// Kaartthema's: alleen de kleuren van de kaart, de rest van de app volgt licht/donker.
// 'auto' = de standaardkleuren van het app-thema.
export const MAP_THEMES = [
  { id: 'auto', n: 'Standaard' },
  {
    id: 'nacht', n: 'Nachtvlucht', dark: true,
    sea: '#0B1220', land: '#1E2A3A', border: '#2E3D52', coast: '#34485F', visited: '#F2B33D', visitedSoft: '#4F4221',
    region: '#F2B33D', wish: '#E46F8E', home: '#7FB2FF', halo: 'rgba(11,18,32,0.85)', grat: 'rgba(255,255,255,0.05)',
    glow: 'rgba(242,179,61,0.2)', space: '#0B1220', ink: '#EEF2F6', ink2: '#A6B2C2',
  },
  {
    id: 'aquarel', n: 'Aquarel',
    sea: '#CFE3EE', land: '#F8F6F1', border: '#C5CDD4', coast: '#9AB6C6', visited: '#4F86B8', visitedSoft: '#C5D8EA',
    region: '#4F86B8', wish: '#D98BA4', home: '#6C5BA8', halo: 'rgba(248,246,241,0.9)', grat: 'rgba(30,60,90,0.06)',
    glow: 'rgba(79,134,184,0.25)', space: '#EEF3F6', ink: '#1E2A38', ink2: '#56657A',
  },
  {
    id: 'terra', n: 'Terracotta',
    sea: '#E8DCC7', land: '#F5EBD9', border: '#CDB894', coast: '#BCA37A', visited: '#B5543C', visitedSoft: '#E6C3B2',
    region: '#B5543C', wish: '#6F8F5E', home: '#4F5E8C', halo: 'rgba(245,235,217,0.9)', grat: 'rgba(90,60,30,0.07)',
    glow: 'rgba(181,84,60,0.2)', space: '#F1E7D6', ink: '#3A2A1E', ink2: '#7A6450',
  },
  {
    id: 'jungle', n: 'Jungle',
    sea: '#D7E7DC', land: '#F6F7EE', border: '#BCCAB5', coast: '#97B59B', visited: '#2F7D4A', visitedSoft: '#BAD8C2',
    region: '#2F7D4A', wish: '#E0A32E', home: '#2A6F8F', halo: 'rgba(246,247,238,0.9)', grat: 'rgba(30,70,40,0.06)',
    glow: 'rgba(47,125,74,0.22)', space: '#EEF3EC', ink: '#1F2B22', ink2: '#5B6B5E',
  },
  {
    id: 'retro', n: 'Retro',
    sea: '#F0E3C8', land: '#FFF9EA', border: '#D9C7A0', coast: '#C9B385', visited: '#E2553A', visitedSoft: '#F4C3B5',
    region: '#E2553A', wish: '#2C9C93', home: '#2E4A7D', halo: 'rgba(255,249,234,0.92)', grat: 'rgba(120,90,40,0.07)',
    glow: 'rgba(226,85,58,0.2)', space: '#F6ECD8', ink: '#2B2118', ink2: '#7A6A55',
  },
  {
    id: 'mono', n: 'Inkt',
    sea: '#ECECEC', land: '#FFFFFF', border: '#CFCFCF', coast: '#B5B5B5', visited: '#1B1B1B', visitedSoft: '#C4C4C4',
    region: '#1B1B1B', wish: '#9A9A9A', home: '#5A5A5A', halo: 'rgba(255,255,255,0.92)', grat: 'rgba(0,0,0,0.05)',
    glow: 'rgba(0,0,0,0.12)', space: '#F2F2F2', ink: '#111111', ink2: '#666666',
  },
];
export const themeById = id => MAP_THEMES.find(t => t.id === id) || MAP_THEMES[0];
