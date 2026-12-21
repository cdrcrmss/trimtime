// POST /api/auth/login with { email, password }: owner or staff sign-in.
import { publicUser, startSession, verifyPassword } from "@/lib/auth";
import { ensureSeeded, respond } from "@/lib/http";
import { InputError } from "@/lib/schedule";
import { all } from "@/lib/store";

export async function POST(request: Request) {
  return respond(async () => {
    await ensureSeeded();
    const { email, password } = await request.json();
    const [user] = await all("users", { email: String(email ?? "").trim().toLowerCase() });
    // Same message whether the email or the password is wrong, so emails can't be guessed.
    if (!user || !user.active || !verifyPassword(String(password ?? ""), user.password_hash)) {
      throw new InputError("Wrong email or password.");
    }
    await startSession(user);
    return { user: publicUser(user) };
  });
}
