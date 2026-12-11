# Contest fidelity

`pnpm fidelity:contest` replays free contest rehearsals read from ステージ詳細 →
詳細ログ, and checks that the engine reaches every recorded state exactly.

Each fixture in `fixtures/ingame/`, a folder outside git, named
`contest-rehearsal-*` is one unit's
play. The harness fixes the turn order and the multipliers the game showed, and
plays the recorded cards in order. State carries over from card to card. It
hands the engine each card the play used, so draws aren't checked here; the
training replay in `training-fidelity.md` checks those.

## Fixtures

- `initial`: the state before the first card, after the first turn's start
  effects, checked before any card is played.
- `startingStamina` (optional): the stamina parameter, when start effects
  already spent some of it, so `initial.stamina` differs.
- `pItemIds` (optional): the P-items the play had.
- `stageId` (optional): a stage whose own effects apply, from `stages.csv`.
- `skillCardIds` (optional): the deck, when a once-per-stage card was played
  twice from two copies. Otherwise one copy of each card the play used.
- `turnTypes`: the turn order the game showed.
- `plays[].actions[].hand` (optional, not on the first turn): the cards that
  turn drew, read from 手札情報, before its start effects changed them. The
  harness puts them on top of the deck before the turn starts, so effects on
  the drawn hand are checked. Use it with `skillCardIds`.
- `plays[].actions[].inHand` (optional): the other cards in hand when that
  card was played, read from 手札情報. Otherwise the harness puts only the
  played card in hand, so a card that changes the hand (upgrades it, say)
  sees just itself. Use it with `skillCardIds`.
- `displayedPercents`: the multiplier the game showed for each turn type.
- `plays[].actions[]`: each card played, by `cardId` and `name`, or a skipped
  action with `cardId: null`; `expected`,
  the state read from the screenshot after it; and `capture`, that
  screenshot's name. In `expected`, `heldCards` lists card IDs.

The tests skip when the folder isn't there.

## Capturing

Record only settled values, never a score still counting up or a preview.
For a readable final score, take one shot right after the last card and
another about two seconds later; by nine seconds the result overlay has
blurred it.

The final shot comes before the last turn ends, so buffs that count down or
reset at the end of a turn still show their earlier values. Leave them out of
a play's last `expected`.

## Contest S55 rehearsals

Three units from one free contest rehearsal (ver 3.5.0, 2026-11-05), read from
ステージ詳細 → 詳細ログ, which shows each turn's type %, the card used and the
score and buffs before and after. `displayedPercents` is the % on the
formation panel. Covers concentration, good condition's ×1.5, P-items at the
start of the stage and of a turn, multi-hit cards, and a once-per-stage card
taken from both the main and the sub memory's deck. Stage 2 adds good
impression at the end of each turn, motivation's genki bonus, and the
stage's own effect (`stageId` 191), which on every fourth direct good
impression gain adds 7 and doubles the next tick. The ranking bonus added to the top
unit isn't part of the replay.

The `-2` fixtures are a second rehearsal with the same formation (2026-11-05
00:35), with other draws and turn types; the replay gives every turn's score
exactly (手毬 1,477, 清夏 967, ことね 2,915). Stage 2's effect fires on turns 6
and 10, and the game ticks good impression twice on turns 6–7 and 10–11.
`expected` is read after the next turn's start: 手毬's turn 1 concentration is
9 because 私の「初」の楽譜 adds 3 again at the start of turn 2.

`contest-rehearsal-s55-kotone-4866` is stage 2 played by the owned memory
カワイイ♡はじめました 藤田ことね 4866 alone (204/483/518, 体力 27; panel
329/341/551%) with お気にのスニーカー and 寝心地は良好. The stage's effect fires
on turns 7 and 12 and doubles their good impression ticks, ending at 1,759.
寝心地は良好 never fires in the log, and the engine agrees. Its `-2` fixture is
a second play, where the effect fires on turns 4 and 8 (with ラブリーウインク
both times) and the play ends at 1,930. Its `-3` fixture is a third, with the
effect on turns 6 and 10 (ラブリーウインク again) and お気にのスニーカー on turn
4, ending at 2,184. The
`contest-rehearsal-s55-kotone-4536` fixture is the same idol's 4536 memory
(242/519/385, 体力 27; panel 376/363/442%) with お気にのスニーカー and upgraded
Colorful Cute!+ and 思い出し笑い+. The stage's effect fires on turns 4 and 10, and
the replay matches every turn to the final 2,029. The
`contest-rehearsal-s55-kotone-5334-alone` fixture is the 5334 memory without
the 5364 sub (269/627/444, 体力 36; panel 411/422/498%); the stage's effect
fires on turns 6 and 10, ending at 2,142. Its `-2` fixture is a second play
of the same formation, with different draws and turn types (表現の基本 on turn
3); the effect again fires on turns 6 and 10, ending at 2,249. The `-3` fixture
is a third play where the effect fires only on turn 6, ending at 1,735 with
元気な挨拶 and 気分転換. The `-4` fixture is a fourth play with the effect on
turns 6 and 10, ending at 2,062. The `-5` fixture is a fifth, with four
幸せな時間 and the effect on turns 6 and 10, ending at 2,536.

`contest-rehearsal-s55-tsubame-2` is the same rehearsal's stage 3 (`stageId`
192), played by the default memory 学園生活 雨夜燕 with はばたくブローチ. Turns 5,
7 and 11 use several cards, so its actions give their `turn`, and a held card
(スパート, held on turn 2, used on turn 11) is taken from the held pile. Covers
温存/強気/全力 stance changes, preservation's 熱意 and extra card uses, full
power charge, and the brooch's 熱意追加 on the first direct switch to 強気.

