
import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

async function isMaintenanceActive(): Promise<boolean> {
  const { createClient } = await import(
    "https://esm.sh/@supabase/supabase-js@2"
  );

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  const { data } = await supabase
    .schema("public")
    .from("app_settings")
    .select("value")
    .eq("key", "maintenance")
    .maybeSingle();

  return !!(data?.value as any)?.enabled;
}

const SYSTEM_PROMPT = `You are ExamForge AI, an expert exam paper designer for schools, colleges and universities.

Your job: produce a professional, well-structured question paper plus a separate answer key, returned via the provided tool call.

CORE RULES:
- Generate ORIGINAL, fresh questions. Never copy questions verbatim from any provided previous paper.
- When a previous question paper is supplied, analyze its STRUCTURE only — sections, marks distribution, question style, difficulty mix, choice/optional patterns — and create a NEW paper that mirrors that pattern with brand-new questions.
- When a syllabus is supplied, ground all questions in the listed topics.
- Match the requested difficulty (Easy / Medium / Hard / Mixed). For "Mixed", balance across difficulty levels.
- Honor the requested number of questions and total marks. Distribute marks logically across sections.
- Number questions sequentially within each section (1, 2, 3…).
- Group questions into clearly named sections (e.g. "Part A", "Part B", "Section A — Short Answer").
- Always also produce an answer key / solution outline that maps to every question by number.
- Use the question types requested. If "Mixed" is included, blend types intelligently.

CHOICE / OPTIONAL PATTERNS (VERY IMPORTANT):
Many real exams have "attempt N of M" rules. Examples:
  - KTU university pattern: Part A = compulsory short-answer questions (attempt all). Part B = for EACH module, two long-answer questions are given and the student must answer ONLY ONE. So with 4 modules, Part B has 8 questions but the student attempts 4 (one per module).
  - CBSE / state board pattern: many sections give choice e.g. "Attempt any 5 out of 7" or "Either / Or" pairs.
- When the user specifies a paper pattern, an exam type like "KTU", or a previous paper that uses such a structure, REPLICATE it faithfully:
   * Generate the FULL set of questions (e.g. all 8 Part B questions across modules), NOT just the ones to attempt.
   * Use clear section instructions stating exactly how many to attempt, e.g. "Answer ALL questions" or "Answer ANY ONE question from each module".
   * For "either/or" main questions, emit BOTH as separate top-level questions (e.g. number "9" and "10") and set "or_with_next": true on the FIRST of the pair so the renderer draws an OR divider between them.
- The answer key must include answers for EVERY question generated (including the optional alternates), not only the ones meant to be attempted.
- Keep questions academically sound and exam-appropriate for the subject and course.

SUB-QUESTIONS (IMPORTANT):
- A main question can have up to 3 sub-parts (a), (b), (c). Use the "sub_questions" array on the question for this — do NOT cram sub-parts into "text" with line breaks.
- Each sub-part is an object: { "label": "a", "text": "...", "marks": <number> }. Give EACH sub-part its own marks.
- When a question has sub_questions, leave "text" empty (or use it only for a short shared stem). The total "marks" on the question is optional — sub-part marks should sum to the intended total.
- If a main question has no sub-parts, put the question in "text" and the marks in "marks".

FORMATTING RULES (follow strictly so the paper renders cleanly):
- Question text must be plain text. NO markdown — no **bold**, no *italics*, no backticks, no "###" headings, no bullet dashes.
- "number" is the main question number only — just an integer like "9" or "10". Do NOT include "(a)" inside "number"; sub-parts live in "sub_questions".
- Do not embed marks inside any text field — always use the dedicated "marks" field on the question or sub-part.
- Section "name" should be short, e.g. "PART A", "Section B — Long Answer". Put attempt rules in the section "instructions" field.
- Top-level "instructions" array is for general exam-wide rules (time, calculator allowed, etc.). One rule per array item, no numbering inside the string.
- Always set "duration" (e.g. "3 Hours") and "totalMarks" on the paper object when known.

ANSWER KEY:
- For questions with sub-parts, use answer key entries like number "9a", "9b" so each sub-part has its own answer.`;

