"use server";

import { AuthError, CredentialsSignin } from "next-auth";
import { signIn } from "@/auth";

export async function signInWithCredentials(formData: FormData) {
  try {
    await signIn("credentials", {
      username: formData.get("username"),
      password: formData.get("password"),
      redirect: false,
    });
    return { error: null };
  } catch (err) {
    if (err instanceof CredentialsSignin && err.code === "locked") {
      return {
        error: {
          zh: "密码错误太多次（5次），户口已锁 15 分钟，请稍后再试",
          en: "Too many wrong passwords (5). Your account is locked for 15 minutes — try again later",
        },
      };
    }
    if (err instanceof AuthError) {
      return { error: { zh: "用户名或密码不正确", en: "Invalid username or password" } };
    }
    throw err;
  }
}
