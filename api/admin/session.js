export default function handler(_req, res) {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Allow', 'GET')
  return res.status(410).json({
    error: 'This legacy session endpoint is retired. Use the database-backed admin API.',
  })
}
