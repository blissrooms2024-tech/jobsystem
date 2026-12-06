// Login password rule — the one place it lives, shared by the change-password
// API and form, the temp-password generator and the login check (src/auth.ts).
// No server-only imports, so client components can use it too.
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_RULE = {
  zh: `至少 ${PASSWORD_MIN_LENGTH} 个字，要有字母和数字`,
  en: `At least ${PASSWORD_MIN_LENGTH} characters, with both letters and numbers`,
};

/** Why a password doesn't meet the rule (bilingual), or null if it's fine. */
export function passwordProblem(pw: string): string | null {
  if (pw.length < PASSWORD_MIN_LENGTH || !/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) {
    return `新密码要${PASSWORD_RULE.zh} New password: ${PASSWORD_RULE.en.toLowerCase()}`;
  }
  return null;
}
