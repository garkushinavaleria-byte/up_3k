const pool = require('./db');
const bcrypt = require('bcrypt');

(async () => {
    const hash = await bcrypt.hash('123', 10);
    await pool.query(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (email) DO UPDATE SET role = 'admin', password_hash = $3`,
        ['Администратор', 'admin@soulpet.local', hash, 'admin']
    );
    process.exit(0);
})();