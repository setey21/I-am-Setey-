export default function handler(_req, res) {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Allow', 'POST')
  return res.status(410).json({
    error: 'The legacy Blob upload endpoint is retired. Use authenticated media management.',
  })
}
