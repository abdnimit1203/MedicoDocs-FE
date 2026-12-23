# MedicoDocs

Photograph a prescription or lab report, and keep the medicines, doses and results typed out, searchable and ready for the next doctor. Free to use.

**Live:** [medicodocs-ab.vercel.app](https://medicodocs-ab.vercel.app) · **API:** [MedicoDocs-BE](https://github.com/abdnimit1203/MedicoDocs-BE)

![Medico Bot beside a sample handwritten prescription and the medicines typed out from it](public/share-image.png)

## What it does

- **Reads the photo for you.** Google Gemini types out the medicines or test results. You check them against the paper before saving; anything unclear is marked.
- **Looks like a prescription.** Saved medicines are shown on a paper-style page, with generic names and a link to look each one up on MedEx.
- **Medico Bot.** Ask about your own records in English or Bangla, by typing or by voice. Every answer links to the record it came from.
- **Trends.** The same lab test drawn across reports, next to the range printed on the paper.
- **Summary for a doctor.** One printable page per person, made without AI.
- **Your own AI key.** Add a free Google AI Studio key if the shared one runs out. It is stored encrypted and never shown again.
- **Small photos.** Photos are shrunk in the browser to about 200 KB before upload. Old ones can be deleted while the typed text stays.
- **Works on a phone.** Installs like an app, with a bottom bar and a full-screen chat.

MedicoDocs keeps records. It does not give medical advice.

## Built with

Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS and Firebase Authentication. Voice typing uses the browser's own speech recognition, so it does not work in every browser.

## Run it

Start the [API](https://github.com/abdnimit1203/MedicoDocs-BE) first, then:

```bash
npm install
cp .env.example .env.local   # then fill it in
npm run dev                  # http://localhost:3000
```

| Name | What it is |
|---|---|
| `NEXT_PUBLIC_API_URL` | The API, for example `http://localhost:5000/api` |
| `NEXT_PUBLIC_FIREBASE_*` | Your Firebase web app's settings |

Everything here is visible in the browser, so keep secrets in the API only.

## Where things are

| Folder | What is in it |
|---|---|
| `src/app` | Pages |
| `src/components` | Screens and parts, with `landing/` and `admin/` |
| `src/lib` | API calls, chat storage, photo shrinking, voice typing |
| `src/context` | Sign-in |

## Author

[Abdullah Ibne Ali](https://abdullah-ibne-ali.vercel.app), [@abdnimit1203](https://github.com/abdnimit1203)
