# Lint dan format lokal

Konfigurasi ESLint dan Prettier ada di root repo. Jangan menambah plugin di luar
lima paket yang disetujui owner: `eslint`, `@eslint/js`, `globals`, `prettier`,
`eslint-config-prettier`.

## Persiapan

```bash
npm ci --ignore-scripts
```

Pakai Node.js 20.

## Perintah

```bash
npm run lint
npm run format:check
```

- `npm run lint` gagal hanya jika ada temuan `error` (`no-eval`, `no-implied-eval`,
  `no-new-func`, `no-undef`). Aturan gaya dari `STYLE.md` saat ini `warn`.
- `npm run format:check` hanya memeriksa, tidak menulis ulang file.
- `npm run format` menulis ulang file di scope yang sama. Jangan jalankan itu
  pada `server/` atau `client/` kecuali lewat PR format khusus.

Scope format: `server/**/*.js`, `client/src/**/*.{js,jsx}`, `client/*.{js,jsx}`,
`.github/scripts/*.js`, `eslint.config.mjs`.
