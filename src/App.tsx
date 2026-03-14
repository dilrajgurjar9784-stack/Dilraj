import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Play, Trophy, Settings, Info, RefreshCcw, Home, Zap, Shield, Share2, ChevronLeft } from 'lucide-react';
import GameCanvas from './components/GameCanvas';
import { GameMode, Difficulty } from './types';

export default function App() {
  const [gameState, setGameState] = useState<'MENU' | 'PLAYING' | 'GAMEOVER'>('MENU');
  const [mode, setMode] = useState<GameMode>(GameMode.CLASSIC);
  const [difficulty, setDifficulty] = useState<Difficulty>(Difficulty.MEDIUM);
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(() => {
    const saved = localStorage.getItem('bubble-high-score');
    return saved ? parseInt(saved) : 0;
  });

  const handleGameOver = (finalScore: number) => {
    setScore(finalScore);
    if (finalScore > highScore) {
      setHighScore(finalScore);
      localStorage.setItem('bubble-high-score', finalScore.toString());
    }
    setGameState('GAMEOVER');
  };

  const shareScore = async () => {
    const text = `I just scored ${score} points in Bubble Blast! Can you beat me?`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Bubble Blast High Score',
          text: text,
          url: window.location.href,
        });
      } catch (err) {
        console.log('Error sharing:', err);
      }
    } else {
      navigator.clipboard.writeText(text);
      alert('Score copied to clipboard!');
    }
  };

  const startGame = (selectedMode: GameMode) => {
    setMode(selectedMode);
    setScore(0);
    setGameState('PLAYING');
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col items-center justify-center p-4 font-sans selection:bg-emerald-500/30">
      <AnimatePresence mode="wait">
        {gameState === 'MENU' && (
          <motion.div
            key="menu"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="w-full max-w-md space-y-8 text-center"
          >
            <div className="space-y-4 relative">
              <motion.div 
                initial={{ opacity: 0, x: -50 }}
                animate={{ opacity: 1, x: 0 }}
                className="transform -skew-x-12"
              >
                <h1 className="text-8xl font-black tracking-tighter leading-none uppercase text-white">
                  Bubble
                </h1>
                <h1 className="text-8xl font-black tracking-tighter leading-none uppercase text-emerald-500 -mt-2">
                  Blast
                </h1>
              </motion.div>
              
              <div className="overflow-hidden bg-emerald-500 text-black py-1 transform skew-x-12">
                <div className="flex whitespace-nowrap animate-marquee font-black uppercase text-xs tracking-widest">
                  {[...Array(10)].map((_, i) => (
                    <span key={i} className="mx-4">Classic & Pro Edition • High Stakes Matching • </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4">
              <div className="flex justify-center gap-2 mb-2">
                {Object.values(Difficulty).map((d) => (
                  <button
                    key={d}
                    onClick={() => setDifficulty(d)}
                    className={`px-4 py-1.5 rounded-full text-[10px] font-black tracking-widest uppercase transition-all ${
                      difficulty === d 
                        ? 'bg-white text-black' 
                        : 'bg-zinc-900 text-zinc-500 border border-zinc-800 hover:border-zinc-600'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>

              <button
                onClick={() => startGame(GameMode.CLASSIC)}
                className="group relative overflow-hidden bg-zinc-900/80 border-2 border-zinc-800 p-6 rounded-2xl hover:border-emerald-500 hover:bg-zinc-900 transition-all duration-300 shadow-lg hover:shadow-emerald-500/20"
              >
                <div className="flex items-center justify-between">
                  <div className="text-left">
                    <h2 className="text-xl font-bold flex items-center gap-2">
                      <Shield className="w-5 h-5 text-emerald-500" />
                      Classic Mode
                    </h2>
                    <p className="text-zinc-500 text-sm">Pure matching strategy</p>
                  </div>
                  <Play className="w-8 h-8 text-emerald-500 group-hover:scale-110 transition-transform" />
                </div>
              </button>

              <button
                onClick={() => startGame(GameMode.PRO)}
                className="group relative overflow-hidden bg-zinc-900/80 border-2 border-zinc-800 p-6 rounded-2xl hover:border-violet-500 hover:bg-zinc-900 transition-all duration-300 shadow-lg hover:shadow-violet-500/20"
              >
                <div className="flex items-center justify-between">
                  <div className="text-left">
                    <h2 className="text-xl font-bold flex items-center gap-2">
                      <Zap className="w-5 h-5 text-violet-500" />
                      Pro Mode
                    </h2>
                    <p className="text-zinc-500 text-sm">Power-ups & faster pace</p>
                  </div>
                  <Play className="w-8 h-8 text-violet-500 group-hover:scale-110 transition-transform" />
                </div>
              </button>
            </div>

            <div className="pt-12 flex flex-col items-center gap-6">
              <div className="relative group">
                <div className="absolute -inset-4 bg-emerald-500/20 blur-xl rounded-full opacity-0 group-hover:opacity-100 transition-opacity" />
                <div className="relative flex flex-col items-center">
                  <Trophy className="w-8 h-8 mb-2 text-emerald-500" />
                  <span className="text-[10px] uppercase font-black tracking-[0.2em] text-zinc-500">All-Time Best</span>
                  <span className="text-4xl font-black text-white">{highScore}</span>
                </div>
              </div>

              <div className="text-[10px] uppercase font-black tracking-[0.3em] text-zinc-600">
                Design & Dev by <span className="text-zinc-400">Dilraj Gurjar</span>
              </div>
            </div>
          </motion.div>
        )}

        {gameState === 'PLAYING' && (
          <motion.div
            key="playing"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="w-full max-w-4xl flex flex-col items-center"
          >
            <GameCanvas 
              mode={mode} 
              difficulty={difficulty}
              onGameOver={handleGameOver}
              onScoreUpdate={setScore}
            />
            <button
              onClick={() => setGameState('MENU')}
              className="mt-8 flex items-center gap-2 text-zinc-500 hover:text-white transition-colors"
            >
              <Home className="w-4 h-4" />
              <span>Back to Menu</span>
            </button>
          </motion.div>
        )}

        {gameState === 'GAMEOVER' && (
          <motion.div
            key="gameover"
            initial={{ opacity: 0, scale: 0.8, rotate: -5 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            exit={{ opacity: 0, scale: 1.1 }}
            className="w-full max-w-md text-center space-y-8 bg-zinc-900/50 p-8 rounded-3xl border border-white/10 backdrop-blur-xl shadow-2xl"
          >
            <div className="space-y-2">
              <motion.h2 
                initial={{ y: -20 }}
                animate={{ y: 0 }}
                className="text-7xl font-black text-white italic uppercase tracking-tighter"
              >
                Game <span className="text-red-500">Over</span>
              </motion.h2>
              <div className="h-1 w-24 bg-red-500 mx-auto rounded-full" />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="bg-white/5 p-4 rounded-2xl border border-white/5">
                <p className="text-zinc-500 uppercase tracking-widest text-[10px] font-black mb-1">Score</p>
                <p className="text-4xl font-bold text-white">{score}</p>
              </div>
              <div className="bg-white/5 p-4 rounded-2xl border border-white/5">
                <p className="text-zinc-500 uppercase tracking-widest text-[10px] font-black mb-1">Best</p>
                <p className="text-4xl font-bold text-emerald-500">{highScore}</p>
              </div>
            </div>
            
            {score >= highScore && score > 0 && (
              <motion.div 
                animate={{ scale: [1, 1.1, 1] }}
                transition={{ repeat: Infinity, duration: 2 }}
                className="bg-emerald-500 text-black py-2 rounded-xl font-black uppercase tracking-widest text-xs"
              >
                New Personal Record!
              </motion.div>
            )}

            <div className="flex flex-col gap-3">
              <button
                onClick={() => startGame(mode)}
                className="group bg-white text-black py-4 rounded-2xl font-black uppercase tracking-widest text-sm flex items-center justify-center gap-3 hover:bg-emerald-400 transition-all active:scale-95"
              >
                <RefreshCcw className="w-5 h-5 group-hover:rotate-180 transition-transform duration-500" />
                Play Again
              </button>
              
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={shareScore}
                  className="bg-zinc-800 text-white py-4 rounded-2xl font-black uppercase tracking-widest text-[10px] flex items-center justify-center gap-2 hover:bg-zinc-700 transition-all"
                >
                  <Share2 className="w-4 h-4" />
                  Share
                </button>
                <button
                  onClick={() => setGameState('MENU')}
                  className="bg-zinc-800 text-white py-4 rounded-2xl font-black uppercase tracking-widest text-[10px] flex items-center justify-center gap-2 hover:bg-zinc-700 transition-all"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Menu
                </button>
              </div>
            </div>

            <div className="pt-4">
              <p className="text-zinc-600 text-[10px] uppercase font-black tracking-widest">
                Mode: {mode} • Difficulty: {difficulty}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Background decoration */}
      <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none opacity-40">
        <div className="absolute top-[-20%] left-[-20%] w-[60%] h-[60%] bg-emerald-500/30 blur-[150px] rounded-full" />
        <div className="absolute bottom-[-20%] right-[-20%] w-[60%] h-[60%] bg-violet-500/30 blur-[150px] rounded-full" />
        <div className="absolute top-[30%] right-[10%] w-[30%] h-[30%] bg-blue-500/20 blur-[120px] rounded-full" />
        
        {/* Background Watermark */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none overflow-hidden">
          <h2 className="text-[15vw] font-black text-white/[0.03] uppercase tracking-tighter transform -rotate-12 scale-150 whitespace-nowrap">
            Dilraj Gurjar
          </h2>
        </div>
        
        {/* Floating decorative bubbles */}
        {gameState === 'MENU' && [...Array(15)].map((_, i) => (
          <motion.div
            key={i}
            className="absolute rounded-full bg-white/5 border border-white/10"
            initial={{ 
              x: Math.random() * 100 + '%', 
              y: '110%', 
              scale: Math.random() * 2 + 0.5 
            }}
            animate={{ 
              y: '-10%',
              x: (Math.random() * 100) + '%'
            }}
            transition={{ 
              duration: Math.random() * 10 + 10, 
              repeat: Infinity, 
              ease: "linear",
              delay: Math.random() * 10
            }}
            style={{
              width: Math.random() * 100 + 20 + 'px',
              height: Math.random() * 100 + 20 + 'px',
            }}
          />
        ))}
      </div>
    </div>
  );
}
