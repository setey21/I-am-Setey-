import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import {
  applyTheme,
  getInitialTheme,
  persistTheme,
  THEME_STORAGE_KEY,
} from '../src/utils/theme.js'

test('uses only valid saved theme values and defaults to light', () => {
  const saved = (value) => ({ getItem: (key) => key === THEME_STORAGE_KEY ? value : null })
  assert.equal(getInitialTheme(saved(null)), 'light')
  assert.equal(getInitialTheme(saved('dark')), 'dark')
  assert.equal(getInitialTheme(saved('light')), 'light')
  assert.equal(getInitialTheme(saved('invalid')), 'light')
})

test('localStorage failures do not prevent the light theme from rendering', () => {
  assert.equal(getInitialTheme({ getItem() { throw new Error('blocked') } }), 'light')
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
  assert.equal(meta.value, '#1F2022')
  assert.equal(applyTheme('light', root), 'light')
  assert.equal(root.dataset.theme, 'light')
  assert.equal(classes.has('dark'), false)
  assert.equal(meta.value, '#FFFFFF')
})

test('runs the saved-theme initializer before the Vite application and never checks OS theme', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8')
  assert.match(html, /<html lang="en" data-theme="light">/)
  assert.ok(html.indexOf("localStorage.getItem('theme')") < html.indexOf('<script type="module"'))
  assert.doesNotMatch(html, /matchMedia|prefers-color-scheme/)
})

test('uses a soft charcoal dark palette and matching browser theme color', async () => {
  const css = await readFile(new URL('../src/index.css', import.meta.url), 'utf8')
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8')
  assert.match(css, /--bg:\s*#1f2022/i)
  assert.match(css, /--bg-secondary:\s*#28292c/i)
  assert.match(css, /--card:\s*#2e2f32/i)
  assert.match(html, /theme === 'dark' \? '#1F2022'/)
})
