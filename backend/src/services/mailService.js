const { Resend } = require("resend");
require("dotenv").config();

const resend = new Resend(process.env.RESEND_API_KEY);

exports.sendVerificationCode = async (email, code) => {
  try {
    const { data, error } = await resend.emails.send({
      from: "Интернет-магазин <onboarding@resend.dev>",
      to: [email],
      subject: "Подтверждение регистрации",
      html: `<p>Ваш код для подтверждения: <b style="font-size: 24px;">${code}</b></p><p>Код действует 15 минут.</p>`,
    });

    if (error) {
      console.error("Ошибка Resend:", error);
      throw new Error(error.message);
    }

    console.log("Письмо отправлено! ID:", data.id);
    return data;
  } catch (error) {
    console.error("Ошибка отправки письма:", error);
    throw error;
  }
};
