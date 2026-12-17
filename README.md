# TUNER PRO

Professional, brauzer asosidagi musiqiy tyuner, torli asboblar sozlagichi, namuna tovush generatori va aniq Web Audio metronom platformasi.

## Xususiyatlar

- **Xromatik tyuner (YIN + NSDF gibrid algoritmi):** 27.5 Hz dan 4186 Hz gacha yuqori aniqlikdagi chastota aniqlash, parabolik interpolyatsiya, median silliqlash va shovqin chegarasi (Noise Gate).
- **8 ta musiqa asbobi:** Xromatik, Akustik gitara, Elektro gitara, Bas gitara, Skripka, Ukulele, Pianino va Vokal.
- **Gitara va torli asboblar rejimi:** Standart EADGBE (E2, A2, D3, G3, B3, E4), Drop D, Yarim ton past, Open G, DADGAD, shuningdek 4/5-torli bas, skripka va ukulele sozlashlari.
- **Namuna tovush generatori (Reference Tone):** A4 = 432–448 Hz kalibrlash, Sinus / Uchburchak / Iliq garmonik tovushlar, uzluksiz yoki takroriy impuls rejimi.
- **Studiya metronomi:** Web Audio API lookahead scheduler taymeri (40–240 BPM), 2/4, 3/4, 4/4, 6/8 o‘lchovlar, Tap Tempo va birinchi zarba urg‘usi.
- **Ovoz chizig‘i va sifati:** Oxirgi 6 soniyalik nota grafigi, jonli audio to‘lqin shakli (oscilloscope) hamda Balandlik / Barqarorlik / Tozalik ko‘rsatkichlari.
- **Mikrofon boshqaruvi va Tarix:** Qurilma tanlash, ruxsat holatini tekshirish, localStorage nota tarixi va Dark/Light rejim.

## Ishga tushirish

### 1. Statik server orqali (Tavsiya etiladi)
Mikrofon API (`getUserMedia`) xavfsiz kontekst (`https://` yoki `http://localhost`) talab qiladi:

```bash
# Python yordamida
python3 -m http.server 8080

# Yoki Node.js yordamida
npx serve .
```

So‘ng brauzerda `http://localhost:8080` manzilini oching.

### 2. To‘g‘ridan-to‘g‘ri fayl orqali
`index.html` faylini brauzerda ochishingiz mumkin (ba’zi brauzerlarda `file://` orqali mikrofon ruxsati cheklanishi mumkin).

## Klaviatura yorliqlari

- `Space` — Mikrofonni yoqish / o‘chirish
- `M` — Metronomni boshlash / to‘xtatish
- `T` — Namuna tovushni chalish / to‘xtatish
- `D` — Tungi / Kunduzgi rejim
- `F` — To‘liq ekran rejimi
- `1–6` — Gitara torini tanlash / qulflash
