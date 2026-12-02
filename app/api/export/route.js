import { readJson, route } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { exportBackup } from "@/lib/backup";

export const dynamic = "force-dynamic";

export const POST = route(async (request) => {
  const user = requireUser(request);
  await readJson(request);
  return Response.json(await exportBackup(user));
});
