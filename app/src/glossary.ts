// Plain-English explanations for the Cantonese terms and scoring patterns used in the game.

export interface PatternInfo {
  zh: string;
  /** literal / poetic translation, when the Chinese name means something different */
  literally?: string;
  desc: string;
}

export const PATTERNS: Record<string, PatternInfo> = {
  "Self Drawn": { zh: "自摸", literally: "touch it yourself", desc: "You drew the winning tile from the wall yourself." },
  "Concealed Hand": { zh: "門前清", literally: "clean in front of the door", desc: "You won without claiming anyone's discard to make a set." },
  "No Flowers": { zh: "無花", desc: "You didn't draw a single flower or season tile this hand." },
  "Seat Flower": { zh: "正花", desc: "A flower whose number matches your seat (East 1, South 2, West 3, North 4)." },
  "Seat Season": { zh: "正花", desc: "A season whose number matches your seat (East 1, South 2, West 3, North 4)." },
  "All Four Flowers": { zh: "一台花", desc: "You collected all four flowers." },
  "All Four Seasons": { zh: "一台花", desc: "You collected all four seasons." },
  "All Chows": { zh: "平糊", literally: "flat hand", desc: "Every set is a run (chow), with no pungs." },
  "All Pungs": { zh: "對對糊", desc: "Every set is three (or four) of a kind." },
  "Mixed One Suit": { zh: "混一色", desc: "Only one suit, plus some winds or dragons." },
  "Pure One Suit": { zh: "清一色", desc: "Every tile is from one suit. No honors at all." },
  "Red Dragon Pung": { zh: "中", desc: "Three red dragons." },
  "Green Dragon Pung": { zh: "發", desc: "Three green dragons." },
  "White Dragon Pung": { zh: "白", desc: "Three white dragons." },
  "Seat Wind": { zh: "門風", desc: "Three of a kind of your own seat's wind." },
  "Prevailing Wind": { zh: "圈風", desc: "Three of a kind of this round's wind (shown in the top-left corner)." },
  "Small Three Dragons": { zh: "小三元", desc: "Pungs of two dragons and a pair of the third." },
  "Small Four Winds": { zh: "小四喜", desc: "Pungs of three winds and a pair of the fourth." },
  "Terminals & Honors": { zh: "混么九", desc: "Only 1s, 9s, winds and dragons." },
  "Seven Pairs": { zh: "七對子", desc: "Seven different pairs instead of the usual sets." },
  "Last Tile Self-Draw": {
    zh: "海底撈月",
    literally: "fishing the moon from the bottom of the sea",
    desc: "You won by drawing the very last tile of the wall.",
  },
  "Last Tile Discard": {
    zh: "河底撈魚",
    literally: "fishing from the bottom of the river",
    desc: "You won on the final discard of the hand.",
  },
  "Win after Kong": {
    zh: "槓上開花",
    literally: "flower blooming on the kong",
    desc: "You won with the replacement tile drawn after declaring a kong.",
  },
  "Robbing the Kong": { zh: "搶槓", desc: "You won with the tile someone tried to add to their pung." },
  // limit hands
  "Thirteen Orphans": { zh: "十三么", desc: "One of every 1, 9, wind and dragon, plus one extra of any of them." },
  "Great Three Dragons": { zh: "大三元", desc: "Pungs of all three dragons." },
  "Great Four Winds": { zh: "大四喜", desc: "Pungs of all four winds." },
  "All Honors": { zh: "字一色", desc: "Only winds and dragons." },
  "All Terminals": { zh: "清么九", desc: "Only 1s and 9s, all as pungs." },
  "Four Concealed Pungs": { zh: "坎坎糊", desc: "Four pungs, all made without claiming a discard." },
  "Four Kongs": { zh: "十八羅漢", literally: "eighteen arhats", desc: "Four kongs (that's 18 tiles in your hand!)." },
  "Nine Gates": { zh: "九子連環", desc: "1112345678999 in one suit, plus any tile of that suit, all concealed." },
  "Heavenly Hand": { zh: "天糊", desc: "The dealer wins with the starting hand, before discarding anything." },
  "Earthly Hand": { zh: "地糊", desc: "You win on the dealer's very first discard." },
};

export interface Term {
  term: string;
  zh: string;
  literally?: string;
  desc: string;
}

export const TERMS: { title: string; items: Term[] }[] = [
  {
    title: "The goal",
    items: [
      { term: "Winning hand", zh: "食糊", desc: "4 sets + 1 pair (14 tiles). Shout it, and it's yours. In Cantonese, 食糊 sik wu means \"eat the hand\"." },
      { term: "Chow", zh: "上 / 吃", desc: "A run of three in one suit, like 3-4-5 of Barrels. You can only claim a discard for a chow from the player on your left." },
      { term: "Pung", zh: "碰", desc: "Three of a kind. You can claim it from anyone's discard." },
      { term: "Kong", zh: "槓", desc: "Four of a kind. You get a bonus replacement tile from the back of the wall." },
      { term: "Pair", zh: "眼", literally: "eyes", desc: "Two identical tiles. Every normal hand needs exactly one." },
    ],
  },
  {
    title: "Scoring",
    items: [
      { term: "Faan", zh: "番", desc: "Points that double. Each faan doubles your payout: 1 faan = 2, 3 faan = 8, 5 faan = 32. You need the room's minimum faan to be allowed to win." },
      { term: "Limit hand", zh: "滿糊", desc: "A rare, spectacular hand worth the maximum (13 faan)." },
      { term: "Self-draw", zh: "自摸", desc: "Winning off a tile you drew yourself. Everyone pays you." },
      { term: "Win off a discard", zh: "出銃", desc: "Winning off someone else's discard. The person who threw it pays double." },
    ],
  },
  {
    title: "Seats & winds",
    items: [
      { term: "Dealer", zh: "莊", desc: "Always sits East. Keeps the deal on a win or a draw; otherwise it passes to the right." },
      { term: "Seat wind", zh: "門風", desc: "Your seat (East/South/West/North), shown on your nameplate." },
      { term: "Prevailing wind", zh: "圈風", desc: "The round's wind (top-left). It moves on after everyone has dealt once." },
      { term: "Draw game", zh: "流局", desc: "The wall ran out and nobody won. Nobody pays." },
    ],
  },
  {
    title: "Tiles",
    items: [
      { term: "Numbers", zh: "萬", desc: "A Chinese numeral (一 to 九) in black over a red 萬 (ten-thousand)." },
      { term: "Barrels", zh: "筒", desc: "Round barrels (seen from the end), 1 to 9." },
      { term: "Sticks", zh: "索", desc: "Bundles of sticks, 1 to 9. The 1 is a bird." },
      { term: "Winds & dragons", zh: "字", desc: "Honor tiles: 東南西北 winds, and 中 red, 發 green, white (blue frame) dragons. No runs, only pungs and pairs." },
      { term: "Flowers & seasons", zh: "花", desc: "Bonus tiles. They're set aside automatically and you get a replacement tile. They add faan at the end." },
    ],
  },
];
