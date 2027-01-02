# Other World of Darkness games, read by the player's own AI

The edition `world-of-darkness` holds any game that the app has no edition for. The player's own Claude, ChatGPT or Grok reads the sheet or rulebook. There is no API key, no command line and no connection from the app to an AI: the project owner decided on 2026-12-31 that it works from the front end only and without a key.

## The way through the app

1. **Files.** A sheet PDF, a rulebook PDF, or both, and which pages of them. A scanned PDF chosen under Import / Restore opens this page by itself. For a rulebook with text, the app finds the pages on creating a character. For a scan, the player writes the page numbers.
2. **Ask.** The app draws the chosen pages on the device and hands them to the chat's app through the share sheet. The request is copied, to be pasted as the message. Where the share sheet is missing or does not list the chat, the files can be saved and attached by hand.
3. **Answer.** The player pastes the chat's code block, or opens it from a file. The same answer works for other players, so a group needs to ask only once.
4. **Check.** Everything can be corrected before the character is saved, and later on the sheet.

A game that is already on the device gives further blank sheets without asking again.

## What the chats accept (checked 2026-12-31)

| | Claude | ChatGPT | Grok |
| --- | --- | --- | --- |
| Size of a file | 500 MB, in some organisations 30 MB | 512 MB, pictures 20 MB | 150 MB |
| Files | 20 in a chat | about 3 a day on the free plan | 20 at once on Android |
| Pictures of pages in a PDF | up to 100 pages | not read, except on Enterprise | read, less closely above 100 pages |
| What the app sends | one PDF, up to 60 pages | pictures and a text file, up to 10 pages | one PDF, up to 60 pages |

Sources: support.claude.com 8241126, help.openai.com 8555545, docs.grok.com/grok/faq, and for ChatGPT's reading of scans fileuploadgpt.com. A rulebook of 50 to 150 MB is within some of these limits but is mostly too long to be looked at, and slow to hand over from a phone. ChatGPT also turns messages of more than about 5,000 characters into a file, so the request stays shorter; a test checks it.

iPhones leave out the files when a text is shared with them, so only files are shared and the request goes through the clipboard. None of the three companies documents which files its phone app takes from the share sheet. This needs a test on real phones, and saving the files is the way around it.

## How it is built

- `schema.js`: the sheet describes its own game, as a list of sections with one of eight kinds. No release and no database update is needed for a new game. The same file is in the DM app.
- `answer.js`: the request, and reading the answer. The answer is untrusted: unknown kinds, wrong numbers and too many rows are brought within bounds, and nothing is saved that `validate` refuses.
- `handover.js`: the limits above, the pages, and the share sheet.
- `Reader.jsx`, `Section.jsx`, `Sheet.jsx`, `paperPDF.js`: the screens and the printed copy.
- `scripts/check-reader.mjs` goes through all of it in a browser. It contacts no AI.

## Limits

- The app does not know the rules. The notes on creating a character are shown, not enforced, and XP is recorded without prices.
- No Combat page, no health changes by the DM, no rewards and no trades for these sheets. They need rules or a database update for each game. A game that is played often is better served by an edition of its own, see [ADDING-AN-EDITION.md](ADDING-AN-EDITION.md).
- An AI can misread dots. The request asks it to list what it was unsure of, and the check page shows that list.
- Versions before 2.4.31 keep such a character locked and unchanged.
