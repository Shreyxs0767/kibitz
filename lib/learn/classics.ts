import { OPERA_GAME } from "@/lib/game/samples";

/** A famous game. Game scores are historical facts, free to use. */
export interface Classic {
  id: string;
  title: string;
  white: string;
  black: string;
  /** Rough strength (historical estimates before FIDE ratings), so "Played like" has a baseline. */
  whiteElo: number;
  blackElo: number;
  event: string;
  year: number;
  result: "1-0" | "0-1" | "1/2-1/2";
  story: string;
  /** Move text without headers. */
  moves: string;
}

const opera = OPERA_GAME.split("\n\n")[1];

export const CLASSICS: Classic[] = [
  {
    id: "opera",
    title: "The Opera Game",
    white: "Paul Morphy",
    black: "Duke Karl / Count Isouard",
    whiteElo: 2690,
    blackElo: 2500,
    event: "Paris Opera",
    year: 1858,
    result: "1-0",
    story: "Played in a box at the opera. Morphy develops fast, sacrifices, and mates with his last two pieces.",
    moves: opera,
  },
  {
    id: "immortal",
    title: "The Immortal Game",
    white: "Adolf Anderssen",
    black: "Lionel Kieseritzky",
    whiteElo: 2600,
    blackElo: 2450,
    event: "London",
    year: 1851,
    result: "1-0",
    story: "White gives up both rooks, a bishop and the queen, then mates with three minor pieces.",
    moves:
      "1. e4 e5 2. f4 exf4 3. Bc4 Qh4+ 4. Kf1 b5 5. Bxb5 Nf6 6. Nf3 Qh6 7. d3 Nh5 8. Nh4 Qg5 9. Nf5 c6 10. g4 Nf6 11. Rg1 cxb5 12. h4 Qg6 13. h5 Qg5 14. Qf3 Ng8 15. Bxf4 Qf6 16. Nc3 Bc5 17. Nd5 Qxb2 18. Bd6 Bxg1 19. e5 Qxa1+ 20. Ke2 Na6 21. Nxg7+ Kd8 22. Qf6+ Nxf6 23. Be7# 1-0",
  },
  {
    id: "evergreen",
    title: "The Evergreen Game",
    white: "Adolf Anderssen",
    black: "Jean Dufresne",
    whiteElo: 2600,
    blackElo: 2400,
    event: "Berlin",
    year: 1852,
    result: "1-0",
    story: "A queen sacrifice on d7 opens the king for a bishop pair finish that still looks fresh today.",
    moves:
      "1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4 Bxb4 5. c3 Ba5 6. d4 exd4 7. O-O d3 8. Qb3 Qf6 9. e5 Qg6 10. Re1 Nge7 11. Ba3 b5 12. Qxb5 Rb8 13. Qa4 Bb6 14. Nbd2 Bb7 15. Ne4 Qf5 16. Bxd3 Qh5 17. Nf6+ gxf6 18. exf6 Rg8 19. Rad1 Qxf3 20. Rxe7+ Nxe7 21. Qxd7+ Kxd7 22. Bf5+ Ke8 23. Bd7+ Kf8 24. Bxe7# 1-0",
  },
  {
    id: "reti-tartakower",
    title: "Eleven-move knockout",
    white: "Richard Réti",
    black: "Savielly Tartakower",
    whiteElo: 2550,
    blackElo: 2550,
    event: "Vienna",
    year: 1910,
    result: "1-0",
    story: "Black grabs a pawn with the queen; White castles long, sacrifices the queen, and mates with a double check.",
    moves:
      "1. e4 c6 2. d4 d5 3. Nc3 dxe4 4. Nxe4 Nf6 5. Qd3 e5 6. dxe5 Qa5+ 7. Bd2 Qxe5 8. O-O-O Nxe4 9. Qd8+ Kxd8 10. Bg5+ Kc7 11. Bd8# 1-0",
  },
  {
    id: "century",
    title: "The Game of the Century",
    white: "Donald Byrne",
    black: "Bobby Fischer",
    whiteElo: 2500,
    blackElo: 2400,
    event: "Rosenwald Memorial, New York",
    year: 1956,
    result: "0-1",
    story: "Thirteen-year-old Fischer gives up his queen on move 17 and hunts the white king with the rest of his army.",
    moves:
      "1. Nf3 Nf6 2. c4 g6 3. Nc3 Bg7 4. d4 O-O 5. Bf4 d5 6. Qb3 dxc4 7. Qxc4 c6 8. e4 Nbd7 9. Rd1 Nb6 10. Qc5 Bg4 11. Bg5 Na4 12. Qa3 Nxc3 13. bxc3 Nxe4 14. Bxe7 Qb6 15. Bc4 Nxc3 16. Bc5 Rfe8+ 17. Kf1 Be6 18. Bxb6 Bxc4+ 19. Kg1 Ne2+ 20. Kf1 Nxd4+ 21. Kg1 Ne2+ 22. Kf1 Nc3+ 23. Kg1 axb6 24. Qb4 Ra4 25. Qxb6 Nxd1 26. h3 Rxa2 27. Kh2 Nxf2 28. Re1 Rxe1 29. Qd8+ Bf8 30. Nxe1 Bd5 31. Nf3 Ne4 32. Qb8 b5 33. h4 h5 34. Ne5 Kg7 35. Kg1 Bc5+ 36. Kf1 Ng3+ 37. Ke1 Bb4+ 38. Kd1 Bb3+ 39. Kc1 Ne2+ 40. Kb1 Nc3+ 41. Kc1 Rc2# 0-1",
  },
  {
    id: "fischer-spassky-6",
    title: "Fischer's masterpiece",
    white: "Bobby Fischer",
    black: "Boris Spassky",
    whiteElo: 2785,
    blackElo: 2660,
    event: "World Championship, Reykjavík, game 6",
    year: 1972,
    result: "1-0",
    story: "Fischer opens 1.c4 for the first time in his career and wins so smoothly that Spassky applauds.",
    moves:
      "1. c4 e6 2. Nf3 d5 3. d4 Nf6 4. Nc3 Be7 5. Bg5 O-O 6. e3 h6 7. Bh4 b6 8. cxd5 Nxd5 9. Bxe7 Qxe7 10. Nxd5 exd5 11. Rc1 Be6 12. Qa4 c5 13. Qa3 Rc8 14. Bb5 a6 15. dxc5 bxc5 16. O-O Ra7 17. Be2 Nd7 18. Nd4 Qf8 19. Nxe6 fxe6 20. e4 d4 21. f4 Qe7 22. e5 Rb8 23. Bc4 Kh8 24. Qh3 Nf8 25. b3 a5 26. f5 exf5 27. Rxf5 Nh7 28. Rcf1 Qd8 29. Qg3 Re7 30. h4 Rbb7 31. e6 Rbc7 32. Qe5 Qe8 33. a4 Qd8 34. R1f2 Qe8 35. R2f3 Qd8 36. Bd3 Qe8 37. Qe4 Nf6 38. Rxf6 gxf6 39. Rxf6 Kg8 40. Bc4 Kh8 41. Qf4 1-0",
  },
  {
    id: "deep-blue",
    title: "Machine beats champion",
    white: "Deep Blue",
    black: "Garry Kasparov",
    whiteElo: 2850,
    blackElo: 2795,
    event: "IBM match, New York, game 6",
    year: 1997,
    result: "1-0",
    story: "The deciding game: a knight sacrifice on e6 wrecks Black's position and Kasparov resigns after 19 moves.",
    moves:
      "1. e4 c6 2. d4 d5 3. Nc3 dxe4 4. Nxe4 Nd7 5. Ng5 Ngf6 6. Bd3 e6 7. N1f3 h6 8. Nxe6 Qe7 9. O-O fxe6 10. Bg6+ Kd8 11. Bf4 b5 12. a4 Bb7 13. Re1 Nd5 14. Bg3 Kc8 15. axb5 cxb5 16. Qd3 Bc6 17. Bf5 exf5 18. Rxe7 Bxe7 19. c4 1-0",
  },
  {
    id: "kasparov-topalov",
    title: "Kasparov's Immortal",
    white: "Garry Kasparov",
    black: "Veselin Topalov",
    whiteElo: 2812,
    blackElo: 2700,
    event: "Hoogovens, Wijk aan Zee",
    year: 1999,
    result: "1-0",
    story: "A rook sacrifice on d4 drags the black king all the way up the board in one of the deepest combinations ever played.",
    moves:
      "1. e4 d6 2. d4 Nf6 3. Nc3 g6 4. Be3 Bg7 5. Qd2 c6 6. f3 b5 7. Nge2 Nbd7 8. Bh6 Bxh6 9. Qxh6 Bb7 10. a3 e5 11. O-O-O Qe7 12. Kb1 a6 13. Nc1 O-O-O 14. Nb3 exd4 15. Rxd4 c5 16. Rd1 Nb6 17. g3 Kb8 18. Na5 Ba8 19. Bh3 d5 20. Qf4+ Ka7 21. Rhe1 d4 22. Nd5 Nbxd5 23. exd5 Qd6 24. Rxd4 cxd4 25. Re7+ Kb6 26. Qxd4+ Kxa5 27. b4+ Ka4 28. Qc3 Qxd5 29. Ra7 Bb7 30. Rxb7 Qc4 31. Qxf6 Kxa3 32. Qxa6+ Kxb4 33. c3+ Kxc3 34. Qa1+ Kd2 35. Qb2+ Kd1 36. Bf1 Rd2 37. Rd7 Rxd7 38. Bxc4 bxc4 39. Qxh8 Rd3 40. Qa8 c3 41. Qa4+ Ke1 42. f4 f5 43. Kc1 Rd2 44. Qa7 1-0",
  },
];

/** Full PGN with headers, ready for the review. */
export function classicPgn(c: Classic): string {
  return [
    `[Event "${c.event}"]`,
    `[Date "${c.year}.??.??"]`,
    `[White "${c.white}"]`,
    `[Black "${c.black}"]`,
    `[WhiteElo "${c.whiteElo}"]`,
    `[BlackElo "${c.blackElo}"]`,
    `[Result "${c.result}"]`,
    "",
    c.moves.trim(),
  ].join("\n");
}
