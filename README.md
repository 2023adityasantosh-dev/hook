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
| Setup | Online, keys or passwords missing | None: it lists what to add | No |
| This computer | `npm run dev` | `data/db.json` | No |
| Live | Supabase keys and founder passwords set | Shared database | One per person |

## Go live

1. In Supabase, open the SQL editor and run `supabase/schema.sql` once.
2. In Vercel, open Settings, then Environment Variables, and add the values listed in `.env.example`.
3. Redeploy, and sign in as Prajkta or Keshav.
4. On Creators, choose **Copy from website**.
5. On Settings, choose **Load backup** to bring over a file downloaded from the computer version, or import the Brand Contacts and Brand Collabs Excel files.
6. On Sales, open **Salespeople** and give each one a password.

## Where things are

| Folder | What's in it |
|---|---|
| `src/app` | One small file per page, plus the server's `api` |
| `src/components/views` | The pages themselves, one file each |
| `src/components` | The frame, search, drawer, cats and shared pieces |
| `src/lib` | Records, calculations, the Excel importer |
| `src/lib/server` | Database, logins, who sees what, publishing to the website |
| `src/cats` | The cats |
| `src/styles` | Styles, loaded in number order |
| `tests` | `npm test` |

Never commit real contacts, deals or keys. `data/`, `private/`, `.env*` and spreadsheets are already ignored.
