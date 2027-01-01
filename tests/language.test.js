import assert from 'node:assert/strict'
import test from 'node:test'
import { getInitialLanguage, persistLanguage } from '../src/i18n/language.js'

test('loads only supported saved languages and defaults to English', () => {
  const storageFor = (value) => ({ getItem: () => value })
  assert.equal(getInitialLanguage(storageFor('am')), 'am')
  assert.equal(getInitialLanguage(storageFor('ti')), 'ti')
  assert.equal(getInitialLanguage(storageFor('om')), 'om')
  assert.equal(getInitialLanguage(storageFor('invalid')), 'en')
  assert.equal(getInitialLanguage({ getItem() { throw new Error('blocked') } }), 'en')
})

test('persists supported language preferences without breaking when storage is unavailable', () => {
  let saved
  const storage = { setItem(key, value) { saved = [key, value] } }
  assert.equal(persistLanguage('om', storage), true)
  assert.deepEqual(saved, ['language', 'om'])
  assert.equal(persistLanguage('unsupported', storage), false)
  assert.equal(persistLanguage('am', { setItem() { throw new Error('blocked') } }), false)
})
