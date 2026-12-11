'use client';

import { useMemo, useState } from 'react';
import { RotateCcw, Trophy, Zap } from 'lucide-react';
import { GameSfx } from './gameSound';

export interface BoardPlayer {
  id: string;
  name: string;
  pos: number;
  tokenIdx: number;
}

export const PLAYER_TOKENS = [
  { gradient: 'from-[#3B665A] to-[#27473E]', emoji: '🌿' },
  { gradient: 'from-[#C47A86] to-[#98535E]', emoji: '🌸' },
  { gradient: 'from-amber-400 to-amber-600', emoji: '☀️' },
  { gradient: 'from-sky-500 to-blue-700', emoji: '🌊' },
];

const BOARD_SIZE = 25;

const LADDERS: Record<number, { to: number; title: string; reason: string }> = {
  3: {
    to: 11,
    title: 'Tangga Berbagi',
    reason: 'Berbagi mainan dan makanan dengan saudara!',
  },
  7: {
    to: 16,
    title: 'Tangga Mandiri',
    reason: 'Merapikan tempat tidur dan mainan sendiri!',
  },
  13: {
    to: 22,
    title: 'Tangga Sopan Santun',
    reason: 'Mengucap tolong, maaf, dan terima kasih!',
  },
};

const SLIDES: Record<number, { to: number; title: string; reason: string }> = {
  14: {
    to: 5,
    title: 'Perosotan Lupa Rapih',
    reason: 'Sepatu masih berantakan di depan pintu.',
  },
  19: {
    to: 9,
    title: 'Perosotan Layar',
    reason: 'Terlalu lama menatap layar tanpa istirahat.',
  },
  23: {
    to: 15,
    title: 'Perosotan Cuci Tangan',
    reason: 'Lupa mencuci tangan sebelum makan.',
  },
};

const FAMILY_PROMPTS: Record<number, string> = {
  2: 'Sebutkan 1 hal yang paling kamu syukuri hari ini!',
  5: 'Beri pelukan hangat ke orang di sebelahmu sekarang!',
  8: 'Sebutkan 1 kebaikan Ayah atau Ibu yang kamu ingat!',
  11: 'Tirukan suara hewan favoritmu bersama-sama!',
  15: 'Ucapkan doa terbaik untuk seluruh anggota keluarga.',
  18: 'Ceritakan kejadian paling lucu pekan ini!',
  21: 'Tos beramai-ramai sambil tersenyum lebar!',
};

function getTileCenterPercent(tileNum: number): { x: number; y: number } {
  const zeroIdx = tileNum - 1;
  const rowFromBottom = Math.floor(zeroIdx / 5);
  const colInRow = zeroIdx % 5;
  const colFromLeft = rowFromBottom % 2 === 0 ? colInRow : 4 - colInRow;
  const rowFromTop = 4 - rowFromBottom;

  return {
    x: (colFromLeft + 0.5) * 20,
    y: (rowFromTop + 0.5) * 20,
  };
}

function Dice3D({ value, rolling }: { value: number; rolling: boolean }) {
  const faceRotations: Record<number, string> = {
    1: 'rotateX(0deg) rotateY(0deg)',
    2: 'rotateX(0deg) rotateY(-90deg)',
    3: 'rotateX(-90deg) rotateY(0deg)',
    4: 'rotateX(90deg) rotateY(0deg)',
    5: 'rotateX(0deg) rotateY(90deg)',
    6: 'rotateX(180deg) rotateY(0deg)',
  };

  const renderPips = (num: number) => {
    const activeCells: Record<number, number[]> = {
      1: [4],
      2: [0, 8],
      3: [0, 4, 8],
      4: [0, 2, 6, 8],
      5: [0, 2, 4, 6, 8],
      6: [0, 2, 3, 5, 6, 8],
    };
    const cells = activeCells[num] || [4];
    return (
      <div className="grid grid-cols-3 grid-rows-3 gap-1 w-9 h-9 p-1">
        {Array.from({ length: 9 }, (_, i) => (
          <span
            key={i}
            className={`rounded-full ${
              cells.includes(i)
                ? num === 1 || num === 6
                  ? 'bg-[#B56E79]'
                  : 'bg-[#2F5249]'
                : 'bg-transparent'
            }`}
          />
        ))}
      </div>
    );
  };

  return (
    <div style={{ perspective: '420px' }} className="w-14 h-14 select-none">
      <div
        style={{
          transformStyle: 'preserve-3d',
          transform: rolling
            ? 'rotateX(520deg) rotateY(610deg)'
            : faceRotations[value] || faceRotations[1],
          transition: rolling
            ? 'transform 0.55s cubic-bezier(0.22, 1, 0.36, 1)'
            : 'transform 0.45s cubic-bezier(0.34, 1.56, 0.64, 1)',
        }}
        className="relative w-full h-full"
      >
        {[
          { num: 1, tr: 'translateZ(28px)' },
          { num: 6, tr: 'rotateY(180deg) translateZ(28px)' },
          { num: 2, tr: 'rotateY(90deg) translateZ(28px)' },
          { num: 5, tr: 'rotateY(-90deg) translateZ(28px)' },
          { num: 3, tr: 'rotateX(90deg) translateZ(28px)' },
          { num: 4, tr: 'rotateX(-90deg) translateZ(28px)' },
        ].map((face) => (
          <div
            key={face.num}
            style={{
              transform: face.tr,
              backfaceVisibility: 'hidden',
            }}
            className="absolute inset-0 rounded-2xl bg-gradient-to-br from-white to-[#F2EFE9] border-2 border-stone-200 shadow-md flex items-center justify-center"
          >
            {renderPips(face.num)}
          </div>
        ))}
      </div>
    </div>
  );
}

