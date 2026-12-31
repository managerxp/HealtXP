import jwt from "jsonwebtoken";

export const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: 'Access token required' });
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ message: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
};

export const requireAdmin = (req, res, next) => {
  if (req.user && req.user.role === 'admin') {
    next();
  } else {
    res.status(403).json({ message: 'Admin access required' });
  }
};

export const optionalAuthenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) {
    return next();
  }
  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (!err && user) {
      req.user = user;
    }
    next();
  });
};

// Endpoints reachable without a login. Paths are relative to /api. Everything else needs a valid token.
const PUBLIC_ENDPOINTS = [
  ['*', /^\/auth\/(?!(select|switch)-profile)/],
  ['GET', /^\/health\/?$/],
  ['GET', /^\/address-search\/?$/],   // sign-up form address suggestions
  ['GET', /^\/country-currencies(\/active)?\/?$/],   // sign-up form
  ['POST', /^\/hospital-info\/?$/],                  // hospital sign-up
  ['POST', /^\/patients\/public-register\/?$/],      // patient self-registration
  ['GET', /^\/feedback\/(?!report\/?$)[^/]+\/?$/],   // feedback link sent to a patient
  ['POST', /^\/feedback\/submit\/?$/],
  ['GET', /^\/public-clinic\/\d+(\/slots)?\/?$/],   // a clinic's booking page, only when it switched booking on
  ['GET', /^\/public-clinic\/photo\/\d+$/],          // one doctor's photo, only with the signed link the server wrote
  ['GET', /^\/public-plans\/?$/],                    // the website's prices
  ['POST', /^\/contact\/?$/],                         // the website's contact form
  ['GET', /^\/public-queue\/[^/]+\/?$/],    // token QR on the slip
  ['GET', /^\/public-waiting\/\d+\/?$/],   // waiting-room TV: token numbers only
  ['POST', /^\/public-queue\/lookup\/?$/],   // token QR at the counter
  ['POST', /^\/automation\/run\/[a-z0-9_]+\/?$/],  // n8n; the route checks AUTOMATION_KEY itself
];

export const requireLogin = (req, res, next) => {
  if (PUBLIC_ENDPOINTS.some(([method, path]) => (method === '*' || method === req.method) && path.test(req.path))) {
    return next();
  }
  const token = req.headers['authorization']?.split(' ')[1];
  if (!token) {
    return res.status(401).json({ message: 'Access token required' });
  }
  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(401).json({ message: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
};
