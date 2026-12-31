export async function submitAdminForm(
  event,
  {
    create,
    onSuccess,
    onError,
    formDataFactory = (form) => new FormData(form),
  },
) {
  const formElement = event.currentTarget
  event.preventDefault()
  const formData = formDataFactory(formElement)

  let result
  try {
    result = await create(formData)
  } catch (error) {
    onError(error)
    return false
  }

  formElement.reset()
  onSuccess(result)
  return true
}
