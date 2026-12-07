"use server";

import { headers } from "next/headers";
import bcrypt from "bcryptjs";
import { and, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { sendMail } from "@/lib/mailer";
import { appUrl } from "@/lib/app-url";
import { passwordProblem } from "@/lib/password-rule";
import { RESET_LINK_MINUTES, createResetToken, readResetToken, tokenMatchesPassword } from "@/lib/reset-token";

async function siteUrl(): Promise<string> {
  const fixed = appUrl();
  if (fixed) return fixed;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const proto = h.get("x-forwarded-proto") ?? "https";
  return host ? `${proto}://${host}` : "";
}

function esc(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
}

/**
 * Step 1: someone types their username (or email). If the account has an
 * email, a reset link goes there; if not, the boss/admins are emailed so
 * they can reset it. The reply is the same either way, so the page never
 * reveals which usernames exist.
 */
export async function requestPasswordReset(formData: FormData): Promise<{ done: true } | { error: string }> {
  const raw = String(formData.get("identifier") ?? "").trim();
  if (!raw) return { error: "请输入用户名或 Email Please enter your username or email" };

  const lower = raw.toLowerCase();
  const matches = await db
    .select()
    .from(users)
    .where(sql`lower(${users.username}) = ${lower} or lower(${users.email}) = ${lower}`)
    .limit(10);
  // A username match is that one person. Otherwise it's an email, which
  // several accounts may share: each of them gets its own reset link.
  const byUsername = matches.filter((u) => u.username.toLowerCase() === lower);
  const targets = (byUsername.length > 0 ? byUsername : matches).filter((u) => u.active);

  const base = targets.length > 0 ? await siteUrl() : "";
  for (const user of targets) {
    try {
      if (user.email) {
        const link = `${base}/reset-password?token=${encodeURIComponent(createResetToken(user.id, user.passwordHash))}`;
        await sendMail({
          to: user.email,
          subject: "重设密码 Reset your Bliss Rooms Job System password",
          html: `
            <p>Hi ${esc(user.name)},</p>
            <p>有人（应该是你）要重设 Job System 的密码。用户名：<strong>${esc(user.username)}</strong></p>
            <p>Someone (probably you) asked to reset your Job System password. Username: <strong>${esc(user.username)}</strong></p>
            <p><a href="${link}">👉 点这里设新密码 Set a new password</a></p>
            <p>这个链接 ${RESET_LINK_MINUTES} 分钟内有效，只能用一次。如果不是你要求的，不用理会，密码不会改。<br/>
            This link works for ${RESET_LINK_MINUTES} minutes and only once. If you didn't ask for it, ignore this email — your password stays the same.</p>
          `,
        });
      } else {
        const admins = await db
          .select({ email: users.email })
          .from(users)
          .where(and(eq(users.active, true), inArray(users.role, ["boss", "admin"]), isNotNull(users.email)));
        const to = admins.map((a) => a.email).filter(Boolean).join(",");
        if (to) {
          await sendMail({
            to,
            subject: `重设密码请求 Password reset request — ${user.name}`,
            html: `
              <p><strong>${esc(user.name)}</strong>（${esc(user.staffId ?? user.userCode ?? user.username)}，用户名 ${esc(user.username)}）忘记密码了，但户口没有登记 email。</p>
              <p>${esc(user.name)} forgot their password but has no email on file.</p>
              <p>请到「员工 Users」找这位员工，按「重设密码 Reset password」，再把临时密码发给对方。<br/>
              Please open Users, press Reset password, and send them the temporary password.</p>
              ${base ? `<p><a href="${base}/users">${base}/users</a></p>` : ""}
            `,
          });
        }
      }
    } catch (err) {
      console.error("Password reset email failed", err);
    }
  }
  return { done: true };
}

/** Step 2: the link from the email — set the new password. */
export async function resetPasswordWithToken(formData: FormData): Promise<{ done: true } | { error: string }> {
  const token = String(formData.get("token") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  const data = readResetToken(token);
  const expired = "这个链接已过期或用过了，请回登入页再按「忘记密码」 This link has expired or was already used — request a new one from the login page";
  if (!data) return { error: expired };

  const [user] = await db.select().from(users).where(eq(users.id, data.userId)).limit(1);
  if (!user || !user.active || !tokenMatchesPassword(data.fp, user.passwordHash)) return { error: expired };

  const problem = passwordProblem(password);
  if (problem) return { error: problem };
  if (password !== confirm) return { error: "两次输入的密码不一样 The two passwords don't match" };

  await db
    .update(users)
    .set({
      passwordHash: await bcrypt.hash(password, 12),
      mustChangePassword: false,
      failedLoginAttempts: 0,
      lockedUntil: null,
    })
    .where(eq(users.id, user.id));
  return { done: true };
}
