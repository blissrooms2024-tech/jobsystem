"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/auth";

const RULE_ZH = "连续错 5 次会锁 15 分钟";
const RULE_EN = "5 wrong passwords in a row locks the account for 15 minutes";

// Turns the refusal code set in src/auth.ts into a message. Reads err.code
// rather than relying on instanceof, which can break if the auth library
// ends up bundled twice.
function loginErrorMessage(code: string | undefined): { zh: string; en: string } {
  const locked = code?.match(/^locked_(\d+)$/);
  if (locked) {
    return {
      zh: `密码错误太多次，户口已锁，请 ${locked[1]} 分钟后再试`,
      en: `Too many wrong passwords. Your account is locked — try again in ${locked[1]} min`,
    };
  }
  const wrong = code?.match(/^wrong_(\d+)$/);
  if (wrong) {
    return {
      zh: `密码不正确，还可以试 ${wrong[1]} 次（${RULE_ZH}）`,
      en: `Wrong password — ${wrong[1]} tries left (${RULE_EN})`,
    };
  }
  return { zh: `用户名或密码不正确（${RULE_ZH}）`, en: `Invalid username or password (${RULE_EN})` };
}

export async function signInWithCredentials(formData: FormData) {
  try {
    await signIn("credentials", {
      username: formData.get("username"),
      password: formData.get("password"),
      redirect: false,
    });
    return { error: null };
  } catch (err) {
    const code = (err as { code?: unknown } | null)?.code;
    if (err instanceof AuthError || typeof code === "string") {
      return { error: loginErrorMessage(typeof code === "string" ? code : undefined) };
    }
    throw err;
  }
}
