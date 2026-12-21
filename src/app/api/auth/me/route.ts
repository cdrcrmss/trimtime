// GET /api/auth/me: who is signed in, plus the branches they can see.
import { publicUser, requireUser } from "@/lib/auth";
import { getConfig } from "@/lib/config";
import { respond } from "@/lib/http";
import { all } from "@/lib/store";

export async function GET() {
  return respond(async () => {
    const user = await requireUser();
    const branches = (await all("branches")).filter((b) => b.active && (user.role === "owner" || !user.branch_id || b.id === user.branch_id));
    return { user: publicUser(user), branches, shopName: (await getConfig()).shopName };
  });
}
