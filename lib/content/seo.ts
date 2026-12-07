/** A landing page written for one search, e.g. "free chess game review". */
export interface SeoPage {
  slug: string;
  /** <title> */
  title: string;
  description: string;
  h1: string;
  intro: string;
  sections: { h2: string; paragraphs?: string[]; steps?: string[]; bullets?: string[] }[];
  faq: [string, string][];
  /** An interactive tool shown under the intro. */
  tool?: "accuracy";
}

export const SEO_PAGES: SeoPage[] = [
  {
    slug: "free-chess-game-review",
    title: "Free Chess Game Review – Unlimited, No Sign-up – Kibitz",
    description:
      "Get a free chess game review with no daily limit. Paste a PGN or import from Chess.com or Lichess, and Stockfish 19 grades every move while Kibby explains your mistakes.",
    h1: "Free chess game review, as many as you like",
    intro:
      "Paste a game and Kibitz reviews it move by move: accuracy for both players, every blunder and missed win, the better move, and a plain-English explanation of what went wrong. There is no daily cap and no account to create.",
    sections: [
      {
        h2: "What a game review tells you",
        paragraphs: [
          "A review replays your game with a chess engine looking over your shoulder. For every move it asks one question: how much did this move change your chances of winning, compared with the best move available? Small drops are inaccuracies, bigger ones are mistakes, and moves that throw away a winning position or hand over material are blunders.",
          "The point isn't the labels. It's finding the two or three moments where the game was really decided, so you can recognise them next time. Kibitz marks those as key moments and starts you on the biggest mistake.",
        ],
      },
      {
        h2: "How to review a game on Kibitz",
        steps: [
          "Copy your game's PGN, upload a .pgn file, or import it from Chess.com or Lichess by username.",
          "Check the game details Kibitz found (players, result, number of moves) and press Analyze this game.",
          "Stockfish 19 checks every position on your own device. A 40-move game takes about a minute at the standard depth.",
          "Step through the game. Each move gets a verdict, and every mistake shows how it's punished and what to play instead.",
        ],
      },
      {
        h2: "Why it's free with no daily limit",
        paragraphs: [
          "Most review sites run the engine on their own servers. Server time costs money, so free reviews get rationed. Kibitz runs Stockfish inside your browser instead, so a review costs nothing to provide, and there is nothing to ration.",
        ],
      },
      {
        h2: "What you get in every review",
        bullets: [
          "Accuracy for both players and an estimated performance rating",
          "Every move graded: brilliant, great, best, excellent, good, inaccuracy, mistake, miss, blunder",
          "An evaluation graph showing where the game turned",
          "Why each mistake is a mistake: your winning chances before and after, the punishing line and the better line",
          "Your mistakes saved as puzzles, so you can practise the positions you got wrong",
        ],
      },
    ],
    faq: [
      ["Is the review really unlimited?", "Yes. Kibitz has no daily limit and no paid tier. Review as many games as you like."],
      ["Do I need to create an account?", "No. Reviews work straight away. An account is only for syncing your progress between devices."],
      ["How strong is the engine?", "Kibitz uses Stockfish 19, the strongest free chess engine, running in your browser at a depth you choose."],
    ],
  },
  {
    slug: "chess-com-game-review",
    title: "Free Chess.com Game Review – No Membership Needed – Kibitz",
    description:
      "Review your Chess.com games for free with no daily limit. Type your username, pick a game, and get Stockfish 19 analysis with every mistake explained.",
    h1: "Review your Chess.com games for free",
    intro:
      "You don't need to copy a PGN. Type your Chess.com username, and Kibitz lists your recent games so you can review any of them, as many times as you like.",
    sections: [
      {
        h2: "Import a Chess.com game in seconds",
        steps: [
          "Open the review page and choose the Chess.com tab.",
          "Type your Chess.com username and press Find games. Your recent games appear, newest first.",
          "Pick a game. Kibitz knows which side you played and shows the board from your side.",
          "Stockfish 19 analyses the game on your device and Kibby walks you through the key moments.",
        ],
      },
      {
        h2: "Prefer to paste the PGN?",
        paragraphs: [
          "On Chess.com, open a finished game, press the Share button and copy the PGN text. Paste it into the box on the Kibitz home page. Kibitz shows you the players, the result and the number of moves before it starts, so you can be sure it read the right game.",
          "Downloaded a file with many games? Upload it and pick the one you want from the list.",
        ],
      },
      {
        h2: "Your clock times are kept",
        paragraphs: [
          "Chess.com PGNs include the time left after each move. Kibitz reads them, so you can see whether a blunder came from time pressure or from a real gap in your calculation.",
        ],
      },
      {
        h2: "Turn your Chess.com mistakes into practice",
        paragraphs: [
          "Every mistake, miss and blunder you make is saved as a puzzle in My mistakes. The next time you visit, you can replay those positions and find the move you missed. Reviewing a game is useful; fixing the habit behind the mistake is what raises your rating.",
        ],
      },
    ],
    faq: [
      ["Is this affiliated with Chess.com?", "No. Kibitz is an independent, free project. It reads your public games through Chess.com's published-data API."],
      ["Can I review daily (correspondence) games?", "Yes. Kibitz lists standard chess games of every time control, including daily games."],
      ["Does Kibitz need my Chess.com password?", "No. Only your public username is used, and only to list your public games."],
    ],
  },
  {
    slug: "lichess-game-analysis",
    title: "Lichess Game Analysis with Explanations – Free – Kibitz",
    description:
      "Analyse Lichess games with Stockfish 19 and plain-English explanations. Paste a Lichess game link or a username and review any game for free.",
    h1: "Lichess game analysis, explained move by move",
    intro:
      "Lichess already gives you a free engine. Kibitz adds the part that's harder to get: an explanation of why each mistake was a mistake, the line that punishes it, and practice puzzles built from your own errors.",
    sections: [
      {
        h2: "Open a Lichess game",
        steps: [
          "Copy the game's address, like lichess.org/AbCd1234, or just remember your username.",
          "On the review page choose the Lichess tab and paste the link (or type the username to see recent games).",
          "Confirm the game and press Analyze. Kibitz runs Stockfish 19 on your device.",
        ],
      },
      {
        h2: "What Kibitz adds to engine numbers",
        bullets: [
          "Verdicts for every move, including brilliant sacrifices and missed wins",
          "Your winning chances before and after each mistake, in percent rather than centipawns",
          "The opponent's best reply that punishes the mistake, and the line you should have played",
          "A coach who reads every explanation aloud",
          "Puzzles from your own mistakes, matched to the theme you need (hanging pieces, mates, endgames)",
        ],
      },
      {
        h2: "Exporting a PGN from Lichess",
        paragraphs: [
          "Open the game, go to the Share & export tab and copy the PGN, or download it. Paste or upload it on the Kibitz home page. Files with many games let you choose one from a list.",
        ],
      },
    ],
    faq: [
      ["Is this an official Lichess tool?", "No. Kibitz is independent. It uses Lichess's public API to load games, and its puzzle database for training."],
      ["Can I analyse someone else's game?", "Yes. Any public Lichess game can be opened by its link, and any username lists that player's recent games."],
    ],
  },
  {
    slug: "unlimited-chess-analysis",
    title: "Unlimited Chess Analysis – Stockfish 19 in Your Browser – Kibitz",
    description:
      "Unlimited chess analysis with no daily cap and no subscription. Stockfish 19 runs on your own device, so you can review every game you play.",
    h1: "Unlimited chess analysis, because the engine runs on your device",
    intro:
      "Kibitz never rations reviews. The engine doing the work is running in your own browser, so the hundredth game you review today is analysed as carefully as the first.",
    sections: [
      {
        h2: "Why other sites limit analysis",
        paragraphs: [
          "Deep engine analysis takes real computing power. When a website runs that analysis on its own servers, every review has a cost, so free accounts usually get a small daily allowance and the rest sits behind a subscription.",
          "Kibitz takes a different approach: the Stockfish engine is downloaded once into your browser as WebAssembly and does the work on your computer or phone. Your device does the thinking, so there's no bill to pass on.",
        ],
      },
      {
        h2: "Choose how deep Stockfish looks",
        bullets: [
          "Fast: a quick look, good for checking a casual game or an older phone",
          "Standard: the recommended balance of speed and strength",
          "Deep: the most accurate, for games you really want to understand",
        ],
      },
      {
        h2: "Fair use, honestly",
        paragraphs: [
          "Unlimited means there is no counter and no paywall. On a phone, a long game at the deepest setting can make the device warm and take a few minutes; the Fast setting is there for that. Nothing is uploaded, so your device and your patience are the only limits.",
        ],
      },
    ],
    faq: [
      ["Does analysis work offline?", "Once the page and engine have loaded, analysing a pasted game doesn't need a connection. Importing games from Chess.com or Lichess does."],
      ["Is my game uploaded anywhere?", "No. The analysis happens on your device and your games stay in your browser."],
    ],
  },
  {
    slug: "chess-blunder-checker",
    title: "Chess Blunder Checker – Find Every Blunder Free – Kibitz",
    description:
      "Find every blunder in your chess game for free. Kibitz's blunder checker marks the moves that threw the game away and shows what you should have played.",
    h1: "Chess blunder checker: find the moves that lost the game",
    intro:
      "Paste a game and Kibitz flags every blunder, mistake and missed win, tells you what each one gave away, and shows the move that would have kept the game.",
    sections: [
      {
        h2: "What counts as a blunder?",
        paragraphs: [
          "Kibitz measures each move by how much of your winning chance it gives away compared with the best move. A move that loses more than 20 percentage points of winning chance is a blunder. That might be leaving a piece where it can be taken for free, walking into a mate, or letting a won position slip to a draw.",
          "Losing 10 to 20 points is a mistake, and 5 to 10 is an inaccuracy. Because it's based on winning chances, a pawn lost in an equal position counts for more than a pawn lost when you're already a queen up.",
        ],
      },
      {
        h2: "The three most common blunders",
        bullets: [
          "Hanging a piece: moving it, or the piece defending it, so it can be captured for nothing",
          "Missing a check or capture: not looking at every forcing move your opponent has",
          "Back-rank weakness: a king with no escape square that can be mated by a rook or queen",
        ],
      },
      {
        h2: "A one-move habit that prevents most blunders",
        paragraphs: [
          "Before you let go of the piece, ask: after this move, what can my opponent capture, and what checks do they have? It takes five seconds and catches the majority of one-move blunders. Kibitz's review shows you which of your blunders that check would have caught.",
        ],
      },
    ],
    faq: [
      ["Can it check a game I'm still playing?", "Please don't. Using an engine during a game is cheating on every chess site. Check finished games only."],
      ["What's the difference between a blunder and a miss?", "A blunder makes your position worse. A miss is when your opponent made a mistake and you didn't take the chance to punish it."],
    ],
  },
  {
    slug: "chess-mistake-analyzer",
    title: "Chess Mistake Analyzer – Understand Why Moves Are Bad – Kibitz",
    description:
      "A chess mistake analyzer that explains why: see your winning chances before and after, the opponent's punishing reply, the better move, and puzzles to fix the habit.",
    h1: "Chess mistake analyzer that explains the why",
    intro:
      "Knowing that a move was a mistake is easy. Knowing why, and what to do differently next time, is what makes you better. Kibitz answers three questions for every mistake: what did I play, why was it wrong, and what should I have played?",
    sections: [
      {
        h2: "What you see for every mistake",
        bullets: [
          "Your winning chances before and after the move, for example 62% → 41%",
          "How it's punished: the opponent's best reply and the line that follows",
          "Better was: the move you should have played and its main line",
          "A lesson: the habit behind the mistake, such as a blunder check or improving your worst piece",
          "Practise this: a link to puzzles on the matching theme, like hanging pieces or back-rank mates",
        ],
      },
      {
        h2: "Retry the position",
        paragraphs: [
          "Any inaccuracy, mistake, miss or blunder can be retried. Kibitz sets up the position before your move and lets you find a better one. If you find the best move or a good alternative, it tells you; if not, it shows you the answer.",
        ],
      },
      {
        h2: "Mistakes become puzzles",
        paragraphs: [
          "After every review, your mistakes, misses and blunders are saved to My mistakes. Solving your own old positions is one of the fastest ways to stop repeating the same errors, because they come from your openings and your habits.",
        ],
      },
    ],
    faq: [
      ["Does it work for beginners?", "Yes. Explanations are written in plain English, and Kibby avoids engine jargon like centipawns."],
      ["Which side's mistakes are saved as puzzles?", "Yours, when Kibitz can tell which side you played (for example from your Chess.com or Lichess username). Otherwise both."],
    ],
  },
  {
    slug: "chess-accuracy-calculator",
    title: "Chess Accuracy Calculator – How Accuracy Is Calculated – Kibitz",
    description:
      "Calculate chess move accuracy from an evaluation, and learn how game accuracy works: winning chances, the accuracy curve, and why one blunder costs so much.",
    h1: "Chess accuracy calculator",
    intro:
      "Enter the engine evaluation before and after a move to see its accuracy score, the same way Kibitz grades every move in a review. Then read how a whole game's accuracy is put together.",
    tool: "accuracy",
    sections: [
      {
        h2: "Step 1: turn the evaluation into winning chances",
        paragraphs: [
          "Engines measure positions in pawns (or centipawns, hundredths of a pawn). Kibitz converts that into a winning chance with a curve fitted to real games: +0.00 is 50%, +1.00 is about 59%, +3.00 is about 75%, and +10 is about 98%. A pawn matters a lot in a level position and very little when you're already winning easily.",
        ],
      },
      {
        h2: "Step 2: score the move",
        paragraphs: [
          "A move's accuracy depends on how many percentage points of winning chance it gave away compared with the best move. Losing nothing scores 100. Losing 5 points scores about 81, losing 10 points about 65, and losing 30 points about 26. The curve is steep at first, so even a small slip is noticeable.",
        ],
      },
      {
        h2: "Step 3: combine the moves into a game score",
        paragraphs: [
          "Kibitz blends a weighted average (moves in sharp, swinging positions count a little more) with a harmonic mean, which pulls the score down when there are bad moves. Very bad moves count as 25 in the harmonic mean, so one blunder costs points without wiping out an otherwise good game.",
          "Book moves from the opening count as 100, and forced moves (the only legal move) still count.",
        ],
      },
      {
        h2: "What's a good accuracy?",
        bullets: [
          "Below 60: lots of mistakes. Focus on blunder checks before every move",
          "70 to 80: typical for club players in a real game",
          "85 to 90: a strong, clean game",
          "Above 95: few mistakes, or a short game where your opponent collapsed early",
        ],
      },
    ],
    faq: [
      ["Why is my accuracy different on other sites?", "Every site uses its own formula, engine depth and curve, so numbers aren't directly comparable. Compare your accuracy over time on one site."],
      ["Can a game have 100% accuracy?", "Yes, if every move matched the engine's best move or lost no winning chance. It's more common in short games."],
    ],
  },
];