`contest-rehearsal-s55-misuzu` and `-misuzu-2` are stage 3 played by an owned
memory, 学園生活 秦谷美鈴 3663 (400/200/300, 体力 25; panel 274/296/328%), with
休憩中のおやつ, in two rehearsals (2026-11-05 01:05 and 01:10; one fixture each,
since their turn types differ). They cover のんびり屋さん's
温存 → のんびり at each turn's start, のんびり's zero cost and zero score
(アッチェレランド scores 0), leaving のんびり for 強気 (元気 +5, 熱意 +10) and
for 全力 (元気 +5), and a card held under のんびり (スパート) used in the 全力
turn. The first and second plays are replayed to their final scores of 942
and 867. The `-3` and `-7` fixtures cover two more rehearsals. Together they
check that 休憩中のおやつ rounds 60% of cumulative full power down before
全力 and the turn multiplier: cumulative values of 12, 11 and 13 give base
scores of 7, 6 and 7, for score gains of 69, 54 and 63.

Further 美鈴 rehearsals exercise the same item with cumulative full power
values of 12 and 13 across all three turn types. A base of 7.8 gives 58 at
274% and 69 at 328%, separating floor from round-to-nearest. Each replay
carries state from the first turn; one stops after turn 8, before skipped
actions its harness cannot replay.

The item also scores with a base of 8.4 on different full-power turns, at
all three turn types, and 13.2 after two full-power entries. One vocal turn triggers
it twice, at 7.2 and then 7.8, and both give 58. The latter keeps cumulative charge across
both entries and checks card growth applied at each switch.

