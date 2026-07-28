import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      username: string;
      nameMr: string;
      roleCode: string;
      roleName: string;
      permissions: string[];
      organisationId: string;
      organisationName: string;
      orgType: string;
      locale: string;
    } & DefaultSession["user"];
  }
}
