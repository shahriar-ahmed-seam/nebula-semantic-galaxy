/**
 * Color palette for file types.
 * Optimized for dark background visibility.
 */

export const FILE_TYPE_COLORS = {
  python:     { hex: '#3b82f6', r: 0.23, g: 0.51, b: 0.96 },  // Blue
  javascript: { hex: '#eab308', r: 0.92, g: 0.70, b: 0.03 },  // Yellow
  typescript: { hex: '#2563eb', r: 0.15, g: 0.39, b: 0.92 },  // Deep Blue
  react:      { hex: '#06b6d4', r: 0.02, g: 0.71, b: 0.83 },  // Cyan
  java:       { hex: '#f97316', r: 0.98, g: 0.45, b: 0.09 },  // Orange
  c:          { hex: '#8b5cf6', r: 0.55, g: 0.36, b: 0.96 },  // Purple
  cpp:        { hex: '#a855f7', r: 0.66, g: 0.33, b: 0.97 },  // Light Purple
  rust:       { hex: '#f97316', r: 0.98, g: 0.45, b: 0.09 },  // Orange
  golang:     { hex: '#14b8a6', r: 0.08, g: 0.72, b: 0.65 },  // Teal
  web:        { hex: '#f43f5e', r: 0.96, g: 0.25, b: 0.37 },  // Rose
  docs:       { hex: '#22c55e', r: 0.13, g: 0.77, b: 0.37 },  // Green
  pdf:        { hex: '#ef4444', r: 0.94, g: 0.27, b: 0.27 },  // Red
  config:     { hex: '#64748b', r: 0.39, g: 0.45, b: 0.55 },  // Slate
  other:      { hex: '#94a3b8', r: 0.58, g: 0.64, b: 0.72 },  // Gray
}

export function getFileColor(fileType) {
  return FILE_TYPE_COLORS[fileType] || FILE_TYPE_COLORS.other
}

export function getFileColorHex(fileType) {
  return getFileColor(fileType).hex
}

/**
 * Format bytes to human readable string.
 */
export function formatBytes(bytes) {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
}

/**
 * Truncate a file path for display.
 */
export function truncatePath(path, maxLen = 60) {
  if (!path || path.length <= maxLen) return path
  const parts = path.replace(/\\/g, '/').split('/')
  if (parts.length <= 3) return path
  return `.../${parts.slice(-3).join('/')}`
}

/**
 * Get file icon emoji based on type.
 */
export function getFileIcon(fileType) {
  const icons = {
    python: '🐍',
    javascript: '📜',
    typescript: '🔷',
    react: '⚛️',
    java: '☕',
    c: '⚙️',
    cpp: '⚙️',
    rust: '🦀',
    golang: '🐹',
    web: '🌐',
    docs: '📝',
    pdf: '📕',
    config: '⚙️',
    other: '📄',
  }
  return icons[fileType] || '📄'
}
