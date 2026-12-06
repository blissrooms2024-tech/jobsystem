import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import type { Role, ViewMode } from "@/types/next-auth";
import { passwordProblem } from "@/lib/password-rule";
import { usernameEquals } from "@/lib/usernames";

const SWITCH_ROLES = new Set<string>(["boss", "admin"]);

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

// Sign-in refusals the login page explains (see app/login/actions.ts):
// "locked_<minutes left>" or "wrong_<tries left>". An unknown username gets
// the plain CredentialsSignin.
class AccountLocked extends CredentialsSignin {
  constructor(until: Date) {
    super();
    this.code = `locked_${Math.max(1, Math.ceil((until.getTime() - Date.now()) / 60000))}`;
  }
}
class WrongPassword extends CredentialsSignin {
  constructor(triesLeft: number) {
    super();
    this.code = `wrong_${triesLeft}`;
  }
}

export const { handlers, signIn, signOut, auth, unstable_update } = NextAuth({
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      authorize: async (credentials) => {
        const username = credentials?.username;
        const password = credentials?.password;
        if (typeof username !== "string" || typeof password !== "string") {
          return null;
        }

        const candidates = await db.select().from(users).where(usernameEquals(username)).limit(2);
        // Old accounts could differ only by case: then require the exact spelling.
        const user =
          candidates.length === 1
            ? candidates[0]
            : candidates.find((u) => u.username === username.trim());

        if (!user || !user.active) return null;

        // 5 wrong passwords in a row locks the account for 15 minutes.
        if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
          throw new AccountLocked(user.lockedUntil);
        }
        // A lock that has run out gives a fresh 5 tries, not just one.
        const priorFails = user.lockedUntil ? 0 : user.failedLoginAttempts;

        const valid = await bcrypt.compare(password, user.passwordHash);
        if (!valid) {
          const attempts = priorFails + 1;
          const lockedUntil = attempts >= MAX_FAILED_ATTEMPTS ? new Date(Date.now() + LOCKOUT_MS) : null;
          await db
            .update(users)
            .set({ failedLoginAttempts: attempts, lockedUntil })
            .where(eq(users.id, user.id));
          if (lockedUntil) throw new AccountLocked(lockedUntil);
          throw new WrongPassword(MAX_FAILED_ATTEMPTS - attempts);
        }

        // A password that doesn't meet the rule (8+ characters, letters and
        // numbers) must be changed before the system can be used. Only
        // checkable here, where the plain password is known.
        const mustChangePassword = user.mustChangePassword || passwordProblem(password) !== null;

        if (
          user.failedLoginAttempts > 0 ||
          user.lockedUntil ||
          mustChangePassword !== user.mustChangePassword
        ) {
          await db
            .update(users)
            .set({ failedLoginAttempts: 0, lockedUntil: null, mustChangePassword })
            .where(eq(users.id, user.id));
        }

        return {
          id: user.id,
          name: user.name,
          username: user.username,
          role: user.role,
          mustChangePassword,
        };
      },
    }),
  ],
  callbacks: {
    // Boss/admin can choose, right after logging in, to use the system as
    // themselves (admin), as a posting agent on their own jobs
    // ("self_agent"), or as a specific agent ("as_agent"). The choice lives
    // in the JWT and only changes what session.user.id/role resolve to, so
    // every page and API route that already checks those follows it with
    // no changes. realRole is fixed at sign-in from the database, and only
    // a real boss/admin can switch — anything sent to the update endpoint
    // by anyone else is ignored.
    jwt: async ({ token, user, trigger, session }) => {
      if (user) {
        token.userId = user.id;
        token.username = (user as { username: string }).username;
        token.role = (user as { role: Role }).role;
        token.mustChangePassword = (
          user as { mustChangePassword: boolean }
        ).mustChangePassword;
        token.realRole = token.role;
        token.viewMode = undefined;
        token.actAsUserId = undefined;
        token.actAsName = undefined;
        token.actAsRole = undefined;
      }
      if (trigger === "update" && session && typeof session === "object") {
        const wanted = (session as { viewMode?: unknown }).viewMode;
        // Re-check the real logged-in account on every switch, not just the
        // role remembered from sign-in (it may have been changed/disabled).
        const [me] = await db
          .select({ role: users.role, active: users.active })
          .from(users)
          .where(eq(users.id, token.userId as string))
          .limit(1);
        const realRole = me?.active ? me.role : null;
        if (realRole) token.realRole = realRole as Role;
        if (!realRole || !SWITCH_ROLES.has(realRole)) {
          // No longer boss/admin: drop any view back to their own account.
          token.viewMode = undefined;
          token.actAsUserId = undefined;
          token.actAsName = undefined;
          token.actAsRole = undefined;
        } else {
          if (wanted === "admin" || wanted === "self_agent") {
            token.viewMode = wanted;
            token.actAsUserId = undefined;
            token.actAsName = undefined;
            token.actAsRole = undefined;
          } else if (wanted === "as_agent") {
            const targetId = (session as { actAsUserId?: unknown }).actAsUserId;
            if (typeof targetId === "string") {
              const [target] = await db
                .select({ id: users.id, name: users.name, role: users.role, active: users.active })
                .from(users)
                .where(eq(users.id, targetId))
                .limit(1);
              if (target && target.active && (target.role === "employee" || target.role === "supervisor")) {
                token.viewMode = "as_agent";
                token.actAsUserId = target.id;
                token.actAsName = target.name;
                token.actAsRole = target.role;
              }
            }
          }
        }
      }
      return token;
    },
    session: ({ session, token }) => {
      if (session.user) {
        const realRole = (token.realRole ?? token.role) as Role;
        const realId = token.userId as string;
        let id = realId;
        let role = token.role as Role;
        const viewMode = (token.viewMode as ViewMode | undefined) ?? null;
        if (SWITCH_ROLES.has(realRole)) {
          if (viewMode === "self_agent") {
            role = "employee";
          } else if (viewMode === "as_agent" && token.actAsUserId) {
            id = token.actAsUserId as string;
            role = ((token.actAsRole as Role | undefined) ?? "employee");
            session.user.name = (token.actAsName as string | undefined) ?? session.user.name;
          }
        }
        session.user.id = id;
        session.user.username = token.username as string;
        session.user.role = role;
        session.user.mustChangePassword = token.mustChangePassword as boolean;
        session.user.realUserId = realId;
        session.user.realRole = realRole;
        session.user.realName = (token.name as string | undefined) ?? null;
        session.user.viewMode = SWITCH_ROLES.has(realRole) ? viewMode : null;
      }
      return session;
    },
  },
});
