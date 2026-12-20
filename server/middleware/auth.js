const jwt = require('jsonwebtoken');
const { objectId, HttpError } = require('../utils/http');

const cookieName = 'opspilot_session';
const issuer = 'opspilot';
const ttl = 8 * 60 * 60;
const publicFields = { name: 1, email: 1, role: 1, createdAt: 1 };
const publicUser = ({ _id, name, email, role, createdAt }) => ({ _id, name, email, role, createdAt });
const cookieOptions = config => ({ httpOnly: true, secure: config.secureCookies, sameSite: 'lax', path: '/api' });

function startSession(res, user, config) {
  const token = jwt.sign({}, config.jwtSecret, {
    algorithm: 'HS256', expiresIn: ttl, issuer, audience: 'opspilot-web', subject: user._id.toString(),
  });
  res.cookie(cookieName, token, { ...cookieOptions(config), maxAge: ttl * 1000 });
}

function endSession(res, config) {
  res.clearCookie(cookieName, cookieOptions(config));
}

function authenticate(db, config) {
  return async (req, res, next) => {
    const cookies = req.headers.cookie?.split(';').map(cookie => cookie.trim()) ?? [];
    const token = cookies.find(cookie => cookie.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1);
    let id;
    try {
      const { sub } = jwt.verify(token, config.jwtSecret, {
        algorithms: ['HS256'], issuer, audience: 'opspilot-web',
      });
      id = objectId(sub);
    } catch {
      throw new HttpError(401, 'Sign in to continue');
    }
    req.user = await db.collection('users').findOne({ _id: id }, { projection: publicFields });
    if (!req.user) throw new HttpError(401, 'Sign in to continue');
    next();
  };
}

const allow = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) throw new HttpError(403, 'Your role does not allow this action');
  next();
};

module.exports = { authenticate, allow, startSession, endSession, publicUser, publicFields };
