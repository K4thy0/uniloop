const path = require('path');
module.exports = {
  UPLOAD_DIR: process.env.UPLOAD_DIR || path.join(__dirname, 'uploads'),
  MAX_IMG_BYTES: 3 * 1024 * 1024,
  SEDES: [
    'Ciudad Universitaria (Tegucigalpa)', 'UNAH-VS (San Pedro Sula)', 'UNAH-CURLA (La Ceiba)',
    'UNAH-CURC (Comayagua)', 'UNAH-CUROC (Santa Rosa de Copán)', 'UNAH-TEC Danlí', 'UNAH-TEC Aguán', 'Otra sede'
  ],
  ESTADOS: ['Nuevo', 'Como nuevo', 'Usado'],
  EMAIL_RE: /^[a-z0-9._%+\-]+@(unah\.hn|unah\.edu\.hn)$/i
};
