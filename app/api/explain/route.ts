import { context, visible } from "../../../lib/server";
import { validate } from "../../../lib/validate";
import { boundary } from "../../../lib/workspace";
import { z } from "zod";
export async function POST(req: Request) {
  try {
    const { state, actor } = await context(req),
      s = visible(state, actor),
      { index, revision } = z
        .object({ index: z.int().nonnegative(), revision: z.int() })
        .parse(await req.json());
    if (revision !== s.revision) throw Error("Refresh conflict list");
    const c = validate(s.data, s.month, s.jobs, boundary(s)).conflicts[index];
    if (!c) throw Error("Conflict unavailable");
    const fallback = c.cause + ". " + c.action;
    // The model selects a verified action label; free-form model text never enters the UI.
    const labels = [
      c.action,
      "Review the staffing rule and eligible employees.",
      "Inspect the employee schedule before editing.",
    ];
    let explanation = fallback;
    if (process.env.GEMINI_API_KEY)
      try {
        const r = await fetch(
          "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
          {
            method: "POST",
            headers: {
              "x-goog-api-key": process.env.GEMINI_API_KEY,
              "Content-Type": "application/json",
            },
            signal: AbortSignal.timeout(8000),
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    {
                      text:
                        "Choose one action index (0, 1 or 2) for this validated conflict. Return only the digit. " +
                        JSON.stringify({
                          cause: c.cause,
                          minimum: c.slot.minimum,
                          actual: c.actual,
                          labels,
                        }),
                    },
                  ],
                },
              ],
            }),
          },
        );
        if (r.ok) {
          const answer = (await r.json()).candidates?.[0]?.content?.parts
            ?.at(-1)
            ?.text?.trim();
          if (/^[012]$/.test(answer))
            explanation = c.cause + ". " + labels[Number(answer)];
        }
      } catch {}
    return Response.json({ explanation });
  } catch {
    return Response.json({ error: "Conflict unavailable" }, { status: 403 });
  }
}
