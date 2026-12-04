import {
  createHash,
  randomBytes,
  randomInt,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { db } from "../db/pool.js";
import { env } from "../config/env.js";

// The local email simulator prints codes. Hosted origins require an email provider.
const localEmailSimulator = env.NODE_ENV === "development" &&
  ["localhost", "127.0.0.1", "[::1]"].includes(new URL(env.STOREFRONT_ORIGIN).hostname);
const SESSION_COOKIE = "wa_customer_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;

const requestCodeSchema = z.object({
  orderNumber: z.string().trim().min(3).max(64),
  email: z.string().trim().email().max(254),
});

const completeRegistrationSchema = requestCodeSchema.extend({
  code: z.string().regex(/^\d{6}$/),
  fullName: z.string().trim().min(2).max(120),
  password: z.string().min(12).max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
});

const genericRequestMessage =
  "If the order details are eligible, a verification code will be sent to the email used for that order.";

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

async function derivePasswordKey(
  password: string,
  salt: Buffer,
): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(
      password,
      salt,
      64,
      { N: 16_384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 },
      (error, key) => (error ? reject(error) : resolve(key)),
    );
  });
}

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derivedKey = await derivePasswordKey(password, salt);
  return `scrypt$16384$8$1$${salt.toString("hex")}$${derivedKey.toString("hex")}`;
}

async function verifyPassword(
  password: string,
  storedHash: string,
): Promise<boolean> {
  const [algorithm, n, r, p, saltHex, keyHex] = storedHash.split("$");
  if (
    algorithm !== "scrypt" ||
    n !== "16384" ||
    r !== "8" ||
    p !== "1" ||
    !saltHex ||
    !keyHex
  ) {
    return false;
  }

  const salt = Buffer.from(saltHex, "hex");
  const expectedKey = Buffer.from(keyHex, "hex");
  if (salt.length !== 16 || expectedKey.length !== 64) return false;

  const actualKey = await derivePasswordKey(password, salt);
  return timingSafeEqual(expectedKey, actualKey);
}

function sessionCookieOptions() {
  return {
    path: "/",
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "strict" as const,
    maxAge: SESSION_TTL_SECONDS,
  };
}

