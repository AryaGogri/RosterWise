import { createClient } from "@supabase/supabase-js";
import { initial } from "../lib/workspace";
async function main() {
  const db = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
    ),
    { error } = await db.rpc("save_workspace", {
      expected: 0,
      payload: initial(),
    });
  if (error) throw Error(error.message);
  console.log("Seeded workspace revision 1");
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
