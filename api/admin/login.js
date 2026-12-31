export default function handler(_req, res) {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Allow', 'POST')
  return res.status(410).json({
    error: 'This legacy login endpoint is retired. Use the database-backed admin login.',
  })
}
