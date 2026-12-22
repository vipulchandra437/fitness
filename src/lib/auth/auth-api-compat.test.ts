import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { betterAuth } from "better-auth";
import { genericOAuth } from "better-auth/plugins";

function makeAuth() {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    create table "user" ("id" text not null primary key, "name" text not null, "email" text not null unique, "emailVerified" integer not null, "image" text, "createdAt" date not null, "updatedAt" date not null);
    create table "session" ("id" text not null primary key, "expiresAt" date not null, "token" text not null unique, "createdAt" date not null, "updatedAt" date not null, "ipAddress" text, "userAgent" text, "userId" text not null references "user" ("id"));
    create table "account" ("id" text not null primary key, "accountId" text not null, "providerId" text not null, "userId" text not null references "user" ("id"), "accessToken" text, "refreshToken" text, "idToken" text, "accessTokenExpiresAt" date, "refreshTokenExpiresAt" date, "scope" text, "password" text, "createdAt" date not null, "updatedAt" date not null);
    create table "verification" ("id" text not null primary key, "identifier" text not null, "value" text not null, "expiresAt" date not null, "createdAt" date not null, "updatedAt" date not null);
  `);
  return betterAuth({
    database: db,
    baseURL: "http://localhost:3000",
    secret: "test-secret-test-secret-test-secret-1234",
    emailAndPassword: { enabled: false },
    socialProviders: {},
    plugins: [
      genericOAuth({
        config: [
          {
            providerId: "synthetic",
            clientId: "cid",
            clientSecret: "secret",
            authorizationUrl: "http://127.0.0.1:9/authorize",
            tokenUrl: "http://127.0.0.1:9/token",
            userInfoUrl: "http://127.0.0.1:9/userinfo",
            scopes: ["openid", "profile", "email"],
            mapProfileToUser: async () => ({ email: "u@example.com", name: "U", emailVerified: true }),
          },
        ],
      }),
    ],
  });
}

test("better-auth 1.7.x exposes signInSocial API used by popup flow", async () => {
  const auth = makeAuth();
  assert.equal(typeof (auth.api as any).signInSocial, "function");
});

test("synthetic genericOAuth sign-in initiation returns redirect URL (no real provider)", async () => {
  const auth = makeAuth();
  const res: any = await (auth.api as any).signInSocial({
    body: {
      provider: "synthetic",
      callbackURL: "http://localhost:3000/",
      errorCallbackURL: "http://localhost:3000/",
      disableRedirect: true,
    },
    headers: new Headers(),
  });
  const url = res?.url ?? res?.redirect;
  assert.equal(typeof url, "string");
  assert.match(url, /127\.0\.0\.1:9\/authorize/);
  assert.match(url, /client_id=cid/);
});

test("synthetic genericOAuth sign-in rejects unknown provider", async () => {
  const auth = makeAuth();
  await assert.rejects(() =>
    (auth.api as any).signInSocial({
      body: { provider: "missing", callbackURL: "/", errorCallbackURL: "/", disableRedirect: true },
      headers: new Headers(),
    }),
  );
});