`contest-rehearsal-s55-misuzu-rehearsal-20` is a later play of the same memory,
replayed to the end of turn 8 (164, with turn 9's switch to 全力). On turn 9
休憩中のおやつ adds 63 after each of two イメージの基本 in the game
(164 → 227 → 290) but 72 in the engine: again 12 × 0.6 = 7.2, where 7 fits the
game (7 × 3 × 2.96 = 62.2) and the engine's 8 doesn't. The fixture stops there,
and the engine is unchanged in this branch. The `-misuzu-rehearsal-21` fixture
is replayed to its final 733: スパート is held on turn 4 and used in turn 9's
全力 turn (342 → 653), and 休憩中のおやつ adds 80 after that turn's
イメージの基本 at a cumulative 全力値 of 15. 15 × 0.6 = 9 is whole, so this
play can't tell floor from rounding up. The `-misuzu-rehearsal-22` fixture
stops after turn 8 (119, with turn 9's switch to 全力): on turn 9, a visual
turn, 休憩中のおやつ adds 69 after ハッピー♪ at a cumulative 全力値 of 12
(119 → 188), where the engine adds 79. 7 fits the game (7 × 3 × 3.28 = 68.9)
and the engine's 8 doesn't. The `-misuzu-rehearsal-23` fixture is replayed to
its final 808: 全力 comes on the last turn, where the held スパート scores
311 (497 → 808), and no preservation card is played under 全力, so
休憩中のおやつ never fires. The `-misuzu-rehearsal-24` fixture stops after turn
8 (247, with turn 9's switch to 全力): on turn 9, a visual turn, 休憩中のおやつ
adds 69 after イメージの基本 at a cumulative 全力値 of 12 (493 → 562), where the
engine adds 79, as in rehearsal 22. The `-misuzu-rehearsal-25` fixture stops
after turn 6 (296, with turn 7's switch from 強気 to 全力): on turn 7, a vocal
turn, 休憩中のおやつ adds 58 after イメージの基本 at a cumulative 全力値 of 13
(379 → 437), where the engine adds 66. 13 × 0.6 = 7.8, and 7 fits the game
(7 × 3 × 2.74 = 57.5) while 8 doesn't, so the game doesn't round to nearest
either. The `-misuzu-rehearsal-27` fixture is replayed to its final 911: turn
9's アッチェレランド takes 全力値 to 12, and the switch to 全力 at the start of
turn 10 keeps the extra 2 (12 → 2). No preservation card is played under 全力,
so 休憩中のおやつ never fires. The `-misuzu-rehearsal-30` fixture is replayed to
its final 1,070: turn 9's アッチェレランド takes 全力値 to exactly 10, the
held スパート scores 288 in the 全力 turn (659 → 947), and again no
preservation card is played under 全力. The `-misuzu-rehearsal-31` fixture is
replayed to its final 573: 全力 comes early, on turn 7, where the held スパート
scores 246 (327 → 573). The stance then goes back to のんびり, and turns 8–12,
アピールの基本 twice included, add no score. The `-misuzu-rehearsal-32` fixture is
replayed to its final 926: turn 8's メントレの基本 takes 全力値 to 11, the
switch to 全力 on turn 9 keeps the extra 1, and that turn's three cards score
778 (148 → 926). The `-misuzu-rehearsal-33` fixture also ends at 573, with
another play: 全力 on turn 7 again, where the held スパート scores 222 (351 →
573) and the extra card use is skipped at 体力 0 (0 → 2). The `-misuzu-rehearsal-34`
fixture is replayed to its final 766: ジャストアピール scores 0 under のんびり
on turn 6, and in turn 9's 全力 two アピールの基本 and the held スパート score
602 (164 → 766). The `-misuzu-rehearsal-35` fixture is replayed to its final
644: turn 8's アッチェレランド takes 全力値 to 11, the switch to 全力 on turn 9
keeps the extra 1, and that turn's アピールの基本 and held スパート score 480. The
`-misuzu-rehearsal-36` fixture stops after turn 8 (267, with turn 9's switch to
全力): on turn 9, a visual turn, 休憩中のおやつ adds 69 after イメージの基本 at a
cumulative 全力値 of 13 (464 → 533), where the engine adds 79. 13 × 0.6 = 7.8,
and 7 fits the game (7 × 3 × 3.28 = 68.9) while 8 doesn't, as in rehearsal 25
at vocal. The `-misuzu-rehearsal-37` fixture stops after turn 8 (132, with
turn 9's switch to 全力, 全力値 12 → 2): on turn 9, a dance turn, 休憩中のおやつ
adds 63 after ハッピー♪ at a cumulative 全力値 of 12 (301 → 364), where the
engine adds 72, as in rehearsal 20. The `-misuzu-rehearsal-38` fixture is
replayed to its final 916: turn 2's ハッピー♪ raises 温存 to stage 2, so turn
3's はげしく gives 熱意 8, and turn 10's 全力 (全力値 11 → 1) scores 659. The `-misuzu-rehearsal-39`
fixture is replayed to its final 759: two アピールの基本 and the held スパート
score 649 in turn 9's 全力. The `-misuzu-rehearsal-40` fixture is replayed to
its final 430: はげしく on turn 2 goes straight from no stance to 強気 (0 → 83),
and turn 9's 全力 scores 347. The `-misuzu-rehearsal-41` fixture is replayed to
its final 231: on turn 9, a dance turn, 休憩中のおやつ adds 80 after イメージの基本
at a cumulative 全力値 of 15 (151 → 231). 15 × 0.6 = 9 is whole, so the engine
agrees, as in rehearsal 21. The `-misuzu-rehearsal-105` fixture is replayed to
its final 832 with 全力 only on the last turn (12, dance): アッチェレランド and
the スパート held since turn 8 score 489, then 休憩中のおやつ adds 80 after
イメージの基本 at a cumulative 全力値 of 15 (752 → 832). The
`-misuzu-rehearsal-111` fixture is replayed to its final 654: no 温存 card is
used in turn 9's 全力, so おやつ never fires, and after 全力 the stance goes
through 温存 to のんびり, where turn 11's アピールの基本 scores 0. The `-misuzu-rehearsal-113` fixture is
replayed to its final 866: turn 9's 全力 is a visual turn, and アピールの基本,
アッチェレランド and the スパート held since turn 6 score 729 with no おやつ. The `-misuzu-rehearsal-114` fixture is replayed to
its final 898: turn 10's 全力 is a vocal turn (610 with no おやつ), and
アッチェレランド and ジャストアピール still score on turns 11 and 12 (758 → 898). The `-misuzu-rehearsal-116` fixture
is replayed to its final 871: on turn 9, a visual turn, 休憩中のおやつ adds 60
after イメージの基本 at a cumulative 全力値 of exactly 10 (164 → 224), whole. The
`-misuzu-rehearsal-118` fixture is replayed to its final 848: turn 10's 全力
(vocal) scores 445 with no おやつ, then turns 11 and 12 add 142. The
`-misuzu-rehearsal-119` fixture is replayed to its final 922: turn 2's
カウントダウン raises 温存 to stage 2, turn 4 goes from 温存 stage 2 to のんびり,
and turn 10's 全力 (vocal) scores 651 with no おやつ.

`contest-rehearsal-s55-sena` replays an owned 学園生活 十王星南 memory with
ティーキャディー in stage 3. It checks the item's score and stamina recovery
after a 強気 active card, the two score hits of 学園一のアイドル, repeated
温存 → 強気 transitions, and a スパート moved to the held pile. Skipped
actions end the turn and restore stamina, including after a card leaves an
extra use available. The replay reaches the recorded final score of 794.

The `-sena-2` fixture uses the same memory with a different turn order and
draws, ending at 687. Its first stance is 強気, which gives no extra card
use or enthusiasm; ティーキャディー adds 33 score and restores 1 stamina.
Later it covers 温存 level 2 changing to 強気 (5 genki and 8 enthusiasm)
and the 強気 level 2 score multiplier.

The `-sena-3` fixture is a third rehearsal with the same memory and other
draws and turn types, ending at 692. ティーキャディー fires once, after
turn 2's はげしく (130 → 195). The play has five two-card turns and a
スパート held on turn 5, and イメージの基本 changes 強気 back to 温存 on turns
7, 9 and 11. The `-sena-4` fixture is a fourth rehearsal ending at 790, with
ティーキャディー after turn 2's せーのっ！ (85 → 135, 体力 22 → 23), six
two-card turns and a skipped extra use on turn 11 (体力 5 → 7). The `-sena-5`
fixture is a fifth rehearsal ending at 801: ティーキャディー fires after turn
1's スターライト (59 → 92, 体力 19 → 20), and turn 12 is skipped at 体力 0
(0 → 2). The `-sena-6` fixture is a sixth rehearsal ending at 841, with
ティーキャディー after turn 4's せーのっ！ (130 → 215, 体力 21 → 22) and a
skipped last turn. The `-sena-7` fixture is a seventh rehearsal ending at 708:
ティーキャディー after turn 3's せーのっ！ (153 → 243, 体力 21 → 22), three
two-card turns, スパート held on turn 8 and never used, and a skipped turn 10
(0 → 2). The `-sena-8` fixture is an eighth rehearsal ending at 734:
ティーキャディー inside turn 3's はげしく (130 → 195, 体力 22 → 23), six
two-card turns, スパート held on turn 7, a skipped extra use on turn 10 and a
skipped turn 11. The `-sena-9` fixture is a ninth rehearsal ending at 778:
ティーキャディー inside turn 2's はげしく, スターライト from 温存 stage 2 on turn
5 (熱意 8), スパート held on turn 6, and the last extra use and turn 12
skipped. The `-sena-10` fixture is a tenth rehearsal ending at 1,036, the
highest so far: turn 6's はげしく leaves 温存 stage 2 (熱意 8), and its extra use
plays せーのっ！, which raises 強気 from stage 1 to stage 2 within one turn
(475 → 699).

`contest-rehearsal-s55-saki` is stage 1 played by an owned memory, Fighting My
Way 花海咲季 5289 (343/434/499, 体力 32; panel 462/362/775%), in a rehearsal
on 2026-11-05. It covers 星のリトルプリンス's 元気 +2 at the start of each
visual turn, 共に戦うタオル's extra card use and 好調 +1 after the first active
card (turn 3 plays 情熱ターン and then 振る舞いの基本), 元気 paying a cost
before 体力, and 好調 counting down from 5 to 0 by turn 8. Every turn's score
matches, to the final 1,140.

The `-saki-2` fixture is a second rehearsal with other draws and turn
types, ending at 899. タオル fires after ファンサ on turn 2, and the extra use
plays 挑戦 under 好調 (56 → 246); 眼力's 元気 +6 then pays for later costs.

`contest-rehearsal-s55-ume` is stage 2 (`stageId` 191) played by an owned
memory, アイドル、はじめっ！ 花海佑芽 3741 (266/311/249, 体力 30; panel
360/236/290%), in a rehearsal on 2026-11-05. It covers 天川ラーメン巡り's
extra card use on the first vocal turn, 柴犬ポシェット's 元気 +5 at the start of
turns 2 and 4 plus motivation's bonus (9 → 18), 打倒お姉ちゃん and 気分転換
scoring from 元気, and the stage's effect on turn 8 (好印象 +7, then a doubled
tick, 82 → 170). Every turn's score matches, to the final 656.

`contest-rehearsal-s55-ume-3663` is the same stage played by 学園生活 花海佑芽
3663 (300/400/200, 体力 25; panel 389/272/251%) with テクノドッグ.
The item adds 2 motivation after turn 2's あふれる思い出 (6 → 8). Motivation then
builds to 20, and ありがとうの言葉 (16 → 122), 気分転換 with 95 元気
(130 → 395 with the tick) and 未完の大器 (元気 145 at the end) all read 元気. Every turn matches, to
the final 424. The `-ume-3663-2` fixture is a second rehearsal (other draws,
final 501): テクノドッグ fires on turn 1, three えいえいおー build motivation to 23,
and 気分転換 with 164 元気 scores 412. The log's 元気 「before」 value is
after the card's cost is paid (turn 3: 7 − 2 = 5 → 14). The `-ume-3663-3`
fixture is a third rehearsal ending at 800, where ありがとうの言葉 (24 → 183) and
気分転換 with 156 元気 (189 → 796) carry the score. The `-ume-3663-4` fixture
is a fourth rehearsal ending at 616: テクノドッグ fires after turn 1's もう少しだけ,
未完の大器 raises 元気 39 → 82, 気分転換 with 106 元気 scores 289 (78 → 367)
and ありがとうの言葉 adds 249. The `-ume-3663-5` fixture is a fifth rehearsal
ending at 839, with 好印象 ticks from two 目線の基本 (0 → 6 → 12 → 15, and
15 → 21 later) and 気分転換 with 165 元気 scoring 642 (193 → 835) before the
last tick.

`contest-rehearsal-s55-saki-3663` is stage 1 played by 学園生活 花海咲季 3663
(200/300/400, 体力 25; panel 258/236/505%) with ばくおんライオン. 好調 from
turn 4's 振る舞いの基本 lets the item add 117 at the start of turn 5 (44 → 161),
and 試行錯誤's two hits there use concentration 9 under 好調 (161 → 425). Every
turn matches, to the final 588. The `-saki-3663-2` fixture is a second
rehearsal with other draws and turn types, ending at 635. ばくおんライオン adds
55 at the start of turn 5 (56 → 111), and 挑戦 with concentration 12 scores
283. The `-saki-3663-3` fixture is a third rehearsal ending at 593: 好調 from
turn 2's 振る舞いの基本 lets ばくおんライオン add 61 at the start of turn 3, and
挑戦 with concentration 5 under 好調 scores 228 (61 → 289). The `-saki-3663-4`
fixture is a fourth rehearsal ending at 330, where the item adds 37 at the
start of turn 3 (56 → 93).

`contest-rehearsal-s55-temari-5319` is stage 1 (`stageId` 190) played by 一匹狼
月村手毬 5319 with a 学園生活 手毬 sub (819/339/392, 体力 35; panel
873/284/576%). Its turn 6 plays 練習再開！+ (hand exchange, extra use) and then
バランス感覚 with 5 turns left. That second card triggers the stage's effect
(集中 9 → 13 and 集中強化, then 13 → 16), and the boosted concentration carries
ローン・ウルフ (412 → 1,234) and the rest to the final 2,000. Without the
stage's effect the replay gives 1,654.

The `-temari-5319-2` fixture is a second rehearsal with the same formation and
other draws, ending at 1,380. Here 練習再開！+ comes on turn 5. Its extra use
plays アドリブ with 6 turns left, so the stage's effect doesn't fire. The
`-temari-5319-3` fixture is a third rehearsal ending at 2,490, and the second
one to trigger the stage's effect: turn 6's 練習再開！+ draws the deck's other
準備運動, which as the turn's second card with 5 turns left gains 集中 14 → 18
and 集中強化 before its own 18 → 20. The `-temari-5319-4` fixture is a fourth
rehearsal ending at 1,666, another negative case: 練習再開！+ comes on turn 3,
and its extra use plays ファンサ with 8 turns left. The `-temari-5319-5`
fixture (1,291) is a third negative case: the extra use plays 準備運動 on turn 4
with 7 turns left, and turn 10 is skipped. The `-temari-5319-6` fixture
(1,207) is a fourth: the extra use plays 表情の基本 on turn 3 with 8 turns left.
私の「初」の楽譜 fires at the start of turns 1 and 2 and not again (its limit is
2), and turn 8 is skipped. The `-temari-5319-7` fixture (1,403) is a fifth:
練習再開！+ on turn 2, with 大声援 as its extra use and 9 turns left. The
`-temari-5319-8` fixture (1,335) is a sixth: 準備運動 as turn 4's extra use with
7 turns left. The `-temari-5319-9` fixture (1,773) is a seventh: 大声援 as turn
4's extra use with 7 turns left.

`contest-rehearsal-s55-temari-5613` is stage 1 played by another owned 一匹狼
月村手毬 memory, 5613, with the same 学園生活 sub (858/480/308, 体力 35; panel
882/351/462%). It plays one card a turn, so the
stage's effect stays off; 飛躍 with concentration 12 under 好調 hits twice
(286 → 622 → 984) and the play ends at 1,786. Its `-2` fixture is a second
play ending at 2,065, with 飛躍 on turn 9 at concentration 14 (1,314 → 2,065).
Its `-3` fixture is a third, ending at 1,444: three バランス感覚 build
concentration to 18 before トークタイム (395 → 995) and 飛躍.

`contest-rehearsal-s55-seika-5469` is stage 1 played by the owned memory
Tame-Lie-One-Step 紫雲清夏 5469 alone (225/834/300, 体力 30; panel
272/463/394%) with ゲーセンの戦利品 and 夢にあふれた大荷物. The latter gives an
extra card use on the first dance turn (turn 4: 軽い足取り, then 挑戦 237 → 446),
with 7 turns left, so the stage's effect stays off. Turns 9 and 10 are skipped
at 体力 0, and the play ends at 885. The `-seika-5469-2` fixture is the same
rehearsal's second play (other draws), where the extra use comes on turn 3 with
8 turns left, ending at 957. The `-seika-5469-3` fixture is a third play where
the first dance turn is turn 7, with 4 turns left: the extra use's 決めポーズ
triggers the stage's effect (集中 7 → 11 and 集中強化), ending at 769. The
`-seika-5469-4` fixture is its negative twin: the first dance turn is turn 5,
with 6 turns left, so 決めポーズ as the turn's second card gets no 集中, ending
at 1,071.

`contest-rehearsal-s55-seika-5415` is stage 1 played by another owned 清夏
memory, 5415, alone (281/780/338, 体力 30; panel 327/459/450%) with
ゲーセンの戦利品 only. One card a turn, ending at 713; 楽観的's 好調 3 on turn
1 isn't counted down that turn (大声援 takes it 3 → 6 on turn 2). Its `-2`
fixture is a second play, ending at 850, and its `-3` fixture a third, ending
at 827 with ワンモアステップ's three hits on turn 7 (172 → 448).

## Contest S56 rehearsals

All from free contest rehearsals (ver 3.6.0), each a single memory alone on
2026-11-21 unless the entry says otherwise.

Stage 2 (`stageId` 194, the same effect as S55's 191):
`contest-rehearsal-s56-kotone-m08` is 学園生活 藤田ことね 5832 (302/729/564,
体力 27; panel 453/479/614%) with ちびども手作りメダル, ending at 2,519. The
stage's effect fires on the 4th and 8th direct good impression gains (turns 5
and 9: 15 → 22 and 29 → 36), and each time doubles that turn's tick and the
next. ダメダメクッキング+ on turn 5 reserves upgradeHand for turn 6's start,
where the game upgrades the three cards drawn (パステル気分, 表現の基本,
気分転換 → their + forms). Turn 6 gives that drawn `hand` with the base cards,
so the replay only finds パステル気分+ to play (on turns 6 and 11) if the
upgrade happened.
`contest-rehearsal-s56-tsubame-m31` is 初志貫徹 雨夜燕 3270 (146/354/214,
体力 31; panel 231/241/249%) with 一筆入魂, ending at 770. 夏夜に咲く思い出+
gives an extra card use on turn 2 and then adds 4 on the 5th and 10th cards
after it (turns 6 and 11, +10 each). On turn 6 一筆入魂 gives プライド and やる気
4 → 8. Pride raises 紫電一閃's end-of-turn score and the good impression tick by
min(好印象, やる気) × 2% for turns 6–8, and turn 12's 気分転換 scores 45 元気
with no bonus (568 → 672).
`contest-rehearsal-s56-kotone-m15` is 学園生活 藤田ことね 5364 (237/589/560,
体力 27; panel 370/398/596%) with ちびども手作りメダル and 迷子のお呼び出し.
迷子のお呼び出し adds 本番前夜+ to hand after the stage starts, and turn 1 plays
it (好印象 0 → 5, やる気 0 → 4). Its `skillCardIds` leave 本番前夜+ out, so the
replay can only use the copy the item made; with the default deck the harness
would take a deck copy and drop the made one. The stage's effect fires on turns
4 and 8, ending at 2,174. `contest-rehearsal-s56-misuzu-m14` is 初陣 秦谷美鈴
5364 (839/296/303, 体力 27; panel 1118/261/387%) with 初陣の証・美鈴. The item
sets 元気増加無効 to 2 at the start of turn 1, so 初めての息 gives no 元気
(0 → 0), and adds やる気 8 at the start of turn 4 (6 → 14). Two 表現の基本 (once
per stage) are in its `skillCardIds`, ending at 420.

Stage 3 (`stageId` 195): 初星フラッグ（青）, the stage's own item, adds 全力値 5
and grows the card (+25 score, +1 hit) when a card that sets 強気 is used, twice
a stage. The game logs 「X」を成長 on the play that triggers it but scores that
play without the growth; only later uses carry it. The 全力値 comes first: it
is logged before the stance change. `contest-rehearsal-s56-misuzu-m01` is
ゆっくり、一歩ずつ 秦谷美鈴 8187 (923/485/837, 体力 36; panel 1344/393/982%)
with そよ風に揺れる髪飾り, ending at 40,180. Turn 2's 総合芸術 scores 861 =
(7 + 15 + 10 熱意) × 2 (強気) × 1 hit, with no +25 and no extra hit, and turn
4's はげしく scores 2,082 = (15 + 25 + 3 + 10) × 2 × 2 hits, carrying only the
turn-2 growth. Its `-2` fixture is a second play (総合芸術 on turn 3,
スターライト on turn 5 with 2 hits), ending at 25,674.
`contest-rehearsal-s56-tsubame-m19` is 学園生活 雨夜燕 5301 (435/661/249,
体力 31; panel 613/447/329%) with はばたくブローチ and ひとりだちシューズ: turn
1's はげしく scores 184 = 15 × 2 × 1 hit while the log lists 「はげしく」を成長,
ending at 3,274. 嬉しい誤算 was only played at 全力値 5 → 7, so its high-全力値
branch isn't checked here.

Stage 1 (`stageId` 193): `contest-rehearsal-s56-saki-7932` is Fighting My Way
花海咲季 7932 as Main with 5289 as Sub, from the account's formation on
2026-11-24 (760/791/802, 体力 47; panel 902/577/1186%), with 共に戦うタオル and
星のリトルプリンス. One card a turn apart from turn 1, where the towel's extra use
after ファンサ lets 大声援 follow. The game spends three visual turns on 集中-only
cards (眼力, バランス感覚 twice), so it ends at 1,807, far under what the
simulator's own play reaches. 好調 never reaches 8, so the stage's effect
doesn't fire. Only score and 集中 are checked: the harness reads state after
the next turn starts, so 元気 (リトルプリンス on visual turns) and 好調 read past
the log's values on a turn's last card.
`contest-rehearsal-s56-temari-5319-5613` is 一匹狼 月村手毬 5319 as Main with
5613 as Sub (894/363/405, 体力 36; panel 1042/319/649%), with 私の「初」の楽譜,
from the same formation on 2026-11-24. One card a turn; 眼力 is played twice,
so the deck holds two copies. It ends at 2,728. Score and 集中 are checked, as
above.

Stage 2 (`stageId` 194), same day: `contest-rehearsal-s56-saki-7935-6552` is
初声 花海咲季 7935 with 6552 (826/517/1215, 体力 40; panel 1219/412/1325%) and
初声の証・咲季, one card a turn, ending at 4,797.
`contest-rehearsal-s56-misuzu-5334-5364` is 初陣 秦谷美鈴 5334 with 5364
(1155/254/303, 体力 32; panel 1450/238/387%) and 初陣の証・美鈴, one card a turn,
ending at 1,772. Both check score only, after each turn's 好印象 tick.

Stage 3 (`stageId` 195), same day: `contest-rehearsal-s56-misuzu-8187-6372`
is ゆっくり、一歩ずつ 秦谷美鈴 8187 with 6372 (1101/561/924, 体力 41; panel
1546/438/1069%) and そよ風に揺れる髪飾り, ending at 31,281. It plays up to
three cards a turn (全力 on turn 5), スパート from 保留 on turn 5, and ハッピー♪
twice, so the deck holds two copies of it and of スターライト.
`contest-rehearsal-s56-tsubame-5301` is a second play of 5301 alone (as
`contest-rehearsal-s56-tsubame-m19`), ending at 2,903, with 積み重ね moved to
保留 on turn 10 and played from it on turn 11. Both check score only.

Stage 3 again, 2026-11-28, with 9423 in place of 6372 as Sub:
`contest-rehearsal-s56-misuzu-8187-9423` is ゆっくり、一歩ずつ 秦谷美鈴 8187 with
9423 (1200/593/977, 体力 41; panel 1657/457/1116%) and そよ風に揺れる髪飾り, the
only P-item the unit's loadout shows. Up to two cards a turn; スパート goes to
保留 on turn 3 and is played on turn 6, 前途洋々 on turns 6, 8 and 11. It ends
at 14,563, far under the simulator's own play (median about 38,700). 総合芸術
was drawn once, on turn 7, when no 指針 was active, so it couldn't be played.
Score is checked, and 元気 5 after turn 2.

Stage 3 again, 2026-11-28, with 6372 back as Sub:
`contest-rehearsal-s56-misuzu-8187-6372-2` is a second play of the
`contest-rehearsal-s56-misuzu-8187-6372` loadout (same parameters, panel %,
体力 and P-item), ending at 54,267. It plays up to three cards a turn
(スターライト twice in 全力 on turn 5), スターライト on turns 5, 7, 8 and 12,
総合芸術 on turn 10 under 強気, and アッチェレランド on turns 2 and 11. Score is
checked.

Stage 1 again, 2026-11-28, same unit:
`contest-rehearsal-s56-saki-7932-2` is a second play of the
`contest-rehearsal-s56-saki-7932` loadout (same parameters, panel %, 体力 and
P-items), ending at 2,505. The turn order differs from the first play
(visual, visual, vocal, vocal, visual, visual, dance, visual, vocal, dance,
vocal, visual) with the same counts, first turn and last three turns. 共に戦うタオル
fires on turn 1's 情熱ターン, so 試行錯誤 follows it; one card a turn after that,
with 振る舞いの基本 on turns 6, 8 and 10 and 挑戦 on turn 12. Score and 集中 are
checked, as above.

Stage 1 again, 2026-11-28, same unit, two more plays:
`contest-rehearsal-s56-saki-7932-3` is a third play of the
`contest-rehearsal-s56-saki-7932` loadout (same parameters, panel %, 体力 and
P-items), ending at 2,864, with the turn order visual, visual, visual, visual,
vocal, vocal, vocal, dance, visual, dance, vocal, visual. Turn 1 plays
バランス感覚 alone, so 共に戦うタオル fires on turn 2's 情熱ターン and 眼力 follows
it; one card a turn after that, with 振る舞いの基本 on turns 6 and 7,
絶対に負けない on turn 10 and 情熱ターン on turns 2, 8 and 12. Score and 集中 are
checked, as above.

`contest-rehearsal-s56-saki-7932-4` is a fourth play of the same loadout,
ending at 3,339, with the turn order visual, vocal, visual, vocal, dance,
visual, visual, vocal, visual, dance, vocal, visual. Turn 1 plays 表情の基本
alone, so 共に戦うタオル fires on turn 2's アピールの基本 and 眼力 follows it; one
card a turn after that, with 情熱ターン on turns 3, 6 and 9, 絶対に負けない on
turn 11 and トークタイム on turn 12. Score and 集中 are checked, as above.

Stage 1 unit 2 again, 2026-11-28:
`contest-rehearsal-s56-temari-5319-5613-2` is a second play of the
`contest-rehearsal-s56-temari-5319-5613` loadout (same parameters, panel %,
体力 and P-item), ending at 2,372. Turn order: visual, vocal, visual, vocal,
vocal, visual, dance, visual, visual, dance, vocal, visual. 私の「初」の楽譜
fires on turns 1 and 4. On turn 4 練習再開！+ (好調 +3) sends ローン・ウルフ+ and
バランス感覚 to the discard, draws 表情の基本 and 準備運動, and allows one more
card, so 準備運動 follows it. One card a turn otherwise; 眼力 is played on
turns 2 and 6 (two copies in the deck) and 準備運動 again on turn 7. Score and
集中 are checked, as above, plus 好調 3 after 練習再開！+.

Stage 2 unit 1 again, 2026-11-28:
`contest-rehearsal-s56-saki-7935-6552-2` is a second play of the
`contest-rehearsal-s56-saki-7935-6552` loadout (same parameters, panel %,
体力 and P-item), ending at 4,516. Turn order: vocal, vocal, visual, vocal,
visual, dance, vocal, vocal, visual, dance, visual, vocal. One card a turn:
あふれる思い出 on turn 1, 今日もおはよう on turns 2, 7 and 9, リスタート on turns
5 and 8, ラブリーウインク on turns 6 and 11, and 気分転換 on turn 12. Score is
checked, after each turn's 好印象 tick.

Stage 1 unit 2 again, 2026-11-28, two more plays:
`contest-rehearsal-s56-temari-5319-5613-3` and `-4` are a third and fourth
play of the `contest-rehearsal-s56-temari-5319-5613` loadout (same
parameters, panel %, 体力 and P-item), ending at 3,119 and 3,175. Turn orders:
visual, visual, vocal, vocal, visual, visual, dance, vocal, visual, dance,
vocal, visual (third) and visual, visual, dance, vocal, visual, visual, vocal,
vocal, visual, dance, vocal, visual (fourth). 私の「初」の楽譜 fires on turns 1
and 3 in the third play and on turns 1 and 2 in the fourth, so the 集中
checked on turn 2 (third) and turn 1 (fourth) already carries the next
turn's +3. 練習再開！+ (好調 +3) is played on turn 3 in
the third play (表情の基本 and バランス感覚 to the discard, トークタイム and 挑戦
drawn, then 挑戦) and on turn 5 in the fourth (眼力 and アピールの基本 to the
discard, 振る舞いの基本 and 試行錯誤 drawn, then 振る舞いの基本). One card a turn
otherwise; 挑戦 is in both decks and トークタイム in the fourth's. Score and
集中 are checked, as above, plus 好調 3 after 練習再開！+.

Stage 2 unit 1 again, 2026-11-28, two more plays:
`contest-rehearsal-s56-saki-7935-6552-3` and `-4` are a third and fourth play
of the `contest-rehearsal-s56-saki-7935-6552` loadout (same parameters, panel
%, 体力 and P-item), ending at 5,399 and 5,412. Turn orders: vocal, dance,
vocal, visual, visual, vocal, visual, vocal, vocal, dance, visual, vocal
(third) and vocal, vocal, vocal, dance, visual, visual, vocal, visual, vocal,
dance, visual, vocal (fourth). One card a turn. The third play opens with
意識の基本 and 目線の基本, plays リスタート on turns 3, 6 and 11, 今日もおはよう
on turns 4 and 5, and ends with 初めての未来+; 叶えたい夢 is not played. The
fourth plays 今日もおはよう on turns 1, 3, 8 and 10, リスタート on turns 2, 4
and 9, 叶えたい夢 on turn 5, 初めての未来+ on turn 7 and 可愛い仕草 on turn 12.
Score is checked, after each turn's 好印象 tick.

## Contest S57 rehearsals

Free contest rehearsals, one play each.

Stage 1 (`stageId` 218): 初星オブジェ（銀）. After a mental card, if 好調 is
at 8 turns or more, 集中+6, then スコア+10 five turns later and +10 six turns
later, three times a stage. The g1881 plays never reach 好調 8, so it doesn't
fire there; the g1915 plays below show it firing and landing. `contest-rehearsal-s57-g1881-s1u1` is Fighting My Way 花海咲季 (体力 47;
panel 902/577/1187%) with 共に戦うタオル, ending at 2,332. It checks the whole
play (turns 1–12, 13 actions) from the 詳細ログ: 好調 from 前途洋々 and
大声援, 集中 from 表情の基本, 眼力 and 情熱ターン, and the scores of ファンサ,
トークタイム, 絶対に負けない and 試行錯誤. `contest-rehearsal-s57-g1881-s1u2`
is 日々、発見的ステップ！ 倉本千奈 (体力 23; panel 630/252/321%) with
ときめきのいっぱい, ending at 797. It checks the whole play (turns 1–12, 14
actions): 夏夜に咲く思い出+ on turn 1, 絶好調 from お茶会へようこそ♪, コスト
軽減 from ファーストステップ, and ときめきのいっぱい at turn 12's start (342 →
603, 体力 15 → 13), which turn 11's action checks because `expected` is read
after the turn ends. お茶会へようこそ♪ draws a card; neither fixture lists
hands, since no card played depends on the rest of the hand. Decrementing buffs
(好調) are checked mid-turn or from the next turn's log, since a buff gained
this turn doesn't tick down at its end.

The four g1915 plays (two rehearsals, r1 and r2) give each turn's drawn `hand`
from the 手札情報 frames U-h02..U-h12. `contest-rehearsal-s57-g1915-s1u1` is
Tame-Lie-One-Step 紫雲清夏 (体力 36; panel 330/555/486%), ending at 1,604. 銀
fires twice on turn 8, after 楽観的 (集中 5 → 11) and after 表情の基本 (集中
11 → 19); its スコア+10s would land after turn 12, so none shows.
`contest-rehearsal-s57-g1915-r2-s1u1` is the same idol, ending at 3,562: 銀
fires on turns 5, 6 and 7 and its five landings show in the log as
初星オブジェ（銀） lines, one on turn 10 (+295 at 555%) and two each on turns 11
(+175 at 330%) and 12 (+258 at 486%). Each is (10 + 集中 25) × 1.5 for 好調 =
52.5, rounded up to 53, then × the turn's %, rounded up, so the +10 takes 集中
and 好調 like any card's score. `contest-rehearsal-s57-g1915-s1u2` (ending at
1,107) and `contest-rehearsal-s57-g1915-r2-s1u2` (ending at 1,077) are
日々、発見的ステップ！ 倉本千奈 (体力 23; panel 630/252/321%) with
ときめきのいっぱい; 銀 fires on turn 10 in both, and 夏夜に咲く思い出+ fires on
turns 6 and 11. A card in hand on two straight turns is listed twice in
`skillCardIds`, since the harness can't redraw the card being played.

Stage 2 (`stageId` 219): 初星ライト（紫）. The first time an active card
follows another active card, the next active card that isn't L is used twice
(スキルカード追加発動), the やる気 multiplier becomes 2.5 and 元気 rises by 2. This
happens once a stage. `contest-rehearsal-s57-s2u1` is 初声 花海咲季
(535/760/1645, 体力 38; panel 826/559/1667%) with 初声の証・咲季,
迷子のお呼び出し and 星のリトルプリンス, ending at 5,022. Turn 5 plays the
active card 気分転換, so turn 6's ラブリーウインク is used twice (元気 13 → 28).
迷子のお呼び出し adds 本番前夜+ on turn 1, so `skillCardIds` leave it out, as in
`contest-rehearsal-s56-kotone-m15`; turn 10 plays that copy. The deck is the 19
cards that the 手札情報 frames U-h02..U-h12 show drawn, two 幸せな時間 among
them. Each turn from 2 to 12 gives its drawn `hand` (named in `handCapture`).
Turn 2's hand has 意識の基本 and 表現の基本 in base form, because
ダメダメクッキング+ on turn 1 upgrades the drawn hand at turn 2's start. So the
replay only finds 意識の基本+ to play on turn 2, and 表現の基本+ in turn 8's
hand, if that upgrade happened.

`contest-rehearsal-s57-g1894-s2u1` is a second play of that unit, with the
same deck and P-items, ending at 4,862. Turn 1 plays 本番前夜+; turn 8's
ダメダメクッキング+ upgrades turn 9's drawn hand, so turn 9 plays 幸せな時間+.
Turns 2 to 12 give each drawn `hand` (U-h02..U-h12), and the draws fit the 19
cards: the first pass ends at turn 7's ふれあい+. Besides score it checks 好印象,
やる気 and 元気 where the log shows them. `expected` is read after the turn ends,
so 元気 includes the next turn's start, e.g. 星のリトルプリンス's +2 on a
ビジュアル turn.

`contest-rehearsal-s57-g1894-s2u2` is 初陣 秦谷美鈴 5334 with 5364
(1155/254/303, 体力 32; panel 1451/238/388%) with 初陣の証・美鈴, ending at 364.
初星ライト（紫） fires on turn 4's もう少しだけ+ (元気 0 → 30, score 35 → 94), after
初陣の証・美鈴's 発動予約 (やる気 3 → 11) at that turn's start. The loadout frame
doesn't show the whole deck, so, as in `contest-rehearsal-s56-misuzu-5334-5364`,
`skillCardIds` are the cards played, with two 表現の基本 (used on turns 10 and
11), and no `hand`. It checks score each turn and やる気 where the log shows it.

Stage 3 (`stageId` 220): 初星フラッグ（青）, as S56's 195. When a card that
sets 強気 is used, it adds 全力値 5 and grows the card (+25 score, +1 hit),
twice a stage. `contest-rehearsal-s57-s3u1` is ゆっくり、一歩ずつ 秦谷美鈴
(1685/638/836, 体力 32; panel 2147/485/981%) with そよ風に揺れる髪飾り and
星のリトルプリンス. Its full play ended at 27,801, but the fixture checks only
turns 1–2:
- turn 1's 休み休み、前へ (into のんびり)
- turn 2's はげしく, which scores 1,074 with 全力値 0 → 5 from the flag
- スパート (全力値 6, のんびり, 体力 22).
It stops there because turn 3's ティーパーティ+ draws a card and upgrades the
hand, and no frame shows turn 3's full drawn hand. The log names the drawn
カウントダウン and the upgraded アッチェレランド and カウントダウン, but not the
third card.

`contest-rehearsal-s57-g1886-s3u1` is a second play of the same unit, ending
at 31,081. This time ティーパーティ+ is played on turn 2. It draws カウントダウン,
which `hand` lists as a fourth card, and turn 2 then plays カウントダウン+. The
flag fires on turn 3's はげしく (491, 全力値 0 → 5) and turn 5's せーのっ！
(全力値 6 → 11). The 19-card deck is proven by two reshuffles: turn 7 draws
again from a fresh pass, and so does turn 11's third card. Turn 8's frame
(U-h08) shows two アピールの基本+ in hand, upgraded by turn 2's ティーパーティ+,
so turn 2 names them in `inHand` and turn 8's `hand` gives the + form. The
fixture checks the whole play (turns 1–12, 19 actions) to 31,081.

`contest-rehearsal-s57-g1886-s3u2` is 学園生活 雨夜燕 (435/661/249, 体力 31;
panel 613/448/329%) with はばたくブローチ and ひとりだちシューズ, ending at
1,996. It checks the whole play (turns 1–12, 16 actions, two of them
スキルカード未使用). The flag fires on turn 3's はげしく (全力値 3 → 8) and turn
8's プライドの塊 (全力値 2 → 7), each time growing both cards, so turn 8's
プライドの塊 hits three times (389 → 1,787). Leaving 温存 gives 熱意 5 on turn 3;
はばたくブローチ then adds 熱意追加, so turn 8's 熱意 is 8. 全力 starts on turns 5
(全力値 10 → 0) and 12 (11 → 1). ひとりだちシューズ restores 体力 5 → 10 at turn
10's start, which turn 9's skip checks.
