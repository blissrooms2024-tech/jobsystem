import { and, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";

// Usernames are matched ignoring upper/lower case, so a phone that
// capitalises the first letter (e.g. "Blissrooms2024@gmail.com") still logs
// in, and two accounts can't differ only by case.

/** SQL condition: users.username equals `name`, ignoring case. */
export function usernameEquals(name: string) {
  return sql`lower(${users.username}) = lower(${name.trim()})`;
}

/** True if another account (not `exceptUserId`) already uses this username. */
export async function usernameTaken(name: string, exceptUserId?: string): Promise<boolean> {
  const [row] = await db
    .select({ id: users.id })
    .from(users)
    .where(exceptUserId ? and(usernameEquals(name), ne(users.id, exceptUserId)) : usernameEquals(name))
    .limit(1);
  return !!row;
}

export const USERNAME_TAKEN_ERROR = "用户名已被使用 That username is already taken";
