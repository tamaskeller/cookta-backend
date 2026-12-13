import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AuthService } from "../../src/application/auth/AuthService";
import { ConflictError, UnauthorizedError } from "../../src/application/shared/errors";
import { FakeEmail, FakeUsers, fakeHasher, fakeTokens } from "../fakes";

function service(email = new FakeEmail(), emailErrors: unknown[] = []) {
  const users = new FakeUsers();
  return { users, email, auth: new AuthService(users, fakeHasher, fakeTokens, email, (e) => emailErrors.push(e)) };
}

const registration = { email: " Tamas@Example.com ", displayName: "Tamás", password: "secret123" };

describe("AuthService", () => {
  it("registers with a hashed password and a lower-case email, and logs the user in", async () => {
    const { auth, users } = service();
    const response = await auth.register(registration);

    assert.equal(response.user.email, "tamas@example.com");
    assert.equal(response.user.role, "user");
    assert.equal(response.token, `token-for-${response.user.id}`);
    assert.equal((await users.findById(response.user.id))?.passwordHash, "hashed:secret123");
    assert.equal("passwordHash" in response.user, false, "the DTO never contains the hash");
  });

  it("sends the welcome email", async () => {
    const { auth, email } = service();
    await auth.register(registration);
    await new Promise((resolve) => setImmediate(resolve));
    assert.deepEqual(email.sent, ["tamas@example.com"]);
  });

  it("still registers when the email fails, and reports the failure", async () => {
    const errors: unknown[] = [];
    const { auth } = service(new FakeEmail(true), errors);
    await auth.register(registration);
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(errors.length, 1);
  });

  it("refuses a second account with the same email, ignoring letter case", async () => {
    const { auth } = service();
    await auth.register(registration);
    await assert.rejects(auth.register({ ...registration, email: "TAMAS@example.com" }), ConflictError);
  });

  it("logs in with the right password and refuses a wrong one or an unknown email the same way", async () => {
    const { auth } = service();
    await auth.register(registration);

    const response = await auth.login({ email: "tamas@example.com", password: "secret123" });
    assert.equal(response.user.displayName, "Tamás");

    await assert.rejects(auth.login({ email: "tamas@example.com", password: "nope" }), UnauthorizedError);
    await assert.rejects(auth.login({ email: "nobody@example.com", password: "secret123" }), UnauthorizedError);
  });
});
