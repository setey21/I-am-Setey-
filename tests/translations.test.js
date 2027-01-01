import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  certifications, experience, navItems, projects, skills,
} from '../src/data/content.js'
import { projects as fallbackProjects } from '../src/data/projects.js'
import { translations } from '../src/data/translations.js'
import { pageTranslations } from '../src/data/pageTranslations.js'

const locales = ['en', 'am', 'ti', 'om']
const expectedLanguages = {
  en: ['English', 'Amharic — Mother tongue', 'Tigrinya — Mother tongue'],
  am: ['እንግሊዝኛ', 'አማርኛ — የእናት ቋንቋ', 'ትግርኛ — የእናት ቋንቋ'],
  ti: ['እንግሊዝኛ', 'ኣማርኛ — ናይ ኣደ ቋንቋ', 'ትግርኛ — ናይ ኣደ ቋንቋ'],
  om: ['Afaan Ingiliffaa', 'Afaan Amaaraa — Afaan dhalootaa', 'Afaan Tigiree — Afaan dhalootaa'],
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
  it('provides complete, non-empty dictionaries for all four languages', () => {
    const englishShape = getShape(translations.en)

    for (const locale of locales) {
      assert.deepEqual(getShape(translations[locale]), englishShape, `${locale} has the same translation structure`)
      assert.ok(getTextValues(translations[locale]).every((value) => typeof value === 'string' && value.trim()), `${locale} has no empty translation entries`)
    }
    assert.notEqual(translations.am.navigation.home, translations.en.navigation.home)
    assert.notEqual(translations.ti.navigation.home, translations.en.navigation.home)
    assert.notEqual(translations.om.navigation.home, translations.en.navigation.home)
    assert.equal(translations.am.identity.name, 'ሰጠይ ብርሃነይ ሃፍቴ')
    assert.equal(translations.ti.identity.name, 'ሰጠይ ብርሃነይ ሃፍቴ')
    assert.notEqual(translations.om.hero.lead, translations.en.hero.lead)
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

  it('provides localized copy for every bundled fallback project and experience type', () => {
    const projectIds = fallbackProjects.map(({ id }) => id).sort()

    for (const locale of locales) {
      const translation = translations[locale]
      assert.deepEqual(Object.keys(translation.projects.fallbackProjects).sort(), projectIds)
      assert.deepEqual(Object.keys(translation.experience.types).sort(), ['Internship', 'Professional training'])
      for (const project of fallbackProjects) {
        const localizedProject = translation.projects.fallbackProjects[project.id]
        assert.ok(localizedProject.title.trim())
        assert.ok(localizedProject.category.trim())
        assert.ok(localizedProject.description.trim())
      }
    }
  })

  it('localizes portfolio search, project actions, and public empty states', () => {
    for (const locale of locales.slice(1)) {
      const translation = translations[locale]
      assert.notEqual(translation.about.biographyUnavailable, translations.en.about.biographyUnavailable)
      assert.notEqual(translation.skills.searchLabel, translations.en.skills.searchLabel)
      assert.notEqual(translation.projects.searchLabel, translations.en.projects.searchLabel)
      assert.notEqual(translation.projects.genericCategory, translations.en.projects.genericCategory)
      assert.notEqual(translation.projects.quickPreview, translations.en.projects.quickPreview)
      assert.notEqual(translation.projects.viewDetails, translations.en.projects.viewDetails)
      assert.notEqual(translation.projects.noResults, translations.en.projects.noResults)
      assert.notEqual(translation.certifications.empty, translations.en.certifications.empty)
      assert.notEqual(translation.testimonials.title, translations.en.testimonials.title)
    }
  })

  it('provides complete localized copy for standalone pages and password recovery', () => {
    const englishShape = getShape(pageTranslations.en)
    for (const locale of locales) {
      assert.deepEqual(getShape(pageTranslations[locale]), englishShape, `${locale} has the same page translation structure`)
      assert.ok(getTextValues(pageTranslations[locale]).every((value) => typeof value === 'string' && value.trim()), `${locale} has no empty page translation entries`)
    }
  })
})
