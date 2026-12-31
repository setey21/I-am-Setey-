export function hasVerifiedAdminSession(payload) {
  return payload?.authenticated === true
}
