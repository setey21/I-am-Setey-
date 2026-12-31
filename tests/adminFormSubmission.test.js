import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { submitAdminForm } from '../src/utils/adminFormSubmission.js'

function createForm(values) {
  return {
    values: { ...values },
    resetCount: 0,
    reset() {
      this.resetCount += 1
      this.values = {}
    },
  }
}

for (const formName of ['skill', 'category']) {
  describe(`${formName} creation form`, () => {
    it('clears only after create succeeds and emits one success notification', async () => {
      const form = createForm({ name: `Test ${formName}` })
      const event = {
        currentTarget: form,
        preventDefaultCount: 0,
        preventDefault() { this.preventDefaultCount += 1 },
      }
      const notifications = []
      let finishCreate
      const submission = submitAdminForm(event, {
        formDataFactory: (capturedForm) => ({ ...capturedForm.values }),
        create: async (values) => {
          assert.deepEqual(values, { name: `Test ${formName}` })
          event.currentTarget = null
          return new Promise((resolve) => { finishCreate = resolve })
        },
        onSuccess: () => notifications.push('success'),
        onError: () => notifications.push('error'),
      })

      assert.equal(form.resetCount, 0)
      finishCreate({ item: { id: 'created-item' } })
      assert.equal(await submission, true)
      assert.equal(form.resetCount, 1)
      assert.deepEqual(form.values, {})
      assert.equal(event.preventDefaultCount, 1)
      assert.deepEqual(notifications, ['success'])
    })

    it('preserves values and reports failure when create rejects', async () => {
      const originalValues = { name: `Test ${formName}` }
      const form = createForm(originalValues)
      const notifications = []
      const result = await submitAdminForm({
        currentTarget: form,
        preventDefault() {},
      }, {
        formDataFactory: (capturedForm) => ({ ...capturedForm.values }),
        create: async () => { throw new Error('Save failed') },
        onSuccess: () => notifications.push('success'),
        onError: (error) => notifications.push(error.message),
      })

      assert.equal(result, false)
      assert.equal(form.resetCount, 0)
      assert.deepEqual(form.values, originalValues)
      assert.deepEqual(notifications, ['Save failed'])
    })
  })
}
