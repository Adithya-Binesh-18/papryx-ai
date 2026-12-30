
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const MODEL = "gemini-3.8-flash";

const SYSTEM_PROMPT =
  "You extract clean text from question papers. Return only the extracted paper text — sections, questions, marks. Preserve numbering. Do not add commentary.";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");

    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");

    if (!supabaseUrl || !supabaseAnonKey) {
      throw new Error("Supabase environment variables are not configured");
    }

    const supabaseAuth = createClient(supabaseUrl, supabaseAnonKey);

    const { data: { user }, error: authError } =
      await supabaseAuth.auth.getUser(
        authHeader.replace(/^Bearer\s+/i, ""),
      );

    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");

    if (!GEMINI_API_KEY) {
      throw new Error("GEMINI_API_KEY not configured");
    }

    const { fileBase64, mimeType } = await req.json();

    if (
      typeof fileBase64 !== "string" ||
      !fileBase64 ||
      typeof mimeType !== "string" ||
      !mimeType
    ) {
      return new Response(
        JSON.stringify({ error: "fileBase64 and mimeType required" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const aiResp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        method: "POST",
        headers: {
          "x-goog-api-key": GEMINI_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: SYSTEM_PROMPT }],
          },
          contents: [
            {
              role: "user",
              parts: [
                {
                  text:
                    "Extract the full text of this question paper. Preserve question numbers, section headings, and marks notation.",
                },
                {
                  inlineData: {
                    mimeType,
                    data: fileBase64,
                  },
                },
              ],
            },
          ],
        }),
      },
    );

    if (aiResp.status === 429) {
      return new Response(
        JSON.stringify({
          error: "Rate limit reached. Try again shortly.",
        }),
        {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    if (aiResp.status === 403) {
      console.error("Gemini API access denied");
      return new Response(
        JSON.stringify({
          error: "Gemini API access denied. Check API key and permissions.",
        }),
        {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    if (!aiResp.ok) {
      const errorDetails = await aiResp.text();
      console.error("Gemini extraction error:", aiResp.status, errorDetails);

      return new Response(
        JSON.stringify({ error: "Extraction failed" }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const data = await aiResp.json();

    const text =
      data?.candidates?.[0]?.content?.parts
        ?.map((part: { text?: string }) => part.text ?? "")
        .join("") ?? "";

    if (!text) {
      console.error("Gemini returned no extracted text:", data?.promptFeedback);

      return new Response(
        JSON.stringify({ error: "No text could be extracted from this file." }),
        {
          status: 422,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    return new Response(JSON.stringify({ text }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("extract-paper error:", e);

    return new Response(
      JSON.stringify({
        error: e instanceof Error ? e.message : "Unknown error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
