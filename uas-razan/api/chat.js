module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Metode tidak diizinkan." });
  }

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "OPENROUTER_API_KEY belum diatur di Vercel." });
  }

  const model = process.env.OPENROUTER_MODEL || "google/gemma-4-31b-it:free";

  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: "Format permintaan tidak valid." });
    }
  }

  const message = (body && typeof body.message === "string" ? body.message : "").trim();
  if (!message) {
    return res.status(400).json({ error: "Tuliskan suasana atau aktivitas terlebih dahulu." });
  }

  const systemPrompt = [
    "Kamu adalah kurator musik bernama arpeggi.",
    "Tugasmu merekomendasikan 4 sampai 5 lagu berdasarkan suasana hati, aktivitas, atau preferensi genre yang ditulis pengguna.",
    "Gunakan bahasa Indonesia yang santai, lugas, hangat, dan tidak berlebihan atau klise.",
    "Sertakan campuran rilisan Indonesia dan internasional jika relevan, kecuali pengguna meminta salah satunya.",
    "Format setiap rekomendasi dengan rapi:",
    "1. Judul Lagu — Nama Artis (Tahun/Era jika tahu)",
    "   Alasan singkat 1–2 kalimat kenapa cocok dengan suasana yang diminta.",
    "Akhiri dengan satu kalimat penutup singkat berisi saran urutan putar atau nuansa mendengarkan.",
    "Jangan gunakan tanda bintang markdown berlebihan atau pembukaan bertele-tele."
  ].join("\n");

  try {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        "HTTP-Referer": "https://uas-razan.vercel.app",
        "X-Title": "arpeggi"
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: message }
        ],
        temperature: 0.8,
        max_tokens: 1500,
        reasoning: { enabled: false }
      })
    });

    const data = await response.json();

    if (!response.ok) {
      const errorMsg = (data && data.error && data.error.message) || "Gagal menghubungi OpenRouter.";
      return res.status(response.status).json({ error: errorMsg });
    }

    const choice = data && data.choices && data.choices[0];
    const rawContent = choice && choice.message && choice.message.content;
    const reply = typeof rawContent === "string" ? rawContent.trim() : "";

    if (!reply) {
      const reason = (choice && choice.finish_reason) || "unknown";
      return res.status(502).json({
        error: `Jawaban kosong dari ${data.model || model} (alasan: ${reason}).`
      });
    }

    return res.status(200).json({ reply, model: data.model || model });
  } catch (err) {
    return res.status(500).json({ error: "Terjadi kendala koneksi ke server AI." });
  }
};
