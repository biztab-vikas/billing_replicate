/** Stable icon-name lookup for the icon identifiers stored in the dashboard JSON. */
const iconGlyphs: Record<string, string> = {
  'folder-kanban': '▣',
  'clipboard-list': '☷',
  'clock-history': '◷',
  upload: '⇧',
  'file-text': '▤',
  'message-square': '▱',
  bell: '♧',
  'chart-column': '▥',
  users: '♙',
  target: '◉',
  'folder-open': '↗',
  'file-search': '▤',
  'list-checks': '☷',
  plus: '＋',
  pencil: '✎',
  history: '◷',
  inbox: '▤',
  send: '➤',
  download: '↓',
  layers: '▤',
  'messages-square': '☷',
  'message-plus': '＋',
  reply: '↩',
  check: '✓',
  'user-plus': '♙',
  link: '↗',
  'clock-alert': '◷',
  'triangle-alert': '⚑',
  'clipboard-check': '✓',
  'circle-check': '✓',
  'rotate-ccw': '↶',
  'circle-x': '×',
};

export function iconGlyph(iconName?: string): string {
  return iconName ? iconGlyphs[iconName] ?? '◈' : '◈';
}
