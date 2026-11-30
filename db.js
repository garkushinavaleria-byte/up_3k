const { Pool } = require('pg');
const pool = new Pool({
    user: 'postgres',
    host: 'localhost',
    database: 'pet_app',
    password: 'dbVa1eria@!',
    port: 5432,
});
module.exports = pool;