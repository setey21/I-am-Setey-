import { skillDisplayOrderForSubmission } from './skillDisplayOrder.js'

export function skillFormPayload(form, { existingSkill = null, orderWasChanged = false } = {}) {
  const body = {
    category_id: form.get('category_id'),
    name: form.get('name'),
    description: form.get('description'),
    is_featured: form.get('is_featured') === 'on',
    is_published: form.get('is_published') === 'on',
  }
  const displayOrder = form.get('display_order')
  const orderChanged = existingSkill
    ? Number(displayOrder) !== Number(existingSkill.display_order)
    : orderWasChanged
  const validatedOrder = skillDisplayOrderForSubmission(displayOrder, orderChanged)
  if (validatedOrder !== undefined) body.display_order = validatedOrder
  return body
}
