- [x] Audit & pahami struktur komponen utama dan order flow
- [x] Ganti tema global (warna, font Inter, hapus neon/glass) sesuai spesifikasi
- [x] Update Tailwind config palette & shadow/border yang sesuai

- [ ] Restyle komponen UI utama (Navbar, Hero, Services, HowItWorks, Footer) tanpa mengubah struktur/behavior
- [ ] Restyle halaman order ([service]/page.tsx) hanya pada tampilan
- [x] Tambahkan floating AI Chat Assistant (komponen UI client, streaming UX)

- [x] Tambahkan endpoint API streaming untuk chat (/api/chat) + rate limiting + error handling + env vars

- [ ] Integrasikan ChatAssistant agar selalu muncul di semua halaman
- [ ] Validasi build/lint dan cek manual responsiveness + UX chat
- [x] Ubah provider chat ke Gemini saja (GEMINI_API_KEY + streamGenerateContent)
