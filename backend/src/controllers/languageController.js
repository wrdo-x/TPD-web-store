const supported = new Set(["ru", "en"]);
const oneYear = 365 * 24 * 60 * 60 * 1000;

class LanguageController {
  static get(req, res) {
    const cookie = (req.headers.cookie || "").split(";")
      .map(part => part.trim()).find(part => part.startsWith("lang="));
    const value = cookie?.slice("lang=".length);
    const lang = supported.has(value) ? value : "ru";
    res.set("Cache-Control", "private, no-store");
    res.json({ lang });
  }

  static save(req, res) {
    const lang = req.body?.lang;
    if (!supported.has(lang)) {
      return res.status(400).json({ error: "Unsupported language" });
    }
    res.cookie("lang", lang, {
      maxAge: oneYear,
      path: "/",
      sameSite: "lax",
      httpOnly: true,
      secure: req.secure || process.env.NODE_ENV === "production",
    });
    res.set("Cache-Control", "private, no-store");
    res.json({ lang });
  }
}

module.exports = LanguageController;
