// GET /api/catalog: branches, services and barbers for the public booking page.
import { now } from "@/lib/clock";
import { getConfig } from "@/lib/config";
import { ensureSeeded, respond } from "@/lib/http";
import { all } from "@/lib/store";
import { manilaDate } from "@/lib/time";

export async function GET() {
  return respond(async () => {
    await ensureSeeded();
    const [branches, services, barbers] = await Promise.all([all("branches", { active: true }), all("services", { active: true }), all("barbers", { active: true })]);
    return {
      shopName: (await getConfig()).shopName,
      branches,
      services,
      barbers: barbers.map((b) => ({ id: b.id, name: b.name, specialty: b.specialty, branch_id: b.branch_id })),
      today: manilaDate(await now()),
    };
  });
}
