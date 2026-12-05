/** Website texts in English (default, at "/") and Indonesian (at "/id/"). */
export const languages = {
  en: { label: "EN", name: "English", path: "/" },
  id: { label: "ID", name: "Bahasa Indonesia", path: "/id/" },
} as const;

export type Lang = keyof typeof languages;

const en = {
  "meta.title": "Switchy · QMK keyboard configurator",
  "meta.description":
    "Switchy is a free desktop app to remap keys and tune RGB lighting on QMK keyboards, with a live effect preview. No reflashing needed.",
  "nav.features": "Features",
  "nav.how": "How it works",
  "nav.faq": "FAQ",
  "nav.language": "Language",
  "hero.badge": "Free & open source",
  "hero.title": "Make your QMK keyboard yours.",
  "hero.text":
    "Switchy is a desktop app to remap keys and tune RGB lighting on QMK keyboards, live over USB. No reflashing, no fuss.",
  "hero.download": "Download for {os}",
  "hero.downloadAll": "Download",
  "hero.otherOs": "Other platforms",
  "hero.github": "View on GitHub",
  "hero.version": "Version {v}",
  "hero.noRelease": "First release coming soon",
  "preview.hint": "Click a key or type to light it up",
  "features.title": "Everything you need, nothing you don't",
  "features.keymap.title": "Keymap per layer",
  "features.keymap.text":
    "Edit every layer on your keyboard's real layout. Pick keycodes from categories or type any QMK expression like LT(1, KC_SPC).",
  "features.lighting.title": "Lighting with live preview",
  "features.lighting.text":
    "Brightness, effect, speed and colour for RGB Matrix, underglow, LED Matrix and backlight, with an animated preview of the effect.",
  "features.safe.title": "Safe changes",
  "features.safe.text": "Lighting changes show right away but stay temporary until you save. Revert anytime, or just unplug.",
  "features.backup.title": "Backup and restore",
  "features.backup.text": "Save your keymap, lighting and macros to a file and load them back whenever you like.",
  "features.update.title": "Always up to date",
  "features.update.text": "Switchy tells you when a new version is out and installs it with one click.",
  "features.lang.title": "English & Indonesian",
  "features.lang.text": "Switch the interface language with one click.",
  "how.title": "Up and running in three steps",
  "how.step1.title": "Plug it in",
  "how.step1.text":
    "Connect your keyboard with a USB cable. Live configuration works over USB, not Bluetooth or 2.4 GHz.",
  "how.step2.title": "Click Connect",
  "how.step2.text": "Pick your keyboard in Switchy's device list.",
  "how.step3.title": "Load its definition",
  "how.step3.text": "Optional: the keyboard's definition .json (from its maker) shows its real layout and effect names.",
  "faq.title": "Questions",
  "faq.q1": "Which keyboards work?",
  "faq.a1":
    "QMK keyboards whose firmware can be configured live over USB (dynamic keymap over raw HID, protocol v12 / QMK 0.19 or newer).",
  "faq.q2": "Do I need to reflash my keyboard?",
  "faq.a2": "No. Changes are written to the keyboard directly while it is connected.",
  "faq.q3": "Windows or macOS warns about the app. Is it safe?",
  "faq.a3":
    'The builds are not code-signed yet, so Windows SmartScreen or macOS Gatekeeper may warn you. The source code is public on GitHub. On Windows choose "More info" → "Run anyway"; on macOS right-click the app → Open.',
  "faq.q4": "My keyboard is not listed.",
  "faq.a4":
    "Use a USB cable, make sure the firmware supports live configuration, and close other configurator apps that talk to the keyboard at the same time.",
  "cta.title": "Ready to tweak?",
  "cta.text": "Free, open source, and made with love for mechanical keyboards.",
  "footer.made": "Made by {author}",
  "footer.license": "MIT License",
};

export type TextKey = keyof typeof en;