interface FamilySnakesGameProps {
  initialPlayers: BoardPlayer[];
  paused: boolean;
  sfx: GameSfx;
}

export function FamilySnakesGame({
  initialPlayers,
  paused,
  sfx,
}: FamilySnakesGameProps) {
  const [players, setPlayers] = useState<BoardPlayer[]>(() =>
    initialPlayers.map((p) => ({ ...p, pos: 1 }))
  );
  const [turnIndex, setTurnIndex] = useState<number>(0);
  const [diceValue, setDiceValue] = useState<number>(1);
  const [isRolling, setIsRolling] = useState<boolean>(false);
  const [winner, setWinner] = useState<string | null>(null);
  const [promptCard, setPromptCard] = useState<{
    type: 'ladder' | 'slide' | 'prompt' | 'normal';
    title: string;
    body: string;
  }>({
    type: 'normal',
    title: 'Giliran Pertama!',
    body: 'Lempar dadu dan ikuti petunjuk seru di setiap petak.',
  });

  const resetGame = () => {
    setPlayers((prev) => prev.map((p) => ({ ...p, pos: 1 })));
    setTurnIndex(0);
    setDiceValue(1);
    setWinner(null);
    setPromptCard({
      type: 'normal',
      title: 'Putaran Baru Dimulai!',
      body: 'Lempar dadu untuk melangkah.',
    });
  };

  const handleRollDice = () => {
    if (isRolling || winner || paused || players.length === 0) return;
    setIsRolling(true);

    let ticks = 0;
    const anim = setInterval(() => {
      sfx.dice();
      setDiceValue(Math.floor(Math.random() * 6) + 1);
      ticks += 1;

      if (ticks >= 7) {
        clearInterval(anim);
        const finalRoll = Math.floor(Math.random() * 6) + 1;
        setDiceValue(finalRoll);
        setIsRolling(false);

        setPlayers((prev) => {
          const currentPlayer = prev[turnIndex];
          let landedPos = currentPlayer.pos + finalRoll;
          if (landedPos > BOARD_SIZE) {
            landedPos = BOARD_SIZE - (landedPos - BOARD_SIZE);
          }

          let finalPos = landedPos;

          if (LADDERS[landedPos]) {
            const ladder = LADDERS[landedPos];
            finalPos = ladder.to;
            sfx.ladder();
            setPromptCard({
              type: 'ladder',
              title: `${currentPlayer.name} Naik ${ladder.title}! (Petak ${landedPos} → ${ladder.to})`,
              body: ladder.reason,
            });
          } else if (SLIDES[landedPos]) {
            const slide = SLIDES[landedPos];
            finalPos = slide.to;
            sfx.slide();
            setPromptCard({
              type: 'slide',
              title: `${currentPlayer.name} Kena ${slide.title} (Petak ${landedPos} → ${slide.to})`,
              body: slide.reason,
            });
          } else if (FAMILY_PROMPTS[landedPos]) {
            sfx.step();
            setPromptCard({
              type: 'prompt',
              title: `Kartu Cerita untuk ${currentPlayer.name} (Petak ${landedPos})`,
              body: FAMILY_PROMPTS[landedPos],
            });
          } else {
            sfx.step();
            setPromptCard({
              type: 'normal',
              title: `${currentPlayer.name} Maju ${finalRoll} Langkah`,
              body: `Berada di petak ${finalPos}. Lanjutkan ke pemain berikutnya!`,
            });
          }

          const updated = prev.map((p, idx) =>
            idx === turnIndex ? { ...p, pos: finalPos } : p
          );

          if (finalPos === BOARD_SIZE) {
            setWinner(currentPlayer.name);
            sfx.win();
          } else {
            setTurnIndex((turnIndex + 1) % prev.length);
          }

          return updated;
        });
      }
    }, 75);
  };

  const boardTiles = useMemo(() => {
    const rows: number[][] = [];
    for (let r = 4; r >= 0; r--) {
      const rowNums: number[] = [];
      for (let c = 0; c < 5; c++) {
        const num = r * 5 + (r % 2 === 0 ? c + 1 : 5 - c);
        rowNums.push(num);
      }
      rows.push(rowNums);
    }
    return rows.flat();
  }, []);

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7 items-start">
      {/* Kolom Kiri: Papan 5x5 + SVG Overlay */}
      <div className="lg:col-span-7 rounded-[30px] bg-white p-3.5 sm:p-5 border border-stone-200/80 shadow-sm">
        <div className="relative aspect-square w-full max-w-[540px] mx-auto rounded-3xl bg-[#F4F1EA] p-2 sm:p-3 border border-stone-200/90">
          <svg
            viewBox="0 0 100 100"
            className="pointer-events-none absolute inset-2 sm:inset-3 w-[calc(100%-1rem)] sm:w-[calc(100%-1.5rem)] h-[calc(100%-1rem)] sm:h-[calc(100%-1.5rem)] z-10 opacity-75"
          >
            {Object.entries(LADDERS).map(([fromStr, info]) => {
              const start = getTileCenterPercent(Number(fromStr));
              const end = getTileCenterPercent(info.to);
              return (
                <g key={`ladder-${fromStr}`}>
                  <line
                    x1={start.x}
                    y1={start.y}
                    x2={end.x}
                    y2={end.y}
                    stroke="#2F5249"
                    strokeWidth="1.6"
                    strokeDasharray="2.2 1.8"
                    strokeLinecap="round"
                  />
                  <circle cx={end.x} cy={end.y} r="1.8" fill="#2F5249" />
                </g>
              );
            })}

            {Object.entries(SLIDES).map(([fromStr, info]) => {
              const start = getTileCenterPercent(Number(fromStr));
              const end = getTileCenterPercent(info.to);
              const midX = (start.x + end.x) / 2 + 6;
              const midY = (start.y + end.y) / 2;
              return (
                <g key={`slide-${fromStr}`}>
                  <path
                    d={`M ${start.x} ${start.y} Q ${midX} ${midY} ${end.x} ${end.y}`}
                    fill="none"
                    stroke="#C96A78"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                  <circle cx={end.x} cy={end.y} r="1.6" fill="#C96A78" />
                </g>
              );
            })}
          </svg>

          <div className="grid grid-cols-5 grid-rows-5 gap-1.5 sm:gap-2 w-full h-full">
            {boardTiles.map((tileNum) => {
              const isLadder = Boolean(LADDERS[tileNum]);
              const isSlide = Boolean(SLIDES[tileNum]);
              const isPrompt = Boolean(FAMILY_PROMPTS[tileNum]);
              const isFinish = tileNum === BOARD_SIZE;
              const isStart = tileNum === 1;
              const playersHere = players.filter((p) => p.pos === tileNum);

              return (
                <div
                  key={tileNum}
                  className={`relative rounded-2xl p-1 sm:p-2 flex flex-col justify-between border transition-colors ${
                    isFinish
                      ? 'bg-gradient-to-br from-amber-100 to-amber-200/80 border-amber-300'
                      : isStart
                      ? 'bg-[#EBF3EF] border-[#9EC2B5]'
                      : isLadder
                      ? 'bg-[#EBF3EF]/90 border-[#B6D0C7]'
                      : isSlide
                      ? 'bg-rose-50/90 border-rose-200'
                      : isPrompt
                      ? 'bg-[#F7ECEE]/90 border-[#EBD8DC]'
                      : 'bg-white border-stone-200/75'
                  }`}
                >
                  <div className="flex items-center justify-between z-20">
                    <span className="text-[10px] sm:text-xs font-bold text-stone-600">
                      {isStart ? 'START' : tileNum}
                    </span>
                    {isLadder && (
                      <span className="rounded-md bg-[#2F5249] px-1 text-[8px] sm:text-[9px] font-bold text-white">
                        ↑{LADDERS[tileNum].to}
                      </span>
                    )}
                    {isSlide && (
                      <span className="rounded-md bg-rose-500 px-1 text-[8px] sm:text-[9px] font-bold text-white">
                        ↓{SLIDES[tileNum].to}
                      </span>
                    )}
                    {isPrompt && !isLadder && !isSlide && (
                      <span className="text-[10px]">💬</span>
                    )}
                    {isFinish && (
                      <Trophy className="h-3.5 w-3.5 text-amber-600" />
                    )}
                  </div>

                  {playersHere.length > 0 && (
                    <div className="z-20 flex flex-wrap gap-1 justify-center items-center my-auto">
                      {playersHere.map((pl) => {
                        const token =
                          PLAYER_TOKENS[pl.tokenIdx % PLAYER_TOKENS.length];
                        return (
                          <span
                            key={pl.id}
                            title={pl.name}
                            className={`h-5 w-5 sm:h-7 sm:w-7 rounded-full bg-gradient-to-br ${token.gradient} text-[10px] sm:text-xs font-bold text-white flex items-center justify-center ring-2 ring-white shadow-md transition-transform duration-300`}
                          >
                            {pl.name.charAt(0).toUpperCase()}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-3 text-[11px] text-stone-500">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#2F5249]" />
            Tangga Kebaikan
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-xs bg-rose-500" />
            Perosotan Pengingat
          </span>
          <span className="inline-flex items-center gap-1">
            <span>💬</span> Kartu Obrolan
          </span>
        </div>
      </div>

      {/* Kolom Kanan: Kokpit Dadu 3D & Giliran */}
      <div className="lg:col-span-5 space-y-4">
        <div className="rounded-[28px] bg-white p-5 border border-stone-200/80 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                {winner ? 'Permainan Selesai' : 'Giliran Sekarang'}
              </p>
              <h3 className="text-lg sm:text-xl font-bold text-stone-800 truncate mt-0.5">
                {winner
                  ? `🏆 ${winner} Menang!`
                  : players[turnIndex]?.name}
              </h3>
            </div>

            <Dice3D value={diceValue} rolling={isRolling} />
          </div>

          <div
            className={`rounded-2xl p-4 border transition-colors ${
              promptCard.type === 'ladder'
                ? 'bg-[#EBF3EF] border-[#B6D0C7] text-[#26463E]'
                : promptCard.type === 'slide'
                ? 'bg-rose-50 border-rose-200 text-rose-900'
                : promptCard.type === 'prompt'
                ? 'bg-[#F7ECEE] border-[#EBD8DC] text-[#5E4448]'
                : 'bg-[#FAF8F6] border-stone-200/80 text-stone-700'
            }`}
          >
            <p className="text-xs font-bold">{promptCard.title}</p>
            <p className="mt-1 text-xs sm:text-sm leading-relaxed">
              {promptCard.body}
            </p>
          </div>

          {!winner ? (
            <button
              type="button"
              disabled={isRolling}
              onClick={handleRollDice}
              className="w-full flex items-center justify-center gap-2.5 rounded-2xl bg-[#3B665A] hover:bg-[#2F5249] active:scale-[0.98] disabled:opacity-60 py-4 px-5 text-sm sm:text-base font-bold text-white shadow-md transition-all cursor-pointer"
            >
              <Zap className="h-5 w-5 text-amber-300" />
              <span>{isRolling ? 'Mengocok Dadu...' : 'Lempar Dadu'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={resetGame}
              className="w-full flex items-center justify-center gap-2 rounded-2xl bg-[#B56E79] hover:bg-[#9E5964] py-3.5 px-5 text-sm font-bold text-white shadow-sm cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Main Putaran Baru</span>
            </button>
          )}
        </div>

        <div className="rounded-[26px] bg-white p-4 sm:p-5 border border-stone-200/80 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-stone-700">
              Posisi Pemain
            </span>
            <button
              type="button"
              onClick={resetGame}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-500 hover:text-[#3B665A] cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Ulang</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-1 gap-2">
            {players.map((p, idx) => {
              const isTurn = !winner && idx === turnIndex;
              const token = PLAYER_TOKENS[p.tokenIdx % PLAYER_TOKENS.length];
              return (
                <div
                  key={p.id}
                  className={`flex items-center justify-between rounded-2xl px-3 py-2.5 border transition-all ${
                    isTurn
                      ? 'bg-[#F3F7F5] border-[#3B665A] shadow-2xs'
                      : 'bg-[#FAF8F6] border-stone-200/70'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`h-6 w-6 rounded-full bg-gradient-to-br ${token.gradient} text-white text-xs font-bold flex items-center justify-center shrink-0`}
                    >
                      {p.name.charAt(0).toUpperCase()}
                    </span>
                    <span className="text-xs font-semibold text-stone-800 truncate">
                      {p.name}
                    </span>
                  </div>

                  <span className="text-[11px] font-bold text-stone-600 tabular-nums shrink-0">
                    {p.pos}/25
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}