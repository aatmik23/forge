const express = require('express');
const app = express();

app.use(express.json());

app.post('/login', (req, res) => {
  const username = req.body.username;
  const password = req.body.password;

  if (username === 'admin' && password === 'admin123') {
    return res.send('Login successful');
  }

  res.status(401).send('Invalid credentials');
});

app.listen(3000);