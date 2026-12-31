import { Router } from 'express';
import { fromNodeHeaders } from 'better-auth/node';
import { z } from 'zod';
import { auth, database } from './auth.js';

const id = z.union([z.string().min(1).max(128), z.number().int()]).transform(String);
const target = { id, revision: z.number().int().positive() };
const attachment = z.url({ protocol: /^https?$/ }).nullable();
const fields = z.object({
  title: z.string().trim().min(1),
  organizer: z.string().trim().min(1),
  date: z.iso.date(),
  description: z.string().nullable(),
  image_url: attachment,
  host_letter_url: attachment,
  biro_id: id.nullable(),
  is_active: z.boolean(),
});
const command = z.discriminatedUnion('action', [
  z.object({ action: z.literal('create'), fields }),
  z.object({ action: z.literal('edit'), ...target, fields }),
  z.object({ action: z.literal('toggle'), ...target }),
  z.object({ action: z.literal('delete'), ...target }),
  z.object({ action: z.literal('review'), ...target, decision: z.enum(['approved', 'rejected']) }),
]);

export const eventRouter = Router();
eventRouter.all('/', async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers), query: { disableCookieCache: true },
    });
    const actor = session?.user;
    if (!actor || session.session.impersonatedBy || !['superadmin', 'admin', 'financeadmin'].includes(actor.role ?? '')) {
      return res.sendStatus(403);
    }
    const reviewer = actor.role === 'superadmin';
    const bureau = actor.biro_id ?? null;
    const scope = '($1::boolean or biro_id is null or biro_id::text = $2)';
    if (req.method === 'GET') {
      const calendar = req.query.calendar === '1';
      const filter = calendar ? "and is_active and approval_status='approved'" : '';
      const result = await database.query(
        `select id,title,date::date::text as date,description,organizer,image_url,host_letter_url,
          is_active,created_at,biro_id,approval_status,submitted_by,revision from public.events
         where ${scope} ${filter} order by date ${calendar ? 'asc' : 'desc'}`, [reviewer, bureau]);
      return res.json(result.rows);
    }
    if (req.method !== 'POST' || !req.is('application/json')) return res.sendStatus(400);
    const parsed = command.safeParse(req.body);
    if (!parsed.success) return res.sendStatus(400);
    const op = parsed.data;
    if (op.action === 'review' && !reviewer) return res.sendStatus(403);
    if (op.action === 'create' || op.action === 'edit') {
      const f = op.fields;
      if (!reviewer && f.biro_id !== bureau && !(op.action === 'edit' && f.biro_id === null)) {
        return res.sendStatus(403);
      }
      const values = [f.title, f.date, f.description, f.organizer, f.image_url,
        f.host_letter_url, f.is_active, f.biro_id, actor.id];
      if (op.action === 'create') {
        await database.query(`insert into public.events
          (title,date,description,organizer,image_url,host_letter_url,is_active,biro_id,submitted_by)
          values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`, values);
        return res.status(201).json({ ok: true });
      }
      const result = await database.query(`update public.events set
        title=$5,date=$6,description=$7,organizer=$8,image_url=$9,host_letter_url=$10,
        is_active=$11,biro_id=$12,submitted_by=$13,approval_status='pending',
        reviewed_by=null,reviewed_at=null,revision=revision+1
        where ${scope} and id=$3 and revision=$4 and ($1 or biro_id::text is not distinct from $14::text)`,
        [reviewer, bureau, op.id, op.revision, ...values, f.biro_id]);
      return result.rowCount ? res.json({ ok: true }) : res.sendStatus(409);
    }
    // Check scope and revision in the write itself to reject stale reviews.
    const where = `where ${scope} and id=$3 and revision=$4`;
    const args = [reviewer, bureau, op.id, op.revision];
    const result = op.action === 'review'
      ? await database.query(`update public.events set approval_status=$5,reviewed_by=$6,
          reviewed_at=now(),revision=revision+1 ${where}
          and approval_status='pending' and submitted_by is distinct from $6`, [...args, op.decision, actor.id])
      : await database.query(op.action === 'delete'
        ? `delete from public.events ${where}`
        : `update public.events set is_active=not is_active,revision=revision+1 ${where}`, args);
    return result.rowCount ? res.json({ ok: true }) : res.sendStatus(409);
  } catch {
    return res.sendStatus(500);
  }
});
