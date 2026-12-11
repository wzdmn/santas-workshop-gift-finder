# 🎄 Santa's Workshop Gift Finder

**Built for the AI Sprouts Winter Hackathon (Dec 13, 2026)** — a Christmas web app that turns a recipient's interests and budget into AI-picked gift ideas. Three elves argue over the options, and Santa makes the final call.

🔗 **Live app:** open `index.html` in any browser — no build step, no server, no tracking.

## What it does

1. **Recipient profile** — name, relationship, age group, occasion, interests (17 chip categories), a free-text description ("loves music and drawing, always losing her phone charger"), and a budget slider ($10–$100, strict or 10% stretch).
2. **Recommendation engine** — a weighted scoring system over a curated database of 80 gifts: interest overlap counts most, then budget fit, age fit and relationship fit. Free text is keyword-matched against interest areas. The top 6 gifts are shown with a match %, price, why-it-fits reasons and a "why it works" note.
3. **The elf debate** — Pip (Practical), Holly (Sentimental) and Jingle (Chaotic) each champion a different top gift with an argument. **"Ask the elves again"** re-rolls the debate.
4. **Santa's final pick** — the highest-scoring gift, announced with a reason.
5. **Saved gift list** — save picks for several people (localStorage only), copy the whole list or a single idea to the clipboard, and share.

Extras: animated snowfall (toggleable), festive styling, fully responsive, works offline once loaded.

## How to run

```bash
# Option 1: just open it
open index.html

# Option 2: serve locally
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Files

- `index.html` — page structure
- `styles.css` — festive styling
- `gifts.js` — curated database of 80 gifts + interest/relationship/age taxonomies
- `app.js` — scoring engine, elf debate, Santa's decision, saved list, snow

## One thing I learned about AI

Building the recommendation engine taught me that a useful "AI" does not need a model call: the hard part is the same as in any AI system — representing what you know (gift tags, interests, budgets) cleanly, weighting the signals honestly (interests over price), and explaining the decision in words a human can check. The elves are a fun wrapper around a real lesson: **a recommendation is only as good as its reasons.**

## Built with

HTML, CSS and vanilla JavaScript. AI assistance (Claude) was used to write the code and the gift database; every recommendation is computed locally in the browser.
