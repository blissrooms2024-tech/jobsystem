import { DefaultSession } from "next-auth";

export type Role = "boss" | "admin" | "supervisor" | "employee";

export type ViewMode = "admin" | "self_agent" | "as_agent";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      username: string;
      role: Role;
      mustChangePassword: boolean;
      /** The logged-in account, whatever view it's using. */
      realUserId: string;
      realRole: Role;
      realName: string | null;
      /** Boss/admin only: null until they pick a view after logging in. */
      viewMode: ViewMode | null;
    } & DefaultSession["user"];
  }

  interface User {
    username: string;
    role: Role;
    mustChangePassword: boolean;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    userId: string;
    username: string;
    role: Role;
    mustChangePassword: boolean;
    realRole?: Role;
    viewMode?: ViewMode;
    actAsUserId?: string;
    actAsName?: string;
    actAsRole?: Role;
  }
}
