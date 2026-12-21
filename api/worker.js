
/**
 * KINGSMAN API - Cloudflare Worker
 * Google Sheets secure connection
 *
 * Required Cloudflare Secrets:
 * GOOGLE_SCRIPT_URL
 * API_SECRET
 */

export default {
  async fetch(request, env) {
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS, GET",
      "Access-Control-Allow-Headers": "Content-Type",
      "Cache-Control": "no-store"
    };

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders
      });
    }

    if (request.method === "GET") {
      return Response.json({
        success: true,
        service: "Kingsman API",
        status: "running"
      }, { headers: corsHeaders });
    }

    if (request.method !== "POST") {
      return Response.json({
        success: false,
        error: "POST method required."
      }, { status: 405, headers: corsHeaders });
    }

    if (!env.GOOGLE_SCRIPT_URL || !env.API_SECRET) {
      return Response.json({
        success: false,
        error: "API configuration missing."
      }, { status: 500, headers: corsHeaders });
    }

    try {
      const incoming = await request.json();

      if (!incoming.action) {
        return Response.json({
          success: false,
          error: "Action is required."
        }, { status: 400, headers: corsHeaders });
      }

      const payload = {
        action: incoming.action,
        data: {
          ...(incoming.data || {}),
          sessionToken:
            incoming.sessionToken ||
            incoming.data?.sessionToken ||
            ""
        },
        apiSecret: env.API_SECRET
      };

      const upstream = await fetch(env.GOOGLE_SCRIPT_URL, {
        method: "POST",
        headers: {
          "Content-Type": "text/plain;charset=UTF-8"
        },
        body: JSON.stringify(payload),
        redirect: "follow"
      });

      const result = await upstream.text();

      return new Response(result, {
        status: upstream.ok ? 200 : 502,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json; charset=utf-8"
        }
      });

    } catch (error) {
      return Response.json({
        success: false,
        error: String(error.message || error)
      }, {
        status: 500,
        headers: corsHeaders
      });
    }
  }
};