const id: Record<TextKey, string> = {
  "meta.title": "Switchy · Konfigurator keyboard QMK",
  "meta.description":
    "Switchy adalah aplikasi desktop gratis untuk mengatur ulang tombol dan lampu RGB keyboard QMK, dengan preview efek langsung. Tanpa flash ulang.",
  "nav.features": "Fitur",
  "nav.how": "Cara kerja",
  "nav.faq": "FAQ",
  "nav.language": "Bahasa",
  "hero.badge": "Gratis & open source",
  "hero.title": "Atur keyboard QMK sesukamu.",
  "hero.text":
    "Switchy adalah aplikasi desktop untuk mengatur ulang tombol dan lampu RGB keyboard QMK, langsung lewat USB. Tanpa flash ulang, tanpa ribet.",
  "hero.download": "Unduh untuk {os}",
  "hero.downloadAll": "Unduh",
  "hero.otherOs": "Platform lain",
  "hero.github": "Lihat di GitHub",
  "hero.version": "Versi {v}",
  "hero.noRelease": "Rilis pertama segera hadir",
  "preview.hint": "Klik tombol atau ketik untuk menyalakannya",
  "features.title": "Semua yang dibutuhkan, tanpa yang tidak perlu",
  "features.keymap.title": "Keymap per layer",
  "features.keymap.text":
    "Ubah setiap layer di layout asli keyboard. Pilih keycode dari kategori atau ketik ekspresi QMK seperti LT(1, KC_SPC).",
  "features.lighting.title": "Lampu dengan preview langsung",
  "features.lighting.text":
    "Kecerahan, efek, kecepatan dan warna untuk RGB Matrix, underglow, LED Matrix dan backlight, lengkap dengan animasi preview efeknya.",
  "features.safe.title": "Perubahan aman",
  "features.safe.text":
    "Perubahan lampu langsung terlihat tapi tetap sementara sampai disimpan. Bisa dibatalkan kapan saja, atau cabut saja kabelnya.",
  "features.backup.title": "Backup dan restore",
  "features.backup.text": "Simpan keymap, lampu dan macro ke file, lalu muat kembali kapan pun Anda mau.",
  "features.update.title": "Selalu terbaru",
  "features.update.text": "Switchy memberi tahu saat ada versi baru dan memasangnya dengan satu klik.",
  "features.lang.title": "Inggris & Indonesia",
  "features.lang.text": "Ganti bahasa tampilan dengan satu klik.",
  "how.title": "Siap dipakai dalam tiga langkah",
  "how.step1.title": "Colokkan",
  "how.step1.text":
    "Hubungkan keyboard dengan kabel USB. Pengaturan langsung bekerja lewat USB, bukan Bluetooth atau 2,4 GHz.",
  "how.step2.title": "Klik Hubungkan",
  "how.step2.text": "Pilih keyboard di daftar perangkat Switchy.",
  "how.step3.title": "Muat definisinya",
  "how.step3.text":
    "Opsional: file definisi .json keyboard (dari pembuatnya) menampilkan layout asli dan nama efeknya.",
  "faq.title": "Pertanyaan",
  "faq.q1": "Keyboard apa saja yang didukung?",
  "faq.a1":
    "Keyboard QMK yang firmware-nya bisa diatur langsung lewat USB (dynamic keymap lewat raw HID, protokol v12 / QMK 0.19 atau lebih baru).",
  "faq.q2": "Apakah keyboard perlu di-flash ulang?",
  "faq.a2": "Tidak. Perubahan ditulis langsung ke keyboard selama terhubung.",
  "faq.q3": "Windows atau macOS memberi peringatan. Apakah aman?",
  "faq.a3":
    'Build-nya belum ditandatangani (code signing), jadi Windows SmartScreen atau macOS Gatekeeper bisa memberi peringatan. Kode sumbernya terbuka di GitHub. Di Windows pilih "More info" → "Run anyway"; di macOS klik kanan aplikasi → Open.',
  "faq.q4": "Keyboard saya tidak muncul.",
  "faq.a4":
    "Pakai kabel USB, pastikan firmware mendukung pengaturan langsung, dan tutup aplikasi konfigurator lain yang sedang terhubung ke keyboard.",
  "cta.title": "Siap mengutak-atik?",
  "cta.text": "Gratis, open source, dan dibuat dengan cinta untuk keyboard mekanikal.",
  "footer.made": "Dibuat oleh {author}",
  "footer.license": "Lisensi MIT",
};

const dicts: Record<Lang, Record<TextKey, string>> = { en, id };

/** t(key, vars) for one language; placeholders are written as {name}. */
export function useTranslations(lang: Lang) {
  return (key: TextKey, vars: Record<string, string> = {}) =>
    dicts[lang][key].replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? `{${k}}`);
}

export const REPO_URL = "https://github.com/fahmiaf13/switchy-app";
export const RELEASES_URL = `${REPO_URL}/releases/latest`;
