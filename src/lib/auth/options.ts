import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { ROLES } from "@/lib/auth/rbac";

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt", maxAge: 8 * 60 * 60 },
  pages: { signIn: "/login" },
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.username || !credentials.password) return null;
        const user = await db.user.findUnique({
          where: { username: credentials.username },
          include: {
            role: true,
            employee: { include: { organisation: true } },
          },
        });
        if (!user || user.deletedAt) return null;
        const ok = await bcrypt.compare(credentials.password, user.passwordHash);
        if (!ok) return null;

        let organisationId = user.employee?.organisationId;
        let organisationName = user.employee?.organisation?.name;
        let orgType: string = user.employee?.organisation?.type ?? "STATE";
        if (!organisationId) {
          const root = await db.organisation.findFirst({ where: { type: "STATE" } });
          organisationId = root?.id ?? "";
          organisationName = root?.name ?? "MSAMB";
          orgType = "STATE";
        }

        await db.user.update({ where: { id: user.id }, data: { lastLogin: new Date() } });
        await db.auditLog.create({
          data: {
            actorId: user.id,
            actorName: user.employee?.name ?? user.username,
            action: "LOGIN",
            entityType: "User",
            entityId: user.id,
          },
        });

        return {
          id: user.id,
          name: user.employee?.name ?? user.username,
          username: user.username,
          nameMr: user.employee?.nameMr ?? user.username,
          roleCode: user.role.code,
          roleName: user.role.name,
          permissions: ROLES[user.role.code]?.permissions ?? [],
          organisationId,
          organisationName: organisationName ?? "",
          orgType,
          locale: user.locale,
        } as any;
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        const u = user as any;
        token.id = u.id;
        token.username = u.username;
        token.nameMr = u.nameMr;
        token.roleCode = u.roleCode;
        token.roleName = u.roleName;
        token.permissions = u.permissions;
        token.organisationId = u.organisationId;
        token.organisationName = u.organisationName;
        token.orgType = u.orgType;
        token.locale = u.locale;
      }
      return token;
    },
    async session({ session, token }) {
      session.user = {
        ...session.user,
        id: token.id as string,
        username: token.username as string,
        nameMr: token.nameMr as string,
        roleCode: token.roleCode as string,
        roleName: token.roleName as string,
        permissions: (token.permissions as string[]) ?? [],
        organisationId: token.organisationId as string,
        organisationName: token.organisationName as string,
        orgType: token.orgType as string,
        locale: token.locale as string,
      } as any;
      return session;
    },
  },
};
