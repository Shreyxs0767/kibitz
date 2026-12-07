# Kibitz plan (from the user's ChatGPT audit, 2026-12-07)

Scope from the user: build everything except the growth phase (Reddit, YouTube,
outreach, backlinks, directories, metrics targets, monetisation). The domain is "later".

## SEO
- [x] Root title "Free Chess Game Review & Analysis – Kibitz Chess" + description
      "Analyze unlimited chess games for free with Kibitz. Paste a PGN, import from Chess.com or Lichess, find blunders and understand every move with Kibby."
- [x] Unique title + description + canonical on every public page (metadataBase)
- [x] /home and other personal pages: noindex
- [x] JSON-LD: WebSite, Organization, SoftwareApplication (no fake ratings), FAQPage, BreadcrumbList, Article
- [x] Open Graph / Twitter image and titles
- [x] SEO pages with original content + CTA to the review tool:
      /free-chess-game-review, /chess-com-game-review, /lichess-game-analysis,
      /unlimited-chess-analysis, /chess-blunder-checker, /chess-mistake-analyzer,
      /chess-accuracy-calculator (working calculator)
- [x] /blog + first 3 articles with real positions (Article JSON-LD)
- [x] /faq page, /privacy page (local engine, what happens to imported games, cloud sync)
- [x] Sitemap includes all new pages; landing text in initial HTML

## Phase 1: easier to try
- [x] PGN-first homepage: H1 "Free Chess Game Analysis. Understand Every Move.",
      PGN box most prominent, tabs Paste / Upload / Import, "Review my game →",
      "No account required · No daily limits · Free forever"
- [x] Page sections: hero+PGN, how it works (3 steps), Chess.com/Lichess imports,
      Stockfish analysis, Meet Kibby, personal improvement, FAQ, final PGN input
- [x] PGN validation: friendly errors, headers optional, multi-game selector,
      sample game, draft preserved, mobile-friendly; no engine start on paste
- [x] Confirmation screen: players, result, date, moves, time control → "Analyze this game"
- [x] File upload (.pgn)
- [x] No sign-up before the first review
- [x] Mobile responsive check

## Phase 2: better to learn with
- [x] Real analysis progress stages (reading, replaying, Stockfish x/y, detecting mistakes, explanations), "runs on your device"
- [x] Kibby intro after review ("Hey! I'm Kibby… N moments… let's start with your biggest mistake") + jump button
- [x] Mistake explanations: what you played / why wrong / what instead (done 2026-12-07)
- [x] Shareable review card (accuracy, best moves, mistakes, blunders, biggest weakness, "Reviewed with Kibitz") download/share
- [x] Mistakes → puzzles (exists), interactive retry (exists)

## Phase 3 (later phase; skipped unless time)
- Chess DNA ("insufficient data" until several games), weakness dashboard, weekly training plan

## Technical checks
- [x] Stockfish in a Web Worker, cancel on leave, long PGNs
- [ ] Lighthouse / Core Web Vitals pass
