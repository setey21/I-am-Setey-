import test from 'node:test'
import assert from 'node:assert/strict'
import {
  cloudinaryResponsiveUrl,
  featuredProjectScreenshot,
  publishedProjectScreenshots,
  reorderProjectScreenshots,
} from '../src/utils/screenshotGallery.js'

test('public gallery excludes drafts and sorts published screenshots', () => {
  const result = publishedProjectScreenshots([
    { id: 'draft', public_url: '/draft.jpg', is_published: false, display_order: 0 },
    { id: 'second', public_url: '/second.jpg', is_published: true, display_order: 2 },
    { id: 'first', public_url: '/first.jpg', is_published: true, display_order: 1 },
  ])

  assert.deepEqual(result.map((item) => item.id), ['first', 'second'])
})

test('featured screenshot is selected before the first published image', () => {
  const featured = featuredProjectScreenshot([
    { id: 'first', public_url: '/first.jpg', display_order: 0, is_published: true },
    { id: 'featured', public_url: '/featured.jpg', display_order: 1, is_featured: true, is_published: true },
  ])

  assert.equal(featured.id, 'featured')
  assert.equal(featuredProjectScreenshot([]), null)
})

test('drag and drop reorder creates sequential display orders', () => {
  const result = reorderProjectScreenshots([
    { id: 'a', public_url: '/a.jpg', display_order: 0, is_published: true },
    { id: 'b', public_url: '/b.jpg', display_order: 1, is_published: true },
    { id: 'c', public_url: '/c.jpg', display_order: 2, is_published: true },
  ], 'c', 'a')

  assert.deepEqual(result.map((item) => item.id), ['c', 'a', 'b'])
  assert.deepEqual(result.map((item) => item.display_order), [0, 1, 2])
})

test('Cloudinary public URLs receive responsive delivery transformations only on Cloudinary', () => {
  assert.equal(
    cloudinaryResponsiveUrl(
      'https://res.cloudinary.com/demo/image/upload/v1/sbh-portfolio/projects/sample.jpg',
      900,
    ),
    'https://res.cloudinary.com/demo/image/upload/c_limit,w_900,q_auto,f_auto/v1/sbh-portfolio/projects/sample.jpg',
  )
  assert.equal(cloudinaryResponsiveUrl('/images/sample.jpg', 900), '/images/sample.jpg')
})
