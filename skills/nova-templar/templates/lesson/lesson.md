---
title: Safe sign-in at Harbor
tagline: Ten minutes to protect your account
languages: en
---

<!-- HOW THIS FILE WORKS. Replace the lesson below with your own and keep the same kinds of lines.
  #  a chapter          ##  a section          the first paragraph under a heading = one sentence shown under the title
  >  narration: what a teacher would SAY about the section (read aloud, shown beside the content). Every section needs one.
  -  bullets, 1. steps, - [ ] tasks and tables are the key points. The layout is chosen for you from what you write.
  Build:  node lesson.mjs <this folder>     then fix what it lists and run it again, until it prints RESULT: OK.
  All of the format:  node lesson.mjs guide -->

# Why it matters

One stolen password is enough to read a whole mailbox.

## What attackers do

Most break-ins start with a password that was guessed, reused or given away.

> Attackers rarely break in. They sign in, with a password that somebody lost.
>
> That is why the way you sign in matters more than any other setting.

- 🎣 **Phishing**: a message asks you to sign in on a copied page.
- ♻️ **Reuse**: one leaked password opens every site that shares it.
- 🔢 **Guessing**: short passwords fall to a list of common words.

Note: A password alone is one lock. A second step is a second lock.

## How often it happens

Causes of 200 break-ins in a made-up sample.

> Almost half of the cases began with phishing. Reused and guessed passwords follow.

- **Phishing**: 46%
- **Reused password**: 31%
- **Guessed password**: 15%
- **Other causes**: 8%

# What to do

Three habits close most of the gaps.

## Three steps to a safe account

Do them once, in this order.

> These three steps take about ten minutes, and you only do them once.

1. **Use a long passphrase**: four random words beat eight symbols.
2. **Turn on the second step**: a code from your phone.
3. **Keep recovery codes**: print them and store them offline.

## Which second step to choose

All three are better than a password alone.

> The methods differ in what they stop. Only a security key also stops a copied sign-in page.

| Method | Stops | Effort |
|---|---|---|
| Text message | guessed passwords | low |
| Authenticator app | guessed and reused passwords | low |
| Security key | phishing as well | medium |

## Do and do not

Small habits that decide whether the second step helps.

> A second step only protects you when its code stays with you.

- ✅ **Check the address bar**: before you type a password.
- ✅ **Report a doubtful message**: the security desk would rather look twice.
- ❌ **Share a code**: nobody from the company will ever ask for it.
- ❌ **Reuse the work password**: one leak at home opens the office.

## Check yourself

One question before you practise.

> Read the question, then choose. You can try again.

Quiz: A message asks you to "confirm your password" through a link. What do you do?
- [ ] Sign in quickly so that the account is not locked
- [x] Open the portal yourself and report the message
- [ ] Reply and ask whether the message is real
Why: The link may lead to a copied page. The address you type yourself is the safe one.

## Practice: turn on the second step

The window is a copy of the portal. Nothing is sent anywhere.

> Now do it yourself. Follow the steps beside the window; the next thing to press is highlighted.

```practice
{
  "title": "Turn on two-step sign-in",
  "window": { "kind": "browser", "url": "https://portal.harbor.example/", "title": "Harbor Portal" },
  "shared": {
    "side": [ { "nav": ["Home", "Documents", "Team", "Account"] } ]
  },
  "screens": {
    "Home": {
      "top": [ { "heading": "Welcome back, Robin" }, "space", { "button": "Help" } ],
      "main": [
        { "banner": "Your password is 14 months old.", "kind": "warn" },
        { "list": [
          { "title": "Travel policy", "sub": "Updated last week" },
          { "title": "Team calendar", "sub": "3 new entries" }
        ] }
      ]
    },
    "Account": {
      "top": [ { "heading": "Account" } ],
      "main": [
        { "tabs": {
          "Profile": [
            { "input": "Display name", "value": "Robin Vale" },
            { "select": "Language", "options": ["English", "Deutsch", "Español"] }
          ],
          "Security": [
            { "toggle": "Two-step sign-in", "desc": "Ask for a code from your phone when you sign in.", "on": false },
            { "banner": "Two-step sign-in is on.", "kind": "ok", "when": "Two-step sign-in = on" },
            { "button": "Recovery codes", "when": "Two-step sign-in = on" },
            { "note": "On the real portal you would now scan a QR code with your phone." }
          ]
        } }
      ]
    }
  },
  "dialogs": {
    "Recovery codes": [
      { "text": "Keep these codes somewhere safe. Each one works once." },
      { "code": "4821-9930\n7715-0264\n3308-5512" },
      { "button": "Done", "close": true, "primary": true }
    ]
  },
  "steps": [
    { "title": "Open your account", "say": "Choose **Account** in the menu on the left.", "click": "Account" },
    { "title": "Turn on the second step", "say": "Open the **Security** tab and switch on **Two-step sign-in**.", "ok": "From now on a password alone is not enough.", "set": "Two-step sign-in", "to": "on" },
    { "title": "Look at your recovery codes", "say": "Press **Recovery codes**.", "click": "Recovery codes" },
    { "title": "Where do the codes go?", "ask": "Your phone is lost. Where should the recovery codes be?", "answers": ["In a note on the same phone", "*Printed and kept at home", "In an email to yourself"], "wrong": "Think about what is still there when the phone is gone." }
  ]
}
```

## Before you go

Tick what you have done.

> Three ticks and your account is safer than most.

- [ ] My passphrase has four words or more
- [ ] The second step is on
- [ ] My recovery codes are printed
