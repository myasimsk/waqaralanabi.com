import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { db } from "../db/pool.js";
import { requireAdmin } from "./admin.js";
import { requireCustomer } from "./account.js";

// Collect only after inspection and monetary authorisation. Card refunds use the gateway.
export const manualBankCondition = `r.kind='refund' AND COALESCE(r.refund_method,'money')='money'
  AND r.status='received' AND r.inspection_passed AND r.refund_authorized_at IS NOT NULL
  AND r.refund_minor>0 AND o.payment_method IN ('cod','bank_transfer')`;

const name = z.string().trim().min(2).max(100).regex(/^[\p{L}\p{M}\p{N} .&'’()-]+$/u);
const identifier = z.string().max(48).transform(value => value.replace(/ /g,"").toUpperCase());
function validAccount(value: string) {
  if (/^\d{6,34}$/.test(value)) return true;
  if (!/^PK\d{2}[A-Z]{4}[A-Z0-9]{16}$/.test(value)) return false;
  const digits = (value.slice(4)+value.slice(0,4)).replace(/[A-Z]/g, char => String(char.charCodeAt(0)-55));
  return BigInt(digits)%97n === 1n;
}
const detailsSchema = z.object({bank:name, holder:name, account:identifier, confirmation:identifier})
  .refine(data => validAccount(data.account) && data.account===data.confirmation);

export async function purgeExpiredRefundBanks() {
  await db.query(`WITH removed AS (DELETE FROM refund_bank_details WHERE expires_at<=now() RETURNING request_id)
    INSERT INTO refund_bank_events(request_id,event) SELECT request_id,'expired' FROM removed`);
}

export function registerBankRoutes(app: FastifyInstance, staff: boolean) {
  const route = "/:id/bank-details";
  app.route<{Params:{id:string}}>({
    method:staff?"POST":["PUT","DELETE"], url:route, bodyLimit:2048,
    config:{rateLimit:{max:20,timeWindow:"1 minute"}},
    async handler(request,reply) {
      const admin = staff ? await requireAdmin(request,reply) : null;
      const customer = staff ? null : await requireCustomer(request,reply);
      const actor = admin?.id ?? customer;
      if (!actor) return;
      if (staff && admin?.role!=="owner") return reply.code(403).send({message:"Only the refund authoriser can view bank details."});
      const id = request.params.id.toLowerCase();
      if (!z.uuid().safeParse(id).success) return reply.code(404).send({message:"Refund unavailable."});
      const details = detailsSchema.safeParse(request.body);
      if (request.method==="PUT" && !details.success) return reply.code(400).send({message:"Enter the bank and holder names and matching account numbers or valid Pakistani IBANs."});
      const secret = process.env.REFUND_BANK_ENCRYPTION_SECRET;
      if (request.method!=="DELETE" && (!secret || secret.length<32)) return reply.code(503).send({message:"Secure bank collection is temporarily unavailable."});
      const client = await db.connect();
      try {
        await client.query("BEGIN");
        const eligible = await client.query(`SELECT r.id FROM order_return_requests r JOIN orders o ON o.id=r.order_id
          WHERE r.id=$1 AND ($2::uuid IS NULL OR r.customer_id=$2) AND ${manualBankCondition} FOR UPDATE OF r`,[id,customer]);
        if (!eligible.rowCount) {
          await client.query("ROLLBACK");
          return reply.code(404).send({message:"Refund unavailable."});
        }
        const prior = (await client.query("SELECT * FROM refund_bank_details WHERE request_id=$1 AND expires_at>now() FOR UPDATE",[id])).rows[0];
        let event: string;
        let result: Record<string,unknown> = {};
        if (request.method==="DELETE") {
          await client.query("DELETE FROM refund_bank_details WHERE request_id=$1",[id]);
          event="withdrawn";
        } else {
          const key=createHash("sha256").update(secret!).digest();
          if (staff) {
            if (!prior) {
              await client.query("ROLLBACK");
              return reply.code(409).send({message:"Awaiting customer bank details."});
            }
            const data:Buffer=prior.ciphertext;
            const cipher=createDecipheriv("aes-256-gcm",key,data.subarray(0,12));
            cipher.setAAD(Buffer.from(id));
            cipher.setAuthTag(data.subarray(12,28));
            result={...JSON.parse(Buffer.concat([cipher.update(data.subarray(28)),cipher.final()]).toString()),revision:prior.revision};
            event="viewed";
          } else {
            const {bank,holder,account}=details.data!;
            const iv=randomBytes(12);
            const cipher=createCipheriv("aes-256-gcm",key,iv);
            cipher.setAAD(Buffer.from(id));
            const encrypted=Buffer.concat([cipher.update(JSON.stringify({bank,holder,account})),cipher.final()]);
            await client.query(`INSERT INTO refund_bank_details(request_id,ciphertext,suffix) VALUES($1,$2,$3)
              ON CONFLICT(request_id) DO UPDATE SET ciphertext=EXCLUDED.ciphertext,suffix=EXCLUDED.suffix,
              revision=EXCLUDED.revision,expires_at=EXCLUDED.expires_at`,[id,Buffer.concat([iv,cipher.getAuthTag(),encrypted]),account.slice(-4)]);
            result={suffix:account.slice(-4)};
            event=prior?"updated":"submitted";
          }
        }
        await client.query("INSERT INTO refund_bank_events(request_id,actor_id,event) VALUES($1,$2,$3)",[id,actor,event]);
        await client.query("COMMIT");
        return result;
      } catch {
        await client.query("ROLLBACK");
        return reply.code(503).send({message:"Secure bank details are unavailable. Try again later."});
      } finally { client.release(); }
    },
  });
}
