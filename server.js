const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 10000;
const ROOT = __dirname;

app.use((req, res, next) => {
  const blocked = [
    "/server.js",
    "/package.json",
    "/supabase-schema.sql",
    "/README.txt"
  ];

  if (blocked.includes(req.path)) {
    return res.sendStatus(404);
  }

  next();
});

app.use(express.static(ROOT));

app.listen(PORT, "0.0.0.0", () => {
  console.log(`TWOSLAVE server started on port ${PORT}`);
});