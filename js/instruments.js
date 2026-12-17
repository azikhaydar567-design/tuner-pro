(function (root) {
  "use strict";
  const NS = (root.TunerPro = root.TunerPro || {});
  const { noteToMidi } = NS.Theory;

  function makeStr(num, idx, oct, label) {
    return { stringNumber: num, noteIndex: idx, octave: oct, label, midi: noteToMidi(idx, oct) };
  }

  const GUITAR_PRESETS = [
    {
      id: "standard",
      nameUz: "Standart (EADGBE)",
      strings: [makeStr(6, 4, 2, "E2"), makeStr(5, 9, 2, "A2"), makeStr(4, 2, 3, "D3"), makeStr(3, 7, 3, "G3"), makeStr(2, 11, 3, "B3"), makeStr(1, 4, 4, "E4")],
    },
    {
      id: "drop_d",
      nameUz: "Drop D (DADGBE)",
      strings: [makeStr(6, 2, 2, "D2"), makeStr(5, 9, 2, "A2"), makeStr(4, 2, 3, "D3"), makeStr(3, 7, 3, "G3"), makeStr(2, 11, 3, "B3"), makeStr(1, 4, 4, "E4")],
    },
    {
      id: "half_step_down",
      nameUz: "Yarim ton past (E♭)",
      strings: [makeStr(6, 3, 2, "D♯2"), makeStr(5, 8, 2, "G♯2"), makeStr(4, 1, 3, "C♯3"), makeStr(3, 6, 3, "F♯3"), makeStr(2, 10, 3, "A♯3"), makeStr(1, 3, 4, "D♯4")],
    },
    {
      id: "open_g",
      nameUz: "Open G (DGDGBD)",
      strings: [makeStr(6, 2, 2, "D2"), makeStr(5, 7, 2, "G2"), makeStr(4, 2, 3, "D3"), makeStr(3, 7, 3, "G3"), makeStr(2, 11, 3, "B3"), makeStr(1, 2, 4, "D4")],
    },
    {
      id: "dadgad",
      nameUz: "DADGAD",
      strings: [makeStr(6, 2, 2, "D2"), makeStr(5, 9, 2, "A2"), makeStr(4, 2, 3, "D3"), makeStr(3, 7, 3, "G3"), makeStr(2, 9, 3, "A3"), makeStr(1, 2, 4, "D4")],
    },
  ];

  const INSTRUMENTS = [
    { id: "chromatic", nameUz: "Xromatik", minFreq: 55, maxFreq: 1760, fftSize: 4096, toleranceCents: 8, descriptionUz: "Barcha 12 musiqiy notani avtomatik aniqlash rejimi.", presets: [] },
    { id: "acoustic_guitar", nameUz: "Akustik gitara", minFreq: 65, maxFreq: 520, fftSize: 4096, toleranceCents: 6, descriptionUz: "6 torli akustik gitara uchun standart EADGBE va maxsus sozlashlar.", presets: GUITAR_PRESETS },
    { id: "electric_guitar", nameUz: "Elektro gitara", minFreq: 65, maxFreq: 950, fftSize: 4096, toleranceCents: 5, descriptionUz: "Elektro gitara uchun yuqori aniqlikdagi tor nazorati.", presets: GUITAR_PRESETS },
    {
      id: "bass_guitar",
      nameUz: "Bas gitara",
      minFreq: 28,
      maxFreq: 320,
      fftSize: 8192,
      toleranceCents: 6,
      descriptionUz: "Past chastotali bas torlari (E1–G2 va 5-torli B0–G2).",
      presets: [
        { id: "standard_4", nameUz: "4 torli Standart (EADG)", strings: [makeStr(4, 4, 1, "E1"), makeStr(3, 9, 1, "A1"), makeStr(2, 2, 2, "D2"), makeStr(1, 7, 2, "G2")] },
        { id: "standard_5", nameUz: "5 torli Standart (BEADG)", strings: [makeStr(5, 11, 0, "B0"), makeStr(4, 4, 1, "E1"), makeStr(3, 9, 1, "A1"), makeStr(2, 2, 2, "D2"), makeStr(1, 7, 2, "G2")] },
      ],
    },
    {
      id: "violin",
      nameUz: "Skripka",
      minFreq: 170,
      maxFreq: 1500,
      fftSize: 4096,
      toleranceCents: 5,
      descriptionUz: "Skripka uchun G3–D4–A4–E5 sof kvinta sozlash rejimi.",
      presets: [{ id: "standard", nameUz: "Standart (GDAE)", strings: [makeStr(4, 7, 3, "G3"), makeStr(3, 2, 4, "D4"), makeStr(2, 9, 4, "A4"), makeStr(1, 4, 5, "E5")] }],
    },
    {
      id: "ukulele",
      nameUz: "Ukulele",
      minFreq: 210,
      maxFreq: 750,
      fftSize: 4096,
      toleranceCents: 6,
      descriptionUz: "Ukulele uchun standart G4–C4–E4–A4 sozlashi.",
      presets: [
        { id: "standard", nameUz: "Standart (GCEA)", strings: [makeStr(4, 7, 4, "G4"), makeStr(3, 0, 4, "C4"), makeStr(2, 4, 4, "E4"), makeStr(1, 9, 4, "A4")] },
        { id: "low_g", nameUz: "Low G (G3-C4-E4-A4)", strings: [makeStr(4, 7, 3, "G3"), makeStr(3, 0, 4, "C4"), makeStr(2, 4, 4, "E4"), makeStr(1, 9, 4, "A4")] },
      ],
    },
    { id: "piano", nameUz: "Pianino", minFreq: 27.5, maxFreq: 4186, fftSize: 8192, toleranceCents: 6, descriptionUz: "88 klavishli pianino diapazoni (A0–C8).", presets: [] },
    { id: "vocal", nameUz: "Vokal (Ovoz)", minFreq: 70, maxFreq: 1150, fftSize: 4096, toleranceCents: 10, descriptionUz: "Vokal intonatsiya, barqarorlik va tozalik nazorati.", presets: [] },
  ];

  function getInstrumentById(id) {
    return INSTRUMENTS.find((i) => i.id === id) || INSTRUMENTS[0];
  }

  NS.Instruments = { INSTRUMENTS, getInstrumentById };
})(typeof window !== "undefined" ? window : globalThis);
