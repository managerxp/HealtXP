// Controllers answer 500 for every database error. When the database refused because of what was sent,
// answer 400 (or 409) with a message the screen can show.
import { AsyncLocalStorage } from 'node:async_hooks';

const current = new AsyncLocalStorage(); // { error } for the running request

const explain = (e) => {
  if (e.code === '23502') return [400, `Missing required value: ${e.column}`];
  if (e.code === '23503') return [400, 'A linked record does not exist, or is still in use'];
  if (e.code === '23505') return [409, 'That record already exists'];
  if (['22001', '22003', '22007', '22008', '22P02'].includes(e.code)) return [400, 'The request has an invalid value'];
  return null;
};

// remember the first such error from any query on this connection
export function watchQueries(client) {
  if (client.watched) return;
  client.watched = true;
  const query = client.query.bind(client);
  client.query = (...args) => {
    const seen = current.getStore();
    const note = (error) => { if (seen && !seen.error && error && explain(error)) seen.error = error; };
    const last = args.at(-1);
    if (typeof last === 'function') {
      args[args.length - 1] = (error, result) => { note(error); last(error, result); };
      return query(...args);
    }
    const out = query(...args);
    out?.then?.(undefined, note);
    return out;
  };
}

export const databaseErrors = (req, res, next) => {
  const seen = {};
  let message;
  const status = res.status.bind(res);
  const json = res.json.bind(res);
  const send = res.send.bind(res);
  res.status = (code) => {
    if (code !== 500 || !seen.error) return status(code);
    const [better, text] = explain(seen.error);
    message = text;
    return status(better);
  };
  res.json = (body) => json(message ? { success: false, message, error: message } : body);
  res.send = (body) => (message && typeof body === 'string' && !body.startsWith('{') ? res.json() : send(body)); // plain-text errors become JSON too
  current.run(seen, next);
};
