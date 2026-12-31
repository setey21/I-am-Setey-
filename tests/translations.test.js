import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  certifications, experience, navItems, projects, skills,
} from '../src/data/content.js'
import { translations } from '../src/data/translations.js'

const locales = ['en', 'am', 'ti', 'om']
const expectedLanguages = {
  en: ['English', 'Amharic — Mother tongue', 'Tigrinya — Mother tongue'],
  am: ['እንግሊዝኛ', 'አማርኛ — የእናት ቋንቋ', 'ትግርኛ — የእናት ቋንቋ'],
  ti: ['እንግሊዝኛ', 'ኣማርኛ — ናይ ኣደ ቋንቋ', 'ትግርኛ — ናይ ኣደ ቋንቋ'],
  om: ['English', 'Amharic — Mother tongue', 'Tigrinya — Mother tongue'],
}

function getShape(value) {
  if (Array.isArray(value)) return value.map(getShape)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, getShape(child)]))
  }
  return typeof value
}

function getTextValues(value) {
  if (Array.isArray(value)) return value.flatMap(getTextValues)
  if (value && typeof value === 'object') return Object.values(value).flatMap(getTextValues)
  return [value]
}

describe('portfolio translations', () => {
  it('provides complete, non-empty English, Amharic, and Tigrinya dictionaries', () => {
    const englishShape = getShape(translations.en)

    for (const locale of locales) {
      assert.deepEqual(getShape(translations[locale]), englishShape, `${locale} has the same translation structure`)
      assert.ok(getTextValues(translations[locale]).every((value) => typeof value === 'string' && value.trim()), `${locale} has no empty translation entries`)
    }
    assert.notEqual(translations.am.navigation.home, translations.en.navigation.home)
    assert.notEqual(translations.ti.navigation.home, translations.en.navigation.home)
    assert.equal(translations.am.identity.name, 'ሰጠይ ብርሃነይ ሃፍቴ')
    assert.equal(translations.ti.identity.name, 'ሰጠይ ብርሃነይ ሃፍቴ')
    for (const locale of locales) {
      assert.deepEqual(translations[locale].about.languages, expectedLanguages[locale])
    }
  })

  it('covers every content-driven navigation item, skill, experience, project, and certification', () => {
    for (const locale of locales) {
      const translation = translations[locale]
      assert.deepEqual(Object.keys(translation.navigation).sort(), navItems.map(([, id]) => id).sort())
      assert.deepEqual(Object.keys(translation.skills.categories).sort(), skills.map(({ category }) => category).sort())
      assert.deepEqual(Object.keys(translation.skills.descriptions).sort(), skills.map(({ category }) => category).sort())
      assert.equal(translation.experience.entries.length, experience.length)
      assert.equal(translation.projects.items.length, projects.length)
      assert.deepEqual(Object.keys(translation.projects.categories).sort(), [...new Set(projects.map(({ category }) => category))].sort())
      assert.equal(translation.certifications.items.length, certifications.length)
    }
  })
})
