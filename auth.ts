import NextAuth, { type NextAuthConfig } from "next-auth";

const oryIssuer = (process.env.ORY_ISSUER || process.env.ORY_SDK_URL || "")
  .trim()
  .replace(/\/$/, "");

const isOryConfigured = Boolean(
  oryIssuer && process.env.ORY_CLIENT_ID && process.env.ORY_CLIENT_SECRET,
);

const providers: NextAuthConfig["providers"] = isOryConfigured
  ? [
      {
        id: "ory",
        name: "Ory",
        type: "oidc",
        issuer: oryIssuer,
        wellKnown: `${oryIssuer}/.well-known/openid-configuration`,
        clientId: process.env.ORY_CLIENT_ID,
        clientSecret: process.env.ORY_CLIENT_SECRET,
        authorization: {
          params: {
            scope: "openid offline_access email profile",
          },
        },
        checks: ["pkce", "state"],
        profile(profile: Record<string, unknown>) {
          const email =
            typeof profile.email === "string" ? profile.email : undefined;
          const name =
            typeof profile.name === "string"
              ? profile.name
              : email ?? "Ory user";

          return {
            id: String(profile.sub),
            name,
            email,
            image:
              typeof profile.picture === "string"
                ? profile.picture
                : undefined,
          };
        },
      },
    ]
  : [];

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers,
  secret:
    process.env.AUTH_SECRET ||
    (process.env.NODE_ENV === "development"
      ? "review-cockpit-local-development-secret"
      : undefined),
  session: {
    strategy: "jwt",
  },
  trustHost: true,
  pages: {
    signIn: "/",
  },
  callbacks: {
    session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub;
      }

      return session;
    },
  },
});
