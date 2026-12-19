# Hook OS

Hook's team dashboard: tasks, deals, creators, brands, expenses, sales updates, and Millie and Max.

## Run it on your computer

```
npm install
npm run dev
```

Open http://localhost:3000. Records are saved in `data/db.json` on that computer and never go to GitHub.

There is no sample data: every record is one your team added or imported.

## Three ways it runs

| | When | Records | Login |
|---|---|---|---|
| Setup | Online, database or founder sign-in missing | None: it lists what to add | No |
| This computer | `npm run dev` | `data/db.json` | No |
| Live | Database and founder sign-in set | Shared database | Founders use Google, salespeople a password |

## Go live

1. In the Vercel project, open **Storage**, choose **Create Database**, then **Neon**, and connect it. Vercel adds `DATABASE_URL`, and Hook OS makes its own table.
2. In Vercel, open Settings, then Environment Variables, and add the other values listed in `.env.example`.
3. Redeploy, and sign in with a founder's Google account.
4. On Settings, choose **Load backup** to bring over a file downloaded from the computer version, or import the Brand Contacts and Brand Collabs Excel files.
5. On Sales, open **Salespeople** and give each one a password.

## Connect Google

One Google Cloud project covers founder sign-in, both calendars and the creators' inboxes.

1. At [console.cloud.google.com](https://console.cloud.google.com), make a project. Under **APIs & Services**, turn on the **Google Calendar API** and the **Gmail API**.
2. Open **Google Auth Platform** and choose the audience:
   - **Internal**, if every founder and creator inbox is in the same Google Workspace. Nothing else is needed.
   - **External**, if any of them is an ordinary Gmail address. Then choose **Publish app**. Left in Testing, Google disconnects everyone every 7 days. Until Google has verified the app, people see a warning first, and at most 100 accounts can connect.
3. Under **Data access**, add `calendar.events.readonly` and `gmail.readonly`.
4. Under **Clients**, create a **Web application** with this authorised redirect address: `https://your-site/api/google/callback`. Add `http://localhost:3000/api/google/callback` to use it on your computer too.
5. Put the client ID and secret in Vercel as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, add `PRAJKTA_EMAIL` and `KESHAV_EMAIL`, and redeploy.
6. Each founder opens **Calendar** and chooses **Connect**. On **Inbox**, open **Email accounts** and connect each creator's Gmail by signing in to that inbox.

Hook OS can only read. Sign-ins are encrypted and kept apart from the records. It checks Google every 5 minutes while someone has it open. The full text of an email is read from Gmail when opened and isn't stored.

## Where things are

| Folder | What's in it |
|---|---|
| `src/app` | One small file per page, plus the server's `api` |
| `src/components/views` | The pages themselves, one file each |
| `src/components` | The frame, search, drawer, cats and shared pieces |
| `src/lib` | Records, calculations, the Excel importer |
| `src/lib/server` | Database, logins, who sees what, Google |
| `src/cats` | The cats |
| `src/styles` | Styles, loaded in number order |
| `tests` | `npm test` |

Never commit real contacts, deals or keys. `data/`, `private/`, `.env*` and spreadsheets are already ignored.
