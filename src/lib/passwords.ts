import { randomBytes } from "crypto";
import { passwordProblem } from "@/lib/password-rule";

/** Human-typeable temp password, e.g. "K7M2-QX9P". Shown once to the admin. */
export function generateTempPassword(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I
  // Retry until it has both a letter and a digit, so it meets the password rule.
  for (;;) {
    const bytes = randomBytes(8);
    let out = "";
    for (let i = 0; i < 8; i++) {
      out += alphabet[bytes[i] % alphabet.length];
      if (i === 3) out += "-";
    }
    if (!passwordProblem(out)) return out;
  }
}