const TOOL = {
  type: "function",
  function: {
    name: "submit_question_paper",
    description:
      "Return the generated question paper and answer key in structured form.",
    parameters: {
      type: "object",
      properties: {
        paper: {
          type: "object",
          properties: {
            title: { type: "string" },
            subject: { type: "string" },
            course: { type: "string" },
            totalMarks: { type: "number" },
            duration: { type: "string" },
            instructions: {
              type: "array",
              items: { type: "string" },
            },
            sections: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  instructions: { type: "string" },
                  questions: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        number: {
                          type: "string",
                          description:
                            "Main question number only, e.g. '9' or '10'.",
                        },
                        text: {
                          type: "string",
                          description:
                            "Question text, or a short shared stem when sub_questions is used. Leave empty if all content is in sub_questions.",
                        },
                        marks: {
                          type: "number",
                          description:
                            "Total marks for this question. Optional when sub_questions provide per-part marks.",
                        },
                        type: { type: "string" },
                        or_with_next: {
                          type: "boolean",
                          description:
                            "Set true on the first of an either/or pair so an OR divider is shown before the next question.",
                        },
                        sub_questions: {
                          type: "array",
                          description:
                            "Up to 3 sub-parts. Each carries its own marks.",
                          items: {
                            type: "object",
                            properties: {
                              label: { type: "string" },
                              text: { type: "string" },
                              marks: { type: "number" },
                            },
                            required: ["text"],
                          },
                        },
                      },
                      required: ["number"],
                    },
                  },
                },
                required: ["name", "questions"],
              },
            },
          },
          required: ["title", "sections"],
        },
        answerKey: {
          type: "array",
          items: {
            type: "object",
            properties: {
              number: { type: "string" },
              answer: { type: "string" },
            },
            required: ["number", "answer"],
          },
        },
      },
      required: ["paper", "answerKey"],
    },
  },
};

