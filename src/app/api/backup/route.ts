// GET /api/backup: download every table as one JSON file.
// POST /api/backup with that file's contents: replace all data with the backup.
import { requireUser } from "@/lib/auth";
import { backup, restore } from "@/lib/exports";
import { respond } from "@/lib/http";
import { manilaDate } from "@/lib/time";

export async function GET() {
  return respond(async () => {
    await requireUser(["owner"]);
    const data = await backup();
    return new Response(JSON.stringify(data), {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="trimtime-backup-${manilaDate(data.exported_at)}.json"`,
      },
    });
  });
}

export async function POST(request: Request) {
  return respond(async () => {
    await requireUser(["owner"]);
    await restore(await request.json());
    return { ok: true };
  });
}
