import { readJson, route } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { ensureStartupBackup, getBackupStatus, runBackup } from "@/lib/backup";

export const dynamic = "force-dynamic";

// The automatic backup covers every user's data, so only the first account (the owner)
// can see its status or trigger it.
const NO_BACKUP = { lastBackup: null, error: null };

export const GET = route(async (request) => {
  const user = requireUser(request);
  await ensureStartupBackup();
  return Response.json(user.first ? await getBackupStatus() : NO_BACKUP);
});

export const POST = route(async (request) => {
  const user = requireUser(request);
  await readJson(request);
  if (!user.first) return Response.json(NO_BACKUP);
  await runBackup();
  return Response.json(await getBackupStatus());
});