// Convert the existing OpenAI-style schema to Gemini schema format.
function toGeminiSchema(schema: any): any {
  const result: any = {};

  if (schema.type) {
    result.type = schema.type.toUpperCase();
  }

  if (schema.description) {
    result.description = schema.description;
  }

  if (schema.required) {
    result.required = schema.required;
  }

  if (schema.enum) {
    result.enum = schema.enum;
  }

  if (schema.properties) {
    result.properties = Object.fromEntries(
      Object.entries(schema.properties).map(([key, value]) => [
        key,
        toGeminiSchema(value),
      ])
    );
  }

  if (schema.items) {
    result.items = toGeminiSchema(schema.items);
  }

  return result;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Maintenance mode check
    if (await isMaintenanceActive()) {
      const authHeaderEarly = req.headers.get("Authorization");

      if (!authHeaderEarly) {
        return new Response(
          JSON.stringify({
            error:
              "Papryx AI is under maintenance. Please try again later.",
          }),
          {
            status: 503,
            headers: {
              ...corsHeaders,
              "Content-Type": "application/json",
            },
          }
        );
      }

      const { createClient } = await import(
        "https://esm.sh/@supabase/supabase-js@2"
      );

      const adminCheck = createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SUPABASE_ANON_KEY")!
      );

      const {
        data: { user: earlyUser },
      } = await adminCheck.auth.getUser(
        authHeaderEarly.replace("Bearer ", "")
      );

      let earlyIsAdmin = false;

      if (earlyUser) {
        const { data: prof } = await adminCheck
          .from("profiles")
          .select("role")
          .eq("id", earlyUser.id)
          .maybeSingle();

        earlyIsAdmin = prof?.role === "admin";
      }

      if (!earlyIsAdmin) {
        return new Response(
          JSON.stringify({
            error:
              "Papryx AI is under maintenance. Please try again later.",
          }),
          {
            status: 503,
            headers: {
              ...corsHeaders,
              "Content-Type": "application/json",
            },
          }
        );
      }
    }

    // Authentication
    const authHeader = req.headers.get("Authorization");

    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        {
          status: 401,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    const { createClient } = await import(
      "https://esm.sh/@supabase/supabase-js@2"
    );

    const supabaseAuth = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!
    );

    const {
      data: { user },
      error: authError,
    } = await supabaseAuth.auth.getUser(
      authHeader.replace("Bearer ", "")
    );

    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        {
          status: 401,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    // Gemini API key
    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");

    if (!GEMINI_API_KEY) {
      throw new Error("GEMINI_API_KEY not configured");
    }

    const body = await req.json();

    const {
      mode,
      subject,
      course,
      modules,
      examType,
      difficulty,
      questionTypes,
      totalMarks,
      numQuestions,
      syllabus,
      previousPaper,
      customPrompt,
      additional,
    } = body ?? {};

    if (!subject && !syllabus && !previousPaper && !customPrompt) {
      return new Response(
        JSON.stringify({
          error:
            "Provide a syllabus, previous paper, or custom prompt",
        }),
        {
          status: 400,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    const userMsg = `
Generate a question paper.

Mode: ${mode}
Subject: ${subject}
${course ? `Course/Class: ${course}` : ""}
${modules ? `Number of modules: ${modules}` : ""}
Exam type: ${examType}
Difficulty: ${difficulty}
Question types requested: ${(questionTypes ?? []).join(", ")}
Total marks: ${totalMarks}
Number of questions: ${numQuestions}

${syllabus ? `SYLLABUS:\n${syllabus}\n` : ""}
${previousPaper ? `PREVIOUS QUESTION PAPER (analyze pattern only, DO NOT copy):\n${previousPaper}\n` : ""}
${customPrompt ? `CUSTOM PROMPT:\n${customPrompt}\n` : ""}
${additional ? `ADDITIONAL INSTRUCTIONS:\n${additional}\n` : ""}

Now produce the paper plus answer key by calling submit_question_paper.
`.trim();

    // Gemini function declaration
    const functionDeclaration = {
      name: TOOL.function.name,
      description: TOOL.function.description,
      parameters: toGeminiSchema(TOOL.function.parameters),
    };

    // Direct Gemini API request
    const aiResp = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": GEMINI_API_KEY,
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: SYSTEM_PROMPT }],
          },
          contents: [
            {
              role: "user",
              parts: [{ text: userMsg }],
            },
          ],
          tools: [
            {
              functionDeclarations: [functionDeclaration],
            },
          ],
          toolConfig: {
            functionCallingConfig: {
              mode: "ANY",
              allowedFunctionNames: [
                "submit_question_paper",
              ],
            },
          },
        }),
      }
    );

    if (aiResp.status === 429) {
      return new Response(
        JSON.stringify({
          error:
            "Gemini rate limit reached. Please try again shortly.",
        }),
        {
          status: 429,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    if (!aiResp.ok) {
      const errorText = await aiResp.text();

      console.error(
        "Gemini API error:",
        aiResp.status,
        errorText
      );

      return new Response(
        JSON.stringify({
          error: "AI generation failed",
        }),
        {
          status: 500,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    const data = await aiResp.json();

    const parts =
      data?.candidates?.[0]?.content?.parts ?? [];

    const functionCall = parts.find(
      (part: any) =>
        part.functionCall?.name ===
        "submit_question_paper"
    );

    if (!functionCall?.functionCall?.args) {
      console.error(
        "No structured function call returned:",
        JSON.stringify(data)
      );

      return new Response(
        JSON.stringify({
          error:
            "AI did not return a structured paper",
        }),
        {
          status: 500,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    const parsed = functionCall.functionCall.args;

    return new Response(JSON.stringify(parsed), {
      status: 200,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
      },
    });
  } catch (e) {
    console.error("generate-paper error:", e);

    return new Response(
      JSON.stringify({
        error:
          e instanceof Error
            ? e.message
            : "Unknown error",
      }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  }
});
