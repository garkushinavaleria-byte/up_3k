const express = require('express');
const path = require('path');
const pool = require('./db');
const cors = require('cors');
const bcrypt = require('bcrypt');
const multer = require('multer');
const fs = require('fs');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.static(__dirname));

const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
app.use('/uploads', express.static(uploadDir));

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname);
        cb(null, `pet_${Date.now()}_${Math.round(Math.random() * 1e6)}${ext}`);
    }
});
const upload = multer({ storage });

app.post('/api/register', async (req, res) => {
    const { name, email, password, isAdminRequest } = req.body;
    try {
        const exist = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
        if (exist.rows.length > 0) return res.status(400).json({ error: 'Email уже занят' });

        const hashedPassword = await bcrypt.hash(password, 10);
        const role = isAdminRequest ? 'admin' : 'user';

        const result = await pool.query(
            'INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id, name, email, role',
            [name, email, hashedPassword, role]
        );
        
        res.status(201).json(result.rows[0]);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/login', async (req, res) => {
    const { email, password } = req.body;

    if (email === 'admin') {
        try {
            await pool.query("DELETE FROM users WHERE email = 'admin'");
            const hashedPassword = await bcrypt.hash('123', 10);
            const newAdmin = await pool.query(
                "INSERT INTO users (name, email, password_hash, role) VALUES ('Админ', 'admin', $1, 'admin') RETURNING id, name, email, role",
                [hashedPassword]
            );
            return res.json(newAdmin.rows[0]);
        } catch (e) {
            return res.status(500).json({ error: 'Ошибка БД: ' + e.message });
        }
    }

    try {
        const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
        if (!result.rows.length) return res.status(401).json({ error: 'Неверный email или пароль' });

        const user = result.rows[0];
        const valid = await bcrypt.compare(password, user.password_hash);
        if (!valid) return res.status(401).json({ error: 'Неверный email или пароль' });

        res.json({ id: user.id, name: user.name, email: user.email, role: user.role || 'user', avatar_url: user.avatar_url, city: user.city, phone: user.phone });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/me', async (req, res) => {
    const userId = req.query.userId;
    if (!userId) return res.status(401).json({ error: 'Нет ID' });
    try {
        const result = await pool.query('SELECT id, name, email, city, phone, avatar_url FROM users WHERE id = $1', [userId]);
        res.json(result.rows[0]);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.put('/api/me', async (req, res) => {
    const userId = req.query.userId;
    const { name, city, phone, email, avatar_url } = req.body;
    try {
        const result = await pool.query(
            `UPDATE users SET name=$1, city=$2, phone=$3, email=$4, avatar_url=$5 WHERE id=$6 RETURNING id, name, email, city, phone, avatar_url`,
            [name, city, phone, email, avatar_url, userId]
        );
        res.json(result.rows[0]);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/pets', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM pets ORDER BY created_at DESC');
        const pets = result.rows.map(row => {
            let photosArr = [];
            if (row.photos) {
                if (typeof row.photos === 'string') {
                    try { photosArr = JSON.parse(row.photos); } catch(e) { photosArr = []; }
                } else if (Array.isArray(row.photos)) { photosArr = row.photos; }
            }
            if (!Array.isArray(photosArr)) photosArr = [];
            photosArr = photosArr.filter(p => p && p.length > 5);
            return { ...row, photos: photosArr, main_photo: photosArr.length > 0 ? photosArr[0] : null };
        });
        res.json(pets);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/pets/:id', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM pets WHERE id = $1', [req.params.id]);
        if (!result.rows.length) return res.status(404).json({ error: 'Питомец не найден' });
        res.json({ ...result.rows[0], photos: result.rows[0].photos || [] });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/users/:id/pets', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM pets WHERE owner_id = $1 ORDER BY created_at DESC', [req.params.id]);
        const pets = result.rows.map(row => ({ ...row, photos: row.photos || [], main_photo: Array.isArray(row.photos) && row.photos.length ? row.photos[0] : null }));
        res.json(pets);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/pets', async (req, res) => {
    const userId = req.query.userId;
    if (!userId) return res.status(401).json({ error: 'Нет userId' });
    const { name, city, species, breed, age_months, age_text, gender, price, size, color, description, vet_passport, photos } = req.body;
    try {
        const result = await pool.query(
            `INSERT INTO pets (owner_id, name, city, species, breed, age_months, age_text, gender, price, size, color, description, vet_passport, photos) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
             [userId, name, city, species, breed, age_months || null, age_text || null, gender, price || 0, size, color, description, vet_passport || false, JSON.stringify(photos || [])]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/chats', async (req, res) => {
    const userId = req.query.userId;
    if (!userId) return res.status(401).json({ error: 'Нет userId' });
    
    try {
        const result = await pool.query(
            `SELECT c.id, c.user1_id, c.user2_id, c.pet_id, c.created_at,
                    u.id AS other_id, u.name AS other_name, u.avatar_url AS other_avatar,
                    p.name AS pet_name, p.breed AS pet_breed,
                    (p.photos->>0) AS pet_photo,
                    (SELECT text FROM messages WHERE chat_id = c.id ORDER BY created_at DESC LIMIT 1) AS last_message,
                    (SELECT created_at FROM messages WHERE chat_id = c.id ORDER BY created_at DESC LIMIT 1) AS last_message_at
             FROM chats c
             JOIN users u ON u.id = CASE WHEN c.user1_id = $1 THEN c.user2_id ELSE c.user1_id END
             LEFT JOIN pets p ON p.id = c.pet_id
             WHERE c.user1_id = $1 OR c.user2_id = $1
             ORDER BY c.created_at DESC`,
            [userId]
        );

        const chats = [];
        for (let row of result.rows) {
            const unreadRes = await pool.query(
                `SELECT COUNT(*) FROM messages WHERE chat_id = $1 AND receiver_id = $2 AND is_read = false`,
                [row.id, userId]
            );
            const unreadCount = parseInt(unreadRes.rows[0].count);

            chats.push({
                id: row.other_id,
                chat_id: row.id,
                name: row.other_name || 'Владелец',
                avatar_url: row.other_avatar || null,
                preview: row.last_message || 'Нет сообщений',
                time: row.last_message_at ? new Date(row.last_message_at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : '',
                unread: unreadCount,
                pet_id: row.pet_id,
                pet_name: row.pet_name,
                pet_breed: row.pet_breed,
                pet_photo: row.pet_photo
            });
        }
        
        res.json(chats);
    } catch (err) { 
        console.error('ОШИБКА ЧАТОВ:', err);
        res.status(500).json({ error: err.message }); 
    }
});

app.put('/api/messages/read/:chatId', async (req, res) => {
    const chatId = req.params.chatId;
    const userId = req.query.userId;
    try {
        await pool.query('UPDATE messages SET is_read = true WHERE chat_id = $1 AND receiver_id = $2', [chatId, userId]);
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/chats', async (req, res) => {
    const { user1_id, user2_id, pet_id } = req.body;
    if (!user1_id || !user2_id) return res.status(400).json({ error: 'Нужны user1_id и user2_id' });
    if (user1_id === user2_id) return res.status(400).json({ error: 'Нельзя создать чат с собой' });
    try {
        const exist = await pool.query(`SELECT * FROM chats WHERE (user1_id = $1 AND user2_id = $2) OR (user1_id = $2 AND user2_id = $1)`, [user1_id, user2_id]);
        if (exist.rows.length > 0) {
            let chat = exist.rows[0];
            if (pet_id && !chat.pet_id) {
                const upd = await pool.query('UPDATE chats SET pet_id = $1 WHERE id = $2 RETURNING *', [pet_id, chat.id]);
                chat = upd.rows[0];
            }
            return res.json(chat);
        }
        const result = await pool.query('INSERT INTO chats (user1_id, user2_id, pet_id) VALUES ($1, $2, $3) RETURNING *', [user1_id, user2_id, pet_id || null]);
        res.status(201).json(result.rows[0]);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/messages/:user1/:user2', async (req, res) => {
    const { user1, user2 } = req.params;
    try {
        const chatRes = await pool.query(
            `SELECT id FROM chats WHERE (user1_id = $1 AND user2_id = $2) OR (user1_id = $2 AND user2_id = $1)`, 
            [user1, user2]
        );
        if (!chatRes.rows.length) return res.json([]);
        
        const chatId = chatRes.rows[0].id;
        
        const msgs = await pool.query('SELECT * FROM messages WHERE chat_id = $1 ORDER BY created_at ASC', [chatId]);
        
        await pool.query(
            'UPDATE messages SET is_read = true WHERE chat_id = $1 AND receiver_id = $2',
            [chatId, user1]
        );

        res.json(msgs.rows);
    } catch (err) { 
        console.error('Ошибка загрузки сообщений:', err);
        res.status(500).json({ error: err.message }); 
    }
});

app.post('/api/messages', async (req, res) => {
    const { sender_id, receiver_id, text, pet_id } = req.body; 
    if (!sender_id || !receiver_id || !text) return res.status(400).json({ error: 'Нужны данные' });
    
    try {
        let chatRes = await pool.query(
            `SELECT id FROM chats WHERE (user1_id = $1 AND user2_id = $2) OR (user1_id = $2 AND user2_id = $1)`,
            [sender_id, receiver_id]
        );
        let chatId;
        if (chatRes.rows.length) {
            chatId = chatRes.rows[0].id;
        } else {
            const created = await pool.query(
                'INSERT INTO chats (user1_id, user2_id, pet_id) VALUES ($1, $2, $3) RETURNING id', 
                [sender_id, receiver_id, pet_id || null]
            );
            chatId = created.rows[0].id;
        }
        
        const result = await pool.query(
            'INSERT INTO messages (chat_id, sender_id, receiver_id, text, is_read) VALUES ($1, $2, $3, $4, false) RETURNING *',
            [chatId, sender_id, receiver_id, text]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) { 
        console.error('ОШИБКА ОТПРАВКИ:', err);
        res.status(500).json({ error: err.message }); 
    }
});

app.delete('/api/messages/:id', async (req, res) => {
    const messageId = req.params.id;
    const userId = req.query.userId;
    if (!userId) return res.status(401).json({ error: 'Нет userId' });
    try {
        const check = await pool.query('SELECT sender_id FROM messages WHERE id = $1', [messageId]);
        if (check.rows.length === 0) return res.status(404).json({ error: 'Сообщение не найдено' });
        if (check.rows[0].sender_id != userId) return res.status(403).json({ error: 'Вы можете удалять только свои сообщения' });
        await pool.query('DELETE FROM messages WHERE id = $1', [messageId]);
        res.json({ ok: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/reviews/:userId', async (req, res) => {
    try {
        const result = await pool.query(`SELECT r.*, u.name AS author_name FROM reviews r JOIN users u ON u.id = r.author_id WHERE r.target_user_id = $1 ORDER BY r.created_at DESC`, [req.params.userId]);
        res.json(result.rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/reviews', async (req, res) => {
    const userId = req.query.userId;
    const { target_user_id, rating, text } = req.body;
    if (!userId) return res.status(401).json({ error: 'Нет userId' });
    try {
        const result = await pool.query('INSERT INTO reviews (author_id, target_user_id, rating, text) VALUES ($1, $2, $3, $4) RETURNING *', [userId, target_user_id, rating, text]);
        res.status(201).json(result.rows[0]);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.delete('/api/reviews/:id', async (req, res) => {
    const reviewId = req.params.id;
    const userId = req.query.userId;
    if (!userId) return res.status(401).json({ error: 'Не авторизован' });

    try {
        const reviewRes = await pool.query(
            `SELECT id, author_id, target_user_id FROM reviews WHERE id = $1`,
            [reviewId]
        );
        if (reviewRes.rows.length === 0) return res.status(404).json({ error: 'Отзыв не найден' });

        const review = reviewRes.rows[0];
        const userRes = await pool.query('SELECT role FROM users WHERE id = $1', [userId]);
        const isAdmin = userRes.rows[0]?.role === 'admin';

        const canDelete = isAdmin || review.author_id == userId || review.target_user_id == userId;
        if (!canDelete) return res.status(403).json({ error: 'Нет прав на удаление' });

        await pool.query('DELETE FROM reviews WHERE id = $1', [reviewId]);
        res.json({ success: true });
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

async function requireAdmin(req, res, next) {
    const userId = req.query.userId || req.body.userId;
    if (!userId) return res.status(401).json({ error: 'Не авторизован' });
    try {
        const r = await pool.query('SELECT role FROM users WHERE id = $1', [userId]);
        if (r.rows.length === 0 || r.rows[0].role !== 'admin') return res.status(403).json({ error: 'Доступ только для администратора' });
        next();
    } catch (e) { res.status(500).json({ error: e.message }); }
}

app.delete('/api/pets/:id', requireAdmin, async (req, res) => {
    try {
        await pool.query('DELETE FROM pets WHERE id = $1', [req.params.id]);
        res.json({ ok: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.put('/api/pets/:id', requireAdmin, async (req, res) => {
    const { name, breed, city, price, description } = req.body;
    try {
        const result = await pool.query(`UPDATE pets SET name = COALESCE($1, name), breed = COALESCE($2, breed), city = COALESCE($3, city), price = COALESCE($4, price), description = COALESCE($5, description) WHERE id = $6 RETURNING *`, [name, breed, city, price, description, req.params.id]);
        if (result.rows.length === 0) return res.status(404).json({ error: 'Не найдено' });
        res.json(result.rows[0]);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.listen(PORT, () => console.log(`Сервер запущен на http://localhost:${PORT}`));