/** Questions people ask about Kibitz: shown on the home page and /faq, and sent to Google as FAQ data. */
export const FAQ: [string, string][] = [
  ["Is Kibitz really free?", "Yes. Game reviews, puzzles, bots, the coach and the openings explorer are all free with no daily limit. There is no paid plan."],
  ["Do I need an account?", "No. Paste a game and review it straight away. Your progress is saved in your browser; you can sign in with your email later to sync it across devices."],
  ["What is a PGN, and where do I find mine?", "PGN (Portable Game Notation) is the standard text format for a chess game: the moves, plus optional details like the players and the date. On Chess.com open a finished game, press Share and copy the PGN. On Lichess open the game and use the Share & export tab. Or skip it: type your username in the Import tab and pick a game."],
  ["Where can I import games from?", "Chess.com and Lichess (just type your username, or paste a Lichess game link), games you played against Kibitz bots, or any PGN text or .pgn file. Files with many games let you pick one."],
  ["How accurate is the review?", "Kibitz runs Stockfish 19, the strongest free chess engine, right on your device. You choose how deep it looks; Standard is a good balance of speed and strength."],
  ["How is accuracy calculated?", "Every move is scored by how much of your winning chance it gave away compared with the engine's best move. A game's accuracy combines those scores, so one blunder costs points without wiping out an otherwise good game."],
  ["Why is it free when other sites charge?", "Most review sites run the engine on their servers, and servers cost money, so reviews get rationed. Kibitz runs Stockfish in your browser, so a review costs us nothing."],
  ["Is my data private?", "Your games are analysed on your device and kept in your browser. Nothing is uploaded unless you choose to sign in and sync. See the privacy page for the details."],
  ["Does Coach Kibby really talk?", "Yes. Kibby reads every comment and lesson aloud in a natural voice that runs on your device. Pick a voice on Profile, or tap the speaker under Kibby's face to mute it."],
  ["Where do the puzzles come from?", "From the free Lichess puzzle database: real positions from real games, matched to your puzzle rating. Your own mistakes become puzzles too."],
  ["Does it work on my phone?", "Yes. Every page works on phones, tablets and laptops. Long games analyse a little slower on older phones; the Fast depth helps."],
];
