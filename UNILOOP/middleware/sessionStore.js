// Almacén de sesiones persistente en SQLite (las sesiones sobreviven a reinicios del servidor)
const db = require('../database/database');
module.exports = session => class SqliteStore extends session.Store {
  constructor() { super(); setInterval(() => db.prepare('DELETE FROM sesiones WHERE expira < ?').run(Date.now()), 600000).unref(); }
  get(sid, cb) {
    try { const r = db.prepare('SELECT data FROM sesiones WHERE sid=? AND expira>?').get(sid, Date.now()); cb(null, r ? JSON.parse(r.data) : null); }
    catch (e) { cb(e); }
  }
  set(sid, sess, cb) {
    try {
      const exp = sess.cookie && sess.cookie.expires ? new Date(sess.cookie.expires).getTime() : Date.now() + 7 * 864e5;
      db.prepare('INSERT OR REPLACE INTO sesiones(sid,data,expira) VALUES (?,?,?)').run(sid, JSON.stringify(sess), exp); cb && cb(null);
    } catch (e) { cb && cb(e); }
  }
  touch(sid, sess, cb) { this.set(sid, sess, cb); }
  destroy(sid, cb) { try { db.prepare('DELETE FROM sesiones WHERE sid=?').run(sid); cb && cb(null); } catch (e) { cb && cb(e); } }
};
