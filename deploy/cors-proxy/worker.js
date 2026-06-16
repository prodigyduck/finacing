/**
 * Cloudflare Workers CORS proxy for Yahoo Finance.
 *
 * Yahoo's quote API does not send permissive CORS headers, so the browser
 * cannot call it directly. This worker forwards the request and adds
 * `Access-Control-Allow-Origin: *`. Deploy to Cloudflare Workers (free tier)
 * and set VITE_YAHOO_CORS_PROXY to the worker URL at build time.
 *
 * Example: VITE_YAHOO_CORS_PROXY=https://yahoo-cors.example.workers.dev
 *   then the client requests `${PROXY}https://query1.finance.yahoo.com/v8/finance/chart/005930.KS`
 */

const YAHOO_HOSTS = [
  'query1.finance.yahoo.com',
  'query2.finance.yahoo.com',
]

export default {
  async fetch(request) {
    // Handle CORS preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        headers: corsHeaders(),
      })
    }

    const url = new URL(request.url)
    const target = url.pathname.replace(/^\//, '') + url.search
    const targetUrl = decodeURIComponent(target)

    // Only allow known Yahoo hosts (prevent open proxy abuse)
    let parsed
    try {
      parsed = new URL(targetUrl)
    } catch {
      return jsonError('Invalid target URL', 400)
    }
    if (!YAHOO_HOSTS.includes(parsed.hostname)) {
      return jsonError('Unsupported host', 403)
    }

    try {
      const resp = await fetch(targetUrl, {
        method: request.method,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const body = await resp.text()
      return new Response(body, {
        status: resp.status,
        headers: {
          ...corsHeaders(),
          'Content-Type': resp.headers.get('Content-Type') || 'application/json',
        },
      })
    } catch (e) {
      return jsonError(`Upstream error: ${e.message}`, 502)
    }
  },
}

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': '*',
  }
}

function jsonError(message, status) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { ...corsHeaders(), 'Content-Type': 'application/json' },
  })
}
