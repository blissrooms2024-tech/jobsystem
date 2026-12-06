import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { actingAsRefusal } from "@/lib/acting-as";
import { db } from "@/db";
import { users } from "@/db/schema";
import { passwordProblem } from "@/lib/password-rule";

const bodySchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().max(200),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const actingAsBlock = actingAsRefusal(session);
  if (actingAsBlock) return actingAsBlock;

  const parsed = bodySchema.safeParse(await request.json());
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? "Invalid input";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const problem = passwordProblem(parsed.data.newPassword);
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });
  if (parsed.data.newPassword === parsed.data.currentPassword) {
    return NextResponse.json(
      { error: "新密码不能跟现在的密码一样 New password must be different from the current one" },
      { status: 400 },
    );
  }

  const [user] = await db.select().from(users).where(eq(users.id, session.user.id)).limit(1);
  if (!user) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const valid = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash);
  if (!valid) {
    return NextResponse.json({ error: "当前密码不正确 Current password is incorrect" }, { status: 400 });
  }

  const passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
  await db
    .update(users)
    .set({ passwordHash, mustChangePassword: false })
    .where(eq(users.id, session.user.id));

  return NextResponse.json({ ok: true });
}
