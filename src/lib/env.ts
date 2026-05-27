export function getAppUrl() {
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.AUTH_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
}

export function isGithubOAuthConfigured() {
  return Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET);
}

export function isOryConfigured() {
  return Boolean(
    (process.env.ORY_ISSUER || process.env.ORY_SDK_URL) &&
      process.env.ORY_CLIENT_ID &&
      process.env.ORY_CLIENT_SECRET,
  );
}

export function getTokenSecret() {
  return (
    process.env.GITHUB_COOKIE_SECRET ||
    process.env.AUTH_SECRET ||
    "local-development-review-cockpit-secret"
  );
}
