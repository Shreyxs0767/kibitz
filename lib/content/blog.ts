import type { SeoPage } from "./seo";

/** A guide on /blog. Sections use the same shape as the SEO pages. */
export interface BlogPost {
  slug: string;
  title: string;
  description: string;
  /** ISO date, shown and used in structured data. */
  date: string;
  intro: string;
  board?: { fen: string; caption: string };
  sections: SeoPage["sections"];
}

export const BLOG_POSTS: BlogPost[] = [
  {
    slug: "how-to-analyze-chess-games-for-free",
    title: "How to Analyze Your Chess Games for Free",
    description: "A simple routine for reviewing your own chess games with a free engine: what to look at first, what to skip, and how to turn mistakes into practice.",
    date: "2026-12-07",
    intro:
      "Playing more games helps, but reviewing them is where most improvement comes from. You don't need a paid account or hours per game: ten focused minutes after each game is enough if you look at the right things.",
    board: {
      fen: "1n1Rkb1r/p4ppp/4q3/4p1B1/4P3/8/PPP2PPP/2K5 b k - 1 17",
      caption: "The final position of Morphy's Opera Game (1858). Load it on the home page with Load example and see how every move is graded.",
    },
    sections: [
      {
        h2: "1. Think before the engine does",
        paragraphs: [
          "Before you open any analysis, spend two minutes recalling the game. Where did you feel unsure? Where did the position change? Write down one or two moves you'd like answers about. This turns the review into a set of questions rather than a wall of numbers.",
        ],
      },
      {
        h2: "2. Get the game into a reviewer",
        steps: [
          "On Chess.com or Lichess, copy the game's PGN (it's under Share or Export), or note your username.",
          "Paste the PGN on the Kibitz home page, upload the .pgn file, or import your recent games by username.",
          "Check the game details and press Analyze this game. Stockfish runs in your browser, so there's no queue and no daily limit.",
        ],
      },
      {
        h2: "3. Start with the biggest mistake, not move one",
        paragraphs: [
          "Most games are decided by one or two moments. Kibitz opens on your biggest mistake for this reason: understanding that single position is worth more than scrolling through forty correct-ish moves.",
          "At that moment, ask three things. What did my move allow? What did the better move do? What should I have noticed? The explanation and the arrows on the board answer the first two; the third is the lesson you keep.",
        ],
      },
      {
        h2: "4. Look for patterns across games",
        bullets: [
          "Do your blunders come in the same phase, such as the endgame or right after the opening?",
          "Are they the same kind, such as hanging pieces, missed forks or back-rank weaknesses?",
          "Do they happen when you're short on time? The clock times in the PGN tell you.",
        ],
      },
      {
        h2: "5. Practise the positions you got wrong",
        paragraphs: [
          "Save the mistakes you want to fix and replay them as puzzles a few days later. Solving your own positions sticks far better than random puzzles, because you already know how it felt to get them wrong.",
        ],
      },
    ],
  },
  {
    slug: "blunder-vs-mistake-vs-inaccuracy",
    title: "What Is the Difference Between a Blunder and a Mistake?",
    description: "Inaccuracy, mistake, blunder: what each label means, how engines decide which one a move gets, and why winning chances matter more than pawns.",
    date: "2026-12-07",
    intro:
      "Every game review sorts your weaker moves into inaccuracies, mistakes and blunders. The labels aren't opinions: they measure how much a move lowered your chances of winning compared with the best move available.",
    board: {
      fen: "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4",
      caption: "Black has just played 3...Nf6??, a blunder: 4.Qxf7 is checkmate. 3...g6 or 3...Qe7 would have held.",
    },
    sections: [
      {
        h2: "It's measured in winning chances",
        paragraphs: [
          "Engines think in centipawns (hundredths of a pawn), but a pawn matters differently depending on the position. Dropping from +1 to 0 turns an edge into a level game; dropping from +9 to +8 changes nothing. So Kibitz converts every evaluation into a winning chance from 0% to 100% and looks at how much each move gave away.",
        ],
      },
      {
        h2: "The three labels",
        bullets: [
          "Inaccuracy: you lost a little, up to about 10% of your winning chances. Often a slightly passive or slow move.",
          "Mistake: you lost between about 10% and 20%. A real error that changes the character of the game.",
          "Blunder: you lost more than 20%. Usually a piece left hanging, a missed mate, or a winning position thrown away.",
        ],
      },
      {
        h2: "Why the same move can be a blunder in one game and fine in another",
        paragraphs: [
          "Because the label depends on what you had before. If you were already completely lost, even a bad move barely changes your chances. If the position was balanced, a single loose move can swing it. This is also why a move that loses material is sometimes only an inaccuracy: if you were winning by a lot, you're still winning.",
        ],
      },
      {
        h2: "Misses and great moves",
        paragraphs: [
          "Reviews also flag the opposite. A miss is when your opponent made a mistake and you didn't punish it. A great or brilliant move is one that was hard to find, such as the only move that keeps your advantage, or a sound sacrifice.",
        ],
      },
    ],
  },
  {
    slug: "how-is-chess-accuracy-calculated",
    title: "How Is Chess Accuracy Calculated?",
    description: "Where the accuracy percentage in a chess game review comes from: winning chances, per-move accuracy, and why one blunder costs so much.",
    date: "2026-12-07",
    intro:
      "Accuracy is the single number most people look at after a game. Here's what goes into it, so you know what a 78% actually means and why it can drop so sharply after one bad move.",
    sections: [
      {
        h2: "Step 1: every evaluation becomes a winning chance",
        paragraphs: [
          "The engine's evaluation in pawns is turned into a winning chance with a smooth curve. Roughly: an equal position is 50%, being a pawn up is about 59%, three pawns up is about 75%, and a full queen up is close to 98%.",
        ],
      },
      {
        h2: "Step 2: each move gets its own accuracy",
        paragraphs: [
          "For every move, Kibitz compares your winning chance before the move (with best play) and after the move you made. No loss means 100. The bigger the drop, the lower the score, and it falls fast: losing 5% of your chances scores about 81, losing 10% about 65, and losing 30% about 26.",
        ],
      },
      {
        h2: "Step 3: the moves are combined",
        paragraphs: [
          "A plain average would let thirty easy moves hide one disaster. So the game score blends the average with a harmonic mean, which is pulled down by low values, and gives more weight to moves played in sharp positions. That's why one blunder can cost ten points of accuracy even in an otherwise clean game.",
        ],
      },
      {
        h2: "What is a good accuracy?",
        bullets: [
          "Beginners often score 50–70%, club players 70–85%, and strong players 85–95% in normal games.",
          "Short games and one-sided games produce high numbers easily, so compare like with like.",
          "Accuracy from different sites isn't directly comparable: each uses its own formula and engine depth.",
        ],
      },
      {
        h2: "Try it yourself",
        paragraphs: [
          "The free chess accuracy calculator lets you enter the evaluation before and after a move and see the move's accuracy and label, using the same formula as the full review.",
        ],
      },
    ],
  },
];
