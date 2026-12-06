export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Content-Type": "application/json; charset=utf-8"
    };

    if (request.method === "OPTIONS" && url.pathname === "/api/explain") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (url.pathname === "/api/explain" && request.method === "POST") {
      try {
        const apiKey = env.GEMINI_API_KEY;
        if (!apiKey) {
          return new Response(
            JSON.stringify({ error: "GEMINI_API_KEY is not configured." }),
            { status: 500, headers: corsHeaders }
          );
        }

        const body = await request.json();
        const { book, chapter, ref, text } = body || {};
        if (!text || typeof text !== "string") {
          return new Response(
            JSON.stringify({ error: "Missing hadith text." }),
            { status: 400, headers: corsHeaders }
          );
        }

        const prompt = `اشرح الحديث النبوي التالي بأسلوب عربي فصيح واضح ومطوّل ومفهوم، مقسّماً إلى فقرتين واضحتين:
1) قصة الحديث وسياقه كما ورد في كتب السنة.
2) شرح معناه وفوائده العملية.

الكتاب: ${book || "الصحيحين"}
الباب: ${chapter || ""}
المرجع: ${ref || ""}
الحديث: ${text}`;

        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
        const aiResp = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }]
          })
        });

        if (!aiResp.ok) {
          const errText = await aiResp.text();
          return new Response(
            JSON.stringify({ error: "Upstream AI error", details: errText }),
            { status: 502, headers: corsHeaders }
          );
        }

        const data = await aiResp.json();
        const explanation = (data?.candidates?.[0]?.content?.parts?.[0]?.text || "").trim();
        return new Response(JSON.stringify({ explanation }), { status: 200, headers: corsHeaders });
      } catch (err) {
        return new Response(
          JSON.stringify({ error: err.message || "Internal server error" }),
          { status: 500, headers: corsHeaders }
        );
      }
    }

    return env.ASSETS.fetch(request);
  }
};
