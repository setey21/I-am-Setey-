import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  certificationDeliveryPath,
  certificationStats,
  certificationTitle,
  certificationUploadTypeError,
  filterCertifications,
  hasCertificateDelivery,
} from '../src/utils/certificationManagement.js'

const certifications = [
  {
    name: { en: 'Cloud basics' },
    issuing_organization: 'Cloud Academy',
    category: 'Cloud',
    is_published: true,
    document_available: true,
    created_at: '2025-03-01T00:00:00Z',
  },
  {
    name: 'Security essentials',
    issuing_organization: 'Secure Org',
    category: 'Security',
    is_published: false,
    document_available: false,
    created_at: '2025-01-01T00:00:00Z',
  },
]

describe('certification management helpers', () => {
  it('handles an empty database response without inventing certification records', () => {
    assert.deepEqual(certificationStats([]), {
      total: 0,
      published: 0,
      drafts: 0,
      missingDocuments: 0,
      expired: 0,
      expiringSoon: 0,
    })
    assert.deepEqual(filterCertifications([], {}), [])
  })

  it('uses localized names and computes real publication and document totals', () => {
    assert.equal(certificationTitle(certifications[0]), 'Cloud basics')
    assert.deepEqual(certificationStats(certifications), {
      total: 2,
      published: 1,
      drafts: 1,
      missingDocuments: 1,
      expired: 0,
      expiringSoon: 0,
    })
    assert.equal(hasCertificateDelivery({ image_url: 'https://res.cloudinary.com/example/image/upload/cert.png' }), true)
    assert.deepEqual(certificationStats([{ is_published: true, document_available: false }]), {
      total: 1,
      published: 0,
      drafts: 0,
      missingDocuments: 1,
      expired: 0,
      expiringSoon: 0,
    })
  })

  it('counts expiration windows and filters by issue year and expiration status', () => {
    const items = [
      { issue_date: '2020-02-01', expiry_date: '2025-02-28' },
      { issue_date: '2021-02-01', expiry_date: '2025-01-31' },
      { issue_date: '2022-02-01', expiry_date: null },
    ]
    assert.deepEqual(certificationStats(items, '2025-02-01'), {
      total: 3,
      published: 0,
      drafts: 3,
      missingDocuments: 3,
      expired: 1,
      expiringSoon: 1,
    })
    assert.deepEqual(
      filterCertifications(items, {
        issueYear: '2020',
        expiration: 'expiring-soon',
        today: '2025-02-01',
      }),
      [items[0]],
    )
    assert.deepEqual(
      filterCertifications(items, { expiration: 'no-expiration', today: '2025-02-01' }),
      [items[2]],
    )
  })

  it('filters by issuer/title, publication state, and category then sorts', () => {
    assert.deepEqual(filterCertifications(certifications, {
      query: 'secure org',
      status: 'draft',
      category: 'Security',
    }).map(certificationTitle), ['Security essentials'])
    assert.deepEqual(filterCertifications(certifications, { sort: 'oldest' }).map(certificationTitle), [
      'Security essentials',
      'Cloud basics',
    ])
    assert.deepEqual(filterCertifications(certifications, { sort: 'title' }).map(certificationTitle), [
      'Cloud basics',
      'Security essentials',
    ])
  })

  it('maps certificate preview and download actions to their matching endpoints', () => {
    assert.equal(certificationDeliveryPath('cloud-foundations', 'preview'), '/public/certifications/cloud-foundations/preview')
    assert.equal(certificationDeliveryPath('cloud-foundations', 'download'), '/public/certifications/cloud-foundations/download')
  })

  it('keeps PDF files out of certificate image fields and validates matching file types', () => {
    assert.match(
      certificationUploadTypeError(
        { name: 'certificate.pdf', type: 'application/pdf' },
        'image',
      ),
      /Select PDFs in the Certificate PDF field/,
    )
    assert.equal(
      certificationUploadTypeError({ name: 'certificate.png', type: 'image/png' }, 'image'),
      null,
    )
    assert.equal(
      certificationUploadTypeError({ name: 'certificate.pdf', type: 'application/pdf' }, 'pdf'),
      null,
    )
    assert.notEqual(
      certificationUploadTypeError({ name: 'certificate.pdf', type: 'image/png' }, 'pdf'),
      null,
    )
  })
})
