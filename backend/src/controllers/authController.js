const bcrypt = require("bcrypt");
const db = require("../db/knex");
const { generateToken } = require("../services/jwtService");
const { sendVerificationCode } = require("../services/mailService"); // Импортируем сервис

exports.register = async (req, res) => {
  try {
    const { email, password, name } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "Email и пароль обязательны" });
    }

    const existingUser = await db("users").where({ email }).first();
    if (existingUser) {
      return res.status(409).json({ error: "Email уже занят" });
    }

    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(password, salt);

    // Генерируем 6-значный код и хешируем его
    const verificationCode = Math.floor(
      100000 + Math.random() * 900000,
    ).toString();
    const codeHash = await bcrypt.hash(verificationCode, salt);
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 минут

    // Создаем пользователя с is_verified: false
    const [newUser] = await db("users")
      .insert({
        email,
        password_hash,
        name,
        role: "user",
        is_verified: false, // Пока не подтвержден
        verification_code_hash: codeHash,
        verification_expires_at: expiresAt,
      })
      .returning(["id", "email", "name", "role"]);

    // Отправляем код на почту
    await sendVerificationCode(email, verificationCode);

    // НЕ ВЫДАЕМ ТОКЕН! Просим подтвердить почту.
    res
      .status(201)
      .json({
        message: "Код подтверждения отправлен на почту",
        userId: newUser.id,
      });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Ошибка сервера" });
  }
};

// НОВЫЙ МЕТОД: Проверка кода
exports.verifyEmail = async (req, res) => {
  try {
    const { email, code } = req.body;
    const user = await db("users").where({ email }).first();

    if (!user) return res.status(404).json({ error: "Пользователь не найден" });
    if (user.is_verified)
      return res.status(400).json({ error: "Email уже подтвержден" });

    // Проверка срока действия
    if (new Date() > user.verification_expires_at) {
      return res.status(400).json({ error: "Код истек. Запросите новый." });
    }

    // Проверка кода
    const isValid = await bcrypt.compare(code, user.verification_code_hash);
    if (!isValid) return res.status(400).json({ error: "Неверный код" });

    // Подтверждаем пользователя и очищаем код
    await db("users").where({ id: user.id }).update({
      is_verified: true,
      verification_code_hash: null,
      verification_expires_at: null,
    });

    // Только теперь выдаем JWT токен
    const token = generateToken(user);
    res.json({
      message: "Email успешно подтвержден",
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Ошибка сервера" });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await db("users").where({ email }).first();

    if (!user)
      return res.status(401).json({ error: "Неверный email или пароль" });

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch)
      return res.status(401).json({ error: "Неверный email или пароль" });

    // ПРОВЕРКА: Если email не подтвержден, запрещаем вход
    if (!user.is_verified) {
      return res.status(403).json({ error: "Подтвердите email для входа" });
    }

    const token = generateToken(user);
    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Ошибка сервера" });
  }
};

exports.logout = (req, res) => {
  res.json({ message: "Выход выполнен" });
};
