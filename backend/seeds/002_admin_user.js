const bcrypt = require("bcrypt");

exports.seed = async function (knex) {
  await knex("users").where({ email: "admin@shop.ru" }).del();

  const salt = await bcrypt.genSalt(10);
  const password_hash = await bcrypt.hash("admin123", salt); // Пароль: admin123

  await knex("users").insert([
    {
      email: "admin@shop.ru",
      password_hash: password_hash,
      name: "Администратор",
      role: "admin",
    },
  ]);
};
