import { z } from "zod";
import { context, visible } from "../../../lib/server";
import { command, transition } from "../../../lib/workspace";
export async function GET(req: Request) {
  try {
    const { actor, state } = await context(req);
    return Response.json(
      { actor, state: visible(state, actor) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 403 });
  }
}
export async function POST(req: Request) {
  try {
    const { client, actor, state } = await context(req),
      input = z.object({ revision: z.int(), command }).parse(await req.json());
    if (input.command.type === "scenario")
      throw Error("Scenarios are available in isolated demo mode");
    if (input.revision !== state.revision)
      throw Error("Revision changed. Reload and retry.");
    const next = transition(state, input.command, actor),
      { error } = await client.rpc("save_workspace", {
        expected: state.revision,
        payload: next,
      });
    if (error)
      throw Error(
        "Transaction rejected. Reload and check the record constraints.",
      );
    return Response.json({ state: visible(next, actor) });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 409 });
  }
}