export async function authRoutes(app: FastifyInstance): Promise<void> {
  if (env.PREVIEW_CHECKOUT_ENABLED) {
    app.post("/register/preview", { config: { rateLimit: { max: 5, timeWindow: "15 minutes" } } }, async (request, reply) => {
      const parsed = completeRegistrationSchema.omit({ code: true }).extend({
        accessToken: z.string().regex(/^[a-f0-9]{64}$/),
      }).safeParse(request.body);
      if (!parsed.success) return reply.code(400).send({ error: "INVALID_REGISTRATION", message: "Check the registration details and use a password of at least 12 characters." });
      const { orderNumber, accessToken, fullName, password } = parsed.data;
      const email = normalizeEmail(parsed.data.email);
      if (!orderNumber.startsWith("WAT-") || !/^[^@]+@example\.(?:test|invalid)$/.test(email)) {
        return reply.code(400).send({ error: "PREVIEW_ORDER_REQUIRED", message: "A synthetic preview order is required." });
      }

      const client = await db.connect();
      try {
        await client.query("BEGIN");
        const order = await client.query<{id: string}>(
          `SELECT id FROM orders WHERE order_number=$1 AND lower(trim(guest_email))=$2
           AND checkout_token_hash=$3 AND customer_id IS NULL FOR UPDATE`,
          [orderNumber, email, hashToken(accessToken)],
        );
        if (!order.rows[0]) {
          await client.query("ROLLBACK");
          return reply.code(400).send({ error: "PREVIEW_ORDER_REQUIRED", message: "We could not verify this preview order. Use the same browser tab where you checked out." });
        }

        const customer = await client.query<{id: string}>(
          `INSERT INTO customers (email, full_name, password_hash, account_activated_at)
           VALUES ($1, $2, $3, now()) ON CONFLICT (email_normalized) DO NOTHING RETURNING id`,
          [email, fullName, await hashPassword(password)],
        );
        const account = customer.rows[0];
        if (!account) {
          await client.query("ROLLBACK");
          return reply.code(409).send({ error: "ACCOUNT_EXISTS", message: "An account already uses this preview email. Sign in or place a test order with a new synthetic email." });
        }
        await client.query("UPDATE orders SET customer_id=$1, checkout_token_hash=NULL, updated_at=now() WHERE id=$2", [account.id, order.rows[0].id]);
        await client.query("INSERT INTO loyalty_accounts (customer_id) VALUES ($1)", [account.id]);
        await client.query("COMMIT");
        return reply.code(201).send({ status: "account_activated" });
      } catch (error) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw error;
      } finally {
        client.release();
      }
    });
  }

  app.post(
    "/register/request-code",
    { config: { rateLimit: { max: 3, timeWindow: "15 minutes" } } },
    async (request, reply) => {
      const parsed = requestCodeSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: "INVALID_REQUEST",
          message: "Enter a valid order number and email address.",
        });
      }

      if (!localEmailSimulator) {
        request.log.error("Account verification email provider is not configured.");
        return reply.code(503).send({
          error: "EMAIL_DELIVERY_UNAVAILABLE",
          message: "Account registration is temporarily unavailable. Please try again later.",
        });
      }

      const email = normalizeEmail(parsed.data.email);
      const { orderNumber } = parsed.data;

      const eligibleOrder = await db.query(
        `SELECT o.id
           FROM orders o
          WHERE o.order_number = $1
            AND lower(trim(o.guest_email)) = $2
            AND o.customer_id IS NULL
          LIMIT 1`,
        [orderNumber, email],
      );

      const existingCustomer = await db.query(
        "SELECT id FROM customers WHERE email_normalized = $1 LIMIT 1",
        [email],
      );

      if (eligibleOrder.rowCount !== 1 || existingCustomer.rowCount !== 0) {
        return reply.code(202).send({ message: genericRequestMessage });
      }

      const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
      const tokenHash = hashToken(code);

      await db.query(
        `UPDATE email_verifications
            SET consumed_at = now()
          WHERE email_normalized = $1
            AND purpose = 'account_activation'
            AND consumed_at IS NULL`,
        [email],
      );

      await db.query(
        `INSERT INTO email_verifications
           (email_normalized, purpose, token_hash, expires_at)
         VALUES ($1, 'account_activation', $2, now() + interval '10 minutes')`,
        [email, tokenHash],
      );

      request.log.info(
        { email, orderNumber, verificationCode: code },
        "Development-only account verification code (never enable this in production)",
      );

      return reply.code(202).send({ message: genericRequestMessage });
    },
  );

  app.post(
    "/register/complete",
    { config: { rateLimit: { max: 5, timeWindow: "15 minutes" } } },
    async (request, reply) => {
      const parsed = completeRegistrationSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: "INVALID_REQUEST",
          message: "Check your details. Passwords must contain at least 12 characters.",
        });
      }

      const email = normalizeEmail(parsed.data.email);
      const suppliedCodeHash = hashToken(parsed.data.code);
      const client = await db.connect();

      try {
        await client.query("BEGIN");

        const verification = await client.query<{
          id: string;
          token_hash: string;
          attempts: number;
        }>(
          `SELECT id, token_hash, attempts
             FROM email_verifications
            WHERE email_normalized = $1
              AND purpose = 'account_activation'
              AND consumed_at IS NULL
              AND expires_at > now()
              AND attempts < 5
            ORDER BY created_at DESC
            LIMIT 1
            FOR UPDATE`,
          [email],
        );

        if (verification.rowCount !== 1) {
          await client.query("ROLLBACK");
          return reply.code(400).send({
            error: "VERIFICATION_FAILED",
            message: "The verification code is invalid or expired. Request a new code.",
          });
        }

        const record = verification.rows[0]!;
        const storedHash = Buffer.from(record.token_hash, "hex");
        const submittedHash = Buffer.from(suppliedCodeHash, "hex");
        const codeMatches =
          storedHash.length === submittedHash.length &&
          timingSafeEqual(storedHash, submittedHash);

        if (!codeMatches) {
          await client.query(
            `UPDATE email_verifications
                SET attempts = attempts + 1,
                    consumed_at = CASE WHEN attempts + 1 >= 5 THEN now() ELSE consumed_at END
              WHERE id = $1`,
            [record.id],
          );
          await client.query("COMMIT");
          return reply.code(400).send({
            error: "VERIFICATION_FAILED",
            message: "The verification code is invalid or expired. Request a new code.",
          });
        }

        const order = await client.query(
          `SELECT id
             FROM orders
            WHERE order_number = $1
              AND lower(trim(guest_email)) = $2
              AND customer_id IS NULL
            LIMIT 1
            FOR UPDATE`,
          [parsed.data.orderNumber, email],
        );

        if (order.rowCount !== 1) {
          await client.query("ROLLBACK");
          return reply.code(400).send({
            error: "REGISTRATION_NOT_ELIGIBLE",
            message: "We could not verify an eligible order for these details.",
          });
        }

        const existingCustomer = await client.query(
          "SELECT id FROM customers WHERE email_normalized = $1 LIMIT 1",
          [email],
        );

        if (existingCustomer.rowCount !== 0) {
          await client.query("ROLLBACK");
          return reply.code(409).send({
            error: "ACCOUNT_EXISTS",
            message: "An account already exists for this email address. Please sign in.",
          });
        }

        const passwordHash = await hashPassword(parsed.data.password);
        const customer = await client.query<{ id: string }>(
          `INSERT INTO customers
             (email, full_name, password_hash, status, email_verified_at, account_activated_at)
           VALUES ($1, $2, $3, 'active', now(), now())
           RETURNING id`,
          [email, parsed.data.fullName, passwordHash],
        );

        const customerId = customer.rows[0]!.id;
        const linkedOrders = await client.query(
          `UPDATE orders
              SET customer_id = $1, updated_at = now()
            WHERE lower(trim(guest_email)) = $2
              AND customer_id IS NULL`,
          [customerId, email],
        );

        await client.query(
          "INSERT INTO loyalty_accounts (customer_id) VALUES ($1)",
          [customerId],
        );

        await client.query(
          "UPDATE email_verifications SET consumed_at = now() WHERE id = $1",
          [record.id],
        );

        await client.query("COMMIT");

        return reply.code(201).send({
          status: "account_activated",
          customer: { id: customerId, email, fullName: parsed.data.fullName },
          linkedOrderCount: linkedOrders.rowCount ?? 0,
          message: "Your account has been created and your eligible order history has been linked.",
        });
      } catch (error) {
        await client.query("ROLLBACK").catch(() => undefined);
        request.log.error({ err: error }, "Customer registration failed");
        return reply.code(500).send({
          error: "REGISTRATION_FAILED",
          message: "We could not complete registration. Please try again.",
        });
      } finally {
        client.release();
      }
    },
  );

  app.post(
    "/login",
    { config: { rateLimit: { max: 5, timeWindow: "15 minutes" } } },
    async (request, reply) => {
      const parsed = loginSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: "INVALID_REQUEST",
          message: "Enter a valid email address and password.",
        });
      }

      const email = normalizeEmail(parsed.data.email);
      const customer = await db.query<{
        id: string;
        email: string;
        full_name: string;
        password_hash: string | null;
        status: string;
      }>(
        `SELECT id, email, full_name, password_hash, status
           FROM customers
          WHERE email_normalized = $1
          LIMIT 1`,
        [email],
      );

      const account = customer.rows[0];
      const passwordMatches =
        account?.password_hash
          ? await verifyPassword(parsed.data.password, account.password_hash)
          : false;

      if (!account || account.status !== "active" || !passwordMatches) {
        return reply.code(401).send({
          error: "INVALID_CREDENTIALS",
          message: "The email or password is incorrect.",
        });
      }

      const sessionToken = randomBytes(32).toString("hex");
      const sessionTokenHash = hashToken(sessionToken);

      await db.query(
        `INSERT INTO customer_sessions (customer_id, token_hash, expires_at)
         VALUES ($1, $2, now() + interval '30 days')`,
        [account.id, sessionTokenHash],
      );

      return reply
        .setCookie(SESSION_COOKIE, sessionToken, sessionCookieOptions())
        .send({
          status: "authenticated",
          customer: {
            id: account.id,
            email: account.email,
            fullName: account.full_name,
          },
        });
    },
  );

  app.get("/me", async (request, reply) => {
    const sessionToken = request.cookies[SESSION_COOKIE];
    if (!sessionToken) {
      return reply.code(401).send({
        error: "AUTHENTICATION_REQUIRED",
        message: "Please sign in to continue.",
      });
    }

    const session = await db.query<{
      id: string;
      email: string;
      full_name: string;
    }>(
      `SELECT c.id, c.email, c.full_name
         FROM customer_sessions s
         JOIN customers c ON c.id = s.customer_id
        WHERE s.token_hash = $1
          AND s.revoked_at IS NULL
          AND s.expires_at > now()
          AND c.status = 'active'
        LIMIT 1`,
      [hashToken(sessionToken)],
    );

    const account = session.rows[0];
    if (!account) {
      return reply
        .clearCookie(SESSION_COOKIE, sessionCookieOptions())
        .code(401)
        .send({
          error: "AUTHENTICATION_REQUIRED",
          message: "Your session has expired. Please sign in again.",
        });
    }

    await db.query(
      "UPDATE customer_sessions SET last_seen_at = now() WHERE token_hash = $1",
      [hashToken(sessionToken)],
    );

    return {
      customer: {
        id: account.id,
        email: account.email,
        fullName: account.full_name,
      },
    };
  });

  app.post("/logout", async (request, reply) => {
    const sessionToken = request.cookies[SESSION_COOKIE];
    if (sessionToken) {
      await db.query(
        "UPDATE customer_sessions SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL",
        [hashToken(sessionToken)],
      );
    }

    return reply
      .clearCookie(SESSION_COOKIE, sessionCookieOptions())
      .send({ status: "signed_out" });
  });

  app.post(
    "/password/request-reset-code",
    { config: { rateLimit: { max: 3, timeWindow: "15 minutes" } } },
    async (request, reply) => {
      const parsed = z.object({ email: z.string().trim().email().max(254) }).safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: "INVALID_REQUEST",
          message: "Enter a valid email address.",
        });
      }

      if (!localEmailSimulator) {
        request.log.error("Password reset email provider is not configured.");
        return reply.code(503).send({
          error: "EMAIL_DELIVERY_UNAVAILABLE",
          message: "Password reset is temporarily unavailable. Please try again later.",
        });
      }

      const email = normalizeEmail(parsed.data.email);

      const customer = await db.query<{ id: string; status: string }>(
        "SELECT id, status FROM customers WHERE email_normalized = $1 LIMIT 1",
        [email],
      );

      // Keep the response identical whether or not an account exists.
      if (customer.rowCount !== 1 || customer.rows[0]?.status !== "active") {
        return reply.code(202).send({
          message: "If an active account exists for this email, password reset instructions will be sent.",
        });
      }

      const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
      await db.query(
        `UPDATE email_verifications
            SET consumed_at = now()
          WHERE email_normalized = $1
            AND purpose = 'password_reset'
            AND consumed_at IS NULL`,
        [email],
      );
      await db.query(
        `INSERT INTO email_verifications
           (email_normalized, purpose, token_hash, expires_at)
         VALUES ($1, 'password_reset', $2, now() + interval '10 minutes')`,
        [email, hashToken(code)],
      );

      request.log.info(
        { email, verificationCode: code },
        "Development-only password reset code (never enable this in production)",
      );

      return reply.code(202).send({
        message: "If an active account exists for this email, password reset instructions will be sent.",
      });
    },
  );

  app.post(
    "/password/complete-reset",
    { config: { rateLimit: { max: 5, timeWindow: "15 minutes" } } },
    async (request, reply) => {
      const parsed = z.object({
        email: z.string().trim().email().max(254),
        code: z.string().regex(/^\d{6}$/),
        newPassword: z.string().min(12).max(128),
      }).safeParse(request.body);

      if (!parsed.success) {
        return reply.code(400).send({
          error: "INVALID_REQUEST",
          message: "Check your email, verification code and new password. Passwords must contain at least 12 characters.",
        });
      }

      const email = normalizeEmail(parsed.data.email);
      const client = await db.connect();

      try {
        await client.query("BEGIN");
        const verification = await client.query<{
          id: string;
          token_hash: string;
          attempts: number;
        }>(
          `SELECT id, token_hash, attempts
             FROM email_verifications
            WHERE email_normalized = $1
              AND purpose = 'password_reset'
              AND consumed_at IS NULL
              AND expires_at > now()
              AND attempts < 5
            ORDER BY created_at DESC
            LIMIT 1
            FOR UPDATE`,
          [email],
        );

        if (verification.rowCount !== 1) {
          await client.query("ROLLBACK");
          return reply.code(400).send({
            error: "RESET_FAILED",
            message: "The verification code is invalid or expired. Request a new code.",
          });
        }

        const record = verification.rows[0]!;
        const storedHash = Buffer.from(record.token_hash, "hex");
        const submittedHash = Buffer.from(hashToken(parsed.data.code), "hex");
        const codeMatches =
          storedHash.length === submittedHash.length &&
          timingSafeEqual(storedHash, submittedHash);

        if (!codeMatches) {
          await client.query(
            `UPDATE email_verifications
                SET attempts = attempts + 1,
                    consumed_at = CASE WHEN attempts + 1 >= 5 THEN now() ELSE consumed_at END
              WHERE id = $1`,
            [record.id],
          );
          await client.query("COMMIT");
          return reply.code(400).send({
            error: "RESET_FAILED",
            message: "The verification code is invalid or expired. Request a new code.",
          });
        }

        const customer = await client.query<{ id: string }>(
          "SELECT id FROM customers WHERE email_normalized = $1 AND status = 'active' FOR UPDATE",
          [email],
        );
        if (customer.rowCount !== 1) {
          await client.query("ROLLBACK");
          return reply.code(400).send({
            error: "RESET_FAILED",
            message: "The verification code is invalid or expired. Request a new code.",
          });
        }

        const newPasswordHash = await hashPassword(parsed.data.newPassword);
        await client.query(
          "UPDATE customers SET password_hash = $1, updated_at = now() WHERE id = $2",
          [newPasswordHash, customer.rows[0]!.id],
        );
        await client.query(
          "UPDATE customer_sessions SET revoked_at = now() WHERE customer_id = $1 AND revoked_at IS NULL",
          [customer.rows[0]!.id],
        );
        await client.query(
          `UPDATE email_verifications
              SET consumed_at = now()
            WHERE email_normalized = $1
              AND purpose = 'password_reset'
              AND consumed_at IS NULL`,
          [email],
        );
        await client.query("COMMIT");

        return reply.send({
          status: "password_updated",
          message: "Your password has been updated. Please sign in again.",
        });
      } catch (error) {
        await client.query("ROLLBACK").catch(() => undefined);
        request.log.error({ err: error }, "Customer password reset failed");
        return reply.code(500).send({
          error: "PASSWORD_RESET_FAILED",
          message: "We could not update your password. Please try again.",
        });
      } finally {
        client.release();
      }
    },
  );
}
