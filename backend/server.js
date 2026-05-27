const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const bodyParser = require('body-parser');
const nodemailer = require('nodemailer');
const cron = require('node-cron');

const app = express();
const PORT = 5000;

console.log("LOADED SERVER.JS VERSION 2");

app.use(cors());
app.use(bodyParser.json());

/* =======================
   ERROR HANDLING (IMPORTANT)
======================= */
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
});

process.on('unhandledRejection', (err) => {
  console.error('Unhandled Rejection:', err);
});

/* =======================
   SQLITE CONNECTION
======================= */
const db = new sqlite3.Database('./todo.db', (err) => {
  if (err) console.error(err.message);
  else console.log('Connected to SQLite database.');
});

/* =======================
   CREATE TABLE
======================= */
db.run(`
  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    description TEXT NOT NULL,
    status TEXT NOT NULL,
    targetDate TEXT NOT NULL
  )
`);

/* =======================
   EMAIL CONFIG (Nodemailer)
======================= */
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: 'derricktiew72@gmail.com',
    pass: 'zadz kuul htad tvmj' // Gmail App Password
  }
});

/* =======================
   TEST ROUTE (FIX FOR 404 DEBUGGING)
======================= */
app.get('/', (req, res) => {
  res.send('Backend server is running');
});

/* =======================
   GET TASKS
======================= */
app.get('/tasks', (req, res) => {
  db.all('SELECT * FROM tasks', [], (err, rows) => {
    if (err) return res.status(500).send(err.message);
    res.json(rows);
  });
});

/* =======================
   CREATE TASK
======================= */
app.post('/tasks', (req, res) => {
  const { description, status, targetDate } = req.body;

  db.run(
    `INSERT INTO tasks(description, status, targetDate) VALUES (?, ?, ?)`,
    [description, status, targetDate],
    function (err) {
      if (err) return res.status(500).send(err.message);

      res.json({
        id: this.lastID,
        description,
        status,
        targetDate
      });
    }
  );
});

/* =======================
   UPDATE TASK
======================= */
app.put('/tasks/:id', (req, res) => {
  const { description, status, targetDate } = req.body;
  const id = req.params.id;

  db.run(
    `UPDATE tasks SET description=?, status=?, targetDate=? WHERE id=?`,
    [description, status, targetDate, id],
    function (err) {
      if (err) return res.status(500).send(err.message);

      res.json({ message: 'Task updated successfully' });
    }
  );
});

/* =======================
   DELETE TASK
======================= */
app.delete('/tasks/:id', (req, res) => {
  const id = req.params.id;

  db.run(`DELETE FROM tasks WHERE id=?`, id, function (err) {
    if (err) return res.status(500).send(err.message);

    res.json({ message: 'Task deleted successfully' });
  });
});

async function sendOverdueEmail() {

  const today = new Date().toISOString().split('T')[0];

  const sql = `
    SELECT * FROM tasks
    WHERE date(targetDate) < date(?)
    AND LOWER(status) != 'completed'
  `;

  db.all(sql, [today], async (err, rows) => {

    if (err) {
      console.error('DB Error:', err.message);
      return;
    }

    if (!rows || rows.length === 0) {
      console.log("No overdue tasks found at 8AM check");
      return;
    }

    let emailContent = 'The following tasks are overdue:\n\n';

    rows.forEach(task => {
      emailContent +=
        `Task ID: ${task.id}\n` +
        `Description: ${task.description}\n` +
        `Status: ${task.status}\n` +
        `Target Date: ${task.targetDate}\n\n`;
    });

    const mailOptions = {
      from: 'derricktiew72@gmail.com',
      to: 'derricktiew@yahoo.com',
      subject: 'Overdue Task Alert (8AM Daily)',
      text: emailContent
    };

    try {
      const info = await transporter.sendMail(mailOptions);
      console.log('8AM Email sent:', info.response);
    } catch (error) {
      console.error('Email error:', error);
    }
  });
}

cron.schedule('0 8 * * *', () => {
  console.log('Running daily 8AM overdue check...');
  sendOverdueEmail();
}, {
  timezone: "Asia/Singapore"
});

/* =======================
   START SERVER
======================= */
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

