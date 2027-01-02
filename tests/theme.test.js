import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import {
  applyTheme,
  getInitialTheme,
  persistTheme,
  THEME_STORAGE_KEY,
} from '../src/utils/theme.js'

const contrastRatio = (foreground, background) => {
  const luminance = (hex) => {
    const channels = hex.match(/[a-f\d]{2}/gi).map((channel) => parseInt(channel, 16) / 255)
    const [red, green, blue] = channels.map((channel) => (
      channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
    ))
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue
  }
  const foregroundLuminance = luminance(foreground)
  const backgroundLuminance = luminance(background)
  return (Math.max(foregroundLuminance, backgroundLuminance) + 0.05)
    / (Math.min(foregroundLuminance, backgroundLuminance) + 0.05)
}

test('uses only valid saved theme values and defaults to dark', () => {
  const saved = (value) => ({ getItem: (key) => key === THEME_STORAGE_KEY ? value : null })
  assert.equal(getInitialTheme(saved(null)), 'dark')
  assert.equal(getInitialTheme(saved('dark')), 'dark')
  assert.equal(getInitialTheme(saved('light')), 'light')
  assert.equal(getInitialTheme(saved('invalid')), 'dark')
})

test('localStorage failures do not prevent the dark theme from rendering', () => {
  assert.equal(getInitialTheme({ getItem() { throw new Error('blocked') } }), 'dark')
  assert.equal(persistTheme('dark', { setItem() { throw new Error('blocked') } }), false)
})

test('persists and applies one normalized theme preference', () => {
  let savedKey
  let savedValue
  const storage = {
    setItem(key, value) {
      savedKey = key
      savedValue = value
    },
  }
  assert.equal(persistTheme('dark', storage), true)
  assert.equal(savedKey, 'theme')
  assert.equal(savedValue, 'dark')

  const classes = new Set()
  const meta = { value: '', setAttribute(_name, value) { this.value = value } }
  const root = {
    dataset: {},
    classList: {
      toggle(name, active) {
        if (active) classes.add(name)
        else classes.delete(name)
      },
    },
    ownerDocument: { querySelector: () => meta },
  }
  assert.equal(applyTheme('dark', root), 'dark')
  assert.equal(root.dataset.theme, 'dark')
  assert.equal(classes.has('dark'), true)
  assert.equal(meta.value, '#292A2D')
  assert.equal(applyTheme('light', root), 'light')
  assert.equal(root.dataset.theme, 'light')
  assert.equal(classes.has('dark'), false)
  assert.equal(meta.value, '#FFFFFF')
})

test('runs the saved-theme initializer before the Vite application and never checks OS theme', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8')
  assert.match(html, /<html lang="en" data-theme="dark">/)
  assert.match(html, /var theme = 'dark';/)
  assert.match(html, /savedTheme === 'light' \? 'light' : 'dark'/)
  assert.match(html, /catch \{\s*theme = 'dark';/)
  assert.ok(html.indexOf("localStorage.getItem('theme')") < html.indexOf('<script type="module"'))
  assert.doesNotMatch(html, /matchMedia|prefers-color-scheme/)
})

test('uses semantic dark-mode text colors with the existing charcoal palette', async () => {
  const css = await readFile(new URL('../src/index.css', import.meta.url), 'utf8')
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8')
  assert.match(css, /--bg:\s*#292a2d/i)
  assert.match(css, /--bg-secondary:\s*#323438/i)
  assert.match(css, /--card:\s*#3a3b40/i)
  assert.match(css, /--text-primary:\s*#f8fafc/i)
  assert.match(css, /--text-body:\s*#cbd5e1/i)
  assert.match(css, /--text-secondary:\s*#a3b1c2/i)
  assert.match(css, /--text-danger:\s*#fda4af/i)
  assert.match(css, /--type-h1:\s*clamp\(32px,/i)
  assert.match(css, /--type-h2:\s*clamp\(24px,/i)
  assert.match(css, /--type-body:\s*clamp\(15px,/i)
  assert.match(css, /--font-body:\s*"Times New Roman"/i)
  assert.match(css, /--font-heading:\s*"Space Grotesk"/i)
  assert.match(css, /--font-ui:\s*Inter/i)
  assert.match(css, /--font-mono:\s*"JetBrains Mono"/i)
  assert.match(css, /:root p\.prose-copy,[^{}]*\{[^}]*max-width:\s*none[^}]*text-align:\s*left/s)
  assert.match(css, /:root p\.prose-copy-sm\s*\{[^}]*max-width:\s*none[^}]*text-align:\s*left/s)
  assert.match(css, /:root p\.prose-document\s*\{[^}]*max-width:\s*none[^}]*text-align:\s*left/s)
  assert.doesNotMatch(css, /text-align:\s*justify/i)
  assert.match(html, /family=Inter:[^"]*display=swap/)
  assert.match(html, /theme === 'dark' \? '#292A2D'/)
})

test('keeps project detail and preview titles at balanced responsive sizes', async () => {
  const css = await readFile(new URL('../src/index.css', import.meta.url), 'utf8')
  assert.match(css, /:root \.project-detail-hero \.detail-hero-copy h1\s*\{[^}]*font-size:\s*clamp\(1\.875rem,\s*3vw,\s*3rem\)/s)
  assert.match(css, /:root \.project-detail-hero \.project-cover-fallback-copy h2\s*\{[^}]*font-size:\s*clamp\(1\.125rem,\s*1\.55vw,\s*1\.625rem\)/s)
})

test('keeps normal semantic text colors at WCAG AA contrast on theme surfaces', async () => {
  const css = await readFile(new URL('../src/index.css', import.meta.url), 'utf8')
  const lightTheme = css.match(/:root\s*\{([\s\S]*?)\n\}/)[1]
  const darkTheme = css.match(/:root\[data-theme='dark'\]\s*\{([\s\S]*?)\n\}/)[1]
  const readToken = (theme, name, fallback = theme) => {
    const pattern = new RegExp(`--${name}:\\s*(#[a-f\\d]{6}|var\\(--[\\w-]+\\))`, 'i')
    const value = theme.match(pattern)?.[1] || fallback.match(pattern)?.[1]
    assert.ok(value, `Expected --${name} in theme tokens`)
    return value.startsWith('var(') ? readToken(theme, value.slice(6, -1), fallback) : value
  }
  const textTokens = [
    'text-primary',
    'text-heading-secondary',
    'text-body',
    'text-secondary',
    'text-muted',
    'text-placeholder',
    'text-link',
    'text-success',
    'text-warning',
    'text-danger',
  ]

  for (const theme of [lightTheme, darkTheme]) {
    const surfaces = ['bg', 'bg-secondary', 'card'].map((name) => readToken(theme, name))
    for (const token of textTokens) {
      const color = readToken(theme, token, lightTheme)
      for (const surface of surfaces) {
        assert.ok(
          contrastRatio(color, surface) >= 4.5,
          `--${token} must meet 4.5:1 contrast against ${surface}`,
        )
      }
    }
  }
})
