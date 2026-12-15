// Preloaded into the test server: writes every registered Express route to ROUTES_OUT.
import { writeFileSync } from "node:fs";
import express from "express";

const listen = express.application.listen;
express.application.listen = function (...args) {
  const rows = [];
  const walk = (stack, prefix, guards) => {
    let g = guards;
    for (const l of stack) {
      if (l.route) {
        for (const m of Object.keys(l.route.methods))
          rows.push({ method: m.toUpperCase(), path: prefix + l.route.path, guards: [...g, ...l.route.stack.map((s) => s.name)] });
      } else if (l.handle.stack) {
        const p = l.regexp.fast_slash ? "" : l.regexp.source.replace(/^\^/, "").replace(/\\\/\?\(\?=.*$/, "").replace(/\\\//g, "/");
        walk(l.handle.stack, prefix + p, g);
      } else if (/auth|protect|verify/i.test(l.name)) {
        g = [...g, l.name]; // router.use(authenticateToken)
      }
    }
  };
  walk(this._router.stack, "", []);
  writeFileSync(process.env.ROUTES_OUT, JSON.stringify(rows));
  return listen.apply(this, args);
};
